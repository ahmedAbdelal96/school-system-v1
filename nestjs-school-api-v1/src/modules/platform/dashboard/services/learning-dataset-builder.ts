import { Injectable } from '@nestjs/common';
import { InterventionOutcomeDto, LearningDatasetRecordDto, AIDatasetSummaryDto } from '../dto/intervention-outcome.dto';

@Injectable()
export class LearningDatasetBuilder {
  /**
   * Build clean AI training records from completed intervention outcome entities
   */
  buildDataset(outcomes: InterventionOutcomeDto[]): LearningDatasetRecordDto[] {
    return outcomes.map((outcome) => {
      // Normalize metrics before & after to sanitized numerical/categorical maps
      const cleanMetricsBefore: Record<string, number | string> = {};
      const cleanMetricsAfter: Record<string, number | string> = {};

      for (const [key, val] of Object.entries(outcome.metricsBefore || {})) {
        if (typeof val === 'number' || typeof val === 'string') {
          cleanMetricsBefore[key] = val;
        }
      }

      for (const [key, val] of Object.entries(outcome.metricsAfter || {})) {
        if (typeof val === 'number' || typeof val === 'string') {
          cleanMetricsAfter[key] = val;
        }
      }

      return {
        recordId: `ds-rec-${outcome.id}`,
        schoolId: outcome.schoolId,
        domain: outcome.domain,
        actionType: outcome.actionType,
        assignedRole: outcome.assignedRole,
        metricsBefore: cleanMetricsBefore,
        metricsAfter: cleanMetricsAfter,
        responseDurationHours: Math.round((outcome.firstResponseTimeMinutes / 60) * 10) / 10,
        resolutionDurationHours: Math.round((outcome.completionTimeMinutes / 60) * 10) / 10,
        outcomeLabel: outcome.classification,
        normalizedEffectiveness: Math.round((outcome.effectivenessScore / 100) * 1000) / 1000,
        timestamp: outcome.evaluatedAt,
      };
    });
  }

  /**
   * Generate AI Readiness & Dataset Health summary
   */
  summarizeDataset(records: LearningDatasetRecordDto[]): AIDatasetSummaryDto {
    const domains = Array.from(new Set(records.map((r) => r.domain)));
    const totalRecords = records.length;

    // Readiness score based on volume and domain coverage
    let readiness = totalRecords > 0 ? 50 : 0;
    if (totalRecords >= 10) readiness += 20;
    if (totalRecords >= 50) readiness += 15;
    if (domains.length >= 3) readiness += 15;

    return {
      totalRecords,
      domainsCovered: domains,
      readinessScore: Math.min(100, readiness),
    };
  }
}
