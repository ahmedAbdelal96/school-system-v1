/**
 * Pure validation/normalization for spreadsheet imports.
 *
 * The dashboard parses .xlsx/.csv with the already-bundled `xlsx` package and
 * sends rows as JSON; every rule that decides whether a row may be saved lives
 * here (and is re-checked server-side on commit) so a crafted request cannot
 * bypass the preview. Error messages are Arabic and name the exact problem.
 */

export type ImportType = 'students' | 'teachers' | 'opening-balances';
export type DuplicateStrategy = 'skip' | 'fail';

export interface RowIssue {
  rowNumber: number;
  status: 'valid' | 'invalid' | 'duplicate';
  errors: string[];
  summary: string;
}

export type NormalizedRow = Record<string, string | number | undefined>;

/** Arabic template headers (what the dashboard generates) + English aliases. */
const HEADER_ALIASES: Record<string, string> = {
  'اسم الطالب': 'fullName',
  'اسم المعلم': 'fullName',
  'الاسم الكامل': 'fullName',
  الاسم: 'fullName',
  fullname: 'fullName',
  name: 'fullName',
  'الاسم بالعربي': 'nameAr',
  namear: 'nameAr',
  'الرقم القومي': 'nationalId',
  'رقم الهوية': 'nationalId',
  nationalid: 'nationalId',
  'رقم القيد': 'admissionNumber',
  admissionnumber: 'admissionNumber',
  'تاريخ الميلاد': 'birthDate',
  birthdate: 'birthDate',
  النوع: 'gender',
  الجنس: 'gender',
  gender: 'gender',
  'هاتف الطالب': 'phone',
  'هاتف المعلم': 'phone',
  الهاتف: 'phone',
  phone: 'phone',
  'البريد الإلكتروني': 'email',
  البريد: 'email',
  email: 'email',
  'الصف الدراسي': 'gradeLevel',
  الصف: 'gradeLevel',
  gradelevel: 'gradeLevel',
  الفصل: 'className',
  classname: 'className',
  'اسم ولي الأمر': 'parentName',
  parentname: 'parentName',
  'هاتف ولي الأمر': 'parentPhone',
  parentphone: 'parentPhone',
  'بريد ولي الأمر': 'parentEmail',
  parentemail: 'parentEmail',
  'صلة القرابة': 'relationship',
  relationship: 'relationship',
  العنوان: 'address',
  address: 'address',
  الجنسية: 'nationality',
  nationality: 'nationality',
  'كود الطالب أو الرقم القومي أو رقم القيد': 'studentKey',
  'كود الطالب': 'studentKey',
  studentkey: 'studentKey',
  'المبلغ المستحق': 'amount',
  المبلغ: 'amount',
  amount: 'amount',
  'تاريخ الاستحقاق': 'dueDate',
  duedate: 'dueDate',
  البيان: 'title',
  title: 'title',
};

export function normalizeDigits(value: string): string {
  return value
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));
}

export function normalizePhone(raw: unknown): string | undefined {
  if (raw === null || raw === undefined || raw === '') return undefined;
  const cleaned = normalizeDigits(String(raw)).replace(/[\s\-()]/g, '');
  return cleaned || undefined;
}

export function isValidPhone(phone: string): boolean {
  return /^\+?\d{7,15}$/.test(phone);
}

