/**
 * Arabic parent-message templates, ready for WhatsApp Business approval.
 *
 * Each template is a Meta utility template: a stable snake_case name,
 * category UTILITY, language ar, and a body whose {{n}} placeholders map to
 * named variables in order. The same body renders the SMS/email text, so a
 * school approves one wording per event. Proactive WhatsApp messages need
 * the template approved in the school's Meta account before Meta will
 * deliver them; until then delivery honestly reports its real state.
 */
export type ParentTemplateKind =
  | 'absence-alert'
  | 'fee-reminder'
  | 'result-published'
  | 'announcement';

export interface ParentTemplate {
  kind: ParentTemplateKind;
  /** Meta template name to create/approve in the school's WhatsApp account. */
  whatsappName: string;
  category: 'UTILITY';
  language: 'ar';
  titleAr: string;
  /** Body with {{1}}..{{n}} placeholders, in variable order. */
  bodyAr: string;
  variables: { key: string; labelAr: string; exampleAr: string }[];
}

export const PARENT_TEMPLATES: ParentTemplate[] = [
  {
    kind: 'absence-alert',
    whatsappName: 'school_absence_alert_ar',
    category: 'UTILITY',
    language: 'ar',
    titleAr: 'تنبيه غياب',
    bodyAr:
      'السلام عليكم، نود إعلامكم بغياب الطالب/ة {{1}} عن {{2}} اليوم {{3}}. إذا كان الغياب بعذر، فضلًا تواصلوا مع إدارة المدرسة.',
    variables: [
      { key: 'studentName', labelAr: 'اسم الطالب', exampleAr: 'أحمد محمد' },
      { key: 'schoolName', labelAr: 'اسم المدرسة', exampleAr: 'مدرسة النور' },
      { key: 'date', labelAr: 'تاريخ الغياب', exampleAr: '2026-12-30' },
    ],
  },
  {
    kind: 'fee-reminder',
    whatsappName: 'school_fee_reminder_ar',
    category: 'UTILITY',
    language: 'ar',
    titleAr: 'تذكير قسط مستحق',
    bodyAr:
      'السلام عليكم، تذكير من {{1}} بالمبلغ المتبقي {{2}} {{3}} للطالب/ة {{4}} (فاتورة {{5}}) واستحقاقه بتاريخ {{6}}. يمكنكم السداد إلكترونيًا من حساب ولي الأمر أو لدى إدارة المدرسة. شكرًا لتعاونكم.',
    variables: [
      { key: 'schoolName', labelAr: 'اسم المدرسة', exampleAr: 'مدرسة النور' },
      { key: 'amount', labelAr: 'المبلغ المتبقي', exampleAr: '1500.00' },
      { key: 'currency', labelAr: 'العملة', exampleAr: 'جنيه' },
      { key: 'studentName', labelAr: 'اسم الطالب', exampleAr: 'أحمد محمد' },
      { key: 'invoiceNumber', labelAr: 'رقم الفاتورة', exampleAr: 'INV-1042' },
      { key: 'dueDate', labelAr: 'تاريخ الاستحقاق', exampleAr: '2027-01-05' },
    ],
  },
  {
    kind: 'result-published',
    whatsappName: 'school_result_published_ar',
    category: 'UTILITY',
    language: 'ar',
    titleAr: 'نتيجة منشورة',
    bodyAr:
      'السلام عليكم، تم نشر نتيجة الطالب/ة {{1}} في مادة {{2}} ({{3}}) من {{4}}: {{5}}. يمكنكم الاطلاع على التفاصيل من حساب ولي الأمر.',
    variables: [
      { key: 'studentName', labelAr: 'اسم الطالب', exampleAr: 'أحمد محمد' },
      { key: 'subjectName', labelAr: 'المادة', exampleAr: 'الرياضيات' },
      { key: 'gradeType', labelAr: 'نوع التقييم', exampleAr: 'اختبار شهري' },
      { key: 'schoolName', labelAr: 'اسم المدرسة', exampleAr: 'مدرسة النور' },
      { key: 'score', labelAr: 'الدرجة', exampleAr: '18/20' },
    ],
  },
  {
    kind: 'announcement',
    whatsappName: 'school_announcement_ar',
    category: 'UTILITY',
    language: 'ar',
    titleAr: 'إعلان من المدرسة',
    bodyAr: 'السلام عليكم، إعلان من {{1}}: {{2}}',
    variables: [
      { key: 'schoolName', labelAr: 'اسم المدرسة', exampleAr: 'مدرسة النور' },
      { key: 'announcementText', labelAr: 'نص الإعلان', exampleAr: 'إجازة رسمية يوم الخميس القادم' },
    ],
  },
];

export const parentTemplate = (kind: ParentTemplateKind): ParentTemplate =>
  PARENT_TEMPLATES.find((t) => t.kind === kind)!;

/** Ordered template parameters for the WhatsApp template payload. */
export const templateParams = (
  template: ParentTemplate,
  values: Record<string, string>,
): string[] => template.variables.map((v) => values[v.key] ?? '');

/** Rendered plain text for SMS/email and for the admin preview. */
export const renderTemplate = (
  template: ParentTemplate,
  values: Record<string, string>,
): string =>
  template.variables.reduce(
    (body, variable, index) =>
      body.split(`{{${index + 1}}}`).join(values[variable.key] ?? ''),
    template.bodyAr,
  );

/** Preview with the documented examples, exactly as Meta approval sees it. */
export const templatePreview = (template: ParentTemplate): string =>
  renderTemplate(
    template,
    Object.fromEntries(template.variables.map((v) => [v.key, v.exampleAr])),
  );
