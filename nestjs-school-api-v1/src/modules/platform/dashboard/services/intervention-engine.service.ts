import { Injectable, Inject, NotFoundException } from '@nestjs/common';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../../logger/logger.service';
import { OutboxService } from '../../../engagement/notifications/services/outbox.service';
import { Prisma } from '@prisma/client';
import {
  obligationsSql,
  schoolWindowFor,
} from '../../../../common/finance/finance-definitions';
import {
  InterventionTaskDto,
  InterventionStatus,
  InterventionPriority,
  CompleteInterventionDto,
  AssignInterventionDto,
  EscalateInterventionDto,
  QueryInterventionsDto,
} from '../dto/intervention-engine.dto';

@Injectable()
export class InterventionEngineService {
  private readonly CACHE_PREFIX = 'intervention:tasks';
  private readonly CACHE_TTL_MS = 600000; // 10 minutes cache

  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: AppLoggerService,
    private readonly outboxService: OutboxService,
    @Inject(CACHE_MANAGER) private readonly cacheManager: Cache,
  ) {
    this.logger.setContext(InterventionEngineService.name);
  }

  /**
   * Retrieve active intervention action queue for a school
   */
  async getInterventionTasks(
    schoolId: string,
    query?: QueryInterventionsDto,
  ): Promise<InterventionTaskDto[]> {
    const cacheKey = `${this.CACHE_PREFIX}:${schoolId}`;
    let tasks = await this.cacheManager.get<InterventionTaskDto[]>(cacheKey);

    if (!tasks || tasks.length === 0) {
      tasks = await this.synthesizeInterventionTasks(schoolId);
      await this.cacheManager.set(cacheKey, tasks, this.CACHE_TTL_MS);
    }

    if (!query) return tasks;

    return tasks.filter((task) => {
      if (query.domain && task.domain.toUpperCase() !== query.domain.toUpperCase()) return false;
      if (query.status && task.status.toUpperCase() !== query.status.toUpperCase()) return false;
      if (query.priority && task.priority.toUpperCase() !== query.priority.toUpperCase()) return false;
      if (query.assignedRole && !task.assignedRole.toLowerCase().includes(query.assignedRole.toLowerCase()))
        return false;
      return true;
    });
  }

  /**
   * Mark an intervention task as completed with resolution notes
   */
  async completeIntervention(
    id: string,
    schoolId: string,
    userId: string,
    dto: CompleteInterventionDto,
  ): Promise<InterventionTaskDto> {
    const tasks = await this.getInterventionTasks(schoolId);
    const taskIndex = tasks.findIndex((t) => t.id === id);

    if (taskIndex === -1) {
      throw new NotFoundException(`Intervention task with ID ${id} not found`);
    }

    const task = tasks[taskIndex];
    const updatedTask: InterventionTaskDto = {
      ...task,
      status: 'COMPLETED',
      resolutionNotes: dto.resolutionNotes,
      completedAt: new Date().toISOString(),
      completedByUserId: userId,
      updatedAt: new Date().toISOString(),
    };

    tasks[taskIndex] = updatedTask;
    await this.cacheManager.set(`${this.CACHE_PREFIX}:${schoolId}`, tasks, this.CACHE_TTL_MS);

    this.logger.log(`Intervention task ${id} marked COMPLETED by user ${userId}`);
    return updatedTask;
  }

  /**
   * Assign an intervention task to a specific staff member or role
   */
  async assignIntervention(
    id: string,
    schoolId: string,
    userId: string,
    dto: AssignInterventionDto,
  ): Promise<InterventionTaskDto> {
    const tasks = await this.getInterventionTasks(schoolId);
    const taskIndex = tasks.findIndex((t) => t.id === id);

    if (taskIndex === -1) {
      throw new NotFoundException(`Intervention task with ID ${id} not found`);
    }

    const task = tasks[taskIndex];
    const updatedTask: InterventionTaskDto = {
      ...task,
      status: 'ASSIGNED',
      assignedToUserId: dto.assignedToUserId,
      assignedToName: dto.assignedToName || task.assignedToName,
      assignedRole: dto.assignedRole || task.assignedRole,
      updatedAt: new Date().toISOString(),
    };

    tasks[taskIndex] = updatedTask;
    await this.cacheManager.set(`${this.CACHE_PREFIX}:${schoolId}`, tasks, this.CACHE_TTL_MS);

    this.logger.log(`Intervention task ${id} assigned to ${dto.assignedToUserId}`);
    return updatedTask;
  }

  /**
   * Escalate an intervention task priority to Principal / Executive Management
   */
  async escalateIntervention(
    id: string,
    schoolId: string,
    userId: string,
    dto: EscalateInterventionDto,
  ): Promise<InterventionTaskDto> {
    const tasks = await this.getInterventionTasks(schoolId);
    const taskIndex = tasks.findIndex((t) => t.id === id);

    if (taskIndex === -1) {
      throw new NotFoundException(`Intervention task with ID ${id} not found`);
    }

    const task = tasks[taskIndex];
    const updatedTask: InterventionTaskDto = {
      ...task,
      status: 'ESCALATED',
      priority: 'CRITICAL',
      assignedRole: dto.targetRole || 'Principal',
      description: `${task.description} [ESCALATED by user ${userId}: ${dto.escalationReason}]`,
      updatedAt: new Date().toISOString(),
    };

    tasks[taskIndex] = updatedTask;
    await this.cacheManager.set(`${this.CACHE_PREFIX}:${schoolId}`, tasks, this.CACHE_TTL_MS);

    this.logger.warn(`Intervention task ${id} ESCALATED: ${dto.escalationReason}`);
    return updatedTask;
  }

  /**
   * Stage guarded communication draft via Outbox Pattern (Email, SMS, WhatsApp, Push)
   */
  async stageOutboxDraft(
    taskId: string,
    schoolId: string,
    channel: 'SMS' | 'EMAIL' | 'WHATSAPP' | 'PUSH',
    recipient: string,
    messageContent: string,
  ): Promise<{ outboxEventId: string }> {
    const event = await this.outboxService.createEvent({
      aggregateType: 'INTERVENTION_COMMUNICATION_DRAFT',
      aggregateId: taskId,
      eventType: `STAGE_${channel}_DRAFT`,
      schoolId,
      payload: {
        taskId,
        channel,
        recipient,
        messageContent,
        stagedAt: new Date().toISOString(),
        requiresApproval: true,
      },
    });

    return { outboxEventId: event.id };
  }

  /**
   * Synthesize active operational interventions from live cross-domain entities
   */
  private async synthesizeInterventionTasks(schoolId: string): Promise<InterventionTaskDto[]> {
    const tasks: InterventionTaskDto[] = [];
    const now = new Date();

    // 1. Overdue obligations (>60 days) from the shared definition:
    // the amount is the overdue part only, not the whole invoice balance.
    const win = await schoolWindowFor(this.prisma, schoolId);
    const obligationRows: any[] = await this.prisma.$queryRaw(Prisma.sql`
      SELECT o."invoiceId", o."studentId", SUM(o.amount) AS overdue_amount,
             MIN(o."dueDate") AS earliest_due
      FROM (${obligationsSql({ schoolId })}) o
      WHERE (${win.dateOnly}::date - o."dueDate") > 60
      GROUP BY o."invoiceId", o."studentId"
      ORDER BY overdue_amount DESC LIMIT 10`);
    const invoiceRows = obligationRows.length
      ? await this.prisma.feeInvoices.findMany({
          where: { id: { in: obligationRows.map((r) => r.invoiceId) }, schoolId },
          select: { id: true, invoiceNumber: true, balanceAmount: true },
        })
      : [];
    const invoiceById = new Map(invoiceRows.map((i: any) => [i.id, i]));
    const overdueInvoices = obligationRows.map((r) => ({
      id: r.invoiceId,
      studentId: r.studentId,
      invoiceNumber: invoiceById.get(r.invoiceId)?.invoiceNumber ?? '',
      balanceAmount: Number(r.overdue_amount),
      invoiceBalanceAmount: Number(invoiceById.get(r.invoiceId)?.balanceAmount ?? 0),
      dueDate: new Date(r.earliest_due),
    }));

    const studentIds = overdueInvoices
      .map((inv) => inv.studentId)
      .filter((id): id is string => Boolean(id));

    const invoiceStudents =
      studentIds.length > 0
        ? await this.prisma.students.findMany({
            where: { id: { in: studentIds } },
            include: { users: true },
          })
        : [];

    const studentMap = new Map<string, { fullName: string; nameAr?: string | null }>();
    invoiceStudents.forEach((st) => {
      studentMap.set(st.id, {
        fullName: st.users?.fullName || 'Student',
        nameAr: st.users?.nameAr,
      });
    });

    overdueInvoices.forEach((inv) => {
      const studentInfo = studentMap.get(inv.studentId) || { fullName: 'Student', nameAr: null };
      const studentName = studentInfo.fullName;
      tasks.push({
        id: `task-fin-${inv.id}`,
        domain: 'FINANCE',
        title: `Tuition Delinquency (>60 Days): ${studentName}`,
        titleAr: `متابعة متأخرات رسوم دراسية تتجاوز 60 يوماً: ${studentInfo.nameAr || studentName}`,
        description: `Invoice #${inv.invoiceNumber} has overdue obligations of ${Number(inv.balanceAmount).toLocaleString()} (invoice balance ${Number((inv as any).invoiceBalanceAmount).toLocaleString()}) overdue for >60 days. Initiate financial settlement workflow.`,
        descriptionAr: `الفاتورة #${inv.invoiceNumber} عليها متأخرات مستحقة قبل اليوم بقيمة ${Number(inv.balanceAmount).toLocaleString()} (رصيد الفاتورة الكلي ${Number((inv as any).invoiceBalanceAmount).toLocaleString()}) متأخرة لأكثر من 60 يوماً. يتطلب بدء خطة تسوية مالية.`,
        actionType: 'FEE_RECONCILIATION',
        assignedRole: 'Finance Officer',
        priority: 'CRITICAL',
        status: 'NEW',
        deadline: '48 hours',
        deadlineAt: new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString(),
        targetEntityType: 'INVOICE',
        targetEntityId: inv.id,
        targetEntityName: inv.invoiceNumber,
        suggestedChannels: ['WHATSAPP', 'SMS', 'EMAIL'],
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
      });
    });

    // 2. Fetch severe unresolved grievances (>14 days pending)
    const agingComplaints = await this.prisma.complaints.findMany({
      where: {
        schoolId,
        status: { in: ['SUBMITTED', 'UNDER_REVIEW'] },
        createdAt: { lt: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000) },
      },
      include: {
        category: true,
        creator: true,
      },
      take: 10,
    });

    agingComplaints.forEach((cmp) => {
      tasks.push({
        id: `task-cmp-${cmp.id}`,
        domain: 'COMPLAINTS',
        title: `Unresolved Parent Grievance (>14 Days): ${cmp.subject}`,
        titleAr: `شكوى أسرية متأخرة تتجاوز 14 يوماً: ${cmp.subject}`,
        description: `Grievance in category "${cmp.category?.name || 'General'}" by ${cmp.creator?.fullName || 'Parent'} requires executive review and resolution.`,
        descriptionAr: `شكوى ضمن تصنيف "${cmp.category?.nameAr || 'عام'}" مقدمة من ${cmp.creator?.nameAr || cmp.creator?.fullName || 'ولي الأمر'} تتطلب تدخلاً إدارياً عاجلاً.`,
        actionType: 'ESCALATE_TO_PRINCIPAL',
        assignedRole: 'Principal',
        priority: 'CRITICAL',
        status: 'ESCALATED',
        deadline: '24 hours',
        deadlineAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
        targetEntityType: 'COMPLAINT',
        targetEntityId: cmp.id,
        targetEntityName: cmp.subject,
        suggestedChannels: ['EMAIL', 'CALL'],
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
      });
    });

    // 3. Fetch academic distress (<60% failure threshold)
    const lowGrades = await this.prisma.grades.findMany({
      where: {
        schoolId,
        isDeleted: false,
        status: { in: ['approved', 'published'] },
        score: { lt: 60 },
      },
      include: {
        students: {
          include: { users: true, classes: true },
        },
      },
      take: 10,
    });

    lowGrades.forEach((g) => {
      const studentName = g.students?.users?.fullName || 'Student';
      tasks.push({
        id: `task-acad-${g.id}`,
        domain: 'ACADEMIC',
        title: `Academic Subject Failure: ${studentName}`,
        titleAr: `تعثر أكاديمي في مادة دراسية: ${g.students?.users?.nameAr || studentName}`,
        description: `Student scored ${Number(g.score)}% (below 60% standard). Schedule counselor review and parent academic alignment.`,
        descriptionAr: `حصل الطالب على درجة ${Number(g.score)}% (أقل من الحد الأدنى 60%). يوصى بجدولة جلسة إرشاد ومتابعة مع ولي الأمر.`,
        actionType: 'COUNSELOR_INTERVENTION',
        assignedRole: 'Academic Counselor',
        priority: 'HIGH',
        status: 'NEW',
        deadline: '48 hours',
        deadlineAt: new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString(),
        targetEntityType: 'STUDENT',
        targetEntityId: g.studentId || g.id,
        targetEntityName: studentName,
        suggestedChannels: ['EMAIL', 'SMS', 'IN_PERSON'],
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
      });
    });

    // 4. Fetch unplaced students (active students with no assigned class)
    const unplacedStudents = await this.prisma.students.findMany({
      where: {
        schoolId,
        status: 'Active',
        isDeleted: false,
        classId: null,
      },
      include: {
        users: true,
      },
      take: 10,
    });

    unplacedStudents.forEach((st) => {
      const studentName = st.users?.fullName || 'Student';
      tasks.push({
        id: `task-place-${st.id}`,
        domain: 'OPERATIONS',
        title: `Pending Section Placement: ${studentName}`,
        titleAr: `طالب بانتظار التسكين الصفي: ${st.users?.nameAr || studentName}`,
        description: `Enrolled student has not been allocated to an active class section. Complete section placement.`,
        descriptionAr: `طالب مقيد بالمدرسة ولم يتم تسكينه في أي فصل دراسي نشط حتى الآن.`,
        actionType: 'ASSIGN_CLASS_SECTION',
        assignedRole: 'Registrar',
        priority: 'MEDIUM',
        status: 'NEW',
        deadline: '72 hours',
        deadlineAt: new Date(Date.now() + 72 * 60 * 60 * 1000).toISOString(),
        targetEntityType: 'STUDENT',
        targetEntityId: st.id,
        targetEntityName: studentName,
        suggestedChannels: ['SYSTEM'],
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
      });
    });

    return tasks;
  }
}
