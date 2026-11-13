import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const arDir = path.resolve(__dirname, '../messages/ar');

function updateJson(filename, updater) {
  const filePath = path.join(arDir, filename);
  const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  updater(data);
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2) + '\n', 'utf8');
  console.log('Updated ' + filename);
}

// 1. academicOperationsReports.json
fs.writeFileSync(path.join(arDir, 'academicOperationsReports.json'), JSON.stringify({
  "title": "تقارير العمليات الأكاديمية",
  "description": "رؤية جاهزية المدرسة لتغطية الجداول الدراسية، واكتمال التوزيعات، والفجوات التشغيلية.",
  "actions": {
    "applyFilters": "تطبيق الفلاتر",
    "resetFilters": "إعادة تعيين",
    "previous": "السابق",
    "next": "التالي"
  },
  "filters": {
    "title": "فلاتر النظرة العامة",
    "description": "استخدم فلاتر النطاق الأكاديمي والنافذة الزمنية لتقييم الجاهزية التشغيلية.",
    "dateFrom": "من تاريخ",
    "dateTo": "إلى تاريخ",
    "academicYear": "العام الدراسي",
    "allAcademicYears": "جميع الأعوام الدراسية",
    "term": "الفصل الدراسي",
    "allTerms": "جميع الفصول الدراسية",
    "gradeLevel": "المرحلة الدراسية",
    "allGradeLevels": "جميع المراحل الدراسية",
    "class": "الفصل",
    "allClasses": "جميع الفصول",
    "subject": "المادة الدراسية",
    "allSubjects": "جميع المواد",
    "teacher": "المعلم",
    "allTeachers": "جميع المعلمين",
    "status": "حالة الجدول",
    "allStatuses": "جميع الحالات",
    "timeGrain": "المستوى الزمني",
    "sortBy": "ترتيب الفجوات"
  },
  "statuses": {
    "active": "نشط",
    "draft": "مسودة",
    "inactive": "غير نشط"
  },
  "timeGrain": {
    "day": "يومي",
    "week": "أسبوعي",
    "month": "شهري"
  },
  "sort": {
    "severity": "مستوى الخطورة",
    "gapType": "نوع الفجوة",
    "entityName": "العنصر",
    "gradeLevelName": "المرحلة الدراسية"
  },
  "kpis": {
    "totalClasses": "إجمالي الفصول",
    "timetableCoverageRate": "تغطية الجداول الدراسية",
    "classSubjectCompletenessRate": "اكتمال ربط فصول المواد",
    "readinessScore": "درجة الجاهزية التشغيلية"
  },
  "summary": {
    "title": "ملخص الجاهزية",
    "description": "مؤشرات الجاهزية التشغيلية للإعداد الأكاديمي.",
    "classesWithoutTimetable": "فصول بدون جدول دراسي",
    "classesWithoutSubjectMap": "فصول بدون توزيع مواد",
    "subjectsWithoutTeacherAllocation": "مواد بدون تعيين معلمين",
    "totalOperationalGaps": "إجمالي الفجوات التشغيلية"
  },
  "trend": {
    "title": "اتجاه الإعداد الأكاديمي",
    "description": "حركة إنشاء الحصص الجدولية وتعيينات التوزيع الأكاديمي.",
    "timetableSlotsCreated": "حصص الجدول المنشأة: {count}",
    "classSubjectLinksCreated": "روابط الفصل والمادة: {count}",
    "teacherSubjectLinksCreated": "روابط المعلم والمادة: {count}"
  },
  "breakdown": {
    "title": "التوزيع التشغيلي",
    "description": "لقطات الجاهزية حسب الفصل والمادة الدراسية.",
    "byClass": "حسب الفصل",
    "bySubject": "حسب المادة"
  },
  "table": {
    "title": "قائمة الفجوات التشغيلية",
    "description": "قائمة مقسمة لصفحات بالفجوات التشغيلية غير المحلولة لاتخاذ إجراء.",
    "gapType": "نوع الفجوة",
    "severity": "مستوى الخطورة",
    "entity": "العنصر",
    "gradeLevel": "المرحلة الدراسية",
    "message": "ملاحظة تشغيلية",
    "pagination": "صفحة {page} من {totalPages} ({total} سجل)"
  },
  "severity": {
    "warning": "تحذير",
    "critical": "حرج"
  },
  "gapTypes": {
    "CLASS_WITHOUT_SUBJECTS": "فصل بدون مواد دراسية",
    "CLASS_WITHOUT_TIMETABLE": "فصل بدون جدول دراسي",
    "SUBJECT_WITHOUT_TEACHER_ALLOCATION": "مادة بدون تعيين معلم"
  },
  "states": {
    "errorTitle": "تعذر تحميل تقرير العمليات الأكاديمية",
    "errorMessage": "يرجى مراجعة الفلاتر المحددة وإعادة المحاولة.",
    "loadingTrend": "جاري تحميل الاتجاه التشغيلي...",
    "loadingBreakdown": "جاري تحميل التوزيع التشغيلي...",
    "loadingDetails": "جاري تحميل سجلات الفجوات التشغيلية...",
    "noTrendData": "لا توجد بيانات اتجاهات للفلاتر المحددة.",
    "noBreakdownData": "لا توجد بيانات توزيع تشغيلي للفلاتر المحددة.",
    "emptyDetails": "لا توجد فجوات تشغيلية للفلاتر المحددة."
  }
}, null, 2) + '\n', 'utf8');
console.log('academicOperationsReports.json written');

