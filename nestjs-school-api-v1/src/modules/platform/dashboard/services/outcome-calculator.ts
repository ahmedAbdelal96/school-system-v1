import { Injectable } from '@nestjs/common';
import { OutcomeClassification } from '../dto/intervention-outcome.dto';

@Injectable()
export class OutcomeCalculator {
  /**
   * Calculate composite effectiveness score (0 - 100)
   * Formula: (Risk Reduction % * 0.50) + (Response Speed Score * 0.25) + (Resolution Quality Score * 0.25)
   */
  calculateEffectivenessScore(params: {
    classification: OutcomeClassification;
    metricsBefore?: Record<string, any>;
    metricsAfter?: Record<string, any>;
    firstResponseMinutes?: number;
    completionMinutes?: number;
    slaHours?: number;
  }): number {
    const {
      classification,
      metricsBefore = {},
      metricsAfter = {},
      firstResponseMinutes = 60,
      completionMinutes = 240,
      slaHours = 48,
    } = params;

    // 1. Calculate Risk Reduction Score (0 - 100)
    const riskReductionScore = this.calculateRiskReductionScore(metricsBefore, metricsAfter, classification);

    // 2. Calculate Response Speed Score (0 - 100)
    const responseSpeedScore = this.calculateResponseSpeedScore(firstResponseMinutes, completionMinutes, slaHours);

    // 3. Calculate Resolution Quality Score (0 - 100)
    const resolutionQualityScore = this.calculateResolutionQualityScore(classification);

    // Composite Weighted Calculation
    const composite =
      riskReductionScore * 0.5 + responseSpeedScore * 0.25 + resolutionQualityScore * 0.25;

    return Math.round(Math.max(0, Math.min(100, composite)) * 10) / 10;
  }

  /**
   * Compute delta metrics dictionary
   */
  calculateMetricDeltas(
    metricsBefore: Record<string, any> = {},
    metricsAfter: Record<string, any> = {},
  ): Record<string, any> {
    const deltas: Record<string, any> = {};
    const allKeys = Array.from(new Set([...Object.keys(metricsBefore), ...Object.keys(metricsAfter)]));

    for (const key of allKeys) {
      const beforeVal = metricsBefore[key];
      const afterVal = metricsAfter[key];

      if (typeof beforeVal === 'number' && typeof afterVal === 'number') {
        const diff = afterVal - beforeVal;
        deltas[`${key}Delta`] = Math.round(diff * 100) / 100;
        deltas[`${key}PctChange`] =
          beforeVal !== 0 ? Math.round(((diff / Math.abs(beforeVal)) * 100) * 10) / 10 : 0;
      } else if (beforeVal !== undefined || afterVal !== undefined) {
        deltas[`${key}Transition`] = `${beforeVal ?? 'N/A'} -> ${afterVal ?? 'N/A'}`;
      }
    }

    return deltas;
  }

  /**
   * Helper: Calculate Risk Reduction Score from metric changes
   */
  private calculateRiskReductionScore(
    before: Record<string, any>,
    after: Record<string, any>,
    classification: OutcomeClassification,
  ): number {
    const scores: number[] = [];

    // Financial balance reduction (e.g. 15000 -> 5000 = 66.7% reduction)
    if (typeof before.outstandingBalance === 'number' && typeof after.outstandingBalance === 'number') {
      if (before.outstandingBalance > 0) {
        const reductionPct = ((before.outstandingBalance - after.outstandingBalance) / before.outstandingBalance) * 100;
        scores.push(Math.max(0, Math.min(100, reductionPct)));
      }
    }

    // Engagement score gain (e.g. 42 -> 68 = +26 points)
    if (typeof before.engagementScore === 'number' && typeof after.engagementScore === 'number') {
      const gain = after.engagementScore - before.engagementScore;
      scores.push(Math.max(0, Math.min(100, (gain / 40) * 100)));
    }

    // Attendance recovery (e.g. 72% -> 88% = +16 points)
    if (typeof before.attendanceRate === 'number' && typeof after.attendanceRate === 'number') {
      const gain = after.attendanceRate - before.attendanceRate;
      scores.push(Math.max(0, Math.min(100, (gain / 20) * 100)));
    }

    // Academic grade improvement (e.g. 52% -> 70% = +18 points)
    if (typeof before.gradeAverage === 'number' && typeof after.gradeAverage === 'number') {
      const gain = after.gradeAverage - before.gradeAverage;
      scores.push(Math.max(0, Math.min(100, (gain / 25) * 100)));
    }

    if (scores.length > 0) {
      const avg = scores.reduce((sum, s) => sum + s, 0) / scores.length;
      return Math.round(avg);
    }

    // Fallback baseline based on qualitative classification
    switch (classification) {
      case 'SUCCESS':
        return 90;
      case 'PARTIAL_SUCCESS':
        return 65;
      case 'NO_IMPACT':
        return 30;
      case 'FAILED':
        return 10;
      case 'ESCALATED':
        return 20;
      default:
        return 50;
    }
  }

  /**
   * Helper: Calculate Response Speed Score (0 - 100)
   */
  private calculateResponseSpeedScore(
    firstResponseMinutes: number,
    completionMinutes: number,
    slaHours: number,
  ): number {
    const slaMinutes = slaHours * 60;
    let score = 100;

    // First response penalty: ideal is < 60 mins
    if (firstResponseMinutes > 60) {
      const responseExcess = firstResponseMinutes - 60;
      score -= Math.min(30, (responseExcess / 120) * 30);
    }

    // SLA completion penalty: completion within SLA yields full marks
    if (completionMinutes > slaMinutes) {
      const overdueExcess = completionMinutes - slaMinutes;
      score -= Math.min(50, (overdueExcess / slaMinutes) * 50);
    }

    return Math.max(10, Math.min(100, Math.round(score)));
  }

  /**
   * Helper: Calculate Resolution Quality Score (0 - 100)
   */
  private calculateResolutionQualityScore(classification: OutcomeClassification): number {
    switch (classification) {
      case 'SUCCESS':
        return 100;
      case 'PARTIAL_SUCCESS':
        return 75;
      case 'NO_IMPACT':
        return 35;
      case 'FAILED':
        return 15;
      case 'ESCALATED':
        return 25;
      default:
        return 50;
    }
  }
}
