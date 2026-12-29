import { BadRequestException, Injectable, NotFoundException, Optional } from '@nestjs/common';
import { FinanceOperatingMode } from '@prisma/client';
import { PrismaService } from '../../../database/prisma/prisma.service';
import { LedgerService } from '../../operations/ledger/ledger.service';
import {
  assertSchoolCurrencyChangeAllowed,
  assertSupportedCurrencyCode,
  isSchoolFinanciallyActivated,
} from '../../../common/finance/school-currency';
import { SCHOOL_SETUP_STEPS, SaveSchoolSetupDto, SchoolSetupStep } from './dto/school-setup.dto';
import { AcademicContextService } from '../../academics/academic-years/services/academic-context.service';

const settingsFields = [
  'academicYearStart',
  'weekStartDay',
  'timezone',
  'locale',
  'currency',
  'financeMode',
  'partnerSettlementPayableAccountCode',
  'partnerSettlementPaymentAccountCode',
  'workingDays',
  'schoolDayStartTime',
  'schoolDayEndTime',
  'periodDurationMinutes',
  'periodCount',
  'enableAttendance',
  'enableCafeteria',
  'enableLibrary',
  'enableTransport',
  'enableActivities',
  'enableChat',
  'enableHomework',
  'enableExams',
] as const;

type SetupSnapshot = {
  completedSteps: SchoolSetupStep[];
  lastSavedAt?: string;
};

