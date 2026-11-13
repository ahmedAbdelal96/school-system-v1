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
  ) {}

  async get(schoolId: string) {
    const school = await this.prisma.schools.findUnique({ where: { id: schoolId } });
    if (!school || school.deletedAt) throw new NotFoundException('School not found');

    const [settings, years, terms, gradeLevels, classes, scales] = await Promise.all([
      this.prisma.schoolSettings.findUnique({ where: { schoolId } }),
      this.prisma.academicYears.findMany({ where: { schoolId, deletedAt: null } }),
      this.prisma.academicTerms.findMany({ where: { schoolId, deletedAt: null } }),
      this.prisma.gradeLevels.findMany({ where: { schoolId, isDeleted: false } }),
      this.prisma.classes.findMany({ where: { schoolId, isDeleted: false } }),
      this.prisma.gradingScales.findMany({
        where: { schoolId },
        include: { gradingScaleItems: true },
      }),
    ]);

    const activeYear = years.find((year) => year.status === 'active');
    const activeTerm = activeYear
      ? terms.find((term) => term.academicYearId === activeYear.id && term.status === 'active')
      : undefined;
    const snapshot = (settings?.setupProgress ?? {}) as SetupSnapshot;
    const checks = {
      identity: Boolean(school.name?.trim()),
      calendar: Boolean(activeYear && activeTerm),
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

    return {
      status: settings?.setupStatus ?? 'not_started',
      ready,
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
      currentAcademicYear: activeYear ?? null,
      currentTerm: activeTerm ?? null,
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
          setupStatus: 'in_progress',
          setupProgress: { completedSteps, lastSavedAt: new Date().toISOString() },
        },
        update: {
          ...settingsData,
          setupStatus: 'in_progress',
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
}