// 2. securityComplianceReports.json
fs.writeFileSync(path.join(arDir, 'securityComplianceReports.json'), JSON.stringify({
  "title": "تقارير الأمان والامتثال",
  "description": "نظرة عامة على مستوى المدرسة للأمان والامتثال: محاولات تسجيل الدخول الفاشلة، المستخدمون المحظورون، والوصول المشبوه، وسجلات التدقيق.",
  "actions": {
    "applyFilters": "تطبيق الفلاتر",
    "resetFilters": "إعادة تعيين",
    "previous": "السابق",
    "next": "التالي"
  },
  "filters": {
    "title": "فلاتر النظرة العامة",
    "description": "تخصيص النطاق الزمني وخيارات الترتيب قبل تحميل رؤى الأمان والامتثال.",
    "dateFrom": "من تاريخ",
    "dateTo": "إلى تاريخ",
    "timeGrain": "المستوى الزمني",
    "sortBy": "ترتيب حسب",
    "sortOrder": "نوع الترتيب"
  },
  "timeGrain": {
    "day": "يومي",
    "week": "أسبوعي",
    "month": "شهري"
  },
  "sort": {
    "createdAt": "تاريخ الإنشاء",
    "severity": "مستوى الخطورة",
    "category": "الفئة",
    "itemType": "نوع العنصر",
    "asc": "تصاعدي",
    "desc": "تنازلي"
  },
  "kpis": {
    "failedLoginCount": "محاولات تسجيل الدخول الفاشلة",
    "lockedUsersCount": "المستخدمون المحظورون",
    "suspiciousIpCount": "عناوين IP المشبوهة",
    "criticalAuditCount": "أحداث التدقيق الحرجة"
  },
  "summary": {
    "title": "ملخص العمليات الأمنية",
    "description": "لقطة لحالة حماية الحسابات ومؤشرات الأنشطة المشبوهة.",
    "failedLoginUniqueUsers": "الحسابات الفريدة في محاولات الدخول الفاشلة",
    "failedLoginUniqueIps": "عناوين IP الفريدة لمحاولات الدخول الفاشلة",
    "auditActivityCount": "إجمالي أنشطة التدقيق",
    "criticalAuditCount": "أنشطة التدقيق الحرجة"
  },
  "trend": {
    "title": "الاتجاه الأمني",
    "description": "اتجاه محاولات الدخول الفاشلة، والحسابات المحظورة، والأحداث المشبوهة، وحجم التدقيق.",
    "failedLogins": "تسجيلات الدخول الفاشلة: {count}",
    "lockedUsers": "المستخدمون المحظورون: {count}",
    "suspiciousEvents": "الأحداث المشبوهة: {count}",
    "auditActivities": "أنشطة التدقيق: {count}"
  },
  "breakdown": {
    "title": "توزيع الامتثال",
    "description": "توزيع أنشطة التدقيق حسب الإجراء، والكيان، ومستوى الخطورة.",
    "byAction": "حسب الإجراء",
    "byEntity": "حسب الكيان",
    "bySeverity": "حسب الخطورة"
  },
  "table": {
    "title": "التفاصيل الأمنية القابلة للإجراء",
    "description": "قائمة مقسمة لصفحات بمحاولات الدخول الفاشلة، وحالات الحظر، وعناوين IP المشبوهة، وأحداث التدقيق عالية الخطورة.",
    "itemType": "نوع العنصر",
    "level": "المستوى",
    "actor": "المنفذ",
    "category": "الفئة",
    "sourceIp": "عنوان IP المصدر",
    "reason": "السبب",
    "pagination": "صفحة {page} من {totalPages} ({total} سجل)",
    "titleColumn": "العنوان"
  },
  "itemTypes": {
    "failed_login": "تسجيل دخول فاشل",
    "locked_user": "مستخدم محظور",
    "suspicious_ip": "عنوان IP مشبوه",
    "audit_activity": "نشاط تدقيق"
  },
  "levels": {
    "info": "معلومات",
    "warning": "تحذير",
    "critical": "حرج"
  },
  "states": {
    "errorTitle": "تعذر تحميل تقرير الأمان والامتثال",
    "errorMessage": "يرجى مراجعة الفلاتر المحددة وإعادة المحاولة.",
    "loadingTrend": "جاري تحميل الاتجاه الأمني...",
    "loadingBreakdown": "جاري تحميل توزيع الامتثال...",
    "loadingDetails": "جاري تحميل سجلات التفاصيل...",
    "noTrendData": "لا توجد بيانات اتجاهات للفلاتر المحددة.",
    "noBreakdownData": "لا توجد بيانات توزيع للفلاتر المحددة.",
    "emptyDetails": "لا توجد سجلات أمنية قابلة للإجراء للفلاتر المحددة."
  },
  "phase2": {
    "actionQueueTitle": "قائمة فرز التنبيهات الأمنية",
    "actionQueueDescription": "قائمة أولويات لإجراءات متابعة الأمان والامتثال.",
    "loadingActionQueue": "جاري تحميل قائمة الفرز...",
    "emptyActionQueue": "لا توجد عناصر فرز للفلاتر المحددة.",
    "actorInvestigationTitle": "التحقيق في أنشطة المنفذ",
    "actorInvestigationDescription": "التحقيق في الأحداث الأمنية المتكررة حسب المنفذ.",
    "loadingActorInvestigations": "جاري تحميل تحقيقات المنفذين...",
    "emptyActorInvestigations": "لا توجد تحقيقات للمنفذين.",
    "ipInvestigationTitle": "التحقيق في عناوين IP",
    "ipInvestigationDescription": "التحقيق في الأحداث الأمنية المتكررة حسب عنوان IP المصدر.",
    "loadingIpInvestigations": "جاري تحميل تحقيقات عناوين IP...",
    "emptyIpInvestigations": "لا توجد تحقيقات لعناوين IP.",
    "policyRecurrenceTitle": "تكرار انتهاكات السياسات",
    "loadingPolicyRecurrence": "جاري تحميل قائمة التكرار...",
    "emptyPolicyRecurrence": "لا توجد انتهاكات متكررة للسياسات.",
    "suspiciousActorsTitle": "متابعة المنفذين المشبوهين",
    "loadingSuspiciousActors": "جاري تحميل المنفذين المشبوهين...",
    "emptySuspiciousActors": "لا يوجد منفذون مشبوهون.",
    "suspiciousIpsTitle": "متابعة عناوين IP المشبوهة",
    "loadingSuspiciousIps": "جاري تحميل عناوين IP المشبوهة...",
    "emptySuspiciousIps": "لا توجد عناوين IP مشبوهة.",
    "detailTitle": "عرض التفاصيل التشغيلية",
    "loadingDetail": "جاري تحميل التفاصيل التشغيلية...",
    "emptyDetail": "لا توجد سجلات تفصيلية للمنفذ أو عنوان IP المحدد.",
    "actor": "المنفذ",
    "sourceIp": "عنوان IP المصدر",
    "failedLogins": "تسجيلات الدخول الفاشلة",
    "lockedEvents": "أحداث الحظر",
    "suspiciousEvents": "الأحداث المشبوهة",
    "auditEvents": "أحداث التدقيق",
    "highestLevel": "أعلى مستوى"
  }
}, null, 2) + '\n', 'utf8');
console.log('securityComplianceReports.json written');

