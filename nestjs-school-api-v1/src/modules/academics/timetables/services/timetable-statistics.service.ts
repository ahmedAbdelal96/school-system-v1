import { Injectable, Inject } from '@nestjs/common';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { TimetableRepository } from '../repositories/timetable.repository';

/**
 * Analytics and statistics for the Timetable module.
 * Provides teacher workload, room utilization, and overview stats.
 */
@Injectable()
export class TimetableStatisticsService {
  private readonly CACHE_TTL = {
    STATS: 300_000, // 5 minutes
    WORKLOAD: 600_000, // 10 minutes
  };

  constructor(
    private readonly repository: TimetableRepository,
    @Inject(CACHE_MANAGER)
    private readonly cacheManager: Cache,
  ) {}

  // =========================================================================
  // OVERVIEW STATISTICS
  // =========================================================================

  async getOverviewStats(schoolId: string, academicYearId?: string) {
    const cacheKey = `timetable:stats:${schoolId}:${academicYearId || 'all'}`;
    const cached = await this.cacheManager.get(cacheKey);
    if (cached) return cached;

    const [totalEntries, byDay, bySubject, locations] = await Promise.all([
      this.repository.count({
        schoolId,
        status: 'active',
        ...(academicYearId && { academicYearId }),
      }),
      this.repository.countByDay(schoolId, academicYearId),
      this.repository.countBySubject(schoolId, academicYearId),
      this.repository.getDistinctLocations(schoolId),
    ]);

    // Transform day distribution into ordered object
    const dayOrder = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    const dayDistribution: Record<string, number> = {};
    for (const day of dayOrder) {
      const found = byDay.find((d) => d.dayOfWeek === day);
      dayDistribution[day] = found?._count || 0;
    }

    const result = {
      totalSessions: totalEntries,
      totalRooms: locations.length,
      rooms: locations,
      sessionsPerDay: dayDistribution,
      subjectDistribution: bySubject.map((s) => ({
        subjectId: s.subjectId,
        sessions: s._count,
      })),
    };

    await this.cacheManager.set(cacheKey, result, this.CACHE_TTL.STATS);
    return result;
  }

  // =========================================================================
  // TEACHER WORKLOAD
  // =========================================================================

  async getTeacherWorkload(schoolId: string, academicYearId?: string) {
    const cacheKey = `timetable:workload:${schoolId}:${academicYearId || 'all'}`;
    const cached = await this.cacheManager.get(cacheKey);
    if (cached) return cached;

    const byTeacher = await this.repository.countByTeacher(schoolId, academicYearId);

    const result = byTeacher
      .map((t) => ({
        teacherId: t.teacherId,
        totalSessions: t._count,
      }))
      .sort((a, b) => b.totalSessions - a.totalSessions);

    await this.cacheManager.set(cacheKey, result, this.CACHE_TTL.WORKLOAD);
    return result;
  }

  // =========================================================================
  // ROOM UTILIZATION
  // =========================================================================

  async getRoomUtilization(schoolId: string, academicYearId?: string) {
    const cacheKey = `timetable:rooms:${schoolId}:${academicYearId || 'all'}`;
    const cached = await this.cacheManager.get(cacheKey);
    if (cached) return cached;

    const locations = await this.repository.getDistinctLocations(schoolId);

    const utilization = await Promise.all(
      locations.map(async (location) => {
        const count = await this.repository.count({
          schoolId,
          location: { equals: location, mode: 'insensitive' } as any,
          status: 'active',
          ...(academicYearId && { academicYearId }),
        });

        return {
          location,
          totalSessions: count,
          // Max possible = 5 working days * 8 periods = 40 sessions
          utilizationPercent: Math.round((count / 40) * 100),
        };
      }),
    );

    const result = utilization.sort((a, b) => b.totalSessions - a.totalSessions);

    await this.cacheManager.set(cacheKey, result, this.CACHE_TTL.WORKLOAD);
    return result;
  }
}
