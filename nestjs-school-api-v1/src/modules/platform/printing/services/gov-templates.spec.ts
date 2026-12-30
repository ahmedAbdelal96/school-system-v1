import { buildGovCsv, findMissing, govTemplate, mergeGovColumns } from './gov-templates';

describe('gov templates (قوالب التصدير الحكومي)', () => {
  it('exposes the four contract templates', () => {
    for (const key of ['noor-students', 'noor-grades', 'emis-students', 'emis-results']) {
      expect(govTemplate(key).key).toBe(key);
    }
    expect(() => govTemplate('official-approved')).toThrow();
  });

  it('defaults when nothing is saved', () => {
    const template = govTemplate('noor-students');
    const columns = mergeGovColumns(template, null);
    expect(columns).toEqual(template.defaultColumns);
    expect(columns).not.toBe(template.defaultColumns);
  });

  it('saved order/labels win, omitted defaults stay disabled at the end', () => {
    const template = govTemplate('emis-students');
    const columns = mergeGovColumns(template, [
      { key: 'nationalId', label: 'الرقم القومي', enabled: true },
      { key: 'studentName', label: 'الاسم', enabled: true },
    ]);
    expect(columns[0]).toEqual({ key: 'nationalId', label: 'الرقم القومي', enabled: true });
    expect(columns[1].key).toBe('studentName');
    expect(columns).toHaveLength(template.defaultColumns.length);
    expect(columns.slice(2).every((column) => !column.enabled)).toBe(true);
  });

  it('fails closed on unknown, duplicated, or all-disabled columns', () => {
    const template = govTemplate('noor-students');
    expect(() =>
      mergeGovColumns(template, [{ key: 'secret', label: 'x', enabled: true }]),
    ).toThrow();
    expect(() =>
      mergeGovColumns(template, [
        { key: 'studentName', label: 'أ', enabled: true },
        { key: 'studentName', label: 'ب', enabled: true },
      ]),
    ).toThrow();
    expect(() =>
      mergeGovColumns(template, [{ key: 'studentName', label: 'أ', enabled: false }]),
    ).toThrow();
  });

  it('reports missing identity/birthDate/class with Arabic fix hints', () => {
    const columns = mergeGovColumns(govTemplate('noor-students'), null);
    const missing = findMissing(columns, [
      {
        studentName: 'طالب ناقص',
        nationalId: '',
        birthDate: '',
        gender: 'ذكر',
        gradeLevel: 'الصف الخامس',
        className: '',
        academicYear: '2026/2027',
        studentCode: 'S1',
      },
      {
        studentName: 'طالب كامل',
        nationalId: '123',
        birthDate: '2015-01-01',
        gender: 'أنثى',
        gradeLevel: 'الصف الخامس',
        className: 'أ',
        academicYear: '2026/2027',
        studentCode: 'S2',
      },
    ]);
    expect(missing.map((item) => item.field)).toEqual(['nationalId', 'birthDate', 'className']);
    expect(missing.every((item) => item.studentName === 'طالب ناقص')).toBe(true);
    expect(missing.every((item) => item.fixHintAr.length > 0)).toBe(true);
  });

  it('disabled columns are not reported missing', () => {
    const columns = mergeGovColumns(govTemplate('noor-students'), [
      { key: 'studentName', label: 'اسم الطالب', enabled: true },
    ]);
    expect(findMissing(columns, [{ studentName: 'طالب', nationalId: '' }])).toEqual([]);
  });

  it('CSV carries UTF-8 BOM, Arabic headers, quoting and formula guard', () => {
    const columns = mergeGovColumns(govTemplate('noor-students'), [
      { key: 'studentName', label: 'اسم الطالب', enabled: true },
      { key: 'nationalId', label: 'الرقم القومي', enabled: true },
    ]);
    const csv = buildGovCsv(columns, [
      { studentName: 'أحمد, محمد', nationalId: '=1+1' },
      { studentName: 'سارة "نور"', nationalId: '29901011234567' },
    ]);
    expect(csv.subarray(0, 3)).toEqual(Buffer.from([0xef, 0xbb, 0xbf]));
    const text = csv.toString('utf8');
    expect(text).toContain('اسم الطالب,الرقم القومي\r\n');
    expect(text).toContain('"أحمد, محمد",\'=1+1');
    expect(text).toContain('"سارة ""نور""",29901011234567');
  });
});
