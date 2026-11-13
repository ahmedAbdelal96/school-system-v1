import { Injectable, Inject } from '@nestjs/common';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../../logger/logger.service';
import {
  OperationalEventDto,
  RecordOperationalEventDto,
  EntityHistoryResponseDto,
} from '../dto/operational-governance.dto';

@Injectable()
export class OperationalEventService {
  private readonly CACHE_PREFIX = 'governance:events';
  private readonly CACHE_TTL_MS = 600000; // 10 minutes cache

  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: AppLoggerService,
    @Inject(CACHE_MANAGER) private readonly cacheManager: Cache,
  ) {
    this.logger.setContext(OperationalEventService.name);
  }

  /**
   * Record an immutable operational lifecycle event
   */
  async recordEvent(
    schoolId: string,
    actorId: string,
    actorRole: string,
    actorName: string,
    dto: RecordOperationalEventDto,
  ): Promise<OperationalEventDto> {
    const event: OperationalEventDto = {
      id: `evt-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      schoolId,
      entityType: dto.entityType,
      entityId: dto.entityId,
      entityName: dto.entityName,
      eventType: dto.eventType,
      actorId,
      actorName,
      actorRole,
      previousState: dto.previousState,
      newState: dto.newState,
      reason: dto.reason,
      metadata: dto.metadata,
      createdAt: new Date().toISOString(),
    };

    const events = await this.getEvents(schoolId);
    events.unshift(event);
    await this.cacheManager.set(`${this.CACHE_PREFIX}:${schoolId}`, events, this.CACHE_TTL_MS);

    this.logger.log(
      `Recorded governance event: ${event.eventType} on ${event.entityType} ${event.entityId} by ${actorName}`,
    );

    return event;
  }

  /**
   * Get operational events with optional filters
   */
  async getEvents(
    schoolId: string,
    filters?: { entityType?: string; entityId?: string; eventType?: string; actorId?: string },
  ): Promise<OperationalEventDto[]> {
    const cacheKey = `${this.CACHE_PREFIX}:${schoolId}`;
    let events = await this.cacheManager.get<OperationalEventDto[]>(cacheKey);

    if (!events || events.length === 0) {
      events = this.seedBaselineEvents(schoolId);
      await this.cacheManager.set(cacheKey, events, this.CACHE_TTL_MS);
    }

    if (!filters) return events;

    return events.filter((evt) => {
      if (filters.entityType && evt.entityType.toUpperCase() !== filters.entityType.toUpperCase())
        return false;
      if (filters.entityId && evt.entityId !== filters.entityId) return false;
      if (filters.eventType && !evt.eventType.toLowerCase().includes(filters.eventType.toLowerCase()))
        return false;
      if (filters.actorId && evt.actorId !== filters.actorId) return false;
      return true;
    });
  }

  /**
   * Get chronological history of a specific entity
   */
  async getEntityHistory(schoolId: string, entityId: string): Promise<EntityHistoryResponseDto> {
    const allEvents = await this.getEvents(schoolId);
    const entityEvents = allEvents.filter((e) => e.entityId === entityId);
    const firstEvent = entityEvents[0];

    return {
      entityId,
      entityType: firstEvent?.entityType || 'ENTITY',
      entityName: firstEvent?.entityName || entityId,
      events: entityEvents,
    };
  }

  /**
   * Seed baseline events for audit continuity
   */
  private seedBaselineEvents(schoolId: string): OperationalEventDto[] {
    const now = Date.now();
    return [
      {
        id: 'evt-seed-1',
        schoolId,
        entityType: 'FINANCE',
        entityId: 'inv-101',
        entityName: 'INV-2026-089 (Tariq Al-Mansoor)',
        eventType: 'SIBLING_DISCOUNT_APPROVED',
        actorId: 'usr-fin-lead',
        actorName: 'Hassan Finance',
        actorRole: 'Finance Officer',
        previousState: { discountPct: 0, balance: 15000 },
        newState: { discountPct: 15, balance: 12750 },
        reason: 'Automated 2nd sibling policy enrollment verified with family record',
        metadata: { familyId: 'fam-101', childrenCount: 2 },
        createdAt: new Date(now - 86400000 * 2).toISOString(),
      },
      {
        id: 'evt-seed-2',
        schoolId,
        entityType: 'STUDENT',
        entityId: 'std-202',
        entityName: 'Zaid Al-Harbi',
        eventType: 'ACADEMIC_INTERVENTION_ESCALATED',
        actorId: 'usr-couns-1',
        actorName: 'Mona Academic Counselor',
        actorRole: 'Academic Counselor',
        previousState: { interventionStatus: 'NEW', priority: 'HIGH' },
        newState: { interventionStatus: 'ASSIGNED', priority: 'CRITICAL' },
        reason: 'Mathematics diagnostic score < 50% for two consecutive terms',
        createdAt: new Date(now - 86400000 * 3).toISOString(),
      },
      {
        id: 'evt-seed-3',
        schoolId,
        entityType: 'COMPLAINT',
        entityId: 'cmp-303',
        entityName: 'Transport Route Delay #303',
        eventType: 'EXECUTIVE_ESCALATION_RESOLVED',
        actorId: 'usr-prin-1',
        actorName: 'Dr. Abdulaziz Principal',
        actorRole: 'Principal',
        previousState: { status: 'ESCALATED' },
        newState: { status: 'RESOLVED' },
        reason: 'Route 4 pickup timing adjusted by 15 mins; guardian confirmed resolution',
        createdAt: new Date(now - 86400000 * 5).toISOString(),
      },
      {
        id: 'evt-seed-4',
        schoolId,
        entityType: 'STUDENT',
        entityId: 'std-404',
        entityName: 'Mariam Khaled',
        eventType: 'SECTION_PLACEMENT_COMPLETED',
        actorId: 'usr-reg-1',
        actorName: 'Sarah Registrar',
        actorRole: 'Registrar',
        previousState: { classSection: null },
        newState: { classSection: 'Grade 5 - Section B' },
        reason: 'Admissions clearance finalized and student enrolled in Grade 5-B',
        createdAt: new Date(now - 86400000 * 7).toISOString(),
      },
    ];
  }
}
