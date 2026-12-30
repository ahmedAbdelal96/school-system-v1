import {
  normalizePhone,
  parseSheetDate,
  validateRows,
} from './import-validation';

describe('import-validation', () => {
  it('accepts a valid Arabic-template student row and normalizes digits', () => {
    const [row] = validateRows('students', [
      {
        'اسم الطالب': 'أحمد محمد علي',
        'الرقم القومي': '٣٠١٠١٠١١٢٣٤٥٦٧',
        'تاريخ الميلاد': '2015-03-04',
        النوع: 'ذكر',
        'الصف الدراسي': 'الصف الأول الابتدائي',
        الفصل: '1/أ',
        'اسم ولي الأمر': 'محمد علي',
        'هاتف ولي الأمر': '0100 123 4567',
      },
    ]);
    expect(row.errors).toEqual([]);
    expect(row.data.nationalId).toBe('30101011234567');
    expect(row.data.parentPhone).toBe('01001234567');
    expect(row.data.gender).toBe('male');
    expect(row.rowNumber).toBe(2);
  });

  it('reports Arabic errors per row for missing parent and bad phone/date', () => {
    const rows = validateRows('students', [
      { 'اسم الطالب': 'سارة خالد', 'هاتف ولي الأمر': '123', 'تاريخ الميلاد': 'غدًا' },
    ]);
    expect(rows[0].errors.join(' ')).toContain('اسم ولي الأمر مطلوب');
    expect(rows[0].errors.join(' ')).toContain('هاتف ولي الأمر غير صحيح');
    expect(rows[0].errors.join(' ')).toContain('تاريخ الميلاد غير مفهوم');
  });

  it('flags duplicates inside the file with the first row number', () => {
    const base = {
      'اسم الطالب': 'طالب',
      'الرقم القومي': '30101011234567',
      'اسم ولي الأمر': 'ولي أمر',
      'هاتف ولي الأمر': '01001234567',
    };
    const rows = validateRows('students', [
      { ...base, 'اسم الطالب': 'طالب أول' },
      { ...base, 'اسم الطالب': 'طالب ثانٍ' },
    ]);
    expect(rows[0].errors).toEqual([]);
    expect(rows[1].errors.join(' ')).toContain('مكرر داخل الملف نفسه (ظهر أول مرة في صف 2)');
  });

  it('requires class to come with its grade level', () => {
    const [row] = validateRows('students', [
      {
        'اسم الطالب': 'طالب كامل',
        الفصل: '1/أ',
        'اسم ولي الأمر': 'ولي أمر',
        'هاتف ولي الأمر': '01001234567',
      },
    ]);
    expect(row.errors.join(' ')).toContain('اكتب الصف الدراسي مع الفصل');
  });

  it('validates teachers need a contact channel and dedupes by phone', () => {
    const rows = validateRows('teachers', [
      { 'اسم المعلم': 'معلم بلا تواصل' },
      { 'اسم المعلم': 'معلم أول', الهاتف: '01001112222' },
      { 'اسم المعلم': 'معلم مكرر', الهاتف: '0100 111 2222' },
    ]);
    expect(rows[0].errors.join(' ')).toContain('البريد الإلكتروني أو رقم الهاتف');
    expect(rows[1].errors).toEqual([]);
    expect(rows[2].errors.join(' ')).toContain('مكرر داخل الملف');
  });

  it('validates opening balances amount and student key', () => {
    const rows = validateRows('opening-balances', [
      { 'كود الطالب': 'STU-1', 'المبلغ المستحق': '1,500.50' },
      { 'المبلغ المستحق': -5 },
      { 'كود الطالب': 'STU-1', 'المبلغ المستحق': 100 },
    ]);
    expect(rows[0].errors).toEqual([]);
    expect(rows[0].data.amount).toBe(1500.5);
    expect(rows[1].errors.length).toBeGreaterThanOrEqual(2);
    expect(rows[2].errors.join(' ')).toContain('مكرر داخل الملف');
  });

  it('parses Excel serial dates and dd/mm/yyyy', () => {
    expect(parseSheetDate(45658)?.toISOString().slice(0, 10)).toBe('2025-01-01');
    expect(parseSheetDate('04/03/2015')?.toISOString().slice(0, 10)).toBe('2015-03-04');
    expect(parseSheetDate('not-a-date')).toBeUndefined();
    expect(normalizePhone('٠١٠٠١٢٣٤٥٦٧')).toBe('01001234567');
  });
});
