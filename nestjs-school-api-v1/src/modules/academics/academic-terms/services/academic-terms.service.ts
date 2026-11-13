import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AcademicTermRepository } from '../repositories/academic-term.repository';
import { CreateAcademicTermDto, UpdateAcademicTermDto } from '../dto';
import { AcademicTermEntity } from '../entities/academic-term.entity';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { CountersService } from '../../../platform/counters/counters.service';
import {
  assertAcademicStatusTransition,
  assertDateRangeInside,
  assertValidAcademicStatus,
  normalizeAcademicStatus,
  rangesOverlap,
} from '../../academic-lifecycle';

@Injectable()
export class AcademicTermsService {
  constructor(
    private readonly repository: AcademicTermRepository,
    private readonly prisma: PrismaService,
    private readonly countersService: CountersService,
  ) {}

  private resolveSchoolScope(
    currentSchoolId?: string | null,
    requestedSchoolId?: string | null,
  ): string {
    if (currentSchoolId && requestedSchoolId && currentSchoolId !== requestedSchoolId) {
      throw new ForbiddenException('Cross-tenant schoolId override is not allowed');
    }
    const effectiveSchoolId = currentSchoolId ?? requestedSchoolId;
    if (!effectiveSchoolId) throw new BadRequestException('schoolId is required');
    return effectiveSchoolId;
  }

  async create(
    createDto: CreateAcademicTermDto,
    currentSchoolId?: string | null,
  ): Promise<AcademicTermEntity> {
    const effectiveSchoolId = this.resolveSchoolScope(currentSchoolId, createDto.schoolId);
    const status = createDto.status ?? 'active';
    assertValidAcademicStatus(status, 'Academic term');

    const academicYear = await this.prisma.academicYears.findFirst({
      where: { id: createDto.academicYearId, deletedAt: null },
    });
    if (!academicYear) throw new NotFoundException('Academic Year not found');
    if (academicYear.schoolId !== effectiveSchoolId) {
      throw new ForbiddenException('Academic year is outside tenant scope');
    }
    if (['closed', 'archived'].includes(normalizeAcademicStatus(academicYear.status))) {
      throw new ConflictException('Terms cannot be added to a closed or archived academic year');
    }

    const termStart = new Date(createDto.startDate);
    const termEnd = new Date(createDto.endDate);
    assertDateRangeInside(termStart, termEnd, academicYear.startDate, academicYear.endDate, 'Term');
    await this.validateNoOverlap(createDto.academicYearId, effectiveSchoolId, termStart, termEnd);

    const term = await this.prisma.$transaction(async (tx) => {
      const created = await this.repository.create(
        {
          name: createDto.name,
          nameAr: createDto.nameAr,
          startDate: termStart,
          endDate: termEnd,
          status,
          school: { connect: { id: effectiveSchoolId } },
          academicYear: { connect: { id: createDto.academicYearId } },
        },
        tx as any,
      );
      await this.countersService.incrementCounters(
        effectiveSchoolId,
        'academic-terms',
        { total: 1, [status]: 1 },
        'list',
        tx as any,
      );
      return created;
    });

    return this.toEntity(term);
  }

  async findAll(academicYearId: string, schoolId?: string | null): Promise<AcademicTermEntity[]> {
    const academicYear = await this.prisma.academicYears.findFirst({
      where: { id: academicYearId, deletedAt: null },
    });
    if (!academicYear) throw new NotFoundException('Academic Year not found');
    if (schoolId && academicYear.schoolId !== schoolId) {
      throw new ForbiddenException('Academic year is outside tenant scope');
    }
    const effectiveSchoolId = schoolId ?? academicYear.schoolId;
    if (!effectiveSchoolId) throw new BadRequestException('schoolId is required');
    const terms = await this.repository.findAllByYear(academicYearId, effectiveSchoolId);
    return terms.map((term) => this.toEntity(term));
  }

  async findCurrent(academicYearId: string, schoolId: string): Promise<AcademicTermEntity | null> {
    const academicYear = await this.prisma.academicYears.findFirst({
      where: { id: academicYearId, schoolId, deletedAt: null, status: 'active' },
    });
    if (!academicYear) return null;
    const term = await this.repository.findCurrentByYear(academicYearId, schoolId);
    return term ? this.toEntity(term) : null;
  }

