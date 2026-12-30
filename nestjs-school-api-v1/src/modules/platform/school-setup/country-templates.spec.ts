import {
  COUNTRY_TEMPLATES,
  countryTemplate,
  splitYearIntoTerms,
  stageTypeForNameAr,
} from './country-templates';
import { validatePolicyInput } from '../../academics/assessment/services/assessment-calc';

describe('country-templates (قوالب بلد)', () => {
  it('offers EG, SA and GULF starter templates with full structure', () => {
    expect(COUNTRY_TEMPLATES.map((t) => t.code)).toEqual(['EG', 'SA', 'GULF']);
    for (const template of COUNTRY_TEMPLATES) {
      expect(template.stages.length).toBeGreaterThanOrEqual(4);
      expect(template.stages.flatMap((s) => s.grades).length).toBeGreaterThanOrEqual(14);
      expect(template.subjects.length).toBeGreaterThanOrEqual(8);
      expect(template.dayStructure.workdays).toHaveLength(5);
      expect(template.dayStructure.periods).toBeGreaterThan(0);
      expect(template.feeTypes.length).toBeGreaterThan(0);
      // Honest labelling: editable starter data, no official claim.
      expect(template.noteAr).toContain('ليس اعتمادًا رسميًا');
    }
    expect(countryTemplate('EG')?.currency).toBe('EGP');
    expect(countryTemplate('EG')?.termsPerYear).toBe(2);
    expect(countryTemplate('SA')?.currency).toBe('SAR');
    expect(countryTemplate('SA')?.termsPerYear).toBe(3);
    expect(countryTemplate('XX')).toBeNull();
  });

  it('assessment starter data passes the real policy validator', () => {
    for (const template of COUNTRY_TEMPLATES) {
      const errors = validatePolicyInput({
        passPercent: template.assessment.passMark,
        secondRoundMaxFailed: template.assessment.secondRoundMaxFailed,
        components: template.assessment.components,
        bands: template.assessment.bands,
      });
      expect(errors).toEqual([]);
    }
  });

  it('grade names are unique inside each template (idempotent apply by name)', () => {
    for (const template of COUNTRY_TEMPLATES) {
      const grades = template.stages.flatMap((s) => s.grades);
      expect(new Set(grades).size).toBe(grades.length);
      expect(new Set(template.subjects).size).toBe(template.subjects.length);
    }
  });

  it('maps Arabic stage names to the stage enum', () => {
    expect(stageTypeForNameAr('رياض الأطفال')).toBe('Kindergarten');
    expect(stageTypeForNameAr('الابتدائية')).toBe('Primary');
    expect(stageTypeForNameAr('الإعدادية')).toBe('MiddleSchool');
    expect(stageTypeForNameAr('المتوسطة')).toBe('MiddleSchool');
    expect(stageTypeForNameAr('الثانوية')).toBe('HighSchool');
    expect(stageTypeForNameAr('مرحلة خاصة')).toBe('Other');
  });

  it('splits a year into contiguous terms covering the whole range', () => {
    const terms = splitYearIntoTerms(
      new Date('2026-09-01T00:00:00Z'),
      new Date('2027-06-30T00:00:00Z'),
      3,
      'الفصل الدراسي',
    );
    expect(terms).toHaveLength(3);
    expect(terms[0].nameAr).toBe('الفصل الدراسي الأول');
    expect(terms[0].startDate.toISOString().slice(0, 10)).toBe('2026-09-01');
    expect(terms[2].endDate.toISOString().slice(0, 10)).toBe('2027-06-30');
    for (let i = 1; i < terms.length; i++) {
      const gapDays = (terms[i].startDate.getTime() - terms[i - 1].endDate.getTime()) / 86_400_000;
      expect(gapDays).toBe(1);
    }
  });
});
