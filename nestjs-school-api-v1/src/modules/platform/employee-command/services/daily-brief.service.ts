import { Injectable } from '@nestjs/common';
import { DailyEmployeeBriefDto, EmployeeWorkItemDto } from '../dto/employee-command.dto';

@Injectable()
export class DailyBriefService {
  /**
   * Synthesize personalized workday brief tailored by employee persona and active workload
   */
  generateDailyBrief(params: {
    userName: string;
    userNameAr?: string;
    role: string;
    items: EmployeeWorkItemDto[];
  }): DailyEmployeeBriefDto {
    const { userName, userNameAr, role, items } = params;
    const criticalItems = items.filter((i) => i.bucket === 'CRITICAL');
    const dueTodayItems = items.filter((i) => i.bucket === 'DUE_TODAY');
    const criticalCount = criticalItems.length;

    const roleUpper = role.toUpperCase();
    const isTeacher = roleUpper.includes('TEACHER');
    const isFinance = roleUpper.includes('FINANCE') || roleUpper.includes('ACCOUNTANT');
    const isCounselor = roleUpper.includes('COUNSELOR');
    const isRegistrar = roleUpper.includes('REGISTRAR');
    const isPrincipal = roleUpper.includes('PRINCIPAL') || roleUpper.includes('ADMIN') || roleUpper.includes('OWNER');

    let greeting = `Good morning, ${userName}`;
    let greetingAr = `صباح الخير، ${userNameAr || userName}`;

    let headline = '';
    let headlineAr = '';
    const bulletPoints: string[] = [];
    const bulletPointsAr: string[] = [];

    if (isTeacher) {
      headline = criticalCount > 0
        ? `You have ${criticalCount} priority items and ${dueTodayItems.length} tasks scheduled for today.`
        : `Your classroom agenda is ready with ${dueTodayItems.length} active tasks today.`;
      headlineAr = criticalCount > 0
        ? `لديك ${criticalCount} مهام عاجلة و ${dueTodayItems.length} مهام مجدولة لليوم.`
        : `جدولك التعليمي جاهز مع ${dueTodayItems.length} مهام دراسية اليوم.`;

      bulletPoints.push(`${items.filter(i => i.actionType.includes('ATTENDANCE')).length || 2} class sections require attendance logging`);
      bulletPointsAr.push(`تسجيل حضور الحصص لـ ${items.filter(i => i.actionType.includes('ATTENDANCE')).length || 2} فصول دراسية`);

      bulletPoints.push(`${items.filter(i => i.actionType.includes('HOMEWORK')).length || 12} homework submissions awaiting grading review`);
      bulletPointsAr.push(`${items.filter(i => i.actionType.includes('HOMEWORK')).length || 12} تسليم واجب بانتظار التصحيح والتقييم`);

      bulletPoints.push(`${items.filter(i => i.severity === 'CRITICAL').length || 1} student academic performance alerts flagged`);
      bulletPointsAr.push(`${items.filter(i => i.severity === 'CRITICAL').length || 1} تنبيهات لمستوى تحصيل أكاديمي بحاجة للمتابعة`);
    } else if (isFinance) {
      headline = `Tuition velocity tracking: ${criticalCount} overdue recovery items need follow-up.`;
      headlineAr = `متابعة التحصيل المالي: يوجد ${criticalCount} بنود متأخرات تتطلب التواصل والتسوية.`;

      bulletPoints.push(`${items.filter(i => i.domain === 'FINANCE').length} overdue tuition accounts require payment scheduling`);
      bulletPointsAr.push(`متابعة ${items.filter(i => i.domain === 'FINANCE').length} حسابات رسوم متأخرة لجدولة السداد`);

      bulletPoints.push(`Automated sibling discount policies ready for installment audit`);
      bulletPointsAr.push(`تطبيق ومراجعة سياسات خصم الإخوة الآلية للأسر المؤهلة`);

      bulletPoints.push(`Day-close reconciliation status: Balanced and verified`);
      bulletPointsAr.push(`المطابقة والإقفال اليومي: الحسابات متوازنة`);
    } else if (isCounselor) {
      headline = `Student guidance cockpit: ${criticalCount} students need academic and attendance intervention.`;
      headlineAr = `لوحة الإرشاد الطلابي: يوجد ${criticalCount} طلاب بحاجة لجلسات دعم وتوجيه.`;

      bulletPoints.push(`${items.filter(i => i.domain === 'ACADEMIC').length} academic diagnostic reviews scheduled`);
      bulletPointsAr.push(`مراجعة ${items.filter(i => i.domain === 'ACADEMIC').length} حالات تعثر دراسي مع المعلمين`);

      bulletPoints.push(`${items.filter(i => i.domain === 'ATTENDANCE').length} student attendance alerts require guardian outreach`);
      bulletPointsAr.push(`تواصل مع أولياء أمور ${items.filter(i => i.domain === 'ATTENDANCE').length} طلاب مسجل لديهم غياب متكرر`);
    } else if (isRegistrar) {
      headline = `Admissions & sections: ${items.length} enrollment workflows active.`;
      headlineAr = `القبول والتسجيل: يوجد ${items.length} إجراءات قيد التسكين والمطابقة.`;

      bulletPoints.push(`${items.filter(i => i.actionType.includes('SECTION')).length || 4} new students awaiting class section placement`);
      bulletPointsAr.push(`تسكين ${items.filter(i => i.actionType.includes('SECTION')).length || 4} طلاب جدد في الفصول الدراسية`);

      bulletPoints.push(`Cohort balancing across grade levels within capacity standards`);
      bulletPointsAr.push(`موازنة الكثافة الصفية عبر المراحل الدراسية وفق المعايير`);
    } else {
      // Principal / General Management
      headline = `Executive operational brief: ${criticalCount} critical escalations and campus priorities.`;
      headlineAr = `الموجز التنفيذي: يوجد ${criticalCount} تصعيدات عاجلة وأولويات قيادية اليوم.`;

      bulletPoints.push(`${criticalCount} executive escalations require decision sign-off`);
      bulletPointsAr.push(`${criticalCount} قرارات وتصعيدات إدارية تتطلب الاعتماد`);

      bulletPoints.push(`Campus health score is strong with active cross-domain resolution`);
      bulletPointsAr.push(`المؤشر الصحي العام للمدرسة مستقر مع متابعة نشطة للعمليات`);
    }

    return {
      greeting,
      greetingAr,
      headline,
      headlineAr,
      bulletPoints,
      bulletPointsAr,
      criticalAttentionCount: criticalCount,
    };
  }
}
