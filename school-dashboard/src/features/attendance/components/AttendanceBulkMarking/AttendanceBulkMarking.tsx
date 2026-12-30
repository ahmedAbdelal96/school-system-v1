'use client';

import { startTransition, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { useLocale } from 'next-intl';
import { useRouter } from 'next/navigation';
import { CheckCircle2, Clock, RotateCcw, Save, Search, UserRoundCheck, XCircle } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Input } from '@/components/ui/input';
import Select from '@/components/form/Select';
import { useTeacherClassStudents, useTeacherClasses } from '@/lib/api/hooks/use-classes';
import { useBulkCheckIn } from '@/lib/api/hooks/use-attendance';
import { useMe } from '@/lib/api/hooks/use-auth';
import { useClassTimetable, useMyCurrentLesson } from '@/lib/api/hooks/use-timetables';
import { attendanceApi } from '@/lib/api/attendance';
import { studentsApi } from '@/lib/api/students';
import { classesApi } from '@/lib/api/classes';
import { AttendanceLocationType, AttendanceStatus, RecordingMethod } from '@/types/attendance';
import type { StudentEntity } from '@/types/students';
import type { TimetableEntity } from '@/types/timetable';

type BulkStatus = AttendanceStatus | 'Excused';
type StatusFilter = 'all' | 'unmarked' | BulkStatus;

const DEFAULT_ATTENDANCE_TIME = '08:00';

type AttendanceContextSource = 'current-lesson' | 'last-used' | 'manual';

