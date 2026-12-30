/**
 * i18n Request Configuration
 * تحميل ملفات الترجمة
 */

import { getRequestConfig } from "next-intl/server";
import { routing } from "./routing";
import { IntlErrorCode } from "next-intl";

export default getRequestConfig(async ({ requestLocale }) => {
  // Get the locale from the request
  let locale = await requestLocale;

  // Ensure that a valid locale is used
  if (!locale || !routing.locales.includes(locale as "ar" | "en")) {
    locale = routing.defaultLocale;
  }

  // Load all message files for the locale
  const [
    common,
    dashboard,
    navigation,
    auth,
    students,
    teachers,
    calendar,
    classes,
    academicYears,
    activities,
    announcements,
    classSubjects,
    events,
    exams,
    gradeLevels,
    grades,
    homework,
    parents,
    subjects,
    teacherSubjects,
    transport,
    timetables,
    attendance,
    schools,
    users,
    roles,
    permissions,
    notifications,
    subjectMaterials,
    medicalRecords,
    teacherNotes,
    library,
    messaging,
    auditLogs,
    security,
    attendanceReports,
    uploadsStorage,
    rateLimits,
    examsReports,
    homeworkReports,
    academicOperationsReports,
    transportReports,
    libraryReports,
    medicalReports,
    engagementReports,
    securityComplianceReports,
    feesFinance,
    financeSurfaces,
    financeReports,
    cafeteria,
    nfc,
    walletFunding,
    schoolSetup,
    studentAdmission,
    studentPlacement,
    operationalRequests,
    financeFoundation,
    paymentPlans,
    dataTransfer,
    financeOperations,
    curriculum,
    assessment,
    printing,
    adminOperations,
    platformOps,
  ] = await Promise.all([
    import(`../../messages/${locale}/common.json`).then((m) => m.default).catch(() => ({})),
    import(`../../messages/${locale}/dashboard.json`).then((m) => m.default).catch(() => ({})),
    import(`../../messages/${locale}/navigation.json`).then((m) => m.default).catch(() => ({})),
    import(`../../messages/${locale}/auth.json`).then((m) => m.default).catch(() => ({})),
    import(`../../messages/${locale}/students.json`).then((m) => m.default).catch(() => ({})),
    import(`../../messages/${locale}/teachers.json`).then((m) => m.default).catch(() => ({})),
    import(`../../messages/${locale}/calendar.json`).then((m) => m.default).catch(() => ({})),
    import(`../../messages/${locale}/classes.json`).then((m) => m.default).catch(() => ({})),
    import(`../../messages/${locale}/academicYears.json`).then((m) => m.default).catch(() => ({})),
    import(`../../messages/${locale}/activities.json`).then((m) => m.default).catch(() => ({})),
    import(`../../messages/${locale}/announcements.json`).then((m) => m.default).catch(() => ({})),
    import(`../../messages/${locale}/classSubjects.json`).then((m) => m.default).catch(() => ({})),
    import(`../../messages/${locale}/events.json`).then((m) => m.default).catch(() => ({})),
    import(`../../messages/${locale}/exams.json`).then((m) => m.default).catch(() => ({})),
    import(`../../messages/${locale}/grade-levels.json`).then((m) => m.default).catch(() => ({})),
    import(`../../messages/${locale}/grades.json`).then((m) => m.default).catch(() => ({})),
    import(`../../messages/${locale}/homework.json`).then((m) => m.default).catch(() => ({})),
    import(`../../messages/${locale}/parents.json`).then((m) => m.default).catch(() => ({})),
    import(`../../messages/${locale}/subjects.json`).then((m) => m.default).catch(() => ({})),
    import(`../../messages/${locale}/teacherSubjects.json`).then((m) => m.default).catch(() => ({})),
    import(`../../messages/${locale}/transport.json`).then((m) => m.default).catch(() => ({})),
    import(`../../messages/${locale}/timetables.json`).then((m) => m.default).catch(() => ({})),
    import(`../../messages/${locale}/attendance.json`).then((m) => m.default).catch(() => ({})),
    import(`../../messages/${locale}/schools.json`).then((m) => m.default).catch(() => ({})),
    import(`../../messages/${locale}/users.json`).then((m) => m.default).catch(() => ({})),
    import(`../../messages/${locale}/roles.json`).then((m) => m.default).catch(() => ({})),
    import(`../../messages/${locale}/permissions.json`).then((m) => m.default).catch(() => ({})),
    import(`../../messages/${locale}/notifications.json`).then((m) => m.default).catch(() => ({})),
    import(`../../messages/${locale}/subjectMaterials.json`).then((m) => m.default).catch(() => ({})),
    import(`../../messages/${locale}/medicalRecords.json`).then((m) => m.default).catch(() => ({})),
    import(`../../messages/${locale}/teacherNotes.json`).then((m) => m.default).catch(() => ({})),
    import(`../../messages/${locale}/library.json`).then((m) => m.default).catch(() => ({})),
    import(`../../messages/${locale}/messaging.json`).then((m) => m.default).catch(() => ({})),
    import(`../../messages/${locale}/auditLogs.json`).then((m) => m.default).catch(() => ({})),
    import(`../../messages/${locale}/security.json`).then((m) => m.default).catch(() => ({})),
    import(`../../messages/${locale}/attendanceReports.json`).then((m) => m.default).catch(() => ({})),
    import(`../../messages/${locale}/uploadsStorage.json`).then((m) => m.default).catch(() => ({})),
    import(`../../messages/${locale}/rateLimits.json`).then((m) => m.default).catch(() => ({})),
    import(`../../messages/${locale}/examsReports.json`).then((m) => m.default).catch(() => ({})),
    import(`../../messages/${locale}/homeworkReports.json`).then((m) => m.default).catch(() => ({})),
    import(`../../messages/${locale}/academicOperationsReports.json`)
      .then((m) => m.default)
      .catch(() => ({})),
    import(`../../messages/${locale}/transportReports.json`).then((m) => m.default).catch(() => ({})),
    import(`../../messages/${locale}/libraryReports.json`).then((m) => m.default).catch(() => ({})),
    import(`../../messages/${locale}/medicalReports.json`).then((m) => m.default).catch(() => ({})),
    import(`../../messages/${locale}/engagementReports.json`).then((m) => m.default).catch(() => ({})),
    import(`../../messages/${locale}/securityComplianceReports.json`)
      .then((m) => m.default)
      .catch(() => ({})),
    import(`../../messages/${locale}/feesFinance.json`).then((m) => m.default).catch(() => ({})),
    import(`../../messages/${locale}/financeSurfaces.json`).then((m) => m.default).catch(() => ({})),
    import(`../../messages/${locale}/financeReports.json`).then((m) => m.default).catch(() => ({})),
    import(`../../messages/${locale}/cafeteria.json`).then((m) => m.default).catch(() => ({})),
    import(`../../messages/${locale}/nfc.json`).then((m) => m.default).catch(() => ({})),
    import(`../../messages/${locale}/walletFunding.json`).then((m) => m.default).catch(() => ({})),
    import(`../../messages/${locale}/schoolSetup.json`).then((m) => m.default).catch(() => ({})),
    import(`../../messages/${locale}/studentAdmission.json`).then((m) => m.default).catch(() => ({})),
    import(`../../messages/${locale}/studentPlacement.json`).then((m) => m.default).catch(() => ({})),
    import(`../../messages/${locale}/operationalRequests.json`).then((m) => m.default).catch(() => ({})),
    import(`../../messages/${locale}/financeFoundation.json`).then((m) => m.default).catch(() => ({})),
    import(`../../messages/${locale}/paymentPlans.json`).then((m) => m.default).catch(() => ({})),
    import(`../../messages/${locale}/dataTransfer.json`).then((m) => m.default).catch(() => ({})),
    import(`../../messages/${locale}/financeOperations.json`).then((m) => m.default).catch(() => ({})),
    import(`../../messages/${locale}/curriculum.json`).then((m) => m.default).catch(() => ({})),
    import(`../../messages/${locale}/assessment.json`).then((m) => m.default).catch(() => ({})),
    import(`../../messages/${locale}/printing.json`).then((m) => m.default).catch(() => ({})),
    import(`../../messages/${locale}/adminOperations.json`).then((m) => m.default).catch(() => ({})),
    import(`../../messages/${locale}/platformOps.json`).then((m) => m.default).catch(() => ({})),
  ]);

  // Merge all messages
  const messages = {
    common,
    dashboard,
    navigation,
    auth,
    students,
    teachers,
    calendar,
    classes,
    academicYears,
    activities,
    announcements,
    classSubjects,
    events,
    exams,
    gradeLevels,
    grades,
    homework,
    parents,
    subjects,
    teacherSubjects,
    transport,
    timetables,
    attendance,
    schools,
    users,
    roles,
    permissions,
    notifications,
    subjectMaterials,
    medicalRecords,
    teacherNotes,
    library,
    messaging,
    auditLogs,
    security,
    attendanceReports,
    uploadsStorage,
    rateLimits,
    examsReports,
    homeworkReports,
    academicOperationsReports,
    transportReports,
    libraryReports,
    medicalReports,
    engagementReports,
    securityComplianceReports,
    feesFinance,
    financeSurfaces,
    financeReports,
    cafeteria,
    nfc,
    walletFunding,
    schoolSetup,
    studentAdmission,
    studentPlacement,
    operationalRequests,
    financeFoundation,
    paymentPlans,
    dataTransfer,
    financeOperations,
    curriculum,
    assessment,
    printing,
    adminOperations,
    platformOps,
  };

  return {
    locale,
    messages,
    
    // Handle missing translations as warnings instead of errors
    onError(error) {
      if (error.code === IntlErrorCode.MISSING_MESSAGE) {
        // Log warning with full details for debugging
        console.warn(`⚠️ [i18n] Missing translation:`, {
          key: error.message,
          locale: locale,
        });
      } else {
        // Log other errors normally
        console.error(`❌ [i18n] Error:`, error.message);
      }
    },
    
    // Show the key path when translation is missing (helps identify what to translate)
    getMessageFallback({ namespace, key, error }) {
      const path = [namespace, key].filter(Boolean).join(".");
      
      if (error.code === IntlErrorCode.MISSING_MESSAGE) {
        // Return the key path wrapped in brackets so it's visible in the UI
        return `[${path}]`;
      }
      
      // For other errors, return the path
      return `⚠️ ${path}`;
    },
  };
});

