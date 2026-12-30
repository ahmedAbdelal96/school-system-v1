import {
  PARENT_TEMPLATES,
  parentTemplate,
  renderTemplate,
  templateParams,
  templatePreview,
} from './parent-templates';

describe('Arabic parent templates (WhatsApp-approval ready)', () => {
  it('covers absence, fee, result and announcement as UTILITY ar templates', () => {
    expect(PARENT_TEMPLATES.map((t) => t.kind)).toEqual([
      'absence-alert',
      'fee-reminder',
      'result-published',
      'announcement',
    ]);
    for (const template of PARENT_TEMPLATES) {
      expect(template.category).toBe('UTILITY');
      expect(template.language).toBe('ar');
      expect(template.whatsappName).toMatch(/^[a-z0-9_]+$/);
      // Every {{n}} placeholder has exactly one named variable, in order.
      const placeholders = [...template.bodyAr.matchAll(/\{\{(\d+)\}\}/g)].map((m) =>
        Number(m[1]),
      );
      expect(placeholders).toEqual(template.variables.map((_, i) => i + 1));
      expect(templatePreview(template)).not.toContain('{{');
    }
  });

  it('renders body and ordered params from the same values', () => {
    const template = parentTemplate('result-published');
    const values = {
      studentName: 'أحمد محمد',
      subjectName: 'الرياضيات',
      gradeType: 'اختبار شهري',
      schoolName: 'مدرسة النور',
      score: '18/20',
    };
    expect(renderTemplate(template, values)).toContain('أحمد محمد');
    expect(renderTemplate(template, values)).toContain('18/20');
    expect(templateParams(template, values)).toEqual([
      'أحمد محمد',
      'الرياضيات',
      'اختبار شهري',
      'مدرسة النور',
      '18/20',
    ]);
  });
});