// 3. transportReports.json
fs.writeFileSync(path.join(arDir, 'transportReports.json'), JSON.stringify({
  "title": "تقارير النقل المدرسي",
  "description": "نظرة عامة على مستوى المدرسة لعمليات النقل: استيعاب المسارات، والتعيينات، والالتزام بالمواعيد، والمشكلات النشطة.",
  "actions": {
    "applyFilters": "تطبيق الفلاتر",
    "resetFilters": "إعادة تعيين",
    "previous": "السابق",
    "next": "التالي"
  },
  "filters": {
    "title": "فلاتر النظرة العامة",
    "description": "تخصيص النطاق الزمني وأبعاد النقل قبل تحميل بيانات التقرير.",
    "dateFrom": "من تاريخ",
    "dateTo": "إلى تاريخ",
    "route": "المسار",
    "allRoutes": "جميع المسارات",
    "bus": "الحافلة",
    "allBuses": "جميع الحافلات",
    "status": "الحالة",
    "allStatuses": "جميع الحالات",
    "timeGrain": "المستوى الزمني",
    "sortBy": "ترتيب المشكلات"
  },
  "status": {
    "active": "نشط",
    "inactive": "غير نشط",
    "maintenance": "صيانة"
  },
  "timeGrain": {
    "day": "يومي",
    "week": "أسبوعي",
    "month": "شهري"
  },
  "sort": {
    "severity": "مستوى الخطورة",
    "issueType": "نوع المشكلة",
    "entityName": "العنصر",
    "metricValue": "قيمة المقياس"
  },
  "kpis": {
    "totalRoutes": "إجمالي المسارات",
    "assignmentCoverageRate": "نسبة تغطية التعيينات",
    "capacityUtilizationRate": "نسبة استيعاب الحافلات",
    "punctualityRate": "الالتزام بالمواعيد"
  },
  "summary": {
    "title": "ملخص العمليات",
    "description": "مؤشرات الجاهزية التشغيلية لعمليات النقل المدرسي.",
    "routesWithoutBus": "مسارات بدون حافلة",
    "studentsWithoutTransport": "طلاب بدون خدمة نقل",
    "lateCheckIns": "تسجيلات صعود متأخرة",
    "unresolvedOperationalIssues": "المشكلات التشغيلية المفتوحة"
  },
  "trend": {
    "title": "اتجاه الالتزام بالمواعيد",
    "description": "الاتجاه اليومي والأسبوعي والشهري لتسجيلات الحضور والالتزام بالمواعيد.",
    "checkIns": "تسجيلات الصعود: {count}",
    "onTimeCheckIns": "في الموعد: {count}",
    "lateCheckIns": "متأخر: {count}",
    "punctualityRate": "نسبة الالتزام: {value}"
  },
  "breakdown": {
    "title": "توزيع المسارات والحافلات",
    "description": "الصحة التشغيلية حسب المسار والحافلة.",
    "byRoute": "حسب المسار",
    "byBus": "حسب الحافلة"
  },
  "table": {
    "title": "قائمة المشكلات القابلة للإجراء",
    "description": "قائمة مقسمة لصفحات بالمشكلات التشغيلية للنقل التي تتطلب اتخاذ إجراء.",
    "issueType": "نوع المشكلة",
    "severity": "مستوى الخطورة",
    "entity": "العنصر",
    "metric": "المقياس",
    "message": "ملاحظة تشغيلية",
    "pagination": "صفحة {page} من {totalPages} ({total} سجل)"
  },
  "phase2": {
    "actionQueue": {
      "title": "قائمة إجراءات مشرف / مسؤول النقل",
      "description": "العناصر التشغيلية ذات الأولوية في النقل التي تتطلب تدخلاً فورياً."
    },
    "reliability": {
      "title": "متابعة موثوقية المسارات",
      "description": "موثوقية التزام المسارات بالمواعيد ومراقبة حالات التأخير المتكررة.",
      "checkIns": "تسجيلات الصعود: {count}",
      "lateRate": "نسبة التأخير: {value}"
    },
    "capacity": {
      "title": "ضغط الاستيعاب والسعة",
      "description": "المسارات القريبة من حدود السعة الاستيعابية للحافلة أو التي تجاوزتها."
    },
    "missing": {
      "title": "متابعة التعيينات المفقودة",
      "description": "الطلاب غير المعينين وفجوات التعيين في خدمات النقل."
    },
    "incidents": {
      "title": "تفاصيل حالات التأخير والحوادث",
      "description": "سجلات حوادث التأخير التشغيلية حسب المسار.",
      "lateRate": "نسبة التأخير: {value}",
      "checkIns": "تسجيلات الصعود: {count}"
    },
    "detail": {
      "title": "عرض التفاصيل التشغيلية",
      "description": "تفاصيل تشغيلية مخصصة للمسار مع سجلات المشكلات المرتبطة.",
      "selectRoute": "اختر مساراً من قائمة الموثوقية لعرض التفاصيل.",
      "utilization": "نسبة الاستيعاب: {value}",
      "punctuality": "الالتزام بالمواعيد: {value}"
    },
    "states": {
      "loadingActionQueue": "جاري تحميل قائمة الإجراءات...",
      "loadingReliability": "جاري تحميل موثوقية المسار...",
      "loadingCapacity": "جاري تحميل ضغط السعة...",
      "loadingMissing": "جاري تحميل التعيينات المفقودة...",
      "loadingIncidents": "جاري تحميل حالات التأخير...",
      "loadingDetail": "جاري تحميل التفاصيل التشغيلية...",
      "emptyActionQueue": "لا توجد عناصر في قائمة الإجراءات.",
      "emptyReliability": "لا توجد سجلات لموثوقية المسارات.",
      "emptyCapacity": "لا توجد مسارات بها ضغط سعة استيعابية.",
      "emptyMissing": "لا توجد سجلات تعيينات مفقودة.",
      "emptyIncidents": "لا توجد سجلات تأخير.",
      "emptyDetail": "لا توجد تفاصيل للمسار المحدد."
    }
  },
  "severity": {
    "warning": "تحذير",
    "critical": "حرج"
  },
  "issueTypes": {
    "ROUTE_WITHOUT_BUS": "مسار بدون حافلة",
    "BUS_WITHOUT_DRIVER": "حافلة بدون سائق",
    "ROUTE_OVER_CAPACITY": "تجاوز السعة الاستيعابية للمسار",
    "HIGH_LATE_RATE": "نسبة تأخير مرتفعة",
    "UNASSIGNED_STUDENTS": "طلاب غير مسكنين على مسارات"
  },
  "states": {
    "errorTitle": "تعذر تحميل تقرير النظرة العامة للنقل",
    "errorMessage": "يرجى مراجعة الفلاتر المحددة وإعادة المحاولة.",
    "loadingTrend": "جاري تحميل اتجاه النقل...",
    "loadingBreakdown": "جاري تحميل توزيع المسارات والحافلات...",
    "loadingDetails": "جاري تحميل سجلات المشكلات...",
    "noTrendData": "لا توجد بيانات اتجاهات للفلاتر المحددة.",
    "noBreakdownData": "لا توجد بيانات توزيع للفلاتر المحددة.",
    "emptyDetails": "لا توجد مشكلات تشغيلية في النقل للفلاتر المحددة."
  }
}, null, 2) + '\n', 'utf8');
console.log('transportReports.json written');