function readLastUsedContext(role: string): { classId: string; sessionId: string } | null {
  try {
    const raw = window.localStorage.getItem(`attendance-bulk-last:${role}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { classId?: string; sessionId?: string };
    return parsed.classId ? { classId: parsed.classId, sessionId: parsed.sessionId ?? '' } : null;
  } catch {
    return null;
  }
}

function saveLastUsedContext(role: string, classId: string, sessionId: string): void {
  try {
    window.localStorage.setItem(
      `attendance-bulk-last:${role}`,
      JSON.stringify({ classId, sessionId }),
    );
  } catch {
    // Local remembering is a convenience only.
  }
}

const statusOrder: BulkStatus[] = [
  AttendanceStatus.Present,
  AttendanceStatus.Absent,
  AttendanceStatus.Late,
  'Excused',
];

const statusMeta: Record<
  BulkStatus,
  { en: string; ar: string; color: string; selected: string; icon: React.ReactNode }
> = {
  Present: {
    en: 'Present',
    ar: 'حاضر',
    color: 'text-success-600',
    selected: 'border-success-300 bg-success-50',
    icon: <CheckCircle2 className="h-4 w-4" />,
  },
  Absent: {
    en: 'Absent',
    ar: 'غائب',
    color: 'text-error-600',
    selected: 'border-error-300 bg-error-50',
    icon: <XCircle className="h-4 w-4" />,
  },
  Late: {
    en: 'Late',
    ar: 'متأخر',
    color: 'text-warning-600',
    selected: 'border-warning-300 bg-warning-50',
    icon: <Clock className="h-4 w-4" />,
  },
  Excused: {
    en: 'Excused',
    ar: 'بعذر',
    color: 'text-blue-600',
    selected: 'border-blue-300 bg-blue-50',
    icon: <UserRoundCheck className="h-4 w-4" />,
  },
};

const statusFilters: Array<{ value: StatusFilter; en: string; ar: string }> = [
  { value: 'all', en: 'All', ar: 'الكل' },
  { value: 'unmarked', en: 'Unmarked', ar: 'غير محدد' },
  { value: AttendanceStatus.Present, en: 'Present', ar: 'حاضر' },
  { value: AttendanceStatus.Absent, en: 'Absent', ar: 'غائب' },
  { value: AttendanceStatus.Late, en: 'Late', ar: 'متأخر' },
  { value: 'Excused', en: 'Excused', ar: 'بعذر' },
];

interface AttendanceBulkMarkingProps {
  role: 'admin' | 'teacher';
  manualEntryHref?: string;
}

function getTodayDateString(): string {
  return new Date().toISOString().slice(0, 10);
}

function normalizeClockValue(value?: string | null, locale: string = 'en'): string {
  if (!value) return '';
  if (/^\d{2}:\d{2}/.test(value)) {
    return value.slice(0, 5);
  }

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return '';
  }

  return parsed.toLocaleTimeString(locale === 'ar' ? 'ar-EG' : 'en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

function getDayOfWeek(dateValue: string): string {
  const date = new Date(`${dateValue}T00:00:00`);
  const weekDays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  return weekDays[date.getDay()] || 'Monday';
}

function getDateBounds(dateValue: string): { start: string; end: string } {
  const start = new Date(`${dateValue}T00:00:00`);
  const end = new Date(`${dateValue}T23:59:59.999`);
  return { start: start.toISOString(), end: end.toISOString() };
}

function getSessionTimestampIso(dateValue: string, session?: TimetableEntity): string {
  const sessionTime = normalizeClockValue(session?.startTime) || DEFAULT_ATTENDANCE_TIME;
  const parsed = new Date(`${dateValue}T${sessionTime}:00`);

  if (Number.isNaN(parsed.getTime())) {
    return new Date(`${dateValue}T${DEFAULT_ATTENDANCE_TIME}:00`).toISOString();
  }

  return parsed.toISOString();
}

function areAttendanceMapsEqual(
  current: Record<string, BulkStatus>,
  baseline: Record<string, BulkStatus>,
): boolean {
  const currentKeys = Object.keys(current);
  const baselineKeys = Object.keys(baseline);

  if (currentKeys.length !== baselineKeys.length) return false;
  return currentKeys.every((key) => current[key] === baseline[key]);
}

export function AttendanceBulkMarking({ role, manualEntryHref }: AttendanceBulkMarkingProps) {
  const locale = useLocale();
  const router = useRouter();
  const { data: me } = useMe();
  const schoolId = me?.user?.schoolId;

  const [classId, setClassId] = useState('');
  const [selectedDate, setSelectedDate] = useState(getTodayDateString());
  const [sessionId, setSessionId] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [attendance, setAttendance] = useState<Record<string, BulkStatus>>({});
  const [baselineAttendance, setBaselineAttendance] = useState<Record<string, BulkStatus>>({});
  const [hasSaved, setHasSaved] = useState(false);
  const [contextSource, setContextSource] = useState<AttendanceContextSource>('manual');
  const contextPrefilledRef = useRef(false);

  const bulkCheckIn = useBulkCheckIn({ suppressSuccessToast: false, suppressErrorToast: false });
  // All classes, page by page — no selectable-list cap.
  const {
    data: adminClassesData,
    isLoading: isAdminClassesLoading,
    isError: isAdminClassesError,
  } = useQuery({
    queryKey: ['attendance-bulk-classes'],
    enabled: role === 'admin',
    queryFn: async () => {
      const all = [];
      let page = 1;
      let totalPages = 1;
      do {
        const response = await classesApi.getAll({ page, limit: 50, sortBy: 'name', sortOrder: 'asc' });
        all.push(...response.data.data);
        totalPages = response.data.totalPages || 1;
        page += 1;
      } while (page <= totalPages);
      return all;
    },
  });
  const { data: myLessonContext, isLoading: isMyLessonLoading } = useMyCurrentLesson(
    role === 'teacher',
  );
  const {
    data: teacherClassesData,
    isLoading: isTeacherClassesLoading,
    isError: isTeacherClassesError,
  } = useTeacherClasses({ enabled: role === 'teacher' });
  const { data: classSessions, isLoading: isSessionsLoading } = useClassTimetable(classId);
  const {
    data: teacherRosterData,
    isLoading: isTeacherRosterLoading,
    isError: isTeacherRosterError,
  } = useTeacherClassStudents(classId, { enabled: role === 'teacher' && !!classId });

  const classes = role === 'teacher' ? teacherClassesData ?? [] : adminClassesData ?? [];
  const isClassesLoading = role === 'teacher' ? isTeacherClassesLoading : isAdminClassesLoading;
  const isClassesError = role === 'teacher' ? isTeacherClassesError : isAdminClassesError;
  const lessonClassOption =
    myLessonContext?.lesson?.classId &&
    !classes.some((c) => c.id === myLessonContext.lesson?.classId)
      ? [
          {
            value: myLessonContext.lesson.classId,
            label:
              (locale === 'ar'
                ? myLessonContext.lesson.classNameAr || myLessonContext.lesson.className
                : myLessonContext.lesson.className) || myLessonContext.lesson.classId,
          },
        ]
      : [];
  const classOptions = [
    { value: '', label: locale === 'ar' ? 'اختر الفصل' : 'Select class' },
    ...classes.map((c) => ({
      value: c.id,
      label: locale === 'ar' ? (c.nameAr || c.name) : c.name,
    })),
    ...lessonClassOption,
  ];

  const selectedClass = classes.find((item) => item.id === classId);
  const selectedDay = getDayOfWeek(selectedDate);

  const sessionsForDay = (classSessions || [])
    .filter((session) => session.dayOfWeek === selectedDay)
    .sort((a, b) => {
      const aTime = normalizeClockValue(a.startTime) || '99:99';
      const bTime = normalizeClockValue(b.startTime) || '99:99';
      return aTime.localeCompare(bTime);
    });

  const sessionOptions = [
    { value: '', label: locale === 'ar' ? 'بدون حصة محددة (اليوم كامل)' : 'No specific session (full day)' },
    ...sessionsForDay.map((session) => {
      const start = normalizeClockValue(session.startTime, locale);
      const end = normalizeClockValue(session.endTime, locale);
      const subject = locale === 'ar' ? (session.subjectName || 'حصة') : (session.subjectName || 'Session');
      return {
        value: session.id,
        label: `${subject} (${start}-${end})`,
      };
    }),
  ];

  const selectedSession = sessionsForDay.find((session) => session.id === sessionId);

  const rosterQuery = useQuery({
    queryKey: ['attendance-roster', classId],
    enabled: !!classId && (role === 'admin' || isTeacherRosterError),
    queryFn: async () => {
      let page = 1;
      const limit = 50;
      let totalPages = 1;
      const all: StudentEntity[] = [];

      do {
        const response = await studentsApi.getAll({ classId, page, limit, sortBy: 'createdAt', sortOrder: 'asc' });
        const payload = response.data;
        all.push(...payload.data);
        totalPages = payload.meta?.totalPages || 1;
        page += 1;
      } while (page <= totalPages);

      return all;
    },
  });

  const existingAttendanceQuery = useQuery({
    queryKey: ['attendance-existing-class', classId, selectedDate],
    enabled: !!classId,
    staleTime: 30_000,
    refetchOnWindowFocus: false,
    queryFn: async () => {
      const { start, end } = getDateBounds(selectedDate);
      const all = [];
      let page = 1;
      let totalPages = 1;
      const limit = 50;

      do {
        const response = await attendanceApi.getAll({
          page,
          limit,
          locationType: AttendanceLocationType.Class,
          locationId: classId,
          eventType: 'CheckIn' as any,
          dateFrom: start,
          dateTo: end,
          sortBy: 'timestamp',
          sortOrder: 'desc',
        });

        const payload = response.data;
        all.push(...payload.data);
        totalPages = payload.totalPages || 1;
        page += 1;
      } while (page <= totalPages);

      return all;
    },
  });

  const students = useMemo(
    () =>
      role === 'teacher' && !isTeacherRosterError
        ? teacherRosterData?.data ?? []
        : rosterQuery.data ?? [],
    [role, isTeacherRosterError, teacherRosterData?.data, rosterQuery.data],
  );
  const studentIdsKey = students.map((student) => student.id).join(',');

  const existingAttendanceMap = useMemo<Record<string, BulkStatus>>(() => {
    const existingRecords = existingAttendanceQuery.data ?? [];
    const scopedRecords = sessionId
      ? existingRecords.filter((record) => record.timetableId === sessionId)
      : existingRecords;

    const map: Record<string, BulkStatus> = {};

    for (const record of scopedRecords) {
      if (!record.studentId || map[record.studentId]) continue;
      if (!record.status) continue;

      if (
        record.status === AttendanceStatus.Present ||
        record.status === AttendanceStatus.Absent ||
        record.status === AttendanceStatus.Late ||
        record.status === 'Excused'
      ) {
        map[record.studentId] = record.status as BulkStatus;
      }
    }

    return map;
  }, [existingAttendanceQuery.data, sessionId]);

  // Open on «حصتي الآن» for a teacher (timetable or dated cover), else
  // the last class/session used on this device.
  useEffect(() => {
    if (contextPrefilledRef.current || classId) return;
    if (role === 'teacher' && isMyLessonLoading) return;
    if (isClassesLoading) return;

    const lesson = role === 'teacher' ? myLessonContext?.lesson : null;
    if (lesson?.classId) {
      contextPrefilledRef.current = true;
      setClassId(lesson.classId);
      setSessionId(lesson.id);
      setContextSource('current-lesson');
      return;
    }

    const lastUsed = readLastUsedContext(role);
    if (lastUsed && classOptions.some((option) => option.value === lastUsed.classId)) {
      contextPrefilledRef.current = true;
      setClassId(lastUsed.classId);
      setSessionId(lastUsed.sessionId);
      setContextSource('last-used');
    }
    // classOptions is derived each render; the ref guards single prefill.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [role, classId, isMyLessonLoading, isClassesLoading, myLessonContext]);

  useEffect(() => {
    if (classId) saveLastUsedContext(role, classId, sessionId);
  }, [role, classId, sessionId]);

  useEffect(() => {
    if (!classId) return;
    if (existingAttendanceQuery.isLoading) return;

    startTransition(() => {
      if (Object.keys(existingAttendanceMap).length > 0) {
        setAttendance(existingAttendanceMap);
      } else {
        // New capture: everyone starts Present — mark exceptions only.
        const allPresent: Record<string, BulkStatus> = {};
        for (const student of students) {
          allPresent[student.id] = AttendanceStatus.Present;
        }
        setAttendance(allPresent);
      }
      setBaselineAttendance(existingAttendanceMap);
      setHasSaved(false);
    });
    // students identity changes per render in some paths; key on ids.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    classId,
    selectedDate,
    sessionId,
    existingAttendanceMap,
    existingAttendanceQuery.isLoading,
    studentIdsKey,
  ]);

  const visibleStudents = useMemo(() => {
    const normalizedSearch = searchTerm.trim().toLowerCase();

    return students.filter((student) => {
      const status = attendance[student.id];

      if (statusFilter === 'unmarked' && status) return false;
      if (statusFilter !== 'all' && statusFilter !== 'unmarked' && status !== statusFilter) {
        return false;
      }

      if (!normalizedSearch) return true;

      const fullName = (student.user?.fullName || '').toLowerCase();
      const nameAr = (student.user?.nameAr || '').toLowerCase();
      const email = (student.user?.email || '').toLowerCase();
      const lookup = `${fullName} ${nameAr} ${email} ${student.id}`;

      return lookup.includes(normalizedSearch);
    });
  }, [students, attendance, searchTerm, statusFilter]);

  const counts = useMemo(() => {
    return statusOrder.reduce(
      (acc, status) => {
        acc[status] = Object.values(attendance).filter((entry) => entry === status).length;
        return acc;
      },
      { Present: 0, Absent: 0, Late: 0, Excused: 0 } as Record<BulkStatus, number>,
    );
  }, [attendance]);

  const unmarkedCount = students.length - Object.keys(attendance).length;
  const hasUnsavedChanges = !areAttendanceMapsEqual(attendance, baselineAttendance);
  const canSave =
    !!schoolId &&
    !!classId &&
    students.length > 0 &&
    Object.keys(attendance).length > 0 &&
    hasUnsavedChanges &&
    !bulkCheckIn.isPending;
  const markedCount = Object.keys(attendance).length;
  const hasExistingAttendance = Object.keys(baselineAttendance).length > 0;

  const markAll = (status: BulkStatus) => {
    const next: Record<string, BulkStatus> = {};
    for (const student of students) {
      next[student.id] = status;
    }
    setAttendance(next);
    setHasSaved(false);
  };

  const resetAll = () => {
    setAttendance({});
    setHasSaved(false);
  };

  const saveAll = async () => {
    if (!schoolId || !classId) return;

    const timestampIso = getSessionTimestampIso(selectedDate, selectedSession);

    const records = Object.entries(attendance).map(([studentId, status]) => ({
      studentId,
      schoolId,
      status,
      method: RecordingMethod.Manual,
      locationType: AttendanceLocationType.Class,
      locationId: classId,
      locationName: selectedClass?.name || undefined,
      timestamp: timestampIso,
      timetableId: sessionId || undefined,
    }));

    await bulkCheckIn.mutateAsync({ records });
    setBaselineAttendance(attendance);
    setHasSaved(true);

    if (role === 'admin') {
      router.push(`/${locale}/admin/attendance`);
      return;
    }

    router.push(`/${locale}/teacher/attendance/records`);
  };

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">
            {locale === 'ar' ? 'تسجيل حضور الفصل' : 'Quick Class Attendance'}
          </h1>
          <p className="text-sm text-text-secondary">
            {role === 'admin'
              ? locale === 'ar'
                ? 'وضع التشغيل الأساسي للإدارة: تسجيل جماعي سريع للفصل'
                : 'Primary admin mode: fast roster-based attendance marking'
              : locale === 'ar'
                ? 'وضع المعلم اليومي: تسجيل جماعي سريع للفصل'
                : 'Teacher daily mode: fast roster-based attendance marking'}
          </p>
        </div>

        <div className="flex gap-2">
          {manualEntryHref ? (
            <Link href={manualEntryHref}>
              <Button variant="outline">
                {locale === 'ar' ? 'فتح الإدخال اليدوي' : 'Open Manual Entry'}
              </Button>
            </Link>
          ) : null}
        </div>
      </div>

      <Card>
        <CardContent className="p-5">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <label className="mb-2 block text-sm font-medium text-text-primary">
                {locale === 'ar' ? 'الفصل' : 'Class'}
              </label>
              <Select
                options={classOptions}
                value={classId}
                onChange={(value) => {
                  contextPrefilledRef.current = true;
                  setContextSource('manual');
                  setClassId(value);
                  setSessionId('');
                  setSearchTerm('');
                  setStatusFilter('all');
                  setAttendance({});
                  setBaselineAttendance({});
                  setHasSaved(false);
                }}
                placeholder={locale === 'ar' ? 'اختر الفصل' : 'Select class'}
                disabled={isClassesLoading}
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-text-primary">
                {locale === 'ar' ? 'التاريخ' : 'Date'}
              </label>
              <Input
                type="date"
                value={selectedDate}
                onChange={(event) => {
                  setSelectedDate(event.target.value || getTodayDateString());
                  setHasSaved(false);
                }}
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-text-primary">
                {locale === 'ar' ? 'الحصة / الجلسة' : 'Session / Period'}
              </label>
              <Select
                options={sessionOptions}
                value={sessionId}
                onChange={(value) => {
                  setSessionId(value);
                  setHasSaved(false);
                }}
                placeholder={locale === 'ar' ? 'اختر الحصة' : 'Select session'}
                disabled={!classId || isSessionsLoading}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {classId ? (
        <>
          <Card>
            <CardContent className="space-y-4 p-5">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border-light bg-surface-elevated p-3">
                <div className="text-sm text-text-secondary">
                  <span className="font-medium text-text-primary">{locale === 'ar' ? 'السياق:' : 'Context:'}</span>{' '}
                  {locale === 'ar' ? (selectedClass?.nameAr || selectedClass?.name) : selectedClass?.name}
                  {' • '}
                  {selectedDate}
                  {' • '}
                  {sessionId
                    ? locale === 'ar'
                      ? 'حصة محددة'
                      : 'Specific session'
                    : locale === 'ar'
                      ? 'اليوم كامل'
                      : 'Full day'}
                  {' • '}
                  {hasExistingAttendance
                    ? locale === 'ar'
                      ? 'وضع مراجعة سجل موجود'
                      : 'Revisiting existing attendance'
                    : locale === 'ar'
                      ? 'الكل حاضر افتراضيًا — علّم الاستثناءات فقط'
                      : 'Everyone Present by default — mark exceptions only'}
                  {contextSource === 'current-lesson' && myLessonContext?.lesson ? (
                    <span className="ms-2 rounded-full bg-primary/10 px-2 py-0.5 font-medium text-primary">
                      {locale === 'ar'
                        ? myLessonContext.relation === 'current'
                          ? 'حصتي الآن'
                          : myLessonContext.relation === 'next'
                            ? 'حصتي التالية اليوم'
                            : 'آخر حصة لي اليوم'
                        : myLessonContext.relation === 'current'
                          ? 'My lesson now'
                          : myLessonContext.relation === 'next'
                            ? 'My next lesson today'
                            : 'My last lesson today'}
                      {' • '}
                      {locale === 'ar'
                        ? myLessonContext.lesson.subjectNameAr || myLessonContext.lesson.subjectName
                        : myLessonContext.lesson.subjectName}
                      {' • '}
                      {myLessonContext.lesson.startTime}–{myLessonContext.lesson.endTime}
                      {myLessonContext.lesson.isSubstitution
                        ? locale === 'ar'
                          ? ' • بديل'
                          : ' • cover'
                        : ''}
                    </span>
                  ) : contextSource === 'last-used' ? (
                    <span className="ms-2 rounded-full bg-surface-secondary px-2 py-0.5 font-medium">
                      {locale === 'ar' ? 'آخر فصل استخدمته' : 'Last class you used'}
                    </span>
                  ) : null}
                </div>
                {existingAttendanceQuery.isLoading ? (
                  <span className="text-xs text-text-muted">
                    {locale === 'ar' ? 'جارٍ تحميل حضور اليوم...' : 'Loading existing attendance...'}
                  </span>
                ) : null}
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute inset-y-0 left-3 my-auto h-4 w-4 text-text-muted" />
                  <Input
                    value={searchTerm}
                    onChange={(event) => setSearchTerm(event.target.value)}
                    placeholder={
                      locale === 'ar'
                        ? 'ابحث باسم الطالب أو الكود أو البريد'
                        : 'Search by student name, code, or email'
                    }
                    className="pl-10"
                  />
                </div>

                <div className="flex flex-wrap gap-2">
                  {statusFilters.map((filter) => {
                    const isSelected = statusFilter === filter.value;
                    const filterCount =
                      filter.value === 'all'
                        ? students.length
                        : filter.value === 'unmarked'
                          ? unmarkedCount
                          : counts[filter.value];

                    return (
                      <button
                        key={filter.value}
                        type="button"
                        onClick={() => setStatusFilter(filter.value)}
                        className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                          isSelected
                            ? 'border-primary bg-primary/10 text-primary'
                            : 'border-border-light bg-surface-primary text-text-secondary hover:bg-surface-secondary'
                        }`}
                      >
                        {locale === 'ar' ? filter.ar : filter.en} ({filterCount})
                      </button>
                    );
                  })}
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border-light bg-surface-elevated p-3">
            <div className="flex flex-wrap items-center gap-3 text-sm">
              {statusOrder.map((status) => (
                <span key={status} className={`flex items-center gap-1 ${statusMeta[status].color}`}>
                  {statusMeta[status].icon}
                  {counts[status]} {locale === 'ar' ? statusMeta[status].ar : statusMeta[status].en}
                </span>
              ))}
              {unmarkedCount > 0 ? (
                <span className="text-text-muted">
                  {unmarkedCount} {locale === 'ar' ? 'غير محدد' : 'unmarked'}
                </span>
              ) : null}
              {hasSaved ? (
                <span className="rounded-full bg-success-50 px-2 py-1 text-xs font-medium text-success-700">
                  {locale === 'ar' ? 'تم الحفظ' : 'Saved'}
                </span>
              ) : null}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={() => markAll(AttendanceStatus.Present)}>
                {locale === 'ar' ? 'تحديد الكل حاضر' : 'Mark All Present'}
              </Button>
              <Button size="sm" variant="outline" onClick={() => markAll(AttendanceStatus.Absent)}>
                {locale === 'ar' ? 'تحديد الكل غائب' : 'Mark All Absent'}
              </Button>
              <Button size="sm" variant="outline" onClick={resetAll}>
                <RotateCcw className="me-1 h-3.5 w-3.5" />
                {locale === 'ar' ? 'إعادة تعيين' : 'Reset All'}
              </Button>
            </div>
          </div>

          {isClassesError || isTeacherRosterError || rosterQuery.isError ? (
            <div className="rounded-xl border border-error-200 bg-error-50 p-6 text-sm text-error-700">
              {locale === 'ar'
                ? 'تعذر تحميل قائمة الطلاب لهذا الفصل. تأكد من أن الفصل مرتبط بحسابك.'
                : 'Failed to load students for this class. Make sure the class is assigned to your account.'}
            </div>
          ) : isTeacherRosterLoading || rosterQuery.isLoading ? (
            <div className="space-y-2">
              {[1, 2, 3, 4, 5].map((key) => (
                <Skeleton key={key} className="h-20 w-full rounded-xl" />
              ))}
            </div>
          ) : students.length === 0 ? (
            <div className="rounded-xl border border-border-light bg-surface-elevated p-12 text-center text-sm text-text-secondary">
              {locale === 'ar' ? 'لا يوجد طلاب في هذا الفصل' : 'No students found for this class'}
            </div>
          ) : visibleStudents.length === 0 ? (
            <div className="rounded-xl border border-border-light bg-surface-elevated p-12 text-center text-sm text-text-secondary">
              {locale === 'ar'
                ? 'لا توجد نتائج مطابقة للبحث/الفلتر الحالي'
                : 'No roster results match the current search/filter'}
            </div>
          ) : (
            <div className="space-y-2">
              {visibleStudents.map((student, index) => {
                const status = attendance[student.id];
                return (
                  <Card key={student.id} className={status ? statusMeta[status].selected : ''}>
                    <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        <span className="w-6 shrink-0 text-center text-xs text-text-muted">{index + 1}</span>
                        <Avatar className="h-9 w-9 shrink-0">
                          <AvatarImage src={student.user?.avatar ?? ''} alt={student.user?.fullName || student.id} />
                          <AvatarFallback>{(student.user?.fullName || 'S').charAt(0)}</AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-text-primary">
                            {locale === 'ar' ? student.user?.nameAr || student.user?.fullName : student.user?.fullName}
                          </p>
                          <p className="truncate text-xs text-text-muted">{student.user?.email || '-'}</p>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {statusOrder.map((item) => {
                          const isSelected = status === item;
                          return (
                            <button
                              type="button"
                              key={item}
                              onClick={() => {
                                setAttendance((prev) => ({ ...prev, [student.id]: item }));
                                setHasSaved(false);
                              }}
                              className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                                isSelected
                                  ? `${statusMeta[item].selected} ${statusMeta[item].color}`
                                  : 'border-border-light bg-surface-primary text-text-secondary hover:bg-surface-secondary'
                              }`}
                            >
                              {locale === 'ar' ? statusMeta[item].ar : statusMeta[item].en}
                            </button>
                          );
                        })}
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}

          <div className="sticky bottom-3 z-10 rounded-xl border border-border-light bg-surface-primary/95 p-4 shadow-theme-md backdrop-blur">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="text-sm text-text-secondary">
                <span className="font-medium text-text-primary">
                  {locale === 'ar' ? 'ملخص الحفظ:' : 'Save summary:'}
                </span>{' '}
                {locale === 'ar'
                  ? `${markedCount} محدد من ${students.length} طالب`
                  : `${markedCount} marked out of ${students.length} students`}
                {' • '}
                {locale === 'ar'
                  ? hasUnsavedChanges
                    ? 'توجد تغييرات غير محفوظة'
                    : 'لا توجد تغييرات جديدة'
                  : hasUnsavedChanges
                    ? 'Unsaved changes detected'
                    : 'No new changes'}
              </div>
              <Button onClick={saveAll} disabled={!canSave}>
                <Save className="me-2 h-4 w-4" />
                {bulkCheckIn.isPending
                  ? locale === 'ar'
                    ? 'جارٍ الحفظ...'
                    : 'Saving...'
                  : locale === 'ar'
                    ? 'حفظ الكل مرة واحدة'
                    : 'Save All Once'}
              </Button>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
