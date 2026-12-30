import { PolicyBandInput, PolicyComponentInput } from './assessment-calc';

/**
 * Starter policy templates (قوالب بداية قابلة للتعديل).
 *
 * These are editable starting data so a school does not begin from a
 * blank form — they are NOT official ministry distributions and the
 * product never claims they are. Egypt's أعمال سنة components and
 * Saudi weights change by year/stage; the school edits every number
 * after applying a template, and the saved policy is plain data.
 */
export interface PolicyTemplate {
  key: string;
  nameAr: string;
  passPercent: number;
  secondRoundMaxFailed: number;
  components: Array<Omit<PolicyComponentInput, 'id'>>;
  bands: PolicyBandInput[];
}

const standardBands: PolicyBandInput[] = [
  { labelAr: 'ممتاز', minPercent: 85, maxPercent: 100 },
  { labelAr: 'جيد جدًا', minPercent: 75, maxPercent: 85 },
  { labelAr: 'جيد', minPercent: 65, maxPercent: 75 },
  { labelAr: 'مقبول', minPercent: 50, maxPercent: 65 },
  { labelAr: 'راسب', minPercent: 0, maxPercent: 50 },
];

export const POLICY_TEMPLATES: PolicyTemplate[] = [
  {
    key: 'egypt-term',
    nameAr: 'مصر — ترم (أعمال سنة + امتحان) — قالب بداية قابل للتعديل',
    passPercent: 50,
    secondRoundMaxFailed: 2,
    components: [
      {
        name: 'Coursework',
        nameAr: 'أعمال السنة',
        maxScore: 40,
        weight: 1,
        displayOrder: 0,
        sourceType: 'manual',
      },
      {
        name: 'Term exam',
        nameAr: 'امتحان الترم',
        maxScore: 60,
        weight: 1,
        displayOrder: 1,
        sourceType: 'exam',
      },
    ],
    bands: standardBands,
  },
  {
    key: 'saudi-term',
    nameAr: 'السعودية — فصل دراسي (أعمال فصل + اختبار نهائي) — قالب بداية قابل للتعديل',
    passPercent: 50,
    secondRoundMaxFailed: 2,
    components: [
      {
        name: 'Classwork',
        nameAr: 'أعمال الفصل',
        maxScore: 40,
        weight: 1,
        displayOrder: 0,
        sourceType: 'manual',
      },
      {
        name: 'Final exam',
        nameAr: 'الاختبار النهائي',
        maxScore: 60,
        weight: 1,
        displayOrder: 1,
        sourceType: 'exam',
      },
    ],
    bands: standardBands,
  },
];