// 4. financeReports.json
fs.writeFileSync(path.join(arDir, 'financeReports.json'), JSON.stringify({
  "title": "تقارير النظرة العامة المالية",
  "description": "رؤية شاملة على مستوى المدرسة للفواتير، والتحصيلات، ومتابعة المتأخرات.",
  "kpis": {
    "totalInvoiced": "إجمالي الفواتير",
    "totalCollected": "إجمالي المتحصلات (الصافي)",
    "outstandingBalance": "الرصيد المتبقي",
    "collectionRate": "نسبة التحصيل",
    "overdueRate": "نسبة المتأخرات"
  },
  "filters": {
    "title": "الفلاتر",
    "description": "تخصيص تقرير النظرة العامة المالية بنطاق وتواريخ محددة.",
    "dateFrom": "من تاريخ",
    "dateTo": "إلى تاريخ",
    "academicYear": "العام الدراسي",
    "allAcademicYears": "جميع الأعوام الدراسية",
    "gradeLevel": "المرحلة الدراسية",
    "allGradeLevels": "جميع المراحل الدراسية",
    "class": "الفصل",
    "allClasses": "جميع الفصول",
    "feeType": "نوع الرسوم",
    "feeTypePlaceholder": "مثال: الرسوم الدراسية",
    "severity": "مستوى الخطورة",
    "allSeverities": "جميع المستويات",
    "ageBucket": "فئة عمر الدين",
    "allAgeBuckets": "جميع فئات الأعمار",
    "timeGrain": "المستوى الزمني",
    "sortOrder": "ترتيب العرض"
  },
  "severity": {
    "low": "منخفض",
    "medium": "متوسط",
    "high": "مرتفع",
    "critical": "حرج"
  },
  "timeGrain": {
    "day": "يومي",
    "week": "أسبوعي",
    "month": "شهري"
  },
  "sort": {
    "asc": "تصاعدي",
    "desc": "تنازلي"
  },
  "actions": {
    "applyFilters": "تطبيق الفلاتر",
    "resetFilters": "إعادة تعيين",
    "previous": "السابق",
    "next": "التالي"
  },
  "trend": {
    "title": "اتجاه التحصيلات",
    "description": "حركة إجمالي التحصيلات، والاستردادات، وصافي التحصيل خلال الفترة المحددة.",
    "grossCollections": "الإجمالي: {value}",
    "reversals": "الاستردادات: {value}",
    "netCollections": "الصافي: {value}"
  },
  "breakdown": {
    "title": "توزيع طرق الدفع",
    "description": "توزيع المتحصلات حسب وسيلة الدفع المستخدمة.",
    "count": "{count} عمليات دفع",
    "grossAmount": "الإجمالي: {value}",
    "netAmount": "الصافي: {value}"
  },
  "aging": {
    "title": "فئات أعمار الديون المستحقة",
    "description": "المستحقات الحالية والمتأخرة مقسمة حسب الفترات الزمنية.",
    "invoiceCount": "{count} فواتير",
    "balanceAmount": "الرصيد: {value}",
    "bucket": {
      "current": "حالي (غير متأخر)",
      "days1To30": "1-30 يوم",
      "days31To60": "31-60 يوم",
      "days61To90": "61-90 يوم",
      "days90Plus": "+90 يوم"
    }
  },
  "agingTrend": {
    "title": "اتجاه أعمار الديون",
    "description": "تطور توزيع أعمار الديون المستحقة عبر الزمن.",
    "current": "حالي: {value}",
    "days1To30": "1-30: {value}",
    "days31To60": "31-60: {value}",
    "days61To90": "61-90: {value}",
    "days90Plus": "+90: {value}"
  },
  "lifecycle": {
    "title": "دورة حياة الفواتير",
    "description": "اتجاه حركة الفواتير المفتوحة، والمدفوعة جزئياً، والمسددة، والمتأخرة.",
    "open": "مفتوحة: {count}",
    "partial": "مدفوعة جزئياً: {count}",
    "paid": "مسددة: {count}",
    "overdue": "متأخرة: {count}"
  },
  "impact": {
    "title": "ملخص الأثر المالي",
    "description": "تأثير عمليات الإلغاء، والتسويات، والإعفاءات على إجمالي التحصيلات.",
    "totalReversals": "إجمالي الاستردادات",
    "totalCreditAdjustments": "إجمالي تسويات الخصم (دائن)",
    "totalDebitAdjustments": "إجمالي تسويات الإضافة (مدين)",
    "totalWaivers": "إجمالي الإعفاءات",
    "netImpact": "صافي الأثر المالي"
  },
  "followUp": {
    "title": "قائمة متابعة المتأخرات",
    "description": "قائمة قابلة للإجراء مرتبة حسب درجة الخطورة وفئة عمر الدين.",
    "invoiceNumber": "رقم الفاتورة",
    "student": "الطالب",
    "ageBucket": "فئة العمر",
    "severity": "مستوى الخطورة",
    "daysOverdue": "أيام التأخير",
    "balance": "الرصيد المتبقي",
    "pagination": "صفحة {page} من {totalPages} ({total} سجل)"
  },
  "operations": {
    "title": "أداء عمليات التحصيل",
    "description": "نظرة تشغيلية من إغلاقات اليومية وحركة عمليات الدفع.",
    "closedDays": "الأيام المغلقة",
    "totalPaymentsCount": "عدد عمليات الدفع",
    "totalNetMovement": "صافي الحركة",
    "dayCloseRows": "سجلات إغلاق اليومية",
    "methodPerformance": "أداء طرق الدفع",
    "cashierPerformance": "أداء أمناء الصندوق",
    "countLabel": "العدد: {count}",
    "netMovementLabel": "الصافي: {value}"
  },
  "overdue": {
    "title": "ملخص الفواتير المتأخرة",
    "description": "أعلى الأرصدة المتأخرة للمتابعة المالية الفورية.",
    "invoiceNumber": "رقم الفاتورة",
    "student": "الطالب",
    "dueDate": "تاريخ الاستحقاق",
    "daysOverdue": "أيام التأخير",
    "balance": "الرصيد",
    "pagination": "صفحة {page} من {totalPages} ({total} سجل)"
  },
  "states": {
    "errorTitle": "تعذر تحميل التقارير المالية",
    "errorMessage": "يرجى إعادة المحاولة. إذا استمرت المشكلة، يرجى التواصل مع مسؤول النظام.",
    "loadingTrend": "جاري تحميل اتجاه التحصيل...",
    "loadingBreakdown": "جاري تحميل توزيع طرق الدفع...",
    "loadingOverdue": "جاري تحميل ملخص المتأخرات...",
    "loadingAging": "جاري تحميل فئات أعمار الديون...",
    "loadingAgingTrend": "جاري تحميل اتجاه أعمار الديون...",
    "loadingLifecycle": "جاري تحميل دورة حياة الفواتير...",
    "loadingImpact": "جاري تحميل ملخص الأثر المالي...",
    "loadingFollowUp": "جاري تحميل قائمة المتابعة...",
    "loadingOperations": "جاري تحميل الأداء التشغيلي...",
    "emptyTrend": "لا توجد بيانات اتجاهات للفلاتر المحددة.",
    "emptyBreakdown": "لا توجد بيانات لطرق الدفع للفلاتر المحددة.",
    "emptyOverdue": "لا توجد سجلات متأخرة في النطاق المحدد.",
    "emptyAging": "لا توجد بيانات أعمار ديون للفلاتر المحددة.",
    "emptyAgingTrend": "لا توجد بيانات اتجاه أعمار الديون للفلاتر المحددة.",
    "emptyLifecycle": "لا توجد بيانات دورة حياة الفواتير للفلاتر المحددة.",
    "emptyImpact": "لا توجد بيانات أثر مالي للفلاتر المحددة.",
    "emptyFollowUp": "لا توجد سجلات متابعة في النطاق المحدد.",
    "emptyOperations": "لا توجد بيانات أداء تشغيلي للفلاتر المحددة."
  }
}, null, 2) + '\n', 'utf8');
console.log('financeReports.json written');

