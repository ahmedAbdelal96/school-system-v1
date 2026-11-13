import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../../logger/logger.service';
import {
  CreateFeePaymentPolicyDto,
  FeePaymentOptionDto,
  FeePaymentPolicyStatusDto,
  FeeStructureScopeDto,
  QueryFeePaymentPoliciesDto,
  UpdateFeePaymentPolicyDto,
} from '../dto';

type DbClient = PrismaService | Prisma.TransactionClient | any;

interface PolicyStudent {
  id: string;
  gradeLevelId?: string | null;
  classId?: string | null;
}

interface ResolvedPaymentPlan {
  policyId: string;
  optionId: string;
  snapshot: Record<string, unknown>;
  isFullPayment: boolean;
  dueDates: Date[];
}

export interface PaymentPlanResolution {
  legacy: boolean;
  activePolicyCount: number;
  byStudentId: Map<string, ResolvedPaymentPlan | null>;
}

const POLICY_INCLUDE = {
  gradeLevel: { select: { id: true, name: true, nameAr: true } },
  class: { select: { id: true, name: true, nameAr: true, gradeLevelId: true } },
  options: {
    orderBy: { createdAt: 'asc' as const },
    include: { installments: { orderBy: { sequenceNo: 'asc' as const } } },
  },
};

@Injectable()
export class PaymentPlanService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: AppLoggerService,
  ) {
    this.logger.setContext(PaymentPlanService.name);
  }

  async listPolicies(schoolId: string, query: QueryFeePaymentPoliciesDto): Promise<unknown[]> {
    return this.prisma.feePaymentPolicies.findMany({
      where: {
        schoolId,
        ...(query.academicYearId ? { academicYearId: query.academicYearId } : {}),
        ...(query.status ? { status: query.status } : {}),
        ...(query.scope ? { scope: query.scope } : {}),
      },
      include: POLICY_INCLUDE,
      orderBy: [{ academicYearId: 'desc' }, { scopeKey: 'asc' }, { version: 'desc' }],
    });
  }

  async createPolicy(
    schoolId: string,
    dto: CreateFeePaymentPolicyDto,
    actorId?: string,
  ): Promise<unknown> {
    const references = await this.validateDraft(schoolId, dto);
    const scopeKey = this.buildScopeKey(dto.scope, dto.gradeLevelId, dto.classId);
    const latest = await this.prisma.feePaymentPolicies.findFirst({
      where: { schoolId, academicYearId: dto.academicYearId, scopeKey },
      orderBy: { version: 'desc' },
      select: { version: true },
    });
    const version = (latest?.version || 0) + 1;

    return this.prisma.$transaction(async (tx) =>
      tx.feePaymentPolicies.create({
        data: {
          schoolId,
          academicYearId: dto.academicYearId,
          scope: dto.scope,
          scopeKey,
          version,
          name: dto.name,
          nameAr: dto.nameAr,
          status: FeePaymentPolicyStatusDto.Draft,
          createdBy: actorId,
          updatedBy: actorId,
          gradeLevelId: references.gradeLevelId,
          classId: references.classId,
          options: {
            create: this.optionCreateData(schoolId, dto.options),
          },
        },
        include: POLICY_INCLUDE,
      }),
    );
  }

  async updatePolicy(
    schoolId: string,
    id: string,
    dto: UpdateFeePaymentPolicyDto,
    actorId?: string,
  ): Promise<unknown> {
    const policy = await this.prisma.feePaymentPolicies.findFirst({
      where: { id, schoolId },
      include: { options: { include: { installments: true } } },
    });
    if (!policy) throw new NotFoundException('Payment plan was not found');
    if (policy.status !== 'Draft') {
      throw new ConflictException('Only draft payment plans can be edited');
    }

    if (dto.options) {
      await this.validateOptions(schoolId, policy.academicYearId, dto.options);
    }

    return this.prisma.$transaction(async (tx) => {
      if (dto.options) {
        await tx.feePaymentOptions.deleteMany({ where: { policyId: id, schoolId } });
      }
      return tx.feePaymentPolicies.update({
        where: { id },
        data: {
          ...(dto.name !== undefined ? { name: dto.name } : {}),
          ...(dto.nameAr !== undefined ? { nameAr: dto.nameAr } : {}),
          updatedBy: actorId,
          ...(dto.options
            ? { options: { create: this.optionCreateData(schoolId, dto.options) } }
            : {}),
        },
        include: POLICY_INCLUDE,
      });
    });
  }

  async activatePolicy(schoolId: string, id: string, actorId?: string): Promise<unknown> {
    return this.prisma.$transaction(async (tx) => {
      const policy = await tx.feePaymentPolicies.findFirst({
        where: { id, schoolId },
        include: { options: { include: { installments: true } } },
      });
      if (!policy) throw new NotFoundException('Payment plan was not found');
      if (policy.status === 'Archived') {
        throw new ConflictException('Archived payment plans cannot be activated');
      }
      await this.validateOptions(schoolId, policy.academicYearId, policy.options);

      await tx.feePaymentPolicies.updateMany({
        where: {
          schoolId,
          academicYearId: policy.academicYearId,
          scopeKey: policy.scopeKey,
          status: FeePaymentPolicyStatusDto.Active,
          id: { not: id },
        },
        data: {
          status: FeePaymentPolicyStatusDto.Archived,
          archivedAt: new Date(),
          updatedBy: actorId,
        },
      });

      return tx.feePaymentPolicies.update({
        where: { id },
        data: {
          status: FeePaymentPolicyStatusDto.Active,
          activatedAt: new Date(),
          archivedAt: null,
          updatedBy: actorId,
        },
        include: POLICY_INCLUDE,
      });
    });
  }

  async archivePolicy(schoolId: string, id: string, actorId?: string): Promise<unknown> {
    const result = await this.prisma.feePaymentPolicies.updateMany({
      where: { id, schoolId, status: { not: FeePaymentPolicyStatusDto.Archived } },
      data: {
        status: FeePaymentPolicyStatusDto.Archived,
        archivedAt: new Date(),
        updatedBy: actorId,
      },
    });
    if (!result.count) throw new NotFoundException('Active or draft payment plan was not found');
    return this.prisma.feePaymentPolicies.findUnique({ where: { id }, include: POLICY_INCLUDE });
  }

  async resolveGenerationOptions(
    db: DbClient,
    schoolId: string,
    academicYearId: string | null | undefined,
    students: PolicyStudent[],
    requestedOptionId?: string,
  ): Promise<PaymentPlanResolution> {
    const byStudentId = new Map<string, ResolvedPaymentPlan | null>();
    if (!academicYearId || students.length === 0) {
      return { legacy: true, activePolicyCount: 0, byStudentId };
    }

    const scopeKeys = new Set<string>(['SCHOOL']);
    for (const student of students) {
      if (student.gradeLevelId) scopeKeys.add(`GRADE:${student.gradeLevelId}`);
      if (student.classId) scopeKeys.add(`CLASS:${student.classId}`);
    }

    const policies: Array<any> = await db.feePaymentPolicies.findMany({
      where: {
        schoolId,
        academicYearId,
        status: FeePaymentPolicyStatusDto.Active,
        scopeKey: { in: [...scopeKeys] },
      },
      include: { options: { where: { isEnabled: true }, include: { installments: true } } },
    });
    if (policies.length === 0) {
      return { legacy: true, activePolicyCount: 0, byStudentId };
    }

    const byKey = new Map(policies.map((policy) => [policy.scopeKey, policy]));
    for (const student of students) {
      const policy =
        (student.classId ? byKey.get(`CLASS:${student.classId}`) : undefined) ||
        (student.gradeLevelId ? byKey.get(`GRADE:${student.gradeLevelId}`) : undefined) ||
        byKey.get('SCHOOL');
      if (!policy) {
        throw new BadRequestException(
          `No active payment plan is configured for student ${student.id}'s academic scope`,
        );
      }

      const options = policy.options || [];
      const option = requestedOptionId
        ? options.find((candidate) => candidate.id === requestedOptionId)
        : options.length === 1
          ? options[0]
          : undefined;
      if (!option) {
        throw new BadRequestException(
          options.length > 1
            ? 'paymentOptionId is required when more than one active payment option is available'
            : 'The requested payment option is not enabled for the student academic scope',
        );
      }
      this.assertStoredOption(option);
      const dueDates = option.installments
        .sort((a, b) => a.sequenceNo - b.sequenceNo)
        .map((item) => item.dueDate);
      byStudentId.set(student.id, {
        policyId: policy.id,
        optionId: option.id,
        isFullPayment: option.isFullPayment,
        dueDates,
        snapshot: {
          policyId: policy.id,
          policyVersion: policy.version,
          policyName: policy.name,
          policyNameAr: policy.nameAr,
          scope: policy.scope,
          scopeKey: policy.scopeKey,
          optionId: option.id,
          optionCode: option.code,
          optionName: option.name,
          optionNameAr: option.nameAr,
          isFullPayment: option.isFullPayment,
          installmentCount: option.installmentCount,
          installments: dueDates.map((date, index) => ({
            sequenceNo: index + 1,
            dueDate: this.dateOnly(date),
          })),
        },
      });
    }
    return { legacy: false, activePolicyCount: policies.length, byStudentId };
  }

  private async validateDraft(
    schoolId: string,
    dto: CreateFeePaymentPolicyDto,
  ): Promise<{ gradeLevelId: string | null; classId: string | null }> {
    const year = await this.prisma.academicYears.findFirst({
      where: { id: dto.academicYearId, schoolId, deletedAt: null },
      select: { id: true, startDate: true, endDate: true },
    });
    if (!year) throw new BadRequestException('Academic year is not available for this school');
    const references = await this.validateScopeReferences(schoolId, dto);
    await this.validateOptions(schoolId, dto.academicYearId, dto.options, year);
    return references;
  }

  private async validateScopeReferences(
    schoolId: string,
    dto: Pick<CreateFeePaymentPolicyDto, 'scope' | 'gradeLevelId' | 'classId'>,
  ): Promise<{ gradeLevelId: string | null; classId: string | null }> {
    if (dto.scope === FeeStructureScopeDto.School && (dto.gradeLevelId || dto.classId)) {
      throw new BadRequestException('School payment plans cannot target a grade or class');
    }
    if (dto.scope === FeeStructureScopeDto.Grade && (!dto.gradeLevelId || dto.classId)) {
      throw new BadRequestException('Grade payment plans require only gradeLevelId');
    }
    if (dto.scope === FeeStructureScopeDto.Class && !dto.classId) {
      throw new BadRequestException('Class payment plans require classId');
    }

    let gradeLevelId = dto.gradeLevelId || null;
    if (dto.gradeLevelId) {
      const grade = await this.prisma.gradeLevels.findFirst({
        where: { id: dto.gradeLevelId, schoolId, isDeleted: false },
        select: { id: true },
      });
      if (!grade) throw new BadRequestException('Grade level does not belong to this school');
    }
    if (dto.classId) {
      const classRow = await this.prisma.classes.findFirst({
        where: { id: dto.classId, schoolId, isDeleted: false },
        select: { id: true, gradeLevelId: true },
      });
      if (!classRow) throw new BadRequestException('Class does not belong to this school');
      if (gradeLevelId && gradeLevelId !== classRow.gradeLevelId) {
        throw new BadRequestException('Class does not belong to the selected grade level');
      }
      gradeLevelId = classRow.gradeLevelId;
    }
    return { gradeLevelId, classId: dto.classId || null };
  }

  private async validateOptions(
    schoolId: string,
    academicYearId: string,
    options: Array<
      | FeePaymentOptionDto
      | {
          isFullPayment: boolean;
          installmentCount: number;
          installments?: unknown[];
          code: string;
          isEnabled?: boolean;
        }
    >,
    year?: { startDate: Date; endDate: Date },
  ): Promise<void> {
    const range =
      year ||
      (await this.prisma.academicYears.findFirst({
        where: { id: academicYearId, schoolId, deletedAt: null },
        select: { startDate: true, endDate: true },
      }));
    if (!range) throw new BadRequestException('Academic year is not available for this school');
    const codes = new Set<string>();
    const enabled = options.filter((option) => option.isEnabled !== false);
    if (!enabled.length)
      throw new BadRequestException('At least one payment option must be enabled');

    for (const option of options) {
      const normalizedCode = option.code.trim().toUpperCase();
      if (!normalizedCode || codes.has(normalizedCode)) {
        throw new BadRequestException('Payment option codes must be unique');
      }
      codes.add(normalizedCode);
      const installments = option.installments || [];
      if (option.isFullPayment) {
        if (option.installmentCount !== 1 || installments.length) {
          throw new BadRequestException('Full payment options cannot have installment dates');
        }
        continue;
      }
      if (option.installmentCount < 2 || option.installmentCount > 24) {
        throw new BadRequestException('Installment options must contain between 2 and 24 payments');
      }
      if (installments.length !== option.installmentCount) {
        throw new BadRequestException('Every installment option needs one due date per payment');
      }
      let previous: Date | undefined;
      for (let index = 0; index < installments.length; index += 1) {
        const item = installments[index] as { sequenceNo: number; dueDate: string | Date };
        if (item.sequenceNo !== index + 1) {
          throw new BadRequestException(
            'Installment sequence numbers must start at 1 without gaps',
          );
        }
        const date = this.parseDate(item.dueDate);
        if (date < this.startOfDate(range.startDate) || date > this.startOfDate(range.endDate)) {
          throw new BadRequestException('Installment due dates must be inside the academic year');
        }
        if (previous && date <= previous) {
          throw new BadRequestException('Installment due dates must be strictly increasing');
        }
        previous = date;
      }
    }
  }

  private optionCreateData(schoolId: string, options: FeePaymentOptionDto[]) {
    return options.map((option) => ({
      schoolId,
      code: option.code.trim().toUpperCase(),
      name: option.name.trim(),
      nameAr: option.nameAr?.trim() || null,
      isFullPayment: option.isFullPayment,
      installmentCount: option.installmentCount,
      isEnabled: option.isEnabled !== false,
      installments: option.installments?.length
        ? {
            create: option.installments.map((item) => ({
              schoolId,
              sequenceNo: item.sequenceNo,
              dueDate: this.parseDate(item.dueDate),
            })),
          }
        : undefined,
    }));
  }

  private buildScopeKey(
    scope: FeeStructureScopeDto,
    gradeLevelId?: string,
    classId?: string,
  ): string {
    if (scope === FeeStructureScopeDto.Class) return `CLASS:${classId}`;
    if (scope === FeeStructureScopeDto.Grade) return `GRADE:${gradeLevelId}`;
    return 'SCHOOL';
  }

  private assertStoredOption(option: {
    isFullPayment: boolean;
    installmentCount: number;
    installments: Array<{ sequenceNo: number; dueDate: Date }>;
  }) {
    if (option.isFullPayment && (option.installmentCount !== 1 || option.installments.length)) {
      throw new ConflictException('Stored payment plan contains an invalid full payment option');
    }
    if (!option.isFullPayment && option.installments.length !== option.installmentCount) {
      throw new ConflictException(
        'Stored payment plan contains an incomplete installment schedule',
      );
    }
  }

  private parseDate(value: string | Date): Date {
    const date =
      value instanceof Date
        ? this.startOfDate(value)
        : new Date(`${value.slice(0, 10)}T00:00:00.000Z`);
    if (Number.isNaN(date.getTime())) throw new BadRequestException('Payment due date is invalid');
    return date;
  }

  private startOfDate(value: Date): Date {
    return new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate()));
  }

  private dateOnly(value: Date): string {
    return this.startOfDate(value).toISOString().slice(0, 10);
  }
}
