'use client';

/**
 * Class roster printing: one class from its details screen, or
 * every class roster in one bulk document from the classes list
 * (one page per class). Data is the real enrolled students fetched
 * per class; empty classes are listed honestly as empty.
 */
import { useLocale, useTranslations } from 'next-intl';
import { ExcelButton, PrintButton, PrintTable } from '@/features/printing';
import { fetchAllClasses, fetchAllStudents } from '@/lib/api/entity-lookups';
import { localizedName } from '@/features/curriculum/components/YearGradeSelectors';

type StudentRow = Record<string, unknown>;

function studentName(row: StudentRow, isAr: boolean): string {
  const user = (row.user ?? row.users ?? {}) as Record<string, unknown>;
  const name = typeof user.fullName === 'string' ? user.fullName : '';
  const nameAr = typeof user.nameAr === 'string' ? user.nameAr : '';
  return (isAr ? nameAr || name : name || nameAr) || '—';
}

function useRosterRows() {
  const locale = useLocale();
  const t = useTranslations('printing');
  const isAr = locale.startsWith('ar');
  const headers = [
    '#',
    t('roster.studentName'),
    t('roster.studentCode'),
    t('roster.gender'),
    t('roster.status'),
  ];
  const toRows = (students: StudentRow[]): string[][] =>
    students.map((student, index) => [
      String(index + 1),
      studentName(student, isAr),
      typeof student.studentCode === 'string' ? student.studentCode : '—',
      student.gender === 'Male' || student.gender === 'male'
        ? t('roster.male')
        : student.gender === 'Female' || student.gender === 'female'
          ? t('roster.female')
          : typeof student.gender === 'string' && student.gender
            ? student.gender
            : '—',
      typeof student.status === 'string' ? student.status : '—',
    ]);
  return { headers, toRows };
}

export function ClassRosterPrintActions({
  classId,
  classLabel,
  gradeLabel,
}: {
  classId: string;
  classLabel: string;
  gradeLabel?: string;
}) {
  const t = useTranslations('printing');
  const { headers, toRows } = useRosterRows();
  const title = `${t('roster.roster')} — ${classLabel}`;

  const fetchRoster = async () => {
    const students = (await fetchAllStudents({ classId })) as StudentRow[];
    return toRows(students);
  };

  return (
    <>
      <PrintButton
        label={t('roster.roster')}
        title={title}
        contextLines={[gradeLabel ?? '']}
        documentType="class-roster"
        referenceId={classId}
        prepare={async () => {
          const rows = await fetchRoster();
          return {
            overview: [{ label: t('roster.studentsCount'), value: String(rows.length) }],
            content: (
              <PrintTable
                headers={headers}
                align={['center', 'start', 'center', 'center', 'center']}
                rows={rows}
              />
            ),
          };
        }}
      />
      <ExcelButton
        filename={title}
        sheets={async () => {
          const rows = await fetchRoster();
          return [
            {
              name: t('roster.roster'),
              title,
              contextLines: [gradeLabel ?? ''],
              headers,
              rows,
            },
          ];
        }}
      />
    </>
  );
}

export function AllClassRostersPrintButton() {
  const t = useTranslations('printing');
  const locale = useLocale();
  const { headers, toRows } = useRosterRows();

  const prepare = async () => {
    const classRows = (await fetchAllClasses()) as Array<Record<string, unknown>>;
    const classes = classRows
      .map((row) => ({
        id: String(row.id ?? ''),
        label:
          localizedName(
            locale,
            typeof row.name === 'string' ? row.name : undefined,
            typeof row.nameAr === 'string' ? row.nameAr : null,
          ) || String(row.id ?? ''),
      }))
      .filter((row) => row.id);
    const rosters: Array<{ label: string; rows: string[][] }> = [];
    for (let i = 0; i < classes.length; i += 5) {
      const chunk = classes.slice(i, i + 5);
      const results = await Promise.all(
        chunk.map(async (item) => {
          const students = (await fetchAllStudents({
            classId: item.id,
          })) as StudentRow[];
          return { label: item.label, rows: toRows(students) };
        }),
      );
      rosters.push(...results);
    }
    if (rosters.length === 0) throw new Error('no-classes');
    const totalStudents = rosters.reduce((sum, item) => sum + item.rows.length, 0);
    return {
      overview: [
        { label: t('roster.classesCount'), value: String(rosters.length) },
        { label: t('roster.studentsCount'), value: String(totalStudents) },
      ],
      countLabel: `${rosters.length} • ${totalStudents}`,
      content: (
        <div>
          {rosters.map((roster, index) => (
            <div
              key={`${roster.label}-${index}`}
              className={index < rosters.length - 1 ? 'printing-page-break' : ''}
            >
              <h3 className="mb-3 text-center text-lg font-extrabold text-gray-900">
                {t('roster.roster')} — {roster.label} ({roster.rows.length})
              </h3>
              {roster.rows.length > 0 ? (
                <PrintTable
                  headers={headers}
                  align={['center', 'start', 'center', 'center', 'center']}
                  rows={roster.rows}
                />
              ) : (
                <p className="text-center text-sm text-gray-500">—</p>
              )}
            </div>
          ))}
        </div>
      ),
    };
  };

  return (
    <PrintButton
      label={t('roster.rosterAll')}
      title={t('roster.rosterAll')}
      documentType="class-rosters-all"
      prepare={prepare}
    />
  );
}
