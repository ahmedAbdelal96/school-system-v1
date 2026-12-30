import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import {
  CopyPolicyDto,
  CreatePolicyDto,
  FromTemplateDto,
  QueryPoliciesDto,
  UpdatePolicyDto,
} from '../dto/assessment.dto';
import { validatePolicyInput } from './assessment-calc';
import { AssessmentActor, requireAdmin } from './assessment-actor';
import { AssessmentScopeService, policyToApi } from './assessment-scope.service';
import { POLICY_TEMPLATES } from './policy-templates';

/**
 * Assessment policies (سياسات التقييم): versioned, editable data per
 * year/term/grade level. Creating a policy for a scope that already
 * has an active one archives the old version (its recorded grades stay
 * readable through their components) and activates the new one.
 * Updating keeps component ids stable so recorded grades never orphan;
 * a component with recorded grades cannot be deleted.
 */
@Injectable()
export class PoliciesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scope: AssessmentScopeService,
  ) {}

  templates() {
    return POLICY_TEMPLATES.map((template) => ({
      key: template.key,
      nameAr: template.nameAr,
      passPercent: template.passPercent,
      secondRoundMaxFailed: template.secondRoundMaxFailed,
      components: template.components.map((component) => ({
        name: component.name,
        nameAr: component.nameAr ?? undefined,
        maxScore: component.maxScore,
        weight: component.weight,
        displayOrder: component.displayOrder,
        sourceType: component.sourceType,
      })),
      bands: template.bands.map((band) => ({ ...band })),
    }));
  }

  async list(schoolId: string, query: QueryPoliciesDto) {
    const policies = await this.prisma.assessmentPolicies.findMany({
      where: {
        schoolId,
        ...(query.academicYearId ? { academicYearId: query.academicYearId } : {}),
        ...(query.termId ? { termId: query.termId } : {}),
        ...(query.gradeLevelId ? { gradeLevelId: query.gradeLevelId } : {}),
      },
      include: {
        components: { orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }] },
        bands: { orderBy: [{ displayOrder: 'asc' }, { minPercent: 'desc' }] },
      },
      orderBy: [{ status: 'asc' }, { version: 'desc' }, { createdAt: 'desc' }],
    });
    return policies.map(policyToApi);
  }

  async get(schoolId: string, id: string) {
    const policy = await this.prisma.assessmentPolicies.findFirst({
      where: { id, schoolId },
      include: {
        components: { orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }] },
        bands: { orderBy: [{ displayOrder: 'asc' }, { minPercent: 'desc' }] },
      },
    });
    if (!policy) {
      throw new NotFoundException('سياسة التقييم غير موجودة في هذه المدرسة');
    }
    return policyToApi(policy);
  }

  async create(schoolId: string, actor: AssessmentActor, dto: CreatePolicyDto) {
    requireAdmin(actor);
    return this.createPolicy(schoolId, actor, dto);
  }

  async fromTemplate(schoolId: string, actor: AssessmentActor, dto: FromTemplateDto) {
    requireAdmin(actor);
    const template = POLICY_TEMPLATES.find((entry) => entry.key === dto.templateKey);
    if (!template) {
      throw new BadRequestException('قالب سياسة التقييم المختار غير معروف');
    }
    return this.createPolicy(schoolId, actor, {
      name: template.nameAr,
      academicYearId: dto.academicYearId,
      termId: dto.termId,
      gradeLevelId: dto.gradeLevelId,
      passPercent: template.passPercent,
      secondRoundMaxFailed: template.secondRoundMaxFailed,
      components: template.components.map((component) => ({
        name: component.name,
        nameAr: component.nameAr ?? undefined,
        maxScore: component.maxScore,
        weight: component.weight,
        displayOrder: component.displayOrder,
        sourceType: component.sourceType,
      })),
      bands: template.bands.map((band) => ({ ...band })),
    });
  }

  async copy(schoolId: string, actor: AssessmentActor, id: string, dto: CopyPolicyDto) {
    requireAdmin(actor);
    const source = await this.get(schoolId, id);
    return this.createPolicy(schoolId, actor, {
      name: source.name,
      academicYearId: dto.academicYearId,
      termId: dto.termId,
      gradeLevelId: dto.gradeLevelId,
      passPercent: source.passPercent,
      secondRoundMaxFailed: source.secondRoundMaxFailed,
      components: source.components.map((component: any) => ({
        name: component.name,
        nameAr: component.nameAr,
        maxScore: component.maxScore,
        weight: component.weight,
        displayOrder: component.displayOrder,
        sourceType: component.sourceType,
      })),
      bands: source.bands.map((band: any) => ({
        labelAr: band.labelAr,
        minPercent: band.minPercent,
        maxPercent: band.maxPercent,
      })),
    });
  }

  private async createPolicy(schoolId: string, actor: AssessmentActor, dto: CreatePolicyDto) {
    await this.scope.ensureYearTerm(schoolId, dto.academicYearId, dto.termId);
    const gradeLevel = await this.scope.ensureGradeLevel(schoolId, dto.gradeLevelId);
    this.assertValid(dto);

    const created = await this.prisma.$transaction(async (tx) => {
      const previous = await tx.assessmentPolicies.findFirst({
        where: {
          schoolId,
          academicYearId: dto.academicYearId,
          termId: dto.termId,
          gradeLevelId: dto.gradeLevelId,
          status: 'active',
        },
        select: { id: true, version: true },
      });
      if (previous) {
        await tx.assessmentPolicies.update({
          where: { id: previous.id },
          data: { status: 'archived' },
        });
      }
      // No nested relation writes: scalar FKs + nested creates do not
      // mix under the tenant enforcement checked-input rewrite.
      const policy = await tx.assessmentPolicies.create({
        data: {
          schoolId,
          name: dto.name?.trim() || `سياسة تقييم ${gradeLevel.nameAr?.trim() || gradeLevel.name}`,
          academicYearId: dto.academicYearId,
          termId: dto.termId,
          gradeLevelId: dto.gradeLevelId,
          version: (previous?.version ?? 0) + 1,
          status: 'active',
          passPercent: dto.passPercent ?? 50,
          secondRoundMaxFailed: dto.secondRoundMaxFailed ?? 2,
          createdBy: actor.userId,
        },
      });
      await tx.assessmentComponents.createMany({
        data: dto.components.map((component, index) => ({
          schoolId,
          policyId: policy.id,
          name: component.name?.trim() || component.nameAr?.trim() || '',
          nameAr: component.nameAr?.trim() || component.name?.trim() || '',
          maxScore: component.maxScore,
          weight: component.weight ?? 1,
          displayOrder: component.displayOrder ?? index,
          sourceType: component.sourceType ?? 'manual',
        })),
      });
      await tx.assessmentBands.createMany({
        data: dto.bands.map((band, index) => ({
          schoolId,
          policyId: policy.id,
          labelAr: band.labelAr.trim(),
          minPercent: band.minPercent,
          maxPercent: band.maxPercent,
          displayOrder: index,
        })),
      });
      return tx.assessmentPolicies.findFirst({
        where: { id: policy.id, schoolId },
        include: {
          components: { orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }] },
          bands: { orderBy: [{ displayOrder: 'asc' }, { minPercent: 'desc' }] },
        },
      });
    });
    return policyToApi(created!);
  }

  async update(schoolId: string, actor: AssessmentActor, id: string, dto: UpdatePolicyDto) {
    requireAdmin(actor);
    const existing = await this.prisma.assessmentPolicies.findFirst({
      where: { id, schoolId },
      include: { components: true },
    });
    if (!existing) {
      throw new NotFoundException('سياسة التقييم غير موجودة في هذه المدرسة');
    }
    await this.scope.ensureYearTerm(schoolId, dto.academicYearId, dto.termId);
    await this.scope.ensureGradeLevel(schoolId, dto.gradeLevelId);
    this.assertValid(dto);

    const scopeChanged =
      existing.academicYearId !== dto.academicYearId ||
      existing.termId !== dto.termId ||
      existing.gradeLevelId !== dto.gradeLevelId;
    if (scopeChanged && existing.status === 'active') {
      const clash = await this.prisma.assessmentPolicies.findFirst({
        where: {
          schoolId,
          academicYearId: dto.academicYearId,
          termId: dto.termId,
          gradeLevelId: dto.gradeLevelId,
          status: 'active',
          id: { not: id },
        },
        select: { id: true },
      });
      if (clash) {
        throw new BadRequestException(
          'توجد سياسة تقييم نشطة أخرى لهذا الصف في هذا الترم — عدّلها هي بدل نقل هذه السياسة إليه',
        );
      }
    }

    const keptIds = new Set(dto.components.map((c) => c.id).filter(Boolean));
    const removed = existing.components.filter((component) => !keptIds.has(component.id));
    if (removed.length > 0) {
      const recorded = await this.prisma.grades.count({
        where: { schoolId, componentId: { in: removed.map((c) => c.id) }, isDeleted: false },
      });
      if (recorded > 0) {
        const names = removed.map((c) => c.nameAr?.trim() || c.name).join('، ');
        throw new BadRequestException(
          `لا يمكن حذف مكون مرصودة عليه درجات (${names}) — عدّل اسمه أو درجته بدل حذفه حتى لا تضيع الدرجات`,
        );
      }
    }
    for (const component of dto.components) {
      if (component.id && !existing.components.some((row) => row.id === component.id)) {
        throw new BadRequestException('أحد المكونات المرسلة لا يتبع سياسة التقييم هذه');
      }
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      if (removed.length > 0) {
        await tx.assessmentComponents.deleteMany({
          where: { id: { in: removed.map((c) => c.id) }, schoolId },
        });
      }
      for (const [index, component] of dto.components.entries()) {
        const data = {
          name: component.name?.trim() || component.nameAr?.trim() || '',
          nameAr: component.nameAr?.trim() || component.name?.trim() || '',
          maxScore: component.maxScore,
          weight: component.weight ?? 1,
          displayOrder: component.displayOrder ?? index,
          sourceType: component.sourceType ?? 'manual',
        };
        if (component.id) {
          await tx.assessmentComponents.update({ where: { id: component.id }, data });
        } else {
          await tx.assessmentComponents.create({
            data: { schoolId, policyId: id, ...data },
          });
        }
      }
      await tx.assessmentBands.deleteMany({ where: { policyId: id, schoolId } });
      await tx.assessmentBands.createMany({
        data: dto.bands.map((band, index) => ({
          schoolId,
          policyId: id,
          labelAr: band.labelAr.trim(),
          minPercent: band.minPercent,
          maxPercent: band.maxPercent,
          displayOrder: index,
        })),
      });
      return tx.assessmentPolicies.update({
        where: { id },
        data: {
          name: dto.name?.trim() || existing.name,
          academicYearId: dto.academicYearId,
          termId: dto.termId,
          gradeLevelId: dto.gradeLevelId,
          passPercent: dto.passPercent ?? Number(existing.passPercent),
          secondRoundMaxFailed: dto.secondRoundMaxFailed ?? existing.secondRoundMaxFailed,
          version: existing.version + 1,
        },
        include: {
          components: { orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }] },
          bands: { orderBy: [{ displayOrder: 'asc' }, { minPercent: 'desc' }] },
        },
      });
    });
    return policyToApi(updated);
  }

  private assertValid(dto: CreatePolicyDto) {
    const errors = validatePolicyInput({
      passPercent: dto.passPercent ?? 50,
      secondRoundMaxFailed: dto.secondRoundMaxFailed ?? 2,
      components: dto.components.map((component) => ({
        name: component.name,
        nameAr: component.nameAr,
        maxScore: component.maxScore,
        weight: component.weight ?? 1,
        sourceType: component.sourceType ?? 'manual',
      })),
      bands: dto.bands,
    });
    if (errors.length > 0) {
      throw new BadRequestException(errors[0]);
    }
  }
}
