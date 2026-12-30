import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import {
  BulkSaveCurriculumDto,
  CopyCurriculumDto,
  CreateCurriculumDto,
  CurriculumItemDto,
  UpdateCurriculumDto,
} from '../dto/curriculum.dto';
import { CurriculumScopeService } from './curriculum-scope.service';

const subjectSelect = {
  subjects: { select: { id: true, name: true, nameAr: true, code: true } },
} as const;

/** Serialize a curriculum row: Decimal fields become plain numbers. */
export function mapCurriculumRow(row: any) {
  return {
    id: row.id,
    schoolId: row.schoolId,
    gradeLevelId: row.gradeLevelId,
    academicYearId: row.academicYearId,
    subjectId: row.subjectId,
    subject: row.subjects
      ? {
          id: row.subjects.id,
          name: row.subjects.name,
          nameAr: row.subjects.nameAr,
          code: row.subjects.code,
        }
      : undefined,
    weeklyPeriods: row.weeklyPeriods,
    weight: row.weight === null || row.weight === undefined ? null : Number(row.weight),
    maxScore: row.maxScore === null || row.maxScore === undefined ? null : Number(row.maxScore),
    passMark: row.passMark === null || row.passMark === undefined ? null : Number(row.passMark),
    countsInTotal: row.countsInTotal,
    isElective: row.isElective,
    displayOrder: row.displayOrder,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

/**
 * Grade curriculum (منهج صف): the subjects a grade level studies in an
 * academic year, with weekly periods, weight, max score, pass mark and
 * inside/outside-total (داخل/خارج المجموع). All values are school data;
 * nothing about a country's rules is hardcoded here.
 */
@Injectable()
export class GradeCurriculumService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scope: CurriculumScopeService,
  ) {}

  private validateItem(item: CurriculumItemDto | UpdateCurriculumDto) {
    if (
      item.passMark !== undefined &&
      item.passMark !== null &&
      item.maxScore !== undefined &&
      item.maxScore !== null &&
      item.passMark > item.maxScore
    ) {
      throw new BadRequestException('حد النجاح لا يمكن أن يكون أكبر من الدرجة العظمى');
    }
  }

  private itemData(item: CurriculumItemDto) {
    return {
      weeklyPeriods: item.weeklyPeriods,
      weight: item.weight ?? null,
      maxScore: item.maxScore ?? null,
      passMark: item.passMark ?? null,
      countsInTotal: item.countsInTotal ?? true,
      isElective: item.isElective ?? false,
      displayOrder: item.displayOrder ?? 0,
    };
  }

  async list(schoolId: string, gradeLevelId: string, academicYearId: string) {
    const [gradeLevel, academicYear] = await Promise.all([
      this.scope.ensureGradeLevel(schoolId, gradeLevelId),
      this.scope.ensureAcademicYear(schoolId, academicYearId),
    ]);
    const rows = await this.prisma.gradeLevelCurriculum.findMany({
      where: { schoolId, gradeLevelId, academicYearId },
      include: subjectSelect,
      orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }],
    });
    const items = rows.map(mapCurriculumRow);
    return {
      gradeLevel,
      academicYear,
      items,
      totalWeeklyPeriods: items.reduce((sum, item) => sum + item.weeklyPeriods, 0),
      countsInTotalWeeklyPeriods: items
        .filter((item) => item.countsInTotal)
        .reduce((sum, item) => sum + item.weeklyPeriods, 0),
    };
  }

  async create(schoolId: string, dto: CreateCurriculumDto) {
    await Promise.all([
      this.scope.ensureGradeLevel(schoolId, dto.gradeLevelId),
      this.scope.ensureAcademicYear(schoolId, dto.academicYearId),
      this.scope.ensureSubject(schoolId, dto.subjectId),
    ]);
    this.validateItem(dto);

    const existing = await this.prisma.gradeLevelCurriculum.findFirst({
      where: {
        schoolId,
        gradeLevelId: dto.gradeLevelId,
        academicYearId: dto.academicYearId,
        subjectId: dto.subjectId,
      },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictException(
        'هذه المادة موجودة بالفعل في منهج هذا الصف لهذه السنة — عدّل السطر الموجود بدل إضافته مرة أخرى',
      );
    }

    const row = await this.prisma.gradeLevelCurriculum.create({
      data: {
        schoolId,
        gradeLevelId: dto.gradeLevelId,
        academicYearId: dto.academicYearId,
        subjectId: dto.subjectId,
        ...this.itemData(dto),
      },
      include: subjectSelect,
    });
    return mapCurriculumRow(row);
  }

  async update(schoolId: string, id: string, dto: UpdateCurriculumDto) {
    const existing = await this.prisma.gradeLevelCurriculum.findFirst({
      where: { id, schoolId },
    });
    if (!existing) {
      throw new NotFoundException('سطر المنهج غير موجود في هذه المدرسة');
    }
    this.validateItem({
      maxScore: dto.maxScore !== undefined ? dto.maxScore : (existing.maxScore as any),
      passMark: dto.passMark !== undefined ? dto.passMark : (existing.passMark as any),
    } as UpdateCurriculumDto);

    const data: any = {};
    for (const field of [
      'weeklyPeriods',
      'weight',
      'maxScore',
      'passMark',
      'countsInTotal',
      'isElective',
      'displayOrder',
    ] as const) {
      if (dto[field] !== undefined) data[field] = dto[field];
    }
    const row = await this.prisma.gradeLevelCurriculum.update({
      where: { id },
      data,
      include: subjectSelect,
    });
    return mapCurriculumRow(row);
  }

  async remove(schoolId: string, id: string) {
    const existing = await this.prisma.gradeLevelCurriculum.findFirst({
      where: { id, schoolId },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException('سطر المنهج غير موجود في هذه المدرسة');
    }
    await this.prisma.gradeLevelCurriculum.delete({ where: { id } });
    return { id, deleted: true };
  }

  /**
   * Save the whole curriculum grid of a grade/year in one request
   * (upsert per subject). With removeMissing, rows absent from the grid
   * are deleted. All-or-nothing in one transaction.
   */
  async bulkSave(schoolId: string, dto: BulkSaveCurriculumDto) {
    await Promise.all([
      this.scope.ensureGradeLevel(schoolId, dto.gradeLevelId),
      this.scope.ensureAcademicYear(schoolId, dto.academicYearId),
    ]);
    const subjectIds = dto.items.map((item) => item.subjectId);
    if (new Set(subjectIds).size !== subjectIds.length) {
      throw new BadRequestException('توجد مادة مكررة في قائمة المنهج المرسلة');
    }
    const subjects = await this.prisma.subjects.findMany({
      where: { id: { in: subjectIds }, schoolId, isDeleted: false },
      select: { id: true },
    });
    if (subjects.length !== subjectIds.length) {
      throw new NotFoundException('إحدى المواد غير موجودة في هذه المدرسة');
    }
    dto.items.forEach((item) => this.validateItem(item));

    const result = await this.prisma.$transaction(async (tx) => {
      let created = 0;
      let updated = 0;
      for (const [index, item] of dto.items.entries()) {
        const data = this.itemData({
          ...item,
          displayOrder: item.displayOrder ?? index,
        });
        const existing = await tx.gradeLevelCurriculum.findFirst({
          where: {
            schoolId,
            gradeLevelId: dto.gradeLevelId,
            academicYearId: dto.academicYearId,
            subjectId: item.subjectId,
          },
          select: { id: true },
        });
        if (existing) {
          await tx.gradeLevelCurriculum.update({ where: { id: existing.id }, data });
          updated += 1;
        } else {
          await tx.gradeLevelCurriculum.create({
            data: {
              schoolId,
              gradeLevelId: dto.gradeLevelId,
              academicYearId: dto.academicYearId,
              subjectId: item.subjectId,
              ...data,
            },
          });
          created += 1;
        }
      }
      let removed = 0;
      if (dto.removeMissing) {
        const deletion = await tx.gradeLevelCurriculum.deleteMany({
          where: {
            schoolId,
            gradeLevelId: dto.gradeLevelId,
            academicYearId: dto.academicYearId,
            subjectId: { notIn: subjectIds },
          },
        });
        removed = deletion.count;
      }
      return { created, updated, removed };
    });

    const list = await this.list(schoolId, dto.gradeLevelId, dto.academicYearId);
    return { ...result, ...list };
  }

  /**
   * Copy a curriculum from another grade and/or year.
   * mode=preview reports conflicts and writes nothing; skip creates only
   * missing subjects; overwrite also updates existing target rows.
   */
  async copy(schoolId: string, dto: CopyCurriculumDto) {
    const mode = dto.mode ?? 'skip';
    await Promise.all([
      this.scope.ensureGradeLevel(schoolId, dto.sourceGradeLevelId),
      this.scope.ensureAcademicYear(schoolId, dto.sourceAcademicYearId),
      this.scope.ensureGradeLevel(schoolId, dto.targetGradeLevelId),
      this.scope.ensureAcademicYear(schoolId, dto.targetAcademicYearId),
    ]);
    if (
      dto.sourceGradeLevelId === dto.targetGradeLevelId &&
      dto.sourceAcademicYearId === dto.targetAcademicYearId
    ) {
      throw new BadRequestException('مصدر النسخ هو نفسه الهدف — اختر صفًا أو سنة مختلفة');
    }

    const [sourceRows, targetRows] = await Promise.all([
      this.prisma.gradeLevelCurriculum.findMany({
        where: {
          schoolId,
          gradeLevelId: dto.sourceGradeLevelId,
          academicYearId: dto.sourceAcademicYearId,
        },
        include: subjectSelect,
        orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }],
      }),
      this.prisma.gradeLevelCurriculum.findMany({
        where: {
          schoolId,
          gradeLevelId: dto.targetGradeLevelId,
          academicYearId: dto.targetAcademicYearId,
        },
        select: { id: true, subjectId: true },
      }),
    ]);
    const targetBySubject = new Map(targetRows.map((row) => [row.subjectId, row.id]));

    const conflicts = sourceRows
      .filter((row) => targetBySubject.has(row.subjectId))
      .map((row) => ({
        subjectId: row.subjectId,
        subjectName: row.subjects?.nameAr || row.subjects?.name,
        reason: 'المادة موجودة بالفعل في منهج الصف الهدف',
      }));

    if (mode === 'preview') {
      return {
        mode,
        sourceCount: sourceRows.length,
        wouldCreate: sourceRows.length - conflicts.length,
        conflicts,
        created: [],
        skipped: conflicts,
        overwritten: [],
      };
    }

    const created: string[] = [];
    const overwritten: string[] = [];
    const skipped: typeof conflicts = [];
    await this.prisma.$transaction(async (tx) => {
      for (const row of sourceRows) {
        const data = {
          weeklyPeriods: row.weeklyPeriods,
          weight: row.weight,
          maxScore: row.maxScore,
          passMark: row.passMark,
          countsInTotal: row.countsInTotal,
          isElective: row.isElective,
          displayOrder: row.displayOrder,
        };
        const targetId = targetBySubject.get(row.subjectId);
        if (!targetId) {
          await tx.gradeLevelCurriculum.create({
            data: {
              schoolId,
              gradeLevelId: dto.targetGradeLevelId,
              academicYearId: dto.targetAcademicYearId,
              subjectId: row.subjectId,
              ...data,
            },
          });
          created.push(row.subjectId);
        } else if (mode === 'overwrite') {
          await tx.gradeLevelCurriculum.update({ where: { id: targetId }, data });
          overwritten.push(row.subjectId);
        } else {
          skipped.push({
            subjectId: row.subjectId,
            subjectName: row.subjects?.nameAr || row.subjects?.name,
            reason: 'المادة موجودة بالفعل في منهج الصف الهدف — تم تخطيها',
          });
        }
      }
    });

    return {
      mode,
      sourceCount: sourceRows.length,
      wouldCreate: created.length,
      conflicts,
      created,
      skipped,
      overwritten,
    };
  }
}
