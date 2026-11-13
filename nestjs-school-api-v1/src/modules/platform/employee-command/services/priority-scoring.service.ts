import { Injectable } from '@nestjs/common';
import { WorkItemSeverity } from '../dto/employee-command.dto';

@Injectable()
export class PriorityScoringService {
  /**
   * Calculate smart priority score (0 - 100)
   */
  calculatePriorityScore(params: {
    severity: WorkItemSeverity;
    deadlineHoursRemaining?: number;
    isOverdue?: boolean;
    domain?: string;
    businessImpactLevel?: 'HIGH' | 'MEDIUM' | 'LOW';
    historicalSuccessProbability?: number;
  }): number {
    const {
      severity,
      deadlineHoursRemaining = 24,
      isOverdue = false,
      businessImpactLevel = 'MEDIUM',
      historicalSuccessProbability = 80,
    } = params;

    // 1. Severity Base (0 - 40)
    let severityScore = 15;
    switch (severity) {
      case 'CRITICAL':
        severityScore = 40;
        break;
      case 'HIGH':
        severityScore = 28;
        break;
      case 'MEDIUM':
        severityScore = 18;
        break;
      case 'LOW':
        severityScore = 8;
        break;
    }

    // 2. SLA Urgency Weight (0 - 30)
    let urgencyScore = 10;
    if (isOverdue || deadlineHoursRemaining <= 0) {
      urgencyScore = 30;
    } else if (deadlineHoursRemaining <= 6) {
      urgencyScore = 28;
    } else if (deadlineHoursRemaining <= 24) {
      urgencyScore = 22;
    } else if (deadlineHoursRemaining <= 48) {
      urgencyScore = 14;
    } else {
      urgencyScore = 6;
    }

    // 3. Business Impact Weight (0 - 20)
    let impactScore = 12;
    if (businessImpactLevel === 'HIGH') {
      impactScore = 20;
    } else if (businessImpactLevel === 'MEDIUM') {
      impactScore = 12;
    } else {
      impactScore = 6;
    }

    // 4. Historical Actionability / Multiplier (0 - 10)
    const actionabilityScore = Math.round((historicalSuccessProbability / 100) * 10);

    const total = severityScore + urgencyScore + impactScore + actionabilityScore;
    return Math.min(100, Math.max(0, total));
  }
}