// 5. attendanceReports.json
updateJson('attendanceReports.json', (ar) => {
  ar.actions.applyFilters = 'تطبيق الفلاتر';
  ar.actions.resetFilters = 'إعادة تعيين';
  ar.filters.dateFrom = 'من تاريخ';
  ar.filters.dateTo = 'إلى تاريخ';
  ar.filters.academicYear = 'العام الدراسي';
  ar.filters.allAcademicYears = 'جميع الأعوام الدراسية';
  ar.filters.term = 'الفصل الدراسي';
  ar.filters.allTerms = 'جميع الفصول الدراسية';
  ar.filters.class = 'الفصل';
  ar.filters.allClasses = 'جميع الفصول';
  ar.filters.timeGrain = 'المستوى الزمني';
  ar.timeGrain.day = 'يومي';
  ar.timeGrain.week = 'أسبوعي';
  ar.timeGrain.month = 'شهري';
});

// 6. engagementReports.json
updateJson('engagementReports.json', (ar) => {
  ar.actions.applyFilters = 'تطبيق الفلاتر';
  ar.actions.resetFilters = 'إعادة تعيين';
  ar.actions.previous = 'السابق';
  ar.actions.next = 'التالي';
  ar.filters.dateFrom = 'من تاريخ';
  ar.filters.dateTo = 'إلى تاريخ';
  ar.filters.timeGrain = 'المستوى الزمني';
  ar.filters.sortBy = 'ترتيب حسب';
  ar.filters.sortOrder = 'نوع الترتيب';
  ar.timeGrain.day = 'يومي';
  ar.timeGrain.week = 'أسبوعي';
  ar.timeGrain.month = 'شهري';
  ar.sort.asc = 'تصاعدي';
  ar.sort.desc = 'تنازلي';
});

