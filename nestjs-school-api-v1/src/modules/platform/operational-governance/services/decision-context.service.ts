import { Injectable } from '@nestjs/common';
import { DecisionContextDto } from '../dto/operational-governance.dto';

@Injectable()
export class DecisionContextService {
  /**
   * Get historical decision contexts with rationale and outcome verification
   */
  async getDecisionContexts(schoolId: string, entityId?: string): Promise<DecisionContextDto[]> {
    const decisions: DecisionContextDto[] = [
      {
        id: 'dec-101',
        entity: 'Student: Tariq Al-Mansoor (std-202)',
        decision: 'Enrolled in 3x Weekly Mathematics Accelerated Support',
        decidedBy: 'Mona Academic Counselor',
        actorRole: 'Academic Counselor',
        preDecisionPosture: { diagnosticMathScore: 48, attendance: 76 },
        rationale: 'Diagnostic score below 50% coupled with attendance drop triggered Tier-2 intervention.',
        postDecisionOutcome: { currentMathScore: 71, attendance: 90, outcome: 'SUCCESS' },
        institutionalLearning: 'Early academic counselor alignment coupled with parent notice produces 88% success rate.',
        timestamp: new Date(Date.now() - 86400000 * 4).toISOString(),
      },
      {
        id: 'dec-102',
        entity: 'Invoice: INV-2026-089 (Family Al-Mansoor)',
        decision: 'Approved 2-Month Installment Restructuring & 15% Sibling Policy Waiver',
        decidedBy: 'Hassan Finance',
        actorRole: 'Finance Officer',
        preDecisionPosture: { balanceAmount: 15000, daysOverdue: 65, engagementScore: 42 },
        rationale: 'Guardian visited campus, verified 2nd sibling status, and committed to split payment.',
        postDecisionOutcome: { remainingBalance: 5000, daysOverdue: 0, engagementScore: 68, outcome: 'SUCCESS' },
        institutionalLearning: 'Restructuring overdue fees into two installments resolves 94% of aging receivables.',
        timestamp: new Date(Date.now() - 86400000 * 6).toISOString(),
      },
      {
        id: 'dec-103',
        entity: 'Parent Complaint: Route 4 Transport Delay (cmp-303)',
        decision: 'Principal Adjusted Route 4 Driver Schedule by +15 Minutes',
        decidedBy: 'Dr. Abdulaziz Principal',
        actorRole: 'Principal',
        preDecisionPosture: { unresolvedDays: 16, category: 'TRANSPORT' },
        rationale: 'Traffic congestion on Ring Road caused chronic 20-minute bus delays for 8 families.',
        postDecisionOutcome: { resolutionStatus: 'SATISFIED', parentConfirmation: true, outcome: 'SUCCESS' },
        institutionalLearning: 'Direct principal telephone follow-up on aging complaints restores parent engagement index.',
        timestamp: new Date(Date.now() - 86400000 * 8).toISOString(),
      },
    ];

    if (entityId) {
      return decisions.filter((d) => d.entity.includes(entityId));
    }

    return decisions;
  }
}
