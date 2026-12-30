import { BadRequestException } from '@nestjs/common';

/**
 * Government export templates (قوالب تصدير حكومي): editable starting
 * points shaped like the files schools commonly re-type into official
 * portals (Noor / EMIS style). They are school-configured data, never
 * an official accreditation claim: column keys, labels and order are
 * adjusted per school, and the school stays responsible for matching
 * whatever its authority currently requires.
 */
export type GovTemplateKey = 'noor-students' | 'noor-grades' | 'emis-students' | 'emis-results';

export interface GovColumn {
  key: string;
  label: string;
  enabled: boolean;
}

export interface GovTemplate {
  key: GovTemplateKey;
  nameAr: string;
  descriptionAr: string;
  kind: 'students' | 'grades' | 'results';
  defaultColumns: GovColumn[];
}

const col = (key: string, label: string, enabled = true): GovColumn => ({
  key,
  label,
  enabled,
});

export const GOV_TEMPLATES: GovTemplate[] = [
  {
    key: 'noor-students',
    nameAr: 'بيانات الطلاب (بأسلوب نور)',
    descriptionAr:
      'قالب بداية لبيانات الطلاب الأساسية، عدّل الأعمدة والعناوين حسب ما تطلبه جهتك حاليًا',
    kind: 'students',
    defaultColumns: [
      col('studentName', 'اسم الطالب'),
      col('nationalId', 'رقم الهوية / الرقم القومي'),
      col('birthDate', 'تاريخ الميلاد'),
      col('gender', 'النوع'),
      col('gradeLevel', 'الصف'),
      col('className', 'الفصل'),
      col('academicYear', 'السنة الدراسية'),
      col('studentCode', 'كود الطالب'),
      col('nationality', 'الجنسية', false),
      col('admissionNumber', 'رقم القيد', false),
    ],
  },
  {
    key: 'noor-grades',
    nameAr: 'درجات الطلاب (بأسلوب نور)',
    descriptionAr: 'درجة منشورة لكل مادة، عدّل الأعمدة والعناوين حسب ما تطلبه جهتك حاليًا',
    kind: 'grades',
    defaultColumns: [
      col('studentName', 'اسم الطالب'),
      col('nationalId', 'رقم الهوية / الرقم القومي'),
      col('gradeLevel', 'الصف'),
      col('className', 'الفصل'),
      col('academicYear', 'السنة الدراسية'),
      col('term', 'الترم'),
      col('subject', 'المادة'),
      col('score', 'الدرجة'),
      col('maxScore', 'الدرجة العظمى'),
      col('percent', 'النسبة %', false),
      col('gradeLabel', 'التقدير', false),
    ],
  },
  {
    key: 'emis-students',
    nameAr: 'بيانات الطلاب (بأسلوب EMIS)',
    descriptionAr:
      'قالب بداية لبيانات الطلاب الأساسية، عدّل الأعمدة والعناوين حسب ما تطلبه جهتك حاليًا',
    kind: 'students',
    defaultColumns: [
      col('studentCode', 'كود الطالب'),
      col('studentName', 'اسم الطالب'),
      col('nationalId', 'الرقم القومي / رقم الهوية'),
      col('birthDate', 'تاريخ الميلاد'),
      col('gender', 'النوع'),
      col('nationality', 'الجنسية'),
      col('gradeLevel', 'الصف'),
      col('className', 'الفصل'),
      col('academicYear', 'السنة الدراسية'),
      col('status', 'حالة الطالب', false),
    ],
  },
  {
    key: 'emis-results',
    nameAr: 'نتائج الطلاب (بأسلوب EMIS)',
    descriptionAr:
      'نتيجة لقطة الشهادة المنشورة لكل طالب، عدّل الأعمدة والعناوين حسب ما تطلبه جهتك حاليًا',
    kind: 'results',
    defaultColumns: [
      col('studentName', 'اسم الطالب'),
      col('nationalId', 'الرقم القومي / رقم الهوية'),
      col('birthDate', 'تاريخ الميلاد', false),
      col('gradeLevel', 'الصف'),
      col('className', 'الفصل'),
      col('academicYear', 'السنة الدراسية'),
      col('term', 'الترم'),
      col('total', 'المجموع'),
      col('maxTotal', 'المجموع الكلي'),
      col('percent', 'النسبة %'),
      col('band', 'التقدير'),
      col('resultStatus', 'حالة النتيجة'),
    ],
  },
];

export function govTemplate(key: string): GovTemplate {
  const template = GOV_TEMPLATES.find((item) => item.key === key);
  if (!template) {
    throw new BadRequestException('قالب التصدير غير معروف — اختر قالبًا من القائمة المعروضة');
  }
  return template;
}

/**
 * Merge a saved/submitted column list onto the template defaults:
 * submitted order and labels win, unknown or duplicated keys are
 * refused (fail closed, never silently dropped), and default columns
 * the school omitted stay available but disabled at the end.
 */
