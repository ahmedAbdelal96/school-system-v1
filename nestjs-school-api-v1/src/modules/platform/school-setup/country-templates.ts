/**
 * Country starter templates (قوالب بلد) — editable starting data so a
 * new school does not begin from a blank setup form.
 *
 * These are NOT official ministry structures and the product never
 * claims they are: stage/grade names, subjects, day structure,
 * assessment components/bands and fee types are plain data the school
 * edits before and after applying. Nothing here bakes a country rule
 * into code — applying a template only creates ordinary school rows
 * (year, terms, grade levels, classes, subjects, curriculum, day
 * structure, assessment policies, fee structures).
 */

export type CountryTemplateCode = 'EG' | 'SA' | 'GULF';

export interface CountryTemplateStage {
  nameAr: string;
  grades: string[];
}

export interface CountryTemplate {
  code: CountryTemplateCode;
  nameAr: string;
  /** ISO currency code; empty for the generic Gulf template (school picks). */
  currency: string;
  termsPerYear: number;
  stages: CountryTemplateStage[];
  subjects: string[];
  dayStructure: {
    /** English day names, matching TimetableDayStructures.workingDays. */
    workdays: string[];
    periods: number;
    periodMinutes: number;
    /** Break is inserted after this period number (1-based). */
    breakAfter: number;
    breakMinutes: number;
    dayStartTime: string;
  };
  assessment: {
    components: Array<{
      name: string;
      nameAr: string;
      maxScore: number;
      weight: number;
      sourceType: 'manual' | 'exam' | 'homework';
    }>;
    bands: Array<{ labelAr: string; minPercent: number; maxPercent: number }>;
    passMark: number;
    secondRoundMaxFailed: number;
  };
  feeTypes: Array<{ nameAr: string }>;
  noteAr: string;
}

const STANDARD_BANDS = [
  { labelAr: 'ممتاز', minPercent: 85, maxPercent: 100 },
  { labelAr: 'جيد جدًا', minPercent: 75, maxPercent: 85 },
  { labelAr: 'جيد', minPercent: 65, maxPercent: 75 },
  { labelAr: 'مقبول', minPercent: 50, maxPercent: 65 },
  { labelAr: 'راسب', minPercent: 0, maxPercent: 50 },
];

const NOTE_AR =
  'قالب بداية قابل للتعديل بالكامل قبل التطبيق وبعده — ليس اعتمادًا رسميًا من أي جهة، عدّله ليناسب مدرستك';

