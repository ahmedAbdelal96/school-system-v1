import type { ComboboxOption } from '@/components/ui/searchable-combobox';
import { academicYearsApi } from '@/lib/api/academic-years';
import { classesApi } from '@/lib/api/classes';
import { feesFinanceApi } from '@/lib/api/fees-finance';
import { gradeLevelsApi } from '@/lib/api/grade-levels';
import { studentsApi } from '@/lib/api/students';

/**
 * Server-searched combobox loaders for fees finance. Every loader asks
 * the backend with the typed text (name/code) and takes one small page,
 * so nobody is capped at the first 100 rows and nobody types a UUID.
 */

const PAGE = 30;

function localized(locale: string, nameAr?: string | null, name?: string | null) {
  return locale.startsWith('ar') && nameAr ? nameAr : name || nameAr || '';
}

export function loadStudentOptions(locale: string) {
  return async (search: string): Promise<ComboboxOption[]> => {
    const response = await studentsApi.getAll({ page: 1, limit: PAGE, search: search || undefined });
    return (response.data.data || []).map((student) => ({
      value: student.id,
      label: localized(locale, student.user?.nameAr, student.user?.fullName) || student.studentCode,
      description: [
        student.studentCode,
        localized(locale, student.gradeLevel?.nameAr, student.gradeLevel?.name),
        localized(locale, student.class?.nameAr, student.class?.name),
      ]
        .filter(Boolean)
        .join(' · '),
    }));
  };
}

export type AcademicYearOption = ComboboxOption & { startDate?: string; endDate?: string };

export function loadAcademicYearOptions(locale: string) {
  return async (search: string): Promise<AcademicYearOption[]> => {
    const data = await academicYearsApi.getAll({ page: 1, limit: PAGE, search: search || undefined });
    return (data.data || []).map((year) => ({
      value: year.id,
      label: localized(locale, year.nameAr, year.name),
      description: year.status ? String(year.status) : undefined,
      startDate: year.startDate,
      endDate: year.endDate,
    }));
  };
}

export function loadGradeLevelOptions(locale: string) {
  return async (search: string): Promise<ComboboxOption[]> => {
    const response = await gradeLevelsApi.getAll({
      page: 1,
      limit: PAGE,
      search: search || undefined,
      includeDeleted: false,
      sortBy: 'name',
      sortOrder: 'asc',
    });
    return (response.data.data || []).map((grade) => ({
      value: grade.id,
      label: localized(locale, grade.nameAr, grade.name),
    }));
  };
}

export function loadClassOptions(locale: string, gradeLevelId?: string) {
  return async (search: string): Promise<ComboboxOption[]> => {
    const response = await classesApi.getAll({
      page: 1,
      limit: PAGE,
      search: search || undefined,
      gradeLevelId: gradeLevelId || undefined,
      sortBy: 'name',
      sortOrder: 'asc',
    });
    return (response.data.data || []).map((row: any) => ({
      value: row.id,
      label: localized(locale, row.nameAr, row.name),
      description: localized(locale, row.gradeLevel?.nameAr, row.gradeLevel?.name) || undefined,
    }));
  };
}

export type StructureOption = ComboboxOption & {
  academicYearId?: string | null;
  gradeLevelId?: string | null;
  classId?: string | null;
  scope?: string;
  feeType?: string;
  amount?: number;
  currency?: string;
};

export function loadStructureOptions(locale: string) {
  return async (search: string): Promise<StructureOption[]> => {
    const response = await feesFinanceApi.listStructures({
      page: 1,
      limit: PAGE,
      search: search || undefined,
    });
    return (response.data.data || []).map((structure: any) => ({
      value: structure.id,
      label: localized(locale, structure.titleAr, structure.title) || structure.feeType,
      description: [structure.feeType, structure.amount != null ? String(structure.amount) : '']
        .filter(Boolean)
        .join(' · '),
      academicYearId: structure.academicYearId,
      gradeLevelId: structure.gradeLevelId,
      classId: structure.classId,
      scope: structure.scope,
      feeType: structure.feeType,
      amount: structure.amount != null ? Number(structure.amount) : undefined,
      currency: structure.currency,
    }));
  };
}

export function loadFeeTypeOptions() {
  return async (search: string): Promise<ComboboxOption[]> => {
    const rows = await feesFinanceApi.listFeeTypes().then((res) => res.data);
    const needle = search.trim().toLowerCase();
    return rows
      .filter((row) => !needle || row.feeType.toLowerCase().includes(needle))
      .map((row) => ({ value: row.feeType, label: row.feeType }));
  };
}

export function formatMoney(locale: string, amount: number, currency?: string) {
  try {
    return new Intl.NumberFormat(locale.startsWith('ar') ? 'ar-EG' : 'en-US', {
      style: currency ? 'currency' : 'decimal',
      currency: currency || undefined,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${amount.toLocaleString()}${currency ? ` ${currency}` : ''}`;
  }
}

export function roundMoney(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}