export function mergeGovColumns(template: GovTemplate, saved: unknown): GovColumn[] {
  if (saved === null || saved === undefined) {
    return template.defaultColumns.map((column) => ({ ...column }));
  }
  if (!Array.isArray(saved)) {
    throw new BadRequestException('ضبط الأعمدة المحفوظ غير صالح — أعد ضبط الأعمدة');
  }
  const defaults = new Map(template.defaultColumns.map((c) => [c.key, c]));
  const seen = new Set<string>();
  const merged: GovColumn[] = [];
  for (const entry of saved as Array<Partial<GovColumn>>) {
    const key = typeof entry?.key === 'string' ? entry.key.trim() : '';
    if (!defaults.has(key)) {
      throw new BadRequestException(
        `عمود غير معروف في هذا القالب: ${key || '(فارغ)'} — أعد ضبط الأعمدة من القائمة المعروضة`,
      );
    }
    if (seen.has(key)) {
      throw new BadRequestException(`العمود «${defaults.get(key)!.label}» مكرر — اتركه مرة واحدة`);
    }
    seen.add(key);
    const label =
      typeof entry.label === 'string' && entry.label.trim()
        ? entry.label.trim()
        : defaults.get(key)!.label;
    if (label.length > 100) {
      throw new BadRequestException('عنوان العمود طويل جدًا — اختصره إلى 100 حرف أو أقل');
    }
    merged.push({ key, label, enabled: entry.enabled === true });
  }
  for (const column of template.defaultColumns) {
    if (!seen.has(column.key)) {
      merged.push({ ...column, enabled: false });
    }
  }
  if (!merged.some((column) => column.enabled)) {
    throw new BadRequestException('فعّل عمودًا واحدًا على الأقل قبل الحفظ أو التصدير');
  }
  return merged;
}

/** Columns whose empty value is a real data gap worth reporting. */
const REQUIRED_KEYS = new Set([
  'studentName',
  'nationalId',
  'birthDate',
  'gender',
  'nationality',
  'gradeLevel',
  'className',
  'academicYear',
  'term',
  'subject',
  'score',
  'total',
  'percent',
  'resultStatus',
]);

const FIX_HINTS: Record<string, string> = {
  studentName: 'أكمل اسم الطالب من ملف الطالب',
  nationalId: 'أدخل الرقم القومي / رقم الهوية من ملف الطالب',
  birthDate: 'أدخل تاريخ ميلاد الطالب من ملف الطالب',
  gender: 'حدد نوع الطالب من ملف الطالب',
  nationality: 'أدخل جنسية الطالب من ملف الطالب',
  gradeLevel: 'أسند الطالب إلى صف من شاشة التسكين',
  className: 'أسند الطالب إلى فصل من شاشة التسكين',
  academicYear: 'أسند الطالب إلى سنة دراسية من شاشة التسكين',
  term: 'اختر الترم أو أكمل ربط الدرجة/النتيجة بالترم',
  subject: 'أكمل ربط الدرجة بالمادة',
  score: 'ارصد الدرجة أو سجّل الطالب غائبًا، ثم انشرها',
  total: 'انشر شهادة الطالب أولًا حتى يظهر مجموعه',
  percent: 'انشر شهادة الطالب أولًا حتى تظهر نسبته',
  resultStatus: 'انشر شهادة الطالب أولًا حتى تظهر حالة نتيجته',
};

export interface GovMissing {
  studentName: string;
  field: string;
  fieldLabelAr: string;
  fixHintAr: string;
}

export type GovRow = Record<string, string>;

/**
 * Missing-data check (فحص النقص): an enabled required column with an
 * empty value is reported per student with an Arabic fix hint, so an
 * export is never silently incomplete.
 */
export function findMissing(columns: GovColumn[], rows: GovRow[]): GovMissing[] {
  const enabled = columns.filter((column) => column.enabled && REQUIRED_KEYS.has(column.key));
  const missing: GovMissing[] = [];
  for (const row of rows) {
    for (const column of enabled) {
      if (!String(row[column.key] ?? '').trim()) {
        missing.push({
          studentName: row.studentName || '(طالب بلا اسم)',
          field: column.key,
          fieldLabelAr: column.label,
          fixHintAr: FIX_HINTS[column.key] ?? 'أكمل هذا البيان من ملف الطالب',
        });
      }
    }
  }
  return missing;
}

function csvCell(value: string): string {
  let text = String(value ?? '');
  // Spreadsheet formula injection guard: a leading =, +, -, @ or tab/CR
  // would be executed as a formula when the file opens in Excel.
  if (/^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }
  if (/[",\r\n]/.test(text)) {
    text = `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

/**
 * CSV with a UTF-8 BOM so Arabic opens correctly in Excel, CRLF line
 * endings, and only the enabled columns in their configured order.
 */
export function buildGovCsv(columns: GovColumn[], rows: GovRow[]): Buffer {
  const enabled = columns.filter((column) => column.enabled);
  const lines = [
    enabled.map((column) => csvCell(column.label)).join(','),
    ...rows.map((row) => enabled.map((column) => csvCell(row[column.key] ?? '')).join(',')),
  ];
  return Buffer.from(`\uFEFF${lines.join('\r\n')}\r\n`, 'utf8');
}