export const COUNTRY_TEMPLATES: CountryTemplate[] = [
  {
    code: 'EG',
    nameAr: 'مصر',
    currency: 'EGP',
    termsPerYear: 2,
    stages: [
      { nameAr: 'رياض الأطفال', grades: ['المستوى الأول', 'المستوى الثاني'] },
      {
        nameAr: 'الابتدائية',
        grades: [
          'الصف الأول الابتدائي',
          'الصف الثاني الابتدائي',
          'الصف الثالث الابتدائي',
          'الصف الرابع الابتدائي',
          'الصف الخامس الابتدائي',
          'الصف السادس الابتدائي',
        ],
      },
      {
        nameAr: 'الإعدادية',
        grades: ['الصف الأول الإعدادي', 'الصف الثاني الإعدادي', 'الصف الثالث الإعدادي'],
      },
      {
        nameAr: 'الثانوية',
        grades: ['الصف الأول الثانوي', 'الصف الثاني الثانوي', 'الصف الثالث الثانوي'],
      },
    ],
    subjects: [
      'اللغة العربية',
      'الرياضيات',
      'اللغة الإنجليزية',
      'العلوم',
      'الدراسات الاجتماعية',
      'التربية الدينية',
      'الحاسب الآلي',
      'التربية الرياضية',
      'التربية الفنية',
    ],
    dayStructure: {
      workdays: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday'],
      periods: 7,
      periodMinutes: 45,
      breakAfter: 3,
      breakMinutes: 20,
      dayStartTime: '07:30',
    },
    assessment: {
      components: [
        {
          name: 'Coursework',
          nameAr: 'أعمال السنة',
          maxScore: 40,
          weight: 1,
          sourceType: 'manual',
        },
        { name: 'Term exam', nameAr: 'امتحان الترم', maxScore: 60, weight: 1, sourceType: 'exam' },
      ],
      bands: STANDARD_BANDS,
      passMark: 50,
      secondRoundMaxFailed: 2,
    },
    feeTypes: [
      { nameAr: 'المصروفات الدراسية' },
      { nameAr: 'الكتب' },
      { nameAr: 'الزي المدرسي' },
      { nameAr: 'النقل' },
      { nameAr: 'الأنشطة' },
    ],
    noteAr: NOTE_AR,
  },
  {
    code: 'SA',
    nameAr: 'السعودية',
    currency: 'SAR',
    termsPerYear: 3,
    stages: [
      { nameAr: 'رياض الأطفال', grades: ['المستوى الأول', 'المستوى الثاني', 'المستوى الثالث'] },
      {
        nameAr: 'الابتدائية',
        grades: [
          'الصف الأول الابتدائي',
          'الصف الثاني الابتدائي',
          'الصف الثالث الابتدائي',
          'الصف الرابع الابتدائي',
          'الصف الخامس الابتدائي',
          'الصف السادس الابتدائي',
        ],
      },
      {
        nameAr: 'المتوسطة',
        grades: ['الصف الأول المتوسط', 'الصف الثاني المتوسط', 'الصف الثالث المتوسط'],
      },
      {
        nameAr: 'الثانوية',
        grades: ['الصف الأول الثانوي', 'الصف الثاني الثانوي', 'الصف الثالث الثانوي'],
      },
    ],
    subjects: [
      'لغتي',
      'الرياضيات',
      'العلوم',
      'اللغة الإنجليزية',
      'الدراسات الاجتماعية',
      'التربية الإسلامية',
      'المهارات الرقمية',
      'التربية البدنية',
      'التربية الفنية',
    ],
    dayStructure: {
      workdays: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday'],
      periods: 7,
      periodMinutes: 45,
      breakAfter: 3,
      breakMinutes: 20,
      dayStartTime: '07:30',
    },
    assessment: {
      components: [
        { name: 'Classwork', nameAr: 'أعمال الفصل', maxScore: 40, weight: 1, sourceType: 'manual' },
        {
          name: 'Final exam',
          nameAr: 'الاختبار النهائي',
          maxScore: 60,
          weight: 1,
          sourceType: 'exam',
        },
      ],
      bands: STANDARD_BANDS,
      passMark: 50,
      secondRoundMaxFailed: 2,
    },
    feeTypes: [
      { nameAr: 'الرسوم الدراسية' },
      { nameAr: 'الكتب' },
      { nameAr: 'الزي المدرسي' },
      { nameAr: 'النقل' },
      { nameAr: 'الأنشطة' },
    ],
    noteAr: NOTE_AR,
  },
  {
    code: 'GULF',
    nameAr: 'الخليج (عام)',
    currency: '',
    termsPerYear: 2,
    stages: [
      { nameAr: 'رياض الأطفال', grades: ['المستوى الأول', 'المستوى الثاني'] },
      {
        nameAr: 'الابتدائية',
        grades: [
          'الصف الأول الابتدائي',
          'الصف الثاني الابتدائي',
          'الصف الثالث الابتدائي',
          'الصف الرابع الابتدائي',
          'الصف الخامس الابتدائي',
          'الصف السادس الابتدائي',
        ],
      },
      {
        nameAr: 'المتوسطة',
        grades: ['الصف الأول المتوسط', 'الصف الثاني المتوسط', 'الصف الثالث المتوسط'],
      },
      {
        nameAr: 'الثانوية',
        grades: ['الصف الأول الثانوي', 'الصف الثاني الثانوي', 'الصف الثالث الثانوي'],
      },
    ],
    subjects: [
      'اللغة العربية',
      'الرياضيات',
      'العلوم',
      'اللغة الإنجليزية',
      'الدراسات الاجتماعية',
      'التربية الإسلامية',
      'الحاسب الآلي',
      'التربية البدنية',
      'التربية الفنية',
    ],
    dayStructure: {
      workdays: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday'],
      periods: 7,
      periodMinutes: 45,
      breakAfter: 3,
      breakMinutes: 20,
      dayStartTime: '07:30',
    },
    assessment: {
      components: [
        { name: 'Classwork', nameAr: 'أعمال الفصل', maxScore: 40, weight: 1, sourceType: 'manual' },
        {
          name: 'Final exam',
          nameAr: 'الاختبار النهائي',
          maxScore: 60,
          weight: 1,
          sourceType: 'exam',
        },
      ],
      bands: STANDARD_BANDS,
      passMark: 50,
      secondRoundMaxFailed: 2,
    },
    feeTypes: [
      { nameAr: 'الرسوم الدراسية' },
      { nameAr: 'الكتب' },
      { nameAr: 'الزي المدرسي' },
      { nameAr: 'النقل' },
      { nameAr: 'الأنشطة' },
    ],
    noteAr: NOTE_AR,
  },
];