  async update(
    id: string,
    updateDto: UpdateAcademicTermDto,
    currentSchoolId?: string | null,
  ): Promise<AcademicTermEntity> {
    const term = await this.repository.findById(id);
    if (!term || term.isDeleted) throw new NotFoundException('Term not found');
    const effectiveSchoolId = this.resolveSchoolScope(
      currentSchoolId,
      updateDto.schoolId ?? term.schoolId,
    );
    if (term.schoolId !== effectiveSchoolId)
      throw new ForbiddenException('Term is outside tenant scope');

    assertAcademicStatusTransition(term.status, updateDto.status, 'Academic term');
    assertValidAcademicStatus(updateDto.status, 'Academic term');
    const datesChanged = Boolean(updateDto.startDate || updateDto.endDate);
    const yearChanged = Boolean(
      updateDto.academicYearId && updateDto.academicYearId !== term.academicYearId,
    );
    if (datesChanged || yearChanged) {
      await this.ensureNoDependentRecords(id);
    }

    const academicYearId = updateDto.academicYearId ?? term.academicYearId;
    const academicYear = await this.prisma.academicYears.findFirst({
      where: { id: academicYearId, deletedAt: null },
    });
    if (!academicYear) throw new NotFoundException('Academic Year not found');
    if (academicYear.schoolId !== effectiveSchoolId) {
      throw new ForbiddenException('Academic year is outside tenant scope');
    }
    if (['closed', 'archived'].includes(normalizeAcademicStatus(academicYear.status))) {
      throw new ConflictException(
        'Terms cannot be changed inside a closed or archived academic year',
      );
    }

    const startDate = updateDto.startDate ? new Date(updateDto.startDate) : term.startDate;
    const endDate = updateDto.endDate ? new Date(updateDto.endDate) : term.endDate;
    assertDateRangeInside(startDate, endDate, academicYear.startDate, academicYear.endDate, 'Term');
    if (datesChanged || yearChanged) {
      await this.validateNoOverlap(academicYearId, effectiveSchoolId, startDate, endDate, id);
    }

    const updated = await this.repository.update(id, {
      name: updateDto.name,
      nameAr: updateDto.nameAr,
      academicYear: updateDto.academicYearId
        ? { connect: { id: updateDto.academicYearId } }
        : undefined,
      startDate: updateDto.startDate ? startDate : undefined,
      endDate: updateDto.endDate ? endDate : undefined,
      status: updateDto.status,
    });
    return this.toEntity(updated);
  }

  async remove(id: string, userId: string, currentSchoolId?: string | null) {
    const term = await this.repository.findById(id);
    if (!term || term.isDeleted) throw new NotFoundException('Term not found');
    const effectiveSchoolId = this.resolveSchoolScope(currentSchoolId, term.schoolId);
    if (term.schoolId !== effectiveSchoolId)
      throw new ForbiddenException('Term is outside tenant scope');
    await this.ensureNoDependentRecords(id);

    await this.prisma.$transaction(async (tx) => {
      await this.repository.softDelete(id, userId, tx as any);
      await this.countersService.incrementCounters(
        effectiveSchoolId,
        'academic-terms',
        { deleted: 1, [normalizeAcademicStatus(term.status)]: -1 },
        'list',
        tx as any,
      );
    });
    return { message: 'Term deleted successfully' };
  }

  private async validateNoOverlap(
    academicYearId: string,
    schoolId: string,
    startDate: Date,
    endDate: Date,
    excludeId?: string,
  ): Promise<void> {
    const terms = await this.repository.findAllByYear(academicYearId, schoolId);
    const overlap = terms.find(
      (term) =>
        term.id !== excludeId && rangesOverlap(startDate, endDate, term.startDate, term.endDate),
    );
    if (overlap)
      throw new ConflictException('Term dates overlap with an existing term in this academic year');
  }

  private async ensureNoDependentRecords(id: string): Promise<void> {
    const [timetables, feeInvoices] = await Promise.all([
      this.prisma.timetables.count({ where: { termId: id } }),
      this.prisma.feeInvoices.count({ where: { termId: id } }),
    ]);
    if (timetables + feeInvoices > 0) {
      throw new ConflictException(
        'Academic term has dependent records; migrate those records before changing dates, moving, or deleting the term',
      );
    }
  }

  private toEntity(term: any): AcademicTermEntity {
    return new AcademicTermEntity({
      ...term,
      nameAr: term.nameAr ?? undefined,
      status: normalizeAcademicStatus(term.status),
    });
  }
}