// 7. examsReports.json
updateJson('examsReports.json', (ar) => {
  ar.actions.applyFilters = 'تطبيق الفلاتر';
  ar.actions.resetFilters = 'إعادة تعيين';
  ar.filters.dateFrom = 'من تاريخ';
  ar.filters.dateTo = 'إلى تاريخ';
  ar.filters.academicYear = 'العام الدراسي';
  ar.filters.allAcademicYears = 'جميع الأعوام الدراسية';
  ar.filters.term = 'الفصل الدراسي';
  ar.filters.allTerms = 'جميع الفصول الدراسية';
  ar.filters.class = 'الفصل';
  ar.filters.allClasses = 'جميع الفصول';
  ar.filters.subject = 'المادة الدراسية';
  ar.filters.allSubjects = 'جميع المواد';
  ar.filters.examType = 'نوع الاختبار';
  ar.filters.allTypes = 'جميع الأنواع';
  ar.filters.status = 'حالة الاختبار';
  ar.filters.allStatuses = 'جميع الحالات';
  ar.filters.timeGrain = 'المستوى الزمني';
  ar.timeGrain.day = 'يومي';
  ar.timeGrain.week = 'أسبوعي';
  ar.timeGrain.month = 'شهري';
  ar.examTypes.CheckTest = 'اختبار تشخيصي';
  ar.examTypes.MidTerm = 'اختبار نصفي';
  ar.examTypes.Final = 'اختبار نهائي';
  ar.examTypes.Quiz = 'اختبار قصير';
  ar.statuses.UPCOMING = 'قادم';
  ar.statuses.COMPLETED = 'مكتمل';
  if (ar.performance) {
    if (ar.performance.examTypes) {
      ar.performance.examTypes.CheckTest = 'اختبار تشخيصي';
      ar.performance.examTypes.MidTerm = 'اختبار نصفي';
      ar.performance.examTypes.Final = 'اختبار نهائي';
      ar.performance.examTypes.Quiz = 'اختبار قصير';
    }
    if (ar.performance.statuses) {
      ar.performance.statuses.UPCOMING = 'قادم';
      ar.performance.statuses.COMPLETED = 'مكتمل';
    }
  }
});