@Injectable()
export class SchoolSetupService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly ledgerService?: LedgerService,
    @Optional() private readonly academicContext?: AcademicContextService,
  ) {}

  async get(schoolId: string) {
    const school = await this.prisma.schools.findUnique({ where: { id: schoolId } });
    if (!school || school.deletedAt) throw new NotFoundException('School not found');

    const [settings, years, terms, gradeLevels, classes, scales] = await Promise.all([
      this.prisma.schoolSettings.findUnique({ where: { schoolId } }),
      this.prisma.academicYears.findMany({ where: { schoolId, deletedAt: null } }),
      this.prisma.academicTerms.findMany({ where: { schoolId, deletedAt: null } }),
      this.prisma.gradeLevels.findMany({ where: { schoolId, isDeleted: false } }),
      this.prisma.classes.findMany({
        where: {
          schoolId,
          isDeleted: false,
          gradeLevels: { schoolId, isDeleted: false },
        },
      }),
      this.prisma.gradingScales.findMany({
        where: { schoolId },
        include: { gradingScaleItems: true },
      }),
    ]);

    const activeYear = years
      .filter((year) => String(year.status).toLowerCase() === 'active')
      .sort((a, b) => a.startDate.getTime() - b.startDate.getTime())
      .at(-1);
    const activeTerms = activeYear
      ? terms.filter(
          (term) =>
            term.academicYearId === activeYear.id && String(term.status).toLowerCase() === 'active',
        )
      : [];
    if (!this.academicContext) {
      throw new Error('AcademicContextService is required for school setup readiness');
    }
    const operationalContext = await this.academicContext.getOperationalContext(schoolId);
    const snapshot = (settings?.setupProgress ?? {}) as SetupSnapshot;
    const checks = {
      identity: Boolean(school.name?.trim()),
      calendar: Boolean(activeYear && activeTerms.length > 0),
      structure: gradeLevels.length > 0 && classes.length > 0,
      grading: !settings?.enableExams || scales.some((scale) => scale.gradingScaleItems.length > 0),
      modules: Boolean(settings),
      schedule: Boolean(
        settings?.workingDays?.length && settings.schoolDayStartTime && settings.schoolDayEndTime,
      ),
    };
    const required = [
      'identity',
      'calendar',
      'structure',
      ...(settings?.enableExams ? ['grading'] : []),
    ] as const;
    const ready = required.every((step) => checks[step]);
    const operationalReadiness = this.buildOperationalReadiness({
      activeYear,
      activeTerms,
      currentAcademicYear: operationalContext.currentAcademicYear,
      currentTerm: operationalContext.currentTerm,
      checks,
    });

    return {
      status: settings?.setupStatus ?? 'not_started',
      ready,
      operationalReadiness,
      completedSteps: snapshot.completedSteps ?? [],
      requiredSteps: required,
      checks,
      school: {
        id: school.id,
        name: school.name,
        nameAr: school.nameAr,
        phone: school.phone,
        email: school.email,
        website: school.website,
        address: school.address,
        logo: school.logo,
      },
      settings,
      currencyLocked: await isSchoolFinanciallyActivated(this.prisma, schoolId),
      configuredAcademicYear: activeYear ?? null,
      configuredActiveTerms: activeTerms,
      currentAcademicYear: operationalContext.currentAcademicYear ?? null,
      currentTerm: operationalContext.currentTerm ?? null,
      counts: {
        academicYears: years.length,
        terms: terms.length,
        gradeLevels: gradeLevels.length,
        classes: classes.length,
        gradingScales: scales.length,
      },
    };
  }

  async save(schoolId: string, dto: SaveSchoolSetupDto) {
    const current = await this.prisma.schoolSettings.findUnique({ where: { schoolId } });
    const data = dto.data;
    const schoolData: Record<string, unknown> = {};
    const settingsData: Record<string, unknown> = {};
    const schoolKeys = new Set(['name', 'nameAr', 'phone', 'email', 'website', 'address']);
    for (const [key, value] of Object.entries(data)) {
      if (schoolKeys.has(key)) schoolData[key] = value;
      if ((settingsFields as readonly string[]).includes(key)) settingsData[key] = value;
    }
    if (settingsData.currency !== undefined) {
      if (typeof settingsData.currency !== 'string') {
        throw new BadRequestException('Currency must be a supported ISO code');
      }
      settingsData.currency = assertSupportedCurrencyCode(settingsData.currency);
      schoolData.currency = settingsData.currency;
    }
    for (const key of [
      'partnerSettlementPayableAccountCode',
      'partnerSettlementPaymentAccountCode',
    ]) {
      const value = settingsData[key];
      if (value !== undefined && value !== null) {
        if (typeof value !== 'string' || !value.trim() || value.trim().length > 50) {
          throw new BadRequestException(`${key} must be a non-empty ledger account code`);
        }
        settingsData[key] = value.trim();
      }
    }
    if (
      settingsData.financeMode !== undefined &&
      !Object.values(FinanceOperatingMode).includes(
        settingsData.financeMode as FinanceOperatingMode,
      )
    ) {
      throw new BadRequestException('Invalid finance operating mode');
    }
    if (settingsData.financeMode === FinanceOperatingMode.FullAccounting) {
      if (this.ledgerService) await this.ledgerService.assertFullAccountingReady(schoolId);
    }
    if (
      dto.step === 'identity' &&
      (typeof schoolData.name !== 'string' || !schoolData.name.trim()) &&
      !current
    ) {
      throw new BadRequestException('School name is required');
    }
    const snapshot = (current?.setupProgress ?? {}) as SetupSnapshot;
    const completedSteps = Array.from(new Set([...(snapshot.completedSteps ?? []), dto.step]));
    await this.prisma.$transaction(async (tx) => {
      const requestedCurrency =
        typeof settingsData.currency === 'string' ? settingsData.currency : undefined;
      const currencyChanged =
        requestedCurrency !== undefined &&
        (!current?.currency || current.currency.toUpperCase() !== requestedCurrency);
      if (currencyChanged) {
        await assertSchoolCurrencyChangeAllowed(tx, schoolId);
      }
      if (Object.keys(schoolData).length)
        await tx.schools.update({ where: { id: schoolId }, data: schoolData });
      await tx.schoolSettings.upsert({
        where: { schoolId },
        create: {
          schoolId,
          ...settingsData,
          currency: requestedCurrency ?? current?.currency ?? (await tx.schools.findUniqueOrThrow({ where: { id: schoolId }, select: { currency: true } })).currency,
          setupStatus: current?.setupStatus === 'complete' ? 'complete' : 'in_progress',
          setupProgress: { completedSteps, lastSavedAt: new Date().toISOString() },
        },
        update: {
          ...settingsData,
          setupStatus: current?.setupStatus === 'complete' ? 'complete' : 'in_progress',
          setupProgress: { completedSteps, lastSavedAt: new Date().toISOString() },
        },
      });
    });
    return this.get(schoolId);
  }

  async complete(schoolId: string) {
    const snapshot = await this.get(schoolId);
    if (!snapshot.ready)
      throw new BadRequestException({
        message: 'Required school setup is incomplete',
        checks: snapshot.checks,
      });
    await this.prisma.schoolSettings.upsert({
      where: { schoolId },
      create: {
        schoolId,
        currency: snapshot.settings?.currency ?? (await this.prisma.schools.findUniqueOrThrow({ where: { id: schoolId }, select: { currency: true } })).currency,
        setupStatus: 'complete',
        setupProgress: {
          completedSteps: SCHOOL_SETUP_STEPS,
          lastSavedAt: new Date().toISOString(),
        },
      },
      update: {
        setupStatus: 'complete',
        setupProgress: {
          completedSteps: SCHOOL_SETUP_STEPS,
          lastSavedAt: new Date().toISOString(),
        },
      },
    });
    return this.get(schoolId);
  }

  private buildOperationalReadiness(input: {
    activeYear: any;
    activeTerms: any[];
    currentAcademicYear: any | null;
    currentTerm: any | null;
    checks: Record<string, boolean>;
  }) {
    const blockers: string[] = [];
    const recommendedActions: string[] = [];
    let status = 'ready';

    if (!input.activeYear) {
      status = 'no_active_year';
      blockers.push('NO_ACTIVE_ACADEMIC_YEAR');
      recommendedActions.push('CREATE_OR_ACTIVATE_YEAR');
    } else if (!input.currentAcademicYear) {
      const today = new Date();
      if (input.activeYear.startDate > today) {
        status = 'future_active_year';
        blockers.push('ACTIVE_YEAR_STARTS_IN_FUTURE');
        recommendedActions.push('WAIT_FOR_YEAR_START_OR_ACTIVATE_APPROVED_YEAR');
      } else if (input.activeYear.endDate < today) {
        status = 'expired_active_year';
        blockers.push('ACTIVE_YEAR_HAS_EXPIRED');
        recommendedActions.push('CLOSE_EXPIRED_YEAR_AND_PREPARE_NEXT_YEAR');
      } else {
        status = 'no_current_year';
        blockers.push('NO_DATE_EFFECTIVE_ACTIVE_YEAR');
        recommendedActions.push('REVIEW_YEAR_DATES_AND_STATUS');
      }
    } else if (!input.activeTerms.length) {
      status = 'missing_term_configuration';
      blockers.push('NO_ACTIVE_TERM_CONFIGURED');
      recommendedActions.push('CONFIGURE_TERM');
    } else if (!input.currentTerm) {
      status = 'between_terms';
      recommendedActions.push('REVIEW_NEXT_TERM_DATES');
    }

    if (!input.checks.structure) {
      blockers.push('SCHOOL_STRUCTURE_INCOMPLETE');
      recommendedActions.push('CONFIGURE_GRADES_AND_CLASSES');
      if (status === 'ready') status = 'structure_incomplete';
    }
    if (!input.checks.identity) {
      blockers.push('SCHOOL_IDENTITY_INCOMPLETE');
      recommendedActions.push('COMPLETE_SCHOOL_IDENTITY');
      if (status === 'ready') status = 'identity_incomplete';
    }
    if (!input.checks.grading) {
      blockers.push('GRADING_CONFIGURATION_INCOMPLETE');
      recommendedActions.push('CONFIGURE_GRADING_SCALE');
      if (status === 'ready') status = 'grading_incomplete';
    }

    return {
      readyToday: status === 'ready',
      status,
      blockers: Array.from(new Set(blockers)),
      recommendedActions: Array.from(new Set(recommendedActions)),
    };
  }
}
