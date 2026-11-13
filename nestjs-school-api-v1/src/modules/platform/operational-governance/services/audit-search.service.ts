import { Injectable } from '@nestjs/common';
import { AuditSearchResultDto } from '../dto/operational-governance.dto';
import { OperationalEventService } from './operational-event.service';
import { DecisionContextService } from './decision-context.service';

@Injectable()
export class AuditSearchService {
  constructor(
    private readonly eventService: OperationalEventService,
    private readonly decisionService: DecisionContextService,
  ) {}

  /**
   * Natural language & keyword audit search across events and decision contexts
   */
  async searchAuditTrail(schoolId: string, query: string): Promise<AuditSearchResultDto[]> {
    const q = (query || '').toLowerCase().trim();
    const results: AuditSearchResultDto[] = [];

    const [events, decisions] = await Promise.all([
      this.eventService.getEvents(schoolId),
      this.decisionService.getDecisionContexts(schoolId),
    ]);

    // 1. Search Decision Contexts
    decisions.forEach((dec) => {
      const match =
        !q ||
        dec.decision.toLowerCase().includes(q) ||
        dec.entity.toLowerCase().includes(q) ||
        dec.rationale.toLowerCase().includes(q) ||
        dec.decidedBy.toLowerCase().includes(q) ||
        (q.includes('invoice') && dec.entity.toLowerCase().includes('inv')) ||
        (q.includes('discount') && dec.decision.toLowerCase().includes('discount')) ||
        (q.includes('escalat') && dec.decision.toLowerCase().includes('principal')) ||
        (q.includes('attendance') && dec.rationale.toLowerCase().includes('attendance'));

      if (match) {
        results.push({
          id: `srch-dec-${dec.id}`,
          title: dec.decision,
          description: `Rationale: ${dec.rationale} | Outcome: ${dec.institutionalLearning}`,
          category: 'DECISION_CONTEXT',
          actorName: `${dec.decidedBy} (${dec.actorRole})`,
          timestamp: dec.timestamp,
          actionUrl: `/dashboard`,
        });
      }
    });

    // 2. Search Operational Events
    events.forEach((evt) => {
      const match =
        !q ||
        evt.eventType.toLowerCase().includes(q) ||
        evt.entityType.toLowerCase().includes(q) ||
        (evt.entityName && evt.entityName.toLowerCase().includes(q)) ||
        (evt.reason && evt.reason.toLowerCase().includes(q)) ||
        evt.actorName?.toLowerCase().includes(q) ||
        (q.includes('discount') && evt.eventType.includes('DISCOUNT')) ||
        (q.includes('invoice') && evt.entityType === 'FINANCE') ||
        (q.includes('escalat') && evt.eventType.includes('ESCALAT'));

      if (match) {
        results.push({
          id: `srch-evt-${evt.id}`,
          title: `${evt.eventType.replace(/_/g, ' ')} on ${evt.entityName || evt.entityId}`,
          description: evt.reason || `Action logged on ${evt.entityType} ${evt.entityId}`,
          category: evt.entityType,
          actorName: `${evt.actorName || 'Staff'} (${evt.actorRole})`,
          timestamp: evt.createdAt,
          actionUrl: `/dashboard`,
        });
      }
    });

    return results;
  }
}