// 8. homeworkReports.json
updateJson('homeworkReports.json', (ar) => {
  ar.actions.applyFilters = 'تطبيق الفلاتر';
  ar.actions.resetFilters = 'إعادة تعيين';
  ar.actions.previous = 'السابق';
  ar.actions.next = 'التالي';
  ar.filters.class = 'الفصل';
  ar.filters.allClasses = 'جميع الفصول';
  ar.filters.subject = 'المادة الدراسية';
  ar.filters.allSubjects = 'جميع المواد';
  ar.filters.status = 'الحالة';
  ar.filters.allStatuses = 'جميع الحالات';
  ar.filters.timeGrain = 'المستوى الزمني';
  ar.filters.sortBy = 'ترتيب الواجبات';
  ar.timeGrain.day = 'يومي';
  ar.timeGrain.week = 'أسبوعي';
  ar.timeGrain.month = 'شهري';
});

// 9. libraryReports.json
updateJson('libraryReports.json', (ar) => {
  ar.actions.applyFilters = 'تطبيق الفلاتر';
  ar.actions.resetFilters = 'إعادة تعيين';
  ar.actions.previous = 'السابق';
  ar.actions.next = 'التالي';
  ar.filters.dateFrom = 'من تاريخ';
  ar.filters.dateTo = 'إلى تاريخ';
  ar.filters.class = 'الفصل';
  ar.filters.allClasses = 'جميع الفصول';
  ar.filters.status = 'الحالة';
  ar.filters.allStatuses = 'جميع الحالات';
  ar.filters.timeGrain = 'المستوى الزمني';
  ar.filters.sortBy = 'ترتيب حسب';
  ar.filters.sortOrder = 'نوع الترتيب';
  ar.timeGrain.day = 'يومي';
  ar.timeGrain.week = 'أسبوعي';
  ar.timeGrain.month = 'شهري';
  ar.sort.asc = 'تصاعدي';
  ar.sort.desc = 'تنازلي';
});