export function countryTemplate(code: string): CountryTemplate | null {
  return COUNTRY_TEMPLATES.find((template) => template.code === code) ?? null;
}

/**
 * Map an Arabic stage name onto the GradeLevels.stage enum. Unknown
 * stage names stay 'Other' — the school can rename stages freely.
 */
export function stageTypeForNameAr(
  stageNameAr: string,
): 'Kindergarten' | 'Primary' | 'MiddleSchool' | 'HighSchool' | 'Other' {
  const name = stageNameAr.trim();
  if (name.includes('رياض')) return 'Kindergarten';
  if (name.includes('ابتدائ')) return 'Primary';
  if (name.includes('إعداد') || name.includes('متوسط')) return 'MiddleSchool';
  if (name.includes('ثانو')) return 'HighSchool';
  return 'Other';
}

/**
 * Split a school year into `termsPerYear` contiguous terms with Arabic
 * names. Term boundaries divide the inclusive day range as evenly as
 * possible; the school edits exact dates afterwards.
 */
export function splitYearIntoTerms(
  startDate: Date,
  endDate: Date,
  termsPerYear: number,
  termWordAr: string,
): Array<{ name: string; nameAr: string; startDate: Date; endDate: Date }> {
  const ordinalsAr = ['الأول', 'الثاني', 'الثالث', 'الرابع'];
  const totalDays = Math.floor((endDate.getTime() - startDate.getTime()) / 86_400_000) + 1;
  const terms: Array<{ name: string; nameAr: string; startDate: Date; endDate: Date }> = [];
  let cursor = new Date(startDate);
  for (let i = 0; i < termsPerYear; i++) {
    const remainingTerms = termsPerYear - i;
    const remainingDays = Math.floor((endDate.getTime() - cursor.getTime()) / 86_400_000) + 1;
    const termDays =
      i === termsPerYear - 1 ? remainingDays : Math.max(1, Math.floor(totalDays / termsPerYear));
    void remainingTerms;
    const termEnd = new Date(cursor.getTime() + (termDays - 1) * 86_400_000);
    terms.push({
      name: `Term ${i + 1}`,
      nameAr: `${termWordAr} ${ordinalsAr[i] ?? i + 1}`,
      startDate: new Date(cursor),
      endDate: i === termsPerYear - 1 ? new Date(endDate) : termEnd,
    });
    cursor = new Date(termEnd.getTime() + 86_400_000);
  }
  return terms;
}

/** Term word per template: ترم (EG) vs فصل دراسي (SA/GULF). */
export function termWordAr(code: CountryTemplateCode): string {
  return code === 'EG' ? 'الترم' : 'الفصل الدراسي';
}
