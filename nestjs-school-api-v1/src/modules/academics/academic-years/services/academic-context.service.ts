import { Inject, Injectable } from '@nestjs/common';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { PrismaService } from '../../../../database/prisma/prisma.service';

export type AcademicOperationalContext = {
  currentAcademicYear: any | null;
  currentTerm: any | null;
};

// A short upper bound keeps a cached context from crossing an unobserved local
// timezone boundary. Mutations invalidate immediately; reads self-refresh at
// most one minute after a date/term transition.
const MAX_CACHE_TTL_SECONDS = 60;

/**
 * Canonical resolver for the school's operational academic context.
 *
 * A database `@db.Date` is compared using the calendar date in the school's
 * configured timezone. Status and date effectiveness are both required; a
 * future or expired active record is deliberately not a current record.
 */
@Injectable()
export class AcademicContextService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CACHE_MANAGER) private readonly cacheManager: Cache,
  ) {}

  async getOperationalContext(
    schoolId: string,
    now = new Date(),
  ): Promise<AcademicOperationalContext> {
    const cacheKey = `academic-context:${schoolId}`;
    const cached = await this.cacheManager.get<AcademicOperationalContext>(cacheKey);
    if (cached !== undefined) return cached;

    const timezone = await this.getSchoolTimezone(schoolId);
    const localDate = this.toSchoolDate(now, timezone);
    const currentAcademicYear = await this.prisma.academicYears.findFirst({
      where: {
        schoolId,
        status: 'active',
        deletedAt: null,
        startDate: { lte: localDate },
        endDate: { gte: localDate },
      },
      orderBy: [{ startDate: 'desc' }, { id: 'asc' }],
    });

    let currentTerm: any | null = null;
    let nextBoundary = this.addDays(localDate, 1);
    if (currentAcademicYear) {
      currentTerm = await this.prisma.academicTerms.findFirst({
        where: {
          schoolId,
          academicYearId: currentAcademicYear.id,
          status: 'active',
          isDeleted: false,
          startDate: { lte: localDate },
          endDate: { gte: localDate },
        },
        orderBy: [{ startDate: 'asc' }, { id: 'asc' }],
      });
      nextBoundary = currentTerm
        ? this.addDays(currentTerm.endDate, 1)
        : await this.findNextTermBoundary(
            schoolId,
            currentAcademicYear.id,
            localDate,
            nextBoundary,
          );
      nextBoundary = this.minDate(nextBoundary, this.addDays(currentAcademicYear.endDate, 1));
    } else {
      nextBoundary = await this.findNextYearBoundary(schoolId, localDate, nextBoundary);
    }

    const context = { currentAcademicYear, currentTerm };
    await this.cacheManager.set(cacheKey, context, this.ttlUntil(nextBoundary, now));
    return context;
  }

  async getCurrentYear(schoolId: string, now = new Date()): Promise<any | null> {
    return (await this.getOperationalContext(schoolId, now)).currentAcademicYear;
  }

  async getCurrentTerm(
    schoolId: string,
    academicYearId: string,
    now = new Date(),
  ): Promise<any | null> {
    const context = await this.getOperationalContext(schoolId, now);
    return context.currentAcademicYear?.id === academicYearId ? context.currentTerm : null;
  }

  async invalidate(schoolId: string): Promise<void> {
    await this.cacheManager.del(`academic-context:${schoolId}`);
  }

  private async getSchoolTimezone(schoolId: string): Promise<string> {
    const settings = await this.prisma.schoolSettings.findUnique({
      where: { schoolId },
      select: { timezone: true },
    });
    return settings?.timezone || 'UTC';
  }

  private async findNextYearBoundary(
    schoolId: string,
    localDate: Date,
    fallback: Date,
  ): Promise<Date> {
    const next = await this.prisma.academicYears.findFirst({
      where: { schoolId, status: 'active', deletedAt: null, startDate: { gt: localDate } },
      orderBy: [{ startDate: 'asc' }, { id: 'asc' }],
      select: { startDate: true },
    });
    return next?.startDate ? this.minDate(next.startDate, fallback) : fallback;
  }

  private async findNextTermBoundary(
    schoolId: string,
    academicYearId: string,
    localDate: Date,
    fallback: Date,
  ): Promise<Date> {
    const next = await this.prisma.academicTerms.findFirst({
      where: {
        schoolId,
        academicYearId,
        status: 'active',
        isDeleted: false,
        startDate: { gt: localDate },
      },
      orderBy: [{ startDate: 'asc' }, { id: 'asc' }],
      select: { startDate: true },
    });
    return next?.startDate ? this.minDate(next.startDate, fallback) : fallback;
  }

  private toSchoolDate(now: Date, timezone: string): Date {
    let parts: Intl.DateTimeFormatPart[];
    try {
      parts = new Intl.DateTimeFormat('en-US', {
        timeZone: timezone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).formatToParts(now);
    } catch {
      parts = new Intl.DateTimeFormat('en-US', {
        timeZone: 'UTC',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).formatToParts(now);
    }
    const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
    return new Date(Date.UTC(Number(values.year), Number(values.month) - 1, Number(values.day)));
  }

  private addDays(date: Date, days: number): Date {
    const result = new Date(date);
    result.setUTCDate(result.getUTCDate() + days);
    return result;
  }

  private minDate(first: Date, second: Date): Date {
    return first.getTime() <= second.getTime() ? first : second;
  }

  private ttlUntil(boundary: Date, now: Date): number {
    const seconds = Math.ceil((boundary.getTime() - now.getTime()) / 1000);
    return Math.max(1, Math.min(MAX_CACHE_TTL_SECONDS, seconds));
  }
}