// 10. medicalReports.json
updateJson('medicalReports.json', (ar) => {
  ar.actions.applyFilters = 'تطبيق الفلاتر';
  ar.actions.resetFilters = 'إعادة تعيين';
  ar.actions.previous = 'السابق';
  ar.actions.next = 'التالي';
  ar.filters.dateFrom = 'من تاريخ';
  ar.filters.dateTo = 'إلى تاريخ';
  ar.filters.class = 'الفصل';
  ar.filters.allClasses = 'جميع الفصول';
  ar.filters.timeGrain = 'المستوى الزمني';
  ar.filters.sortBy = 'ترتيب حسب';
  ar.filters.sortOrder = 'نوع الترتيب';
  ar.timeGrain.day = 'يومي';
  ar.timeGrain.week = 'أسبوعي';
  ar.timeGrain.month = 'شهري';
  ar.sort.asc = 'تصاعدي';
  ar.sort.desc = 'تنازلي';
});

// 11. notifications.json
updateJson('notifications.json', (ar) => {
  ar.recipientWorkspace = {
    title: 'استهداف المستلمين',
    subtitle: 'ابحث وفلتر المستلمين، ثم أرسل بأمان بتأكيد واحد.',
    searchPlaceholder: 'ابحث بالاسم، أو الاسم بالعربية، أو البريد، أو الهاتف',
    reset: 'إعادة ضبط',
    requiresEmail: 'لديه بريد إلكتروني',
    requiresPhone: 'لديه رقم هاتف',
    selectedCount: 'تم تحديد {selected} من أصل {total}',
    emptyTitle: 'لم يتم العثور على مستلمين',
    emptyDescription: 'عدّل الفلاتر الحالية وحاول مرة أخرى.',
    confirmSend: 'هل تريد إرسال الإشعار إلى {count} من المستلمين؟',
    columns: {
      name: 'الاسم',
      role: 'الدور',
      status: 'الحالة',
      class: 'الفصل',
      email: 'البريد الإلكتروني',
      phone: 'الهاتف'
    },
    roles: {
      Superadmin: 'المدير العام (سوبر أدمن)',
      ITSupport: 'الدعم الفني',
      Admin: 'مدير',
      Manager: 'مدير مدرسة',
      ITSchool: 'مسؤول تقنية المدرسة',
      HR: 'الموارد البشرية',
      Teacher: 'معلم',
      Student: 'طالب',
      Parent: 'ولي أمر',
      Staff: 'موظف',
      Guest: 'زائر',
      Librarian: 'أمين المكتبة',
      Accountant: 'محاسب',
      Nurse: 'ممرض/ة',
      CafeteriaStaff: 'طاقم الكافتيريا',
      BusDriver: 'سائق حافلة',
      Counselor: 'مرشد طلابي',
      Receptionist: 'موظف استقبال',
      Security: 'أمن',
      Auditor: 'مدقق',
      Developer: 'مطور',
      Other: 'أخرى'
    },
    statuses: {
      Active: 'نشط',
      Inactive: 'غير نشط',
      Suspended: 'موقوف',
      Pending: 'قيد الانتظار',
      Locked: 'مقفل',
      Deleted: 'محذوف'
    }
  };
});

// 12. transport.json
updateJson('transport.json', (ar) => {
  ar.workspace = {
    all: 'الكل',
    sortBy: 'ترتيب حسب',
    order: 'الترتيب',
    asc: 'تصاعدي',
    desc: 'تنازلي',
    createdDate: 'تاريخ الإنشاء',
    updatedDate: 'تاريخ التحديث',
    reset: 'إعادة تعيين',
    buses: {
      searchPlaceholder: 'ابحث برقم الحافلة، أو اللوحة، أو الموديل، أو السائق، أو الهاتف',
      assignment: 'تعيين السائق',
      assigned: 'معينة لسائق',
      unassigned: 'غير معينة',
      totalStudents: 'إجمالي الطلاب'
    },
    routes: {
      searchPlaceholder: 'ابحث باسم المسار أو الوصف',
      assignment: 'تعيين الحافلة',
      assigned: 'معين لحافلة',
      unassigned: 'غير معين',
      bus: 'الحافلة',
      totalStudents: 'الطلاب'
    }
  };
});

// 13. subjectMaterials.json
updateJson('subjectMaterials.json', (ar) => {
  if (!ar.breadcrumb) ar.breadcrumb = {};
  ar.breadcrumb.academics = 'الشؤون الأكاديمية';
  if (!ar.form) ar.form = {};
  ar.form.externalUrlHint = 'مطلوب عند اختيار نوع الرابط';
});

// 14. medicalRecords.json
updateJson('medicalRecords.json', (ar) => {
  if (ar.form && ar.form.placeholders) {
    ar.form.placeholders.doctorName = 'د. أحمد إبراهيم';
  }
});
