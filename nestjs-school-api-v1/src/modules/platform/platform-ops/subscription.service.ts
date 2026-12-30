import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../database/prisma/prisma.service';
import { TenantContextService } from '../../../common/tenant/tenant-context.service';
import {
  addDays,
  effectiveSubscription,
  limitExceededMessage,
  type EffectiveSubscription,
  type LimitKind,
} from './subscription.calc';

export interface PlanInput {
  code: string;
  nameAr: string;
  nameEn?: string;
  descriptionAr?: string;
  maxStudents?: number | null;
  maxUsers?: number | null;
  maxMessagesMonthly?: number | null;
  modules?: string[];
  priceMonthly?: number | null;
  priceYearly?: number | null;
  currency?: string;
  isActive?: boolean;
  sortOrder?: number;
}

export interface AssignInput {
  planId: string;
  mode: 'trial' | 'active';
  trialDays?: number;
  periodMonths?: number;
  graceDays?: number;
  notes?: string;
}

type Tx = Prisma.TransactionClient;

/**
 * Plans + school subscriptions for the platform owner.
 *
 * Everything cross-school here runs under an explicit, reasoned system
 * bypass after the controller has verified the platform role; a school
 * only ever reads its own subscription through schoolStatus().
 */
@Injectable()
export class SubscriptionService {
  private readonly writeGateCache = new Map<string, { at: number; eff: EffectiveSubscription }>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly tenantContext: TenantContextService,
  ) {}

  // ---------------------------------------------------------------- plans
  async listPlans() {
    const plans = await this.prisma.subscriptionPlans.findMany({
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      include: { _count: { select: { subscriptions: true } } },
    });
    return plans.map((p) => this.planView(p));
  }

  async createPlan(input: PlanInput, actorUserId?: string) {
    this.validatePlan(input);
    const existing = await this.prisma.subscriptionPlans.findUnique({
      where: { code: input.code },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictException(`يوجد باقة بنفس الكود «${input.code}»`);
    }
    const plan = await this.prisma.subscriptionPlans.create({
      data: this.planData(input),
    });
    await this.audit(actorUserId, null, 'PLAN_CREATED', 'SubscriptionPlan', plan.id, {
      code: plan.code,
      nameAr: plan.nameAr,
    });
    return this.planView(plan);
  }

  async updatePlan(id: string, input: Partial<PlanInput>, actorUserId?: string) {
    const plan = await this.prisma.subscriptionPlans.findUnique({ where: { id } });
    if (!plan) throw new NotFoundException('الباقة غير موجودة');
    this.validatePlan({ ...plan, ...input } as PlanInput);
    const updated = await this.prisma.subscriptionPlans.update({
      where: { id },
      data: this.planData({ ...this.planView(plan), ...input } as PlanInput),
    });
    await this.audit(actorUserId, null, 'PLAN_UPDATED', 'SubscriptionPlan', id, {
      code: updated.code,
    });
    this.writeGateCache.clear();
    return this.planView(updated);
  }

  /**
   * One-click suggested plans (limits only, no prices): the owner edits
   * limits and sets prices himself. Nothing here is a published offer.
   */
  async seedSuggestedPlans(actorUserId?: string) {
    const suggested: PlanInput[] = [
      {
        code: 'trial',
        nameAr: 'تجريبية',
        descriptionAr: 'باقة مقترحة قابلة للضبط — لتجربة المدرسة ببياناتها الحقيقية.',
        maxStudents: 300,
        maxUsers: 30,
        maxMessagesMonthly: 500,
        modules: ['students', 'attendance', 'fees', 'timetable', 'grades'],
        sortOrder: 1,
      },
      {
        code: 'basic',
        nameAr: 'الأساسية',
        descriptionAr: 'باقة مقترحة قابلة للضبط — السعر يحدده صاحب المنصة.',
        maxStudents: 1000,
        maxUsers: 80,
        maxMessagesMonthly: 3000,
        modules: [
          'students',
          'attendance',
          'fees',
          'timetable',
          'grades',
          'homework',
          'exams',
          'notifications',
        ],
        sortOrder: 2,
      },
      {
        code: 'pro',
        nameAr: 'الاحترافية',
        descriptionAr: 'باقة مقترحة قابلة للضبط — السعر يحدده صاحب المنصة.',
        maxStudents: null,
        maxUsers: null,
        maxMessagesMonthly: null,
        modules: [
          'students',
          'attendance',
          'fees',
          'timetable',
          'grades',
          'homework',
          'exams',
          'notifications',
          'library',
          'clinic',
          'transport',
          'activities',
          'cafeteria',
          'partners',
        ],
        sortOrder: 3,
      },
    ];
    const created: string[] = [];
    for (const plan of suggested) {
      const existing = await this.prisma.subscriptionPlans.findUnique({
        where: { code: plan.code },
        select: { id: true },
      });
      if (!existing) {
        await this.prisma.subscriptionPlans.create({ data: this.planData(plan) });
        created.push(plan.code);
      }
    }
    if (created.length) {
      await this.audit(
        actorUserId,
        null,
        'SUGGESTED_PLANS_SEEDED',
        'SubscriptionPlan',
        created.join(','),
        { created },
      );
    }
    return { created, plans: await this.listPlans() };
  }

  // ---------------------------------------------------------- subscriptions
  /** Assign or replace a school's subscription (one click from overview). */
  async assign(schoolId: string, input: AssignInput, actorUserId?: string) {
    return this.tenantContext.runAsSystem(async () => {
      const [school, plan] = await Promise.all([
        this.prisma.schools.findFirst({
          where: { id: schoolId, isDeleted: false },
          select: { id: true, name: true, nameAr: true },
        }),
        this.prisma.subscriptionPlans.findUnique({ where: { id: input.planId } }),
      ]);
      if (!school) throw new NotFoundException('المدرسة غير موجودة');
      if (!plan) throw new NotFoundException('الباقة غير موجودة');
      if (!plan.isActive) {
        throw new BadRequestException(
          `باقة «${plan.nameAr}» موقوفة، فعّلها أولًا أو اختر باقة أخرى`,
        );
      }

      const now = new Date();
      const trialDays = this.clampInt(input.trialDays ?? 30, 1, 365, 'أيام التجربة');
      const periodMonths = this.clampInt(input.periodMonths ?? 12, 1, 60, 'شهور الاشتراك');
      const graceDays = this.clampInt(input.graceDays ?? 14, 0, 90, 'أيام السماح');
      const periodEnd =
        input.mode === 'trial'
          ? addDays(now, trialDays)
          : new Date(now.getFullYear(), now.getMonth() + periodMonths, now.getDate());

      const sub = await this.prisma.$transaction(async (tx) => {
        const saved = await tx.schoolSubscriptions.upsert({
          where: { schoolId },
          create: {
            schoolId,
            planId: plan.id,
            status: input.mode === 'trial' ? 'Trial' : 'Active',
            trialEndsAt: input.mode === 'trial' ? periodEnd : null,
            currentPeriodStart: now,
            currentPeriodEnd: periodEnd,
            graceDays,
            notes: input.notes ?? null,
            createdBy: actorUserId ?? null,
          },
          update: {
            planId: plan.id,
            status: input.mode === 'trial' ? 'Trial' : 'Active',
            trialEndsAt: input.mode === 'trial' ? periodEnd : null,
            currentPeriodStart: now,
            currentPeriodEnd: periodEnd,
            graceDays,
            notes: input.notes ?? null,
          },
          include: { plan: true },
        });
        await this.syncModules(tx, schoolId, plan.modules ?? []);
        await tx.subscriptionEvents.create({
          data: {
            schoolId,
            subscriptionId: saved.id,
            action: input.mode === 'trial' ? 'TRIAL_STARTED' : 'ACTIVATED',
            details: { planCode: plan.code, periodEnd: periodEnd.toISOString(), graceDays },
            actorUserId: actorUserId ?? null,
          },
        });
        return saved;
      });

      this.writeGateCache.delete(schoolId);
      await this.audit(
        actorUserId,
        schoolId,
        'SUBSCRIPTION_ASSIGNED',
        'SchoolSubscription',
        sub.id,
        {
          planCode: plan.code,
          mode: input.mode,
        },
      );
      return this.subscriptionView(sub);
    }, 'platform subscription assignment');
  }

  /** Extend the trial (or grace runway) by N days from the later of now/end. */
  async extendTrial(schoolId: string, days: number, actorUserId?: string) {
    return this.tenantContext.runAsSystem(async () => {
      const sub = await this.requireSubscription(schoolId);
      const add = this.clampInt(days, 1, 365, 'أيام التمديد');
      const base = Math.max(Date.now(), (sub.trialEndsAt ?? sub.currentPeriodEnd).getTime());
      const newEnd = addDays(new Date(base), add);
      const updated = await this.prisma.$transaction(async (tx) => {
        const saved = await tx.schoolSubscriptions.update({
          where: { schoolId },
          data: {
            status: 'Trial',
            trialEndsAt: newEnd,
            currentPeriodEnd: newEnd,
          },
          include: { plan: true },
        });
        await tx.subscriptionEvents.create({
          data: {
            schoolId,
            subscriptionId: saved.id,
            action: 'TRIAL_EXTENDED',
            details: { days: add, newEnd: newEnd.toISOString() },
            actorUserId: actorUserId ?? null,
          },
        });
        return saved;
      });
      this.writeGateCache.delete(schoolId);
      await this.audit(
        actorUserId,
        schoolId,
        'SUBSCRIPTION_TRIAL_EXTENDED',
        'SchoolSubscription',
        updated.id,
        { days: add },
      );
      return this.subscriptionView(updated);
    }, 'platform trial extension');
  }

  /** Activate/renew for N months from the later of now/current end. */
  async activate(schoolId: string, periodMonths: number, actorUserId?: string) {
    return this.tenantContext.runAsSystem(async () => {
      const sub = await this.requireSubscription(schoolId);
      const months = this.clampInt(periodMonths, 1, 60, 'شهور الاشتراك');
      const base = new Date(Math.max(Date.now(), sub.currentPeriodEnd.getTime()));
      const newEnd = new Date(base.getFullYear(), base.getMonth() + months, base.getDate());
      const updated = await this.prisma.$transaction(async (tx) => {
        const saved = await tx.schoolSubscriptions.update({
          where: { schoolId },
          data: { status: 'Active', trialEndsAt: null, currentPeriodEnd: newEnd },
          include: { plan: true },
        });
        await this.syncModules(tx, schoolId, saved.plan.modules ?? []);
        await tx.subscriptionEvents.create({
          data: {
            schoolId,
            subscriptionId: saved.id,
            action: 'ACTIVATED',
            details: { months, newEnd: newEnd.toISOString() },
            actorUserId: actorUserId ?? null,
          },
        });
        return saved;
      });
      this.writeGateCache.delete(schoolId);
      await this.audit(
        actorUserId,
        schoolId,
        'SUBSCRIPTION_ACTIVATED',
        'SchoolSubscription',
        updated.id,
        { months },
      );
      return this.subscriptionView(updated);
    }, 'platform subscription activation');
  }

  async cancel(schoolId: string, actorUserId?: string) {
    return this.tenantContext.runAsSystem(async () => {
      await this.requireSubscription(schoolId);
      const updated = await this.prisma.$transaction(async (tx) => {
        const saved = await tx.schoolSubscriptions.update({
          where: { schoolId },
          data: { status: 'Cancelled' },
          include: { plan: true },
        });
        await tx.subscriptionEvents.create({
          data: {
            schoolId,
            subscriptionId: saved.id,
            action: 'CANCELLED',
            actorUserId: actorUserId ?? null,
          },
        });
        return saved;
      });
      this.writeGateCache.delete(schoolId);
      await this.audit(
        actorUserId,
        schoolId,
        'SUBSCRIPTION_CANCELLED',
        'SchoolSubscription',
        updated.id,
        {},
      );
      return this.subscriptionView(updated);
    }, 'platform subscription cancellation');
  }

  // -------------------------------------------------------------- overview
  /** Platform overview: every school, its subscription state and usage. */
  async overview() {
    return this.tenantContext.runAsSystem(async () => {
      const schools = await this.prisma.schools.findMany({
        where: { isDeleted: false },
        select: {
          id: true,
          name: true,
          nameAr: true,
          status: true,
          countryCode: true,
          currency: true,
          createdAt: true,
          subscription: { include: { plan: true } },
        },
        orderBy: { createdAt: 'asc' },
      });

      const monthStart = new Date();
      monthStart.setDate(1);
      monthStart.setHours(0, 0, 0, 0);
      const [students, users, messages] = await Promise.all([
        this.prisma.students.groupBy({
          by: ['schoolId'],
          where: { isDeleted: false },
          _count: { id: true },
        }),
        this.prisma.users.groupBy({
          by: ['schoolId'],
          where: { isDeleted: false, schoolId: { not: null } },
          _count: { id: true },
        }),
        this.prisma.outboxEvents.groupBy({
          by: ['schoolId'],
          where: {
            aggregateType: 'ExternalMessage',
            status: { not: 'Suppressed' },
            createdAt: { gte: monthStart },
            schoolId: { not: null },
          },
          _count: { id: true },
        }),
      ]);
      const countOf = (
        rows: Array<{ schoolId: string | null; _count: { id: number } }>,
        id: string,
      ) => rows.find((r) => r.schoolId === id)?._count.id ?? 0;

      const rows = schools.map((school) => {
        const eff = effectiveSubscription(school.subscription);
        return {
          schoolId: school.id,
          name: school.nameAr || school.name,
          status: school.status,
          countryCode: school.countryCode,
          currency: school.currency,
          createdAt: school.createdAt,
          subscription: school.subscription ? this.subscriptionView(school.subscription) : null,
          effectiveState: eff.state,
          daysLeft: eff.daysLeft,
          usage: {
            students: countOf(students, school.id),
            users: countOf(users, school.id),
            messagesThisMonth: countOf(messages, school.id),
          },
        };
      });

      const byState = (state: string) => rows.filter((r) => r.effectiveState === state).length;
      return {
        generatedAt: new Date().toISOString(),
        cards: {
          schools: rows.length,
          trial: byState('trial'),
          active: byState('active'),
          grace: byState('grace'),
          expired: byState('expired') + byState('cancelled'),
          withoutSubscription: byState('none'),
          students: rows.reduce((sum, r) => sum + r.usage.students, 0),
          users: rows.reduce((sum, r) => sum + r.usage.users, 0),
          messagesThisMonth: rows.reduce((sum, r) => sum + r.usage.messagesThisMonth, 0),
          expiringWithin14Days: rows.filter(
            (r) => r.daysLeft !== null && r.daysLeft >= 0 && r.daysLeft <= 14,
          ).length,
        },
        schools: rows,
      };
    }, 'platform overview');
  }

  /** A school reading its own subscription + usage (banner / settings). */
  async schoolStatus(schoolId: string) {
    const sub = await this.prisma.schoolSubscriptions.findFirst({
      where: { schoolId },
      include: { plan: true },
    });
    const eff = effectiveSubscription(sub);
    const usage = await this.usage(schoolId);
    return {
      effectiveState: eff.state,
      writesAllowed: eff.writesAllowed,
      warningAr: eff.warningAr,
      daysLeft: eff.daysLeft,
      periodEnd: eff.periodEnd?.toISOString() ?? null,
      graceEnd: eff.graceEnd?.toISOString() ?? null,
      subscription: sub ? this.subscriptionView(sub) : null,
      usage,
      limits: sub
        ? {
            maxStudents: sub.plan.maxStudents,
            maxUsers: sub.plan.maxUsers,
            maxMessagesMonthly: sub.plan.maxMessagesMonthly,
            modules: sub.plan.modules,
          }
        : null,
    };
  }

  async usage(schoolId: string, client: Tx | PrismaService = this.prisma) {
    const monthStart = new Date();
    monthStart.setDate(1);
    monthStart.setHours(0, 0, 0, 0);
    const [students, users, messagesThisMonth] = await Promise.all([
      client.students.count({ where: { schoolId, isDeleted: false } }),
      client.users.count({ where: { schoolId, isDeleted: false } }),
      client.outboxEvents.count({
        where: {
          schoolId,
          aggregateType: 'ExternalMessage',
          status: { not: 'Suppressed' },
          createdAt: { gte: monthStart },
        },
      }),
    ]);
    return { students, users, messagesThisMonth };
  }

  // ------------------------------------------------------------ enforcement
  /**
   * Refuse an addition that would exceed the plan limit, in Arabic.
   * No subscription / unlimited plan = allowed (legacy schools are flagged
   * in the overview, never surprised).
   */
  async assertCanAdd(
    schoolId: string,
    kind: LimitKind,
    adding = 1,
    client: Tx | PrismaService = this.prisma,
  ): Promise<void> {
    if (!schoolId || adding <= 0) return;
    // Always evaluate inside the school's own tenant scope, whoever calls.
    if (client === this.prisma && this.tenantContext.getSchoolId() !== schoolId) {
      return this.tenantContext.run(schoolId, () =>
        this.assertCanAdd(schoolId, kind, adding, client),
      );
    }
    const sub = await client.schoolSubscriptions.findFirst({
      where: { schoolId },
      include: { plan: true },
    });
    if (!sub) return;
    const limit =
      kind === 'students'
        ? sub.plan.maxStudents
        : kind === 'users'
          ? sub.plan.maxUsers
          : sub.plan.maxMessagesMonthly;
    if (limit === null || limit === undefined) return;
    const usage = await this.usage(schoolId, client);
    const current =
      kind === 'students'
        ? usage.students
        : kind === 'users'
          ? usage.users
          : usage.messagesThisMonth;
    const message = limitExceededMessage(kind, current, adding, limit, sub.plan.nameAr);
    if (message) {
      throw new ForbiddenException({ code: 'PLAN_LIMIT_EXCEEDED', message });
    }
  }

  /** Cached effective state for the write-gate interceptor. */
  async effectiveForSchool(schoolId: string): Promise<EffectiveSubscription> {
    const cached = this.writeGateCache.get(schoolId);
    if (cached && Date.now() - cached.at < 30_000) return cached.eff;
    const eff = await this.tenantContext.runAsSystem(async () => {
      const sub = await this.prisma.schoolSubscriptions.findFirst({
        where: { schoolId },
        select: {
          status: true,
          trialEndsAt: true,
          currentPeriodEnd: true,
          graceDays: true,
        },
      });
      return effectiveSubscription(sub);
    }, 'subscription write gate');
    this.writeGateCache.set(schoolId, { at: Date.now(), eff });
    return eff;
  }

  // ---------------------------------------------------------------- helpers
  private async requireSubscription(schoolId: string) {
    const sub = await this.prisma.schoolSubscriptions.findFirst({
      where: { schoolId },
      include: { plan: true },
    });
    if (!sub) {
      throw new NotFoundException('المدرسة بلا اشتراك بعد — عيّن لها باقة أولًا');
    }
    return sub;
  }

  /** Plan modules become the school's enabled modules (config, one place). */
  private async syncModules(tx: Tx, schoolId: string, modules: string[]) {
    if (!modules.length) return;
    for (const moduleName of modules) {
      await tx.schoolModule.upsert({
        where: { schoolId_moduleName: { schoolId, moduleName } },
        create: { schoolId, moduleName, enabled: true, enabledAt: new Date() },
        update: { enabled: true, enabledAt: new Date(), disabledAt: null },
      });
    }
  }

  private async audit(
    actorUserId: string | undefined,
    schoolId: string | null,
    action: string,
    resourceType: string,
    resourceId: string,
    details: Record<string, unknown>,
  ) {
    await this.prisma.auditLogs
      .create({
        data: {
          schoolId,
          userId: actorUserId ?? null,
          action,
          category: 'PLATFORM',
          resourceType,
          resourceId,
          details: details as Prisma.InputJsonValue,
          severity: 'warning',
        },
      })
      .catch(() => undefined);
  }

  private validatePlan(input: PlanInput) {
    if (!input.code?.trim()) throw new BadRequestException('كود الباقة مطلوب');
    if (!input.nameAr?.trim()) throw new BadRequestException('اسم الباقة بالعربي مطلوب');
    for (const [label, value] of [
      ['حد الطلاب', input.maxStudents],
      ['حد المستخدمين', input.maxUsers],
      ['حد الرسائل الشهرية', input.maxMessagesMonthly],
    ] as const) {
      if (value !== null && value !== undefined && (!Number.isInteger(value) || value < 0)) {
        throw new BadRequestException(`${label} يجب أن يكون رقمًا صحيحًا أو فارغًا لغير المحدود`);
      }
    }
    for (const [label, value] of [
      ['السعر الشهري', input.priceMonthly],
      ['السعر السنوي', input.priceYearly],
    ] as const) {
      if (value !== null && value !== undefined && (!Number.isFinite(value) || value < 0)) {
        throw new BadRequestException(
          `${label} يجب أن يكون رقمًا موجبًا أو فارغًا حتى يحدده صاحب المنصة`,
        );
      }
    }
  }

  private clampInt(value: number, min: number, max: number, label: string): number {
    if (!Number.isInteger(value) || value < min || value > max) {
      throw new BadRequestException(`${label} يجب أن يكون بين ${min} و${max}`);
    }
    return value;
  }

  private planData(input: PlanInput) {
    return {
      code: input.code.trim(),
      nameAr: input.nameAr.trim(),
      nameEn: input.nameEn?.trim() || null,
      descriptionAr: input.descriptionAr?.trim() || null,
      maxStudents: input.maxStudents ?? null,
      maxUsers: input.maxUsers ?? null,
      maxMessagesMonthly: input.maxMessagesMonthly ?? null,
      modules: input.modules ?? [],
      priceMonthly: input.priceMonthly ?? null,
      priceYearly: input.priceYearly ?? null,
      currency: (input.currency || 'EGP').toUpperCase(),
      isActive: input.isActive ?? true,
      sortOrder: input.sortOrder ?? 0,
    };
  }

  private planView(plan: any) {
    return {
      id: plan.id,
      code: plan.code,
      nameAr: plan.nameAr,
      nameEn: plan.nameEn,
      descriptionAr: plan.descriptionAr,
      maxStudents: plan.maxStudents,
      maxUsers: plan.maxUsers,
      maxMessagesMonthly: plan.maxMessagesMonthly,
      modules: plan.modules ?? [],
      priceMonthly: plan.priceMonthly === null ? null : Number(plan.priceMonthly),
      priceYearly: plan.priceYearly === null ? null : Number(plan.priceYearly),
      currency: plan.currency,
      isActive: plan.isActive,
      sortOrder: plan.sortOrder,
      schoolsCount: plan._count?.subscriptions ?? undefined,
    };
  }

  private subscriptionView(sub: any) {
    const eff = effectiveSubscription(sub);
    return {
      id: sub.id,
      schoolId: sub.schoolId,
      status: sub.status,
      effectiveState: eff.state,
      trialEndsAt: sub.trialEndsAt?.toISOString() ?? null,
      currentPeriodStart: sub.currentPeriodStart?.toISOString() ?? null,
      currentPeriodEnd: sub.currentPeriodEnd?.toISOString() ?? null,
      graceDays: sub.graceDays,
      graceEnd: eff.graceEnd?.toISOString() ?? null,
      daysLeft: eff.daysLeft,
      writesAllowed: eff.writesAllowed,
      warningAr: eff.warningAr,
      notes: sub.notes,
      plan: sub.plan ? this.planView(sub.plan) : null,
    };
  }
}