export function normalizeEmail(raw: unknown): string | undefined {
  if (raw === null || raw === undefined) return undefined;
  const email = String(raw).trim().toLowerCase();
  return email || undefined;
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

/** Accepts Date, Excel serial number, or yyyy-mm-dd / dd/mm/yyyy strings. */
export function parseSheetDate(raw: unknown): Date | undefined {
  if (raw === null || raw === undefined || raw === '') return undefined;
  if (raw instanceof Date) return isNaN(raw.getTime()) ? undefined : raw;
  if (typeof raw === 'number' && raw > 20000 && raw < 80000) {
    // Excel serial date (days since 1899-12-30).
    return new Date(Math.round((raw - 25569) * 86400 * 1000));
  }
  const text = normalizeDigits(String(raw).trim());
  const iso = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (iso) {
    const d = new Date(Date.UTC(+iso[1], +iso[2] - 1, +iso[3]));
    return isNaN(d.getTime()) ? undefined : d;
  }
  const dmy = text.match(/^(\d{1,2})[/.](\d{1,2})[/.](\d{4})$/);
  if (dmy) {
    const d = new Date(Date.UTC(+dmy[3], +dmy[2] - 1, +dmy[1]));
    return isNaN(d.getTime()) ? undefined : d;
  }
  return undefined;
}

export function normalizeGender(raw: unknown): string | undefined {
  if (raw === null || raw === undefined || raw === '') return undefined;
  const text = String(raw).trim().toLowerCase();
  if (['ذكر', 'male', 'm', 'ولد'].includes(text)) return 'male';
  if (['أنثى', 'انثى', 'female', 'f', 'بنت'].includes(text)) return 'female';
  return undefined;
}

/** Map raw sheet headers (Arabic template or English) to canonical fields. */
export function normalizeRow(raw: Record<string, unknown>): NormalizedRow {
  const out: NormalizedRow = {};
  for (const [header, value] of Object.entries(raw ?? {})) {
    const field = HEADER_ALIASES[header.trim()] ?? HEADER_ALIASES[header.trim().toLowerCase()];
    if (!field || value === null || value === undefined || value === '') continue;
    out[field] = typeof value === 'number' ? value : String(value).trim();
  }
  return out;
}

function text(row: NormalizedRow, field: string): string | undefined {
  const v = row[field];
  if (v === undefined || v === '') return undefined;
  return String(v).trim() || undefined;
}

export interface ValidatedRow {
  rowNumber: number;
  data: NormalizedRow;
  errors: string[];
  summary: string;
  /** Keys used for duplicate detection inside the file and against the DB. */
  duplicateKeys: string[];
}

export function validateRows(type: ImportType, rawRows: Record<string, unknown>[]): ValidatedRow[] {
  const seen = new Map<string, number>();
  return rawRows.map((raw, index) => {
    const rowNumber = index + 2; // header is spreadsheet row 1
    const data = normalizeRow(raw);
    const errors: string[] = [];
    const duplicateKeys: string[] = [];

    if (type === 'students' || type === 'teachers') {
      const fullName = text(data, 'fullName');
      if (!fullName || fullName.length < 3) {
        errors.push(type === 'students' ? 'اسم الطالب مطلوب (3 أحرف على الأقل)' : 'اسم المعلم مطلوب (3 أحرف على الأقل)');
      }
      const email = normalizeEmail(data.email);
      if (email && !isValidEmail(email)) errors.push(`البريد الإلكتروني غير صحيح: ${email}`);
      if (email) duplicateKeys.push(`email:${email}`);
      data.email = email;
      const phone = normalizePhone(data.phone);
      if (phone && !isValidPhone(phone)) errors.push(`رقم الهاتف غير صحيح: ${phone}`);
      data.phone = phone;
    }

    if (type === 'students') {
      const parentName = text(data, 'parentName');
      if (!parentName || parentName.length < 3) errors.push('اسم ولي الأمر مطلوب');
      const parentPhone = normalizePhone(data.parentPhone);
      if (!parentPhone) errors.push('هاتف ولي الأمر مطلوب');
      else if (!isValidPhone(parentPhone)) errors.push(`هاتف ولي الأمر غير صحيح: ${parentPhone}`);
      data.parentPhone = parentPhone;
      const parentEmail = normalizeEmail(data.parentEmail);
      if (parentEmail && !isValidEmail(parentEmail)) {
        errors.push(`بريد ولي الأمر غير صحيح: ${parentEmail}`);
      }
      data.parentEmail = parentEmail;

      const nationalId = text(data, 'nationalId');
      if (nationalId) {
        const digits = normalizeDigits(nationalId).replace(/\s/g, '');
        if (!/^\d{10,20}$/.test(digits)) errors.push('الرقم القومي يجب أن يكون أرقامًا فقط (10 إلى 20 رقمًا)');
        else {
          data.nationalId = digits;
          duplicateKeys.push(`nationalId:${digits}`);
        }
      }
      const admissionNumber = text(data, 'admissionNumber');
      if (admissionNumber) duplicateKeys.push(`admissionNumber:${admissionNumber}`);

      if (data.birthDate !== undefined) {
        const birth = parseSheetDate(data.birthDate);
        if (!birth) errors.push('تاريخ الميلاد غير مفهوم — استخدم صيغة سنة-شهر-يوم مثل 2015-03-04');
        else if (birth.getTime() > Date.now()) errors.push('تاريخ الميلاد في المستقبل');
        else if (Date.now() - birth.getTime() > 30 * 365.25 * 86400 * 1000) {
          errors.push('تاريخ الميلاد قديم جدًا لطالب — راجع السنة');
        } else data.birthDate = birth.toISOString().slice(0, 10);
      }
      if (data.gender !== undefined) {
        const gender = normalizeGender(data.gender);
        if (!gender) errors.push('النوع يجب أن يكون: ذكر أو أنثى');
        else data.gender = gender;
      }
      if (text(data, 'className') && !text(data, 'gradeLevel')) {
        errors.push('اكتب الصف الدراسي مع الفصل حتى نعرف مكان الطالب');
      }
    }

    if (type === 'teachers') {
      if (!data.email && !data.phone) errors.push('اكتب البريد الإلكتروني أو رقم الهاتف على الأقل');
      if (data.phone) duplicateKeys.push(`phone:${data.phone}`);
    }

    if (type === 'opening-balances') {
      const studentKey = text(data, 'studentKey');
      if (!studentKey) errors.push('كود الطالب أو الرقم القومي أو رقم القيد مطلوب');
      else {
        data.studentKey = normalizeDigits(studentKey);
        duplicateKeys.push(`studentKey:${data.studentKey}`);
      }
      const amountRaw = data.amount;
      const amount =
        typeof amountRaw === 'number'
          ? amountRaw
          : Number(normalizeDigits(String(amountRaw ?? '')).replace(/[,\s]/g, ''));
      if (!Number.isFinite(amount) || amount <= 0) errors.push('المبلغ المستحق يجب أن يكون رقمًا أكبر من صفر');
      else if (amount > 10_000_000) errors.push('المبلغ كبير جدًا — راجع الرقم');
      else data.amount = Math.round(amount * 100) / 100;
      if (data.dueDate !== undefined) {
        const due = parseSheetDate(data.dueDate);
        if (!due) errors.push('تاريخ الاستحقاق غير مفهوم — استخدم صيغة سنة-شهر-يوم');
        else data.dueDate = due.toISOString().slice(0, 10);
      }
    }

    // Duplicates inside the same file: flag every later occurrence.
    for (const key of duplicateKeys) {
      const firstRow = seen.get(key);
      if (firstRow !== undefined) {
        errors.push(`مكرر داخل الملف نفسه (ظهر أول مرة في صف ${firstRow})`);
      } else {
        seen.set(key, rowNumber);
      }
    }

    const summary =
      type === 'opening-balances'
        ? `${text(data, 'studentKey') ?? '—'} — ${data.amount ?? '؟'}`
        : (text(data, 'fullName') ?? '—');
    return { rowNumber, data, errors, summary, duplicateKeys };
  });
}

export const MAX_IMPORT_ROWS = 2000;
