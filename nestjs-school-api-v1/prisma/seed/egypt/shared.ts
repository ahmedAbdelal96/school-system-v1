import { Prisma, SchoolType, StageType } from '@prisma/client';

export type Rng = {
  next: () => number;
  int: (min: number, max: number) => number;
  chance: (probability: number) => boolean;
  pick: <T>(items: T[]) => T;
  pickMany: <T>(items: T[], count: number) => T[];
};

export type SchoolSeedPlan = {
  key: string;
  name: string;
  nameAr: string;
  type: SchoolType;
  address: string;
  city: string;
  phone: string;
  email: string;
  emailDomain: string;
  isNursery: boolean;
  targetTeachers: number;
  targetStaff: number;
  classCapacityRange: [number, number];
};

export type GradeRecord = { id: string; code: string; stage: StageType };
export type ClassRecord = { id: string; gradeLevelId: string; code: string; stage: StageType };
export type SubjectRecord = { id: string; code: string; stage: StageType };
export type TeacherRecord = { userId: string; teacherId: string; schoolId: string };
export type StudentRecord = {
  userId: string;
  studentId: string;
  classId: string;
  gradeLevelId: string;
  schoolId: string;
};
export type ParentUserRecord = { userId: string; schoolId: string };
export type TimetableRecord = {
  id: string;
  classId: string;
  subjectId: string;
  teacherUserId: string;
  termId: string;
};
export type ClassSubjectRecord = { classId: string; subjectId: string; teacherUserId: string };

export type SchoolRuntime = {
  plan: SchoolSeedPlan;
  schoolId: string;
  referenceDate: Date;
  adminUsers: string[];
  staffUsers: string[];
  driverUsers?: string[];
  teacherUsers: TeacherRecord[];
  studentUsers: StudentRecord[];
  parentUsers: ParentUserRecord[];
  gradeLevels: GradeRecord[];
  classes: ClassRecord[];
  subjects: SubjectRecord[];
  classSubjects: ClassSubjectRecord[];
  timetables: TimetableRecord[];
  activeYearId: string;
  previousYearId: string;
  termIds: string[];
  classStudents: Map<string, StudentRecord[]>;
};

export type SeedSummary = {
  schools: number;
  users: number;
  students: number;
  parents: number;
  teachers: number;
  staff: number;
  classes: number;
  subjects: number;
  attendance: number;
  classAttendance: number;
  exams: number;
  grades: number;
  homework: number;
  homeworkSubmissions: number;
  chats: number;
  chatMessages: number;
  notifications: number;
  feeInvoices: number;
  feePayments: number;
};

export const DISTRICTS = ['مدينة نصر', 'المعادي', 'الهرم', 'سيدي جابر', 'الزقازيق', 'شبين الكوم'];
export const MALE_FIRST_NAMES = [
  'أحمد',
  'محمد',
  'عمر',
  'مصطفى',
  'يوسف',
  'عبدالله',
  'محمود',
  'خالد',
  'طارق',
  'كريم',
  'حسين',
  'إبراهيم',
  'عمرو',
  'رامي',
  'شريف',
  'فادي',
  'زياد',
  'حسن',
  'وليد',
  'سيف',
];
export const FEMALE_FIRST_NAMES = [
  'فاطمة',
  'مريم',
  'سارة',
  'نورا',
  'منة',
  'رحاب',
  'داليا',
  'ياسمين',
  'آية',
  'رانيا',
  'سلمى',
  'هدى',
  'نجلاء',
  'هبة',
  'شيماء',
  'ريم',
  'جيهان',
  'مي',
  'بسملة',
  'ملك',
];
export const FAMILY_NAMES = [
  'عبدالرحمن',
  'النجار',
  'السيد',
  'حسنين',
  'عبدالعزيز',
  'الشناوي',
  'صبري',
  'فرج',
  'عباس',
  'بدوي',
  'حجازي',
  'الشرقاوي',
  'الحسيني',
  'السوهاجي',
  'المغربي',
  'صلاح',
  'محمود',
  'رفعت',
  'سليمان',
  'الأنصاري',
  'حماد',
  'صبحي',
  'مرسي',
  'فهمي',
];

export const SUBJECTS_NURSERY = [
  { code: 'ARB', name: 'Arabic Language', nameAr: 'اللغة العربية' },
  { code: 'ENG', name: 'English Language', nameAr: 'اللغة الإنجليزية' },
  { code: 'MTH', name: 'Mathematics Basics', nameAr: 'أساسيات الرياضيات' },
  { code: 'SCI', name: 'Discovery Time', nameAr: 'وقت الاكتشاف' },
  { code: 'ART', name: 'Arts and Crafts', nameAr: 'الفنون والأشغال' },
  { code: 'PE', name: 'Physical Activities', nameAr: 'الأنشطة الحركية' },
];

export const SUBJECTS_SCHOOL = [
  { code: 'ARB', name: 'Arabic Language', nameAr: 'اللغة العربية' },
  { code: 'ENG', name: 'English Language', nameAr: 'اللغة الإنجليزية' },
  { code: 'MTH', name: 'Mathematics', nameAr: 'الرياضيات' },
  { code: 'SCI', name: 'Science', nameAr: 'العلوم' },
  { code: 'SOC', name: 'Social Studies', nameAr: 'الدراسات الاجتماعية' },
  { code: 'REL', name: 'Religion', nameAr: 'التربية الدينية' },
  { code: 'ICT', name: 'Information Technology', nameAr: 'تكنولوجيا المعلومات' },
  { code: 'ART', name: 'Art Education', nameAr: 'التربية الفنية' },
  { code: 'PHY', name: 'Physics', nameAr: 'الفيزياء' },
  { code: 'CHM', name: 'Chemistry', nameAr: 'الكيمياء' },
  { code: 'BIO', name: 'Biology', nameAr: 'الأحياء' },
  { code: 'GEO', name: 'Geography', nameAr: 'الجغرافيا' },
  { code: 'HIS', name: 'History', nameAr: 'التاريخ' },
];

export const SCHOOL_PLANS: SchoolSeedPlan[] = [
  {
    key: 'nursery-cairo',
    name: 'Nile Buds Nursery - Cairo',
    nameAr: 'حضانة براعم النيل - القاهرة',
    type: SchoolType.Private,
    address: '18 Omar Ibn El Khattab St, Nasr City, Cairo',
    city: 'القاهرة',
    phone: '+20224891001',
    email: 'info@nilebuds.edu.eg',
    emailDomain: 'nilebuds.edu.eg',
    isNursery: true,
    targetTeachers: 20,
    targetStaff: 14,
    classCapacityRange: [18, 24],
  },
  {
    key: 'school-giza',
    name: 'Al Mostaqbal National School - Giza',
    nameAr: 'مدرسة المستقبل الوطنية - الجيزة',
    type: SchoolType.Private,
    address: '55 Faisal St, Giza',
    city: 'الجيزة',
    phone: '+20237456021',
    email: 'admin@mostaqbal.edu.eg',
    emailDomain: 'mostaqbal.edu.eg',
    isNursery: false,
    targetTeachers: 38,
    targetStaff: 16,
    classCapacityRange: [28, 36],
  },
  {
    key: 'school-alex',
    name: 'Mediterranean International School - Alexandria',
    nameAr: 'مدرسة البحر المتوسط الدولية - الإسكندرية',
    type: SchoolType.International,
    address: '9 El Geish Road, Sidi Gaber, Alexandria',
    city: 'الإسكندرية',
    phone: '+20354887001',
    email: 'office@medis.edu.eg',
    emailDomain: 'medis.edu.eg',
    isNursery: false,
    targetTeachers: 44,
    targetStaff: 18,
    classCapacityRange: [26, 34],
  },
];

export function makeRng(seed: number): Rng {
  let t = seed >>> 0;
  const next = (): number => {
    t += 0x6d2b79f5;
    let x = t;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
  const int = (min: number, max: number): number => min + Math.floor(next() * (max - min + 1));
  const chance = (probability: number): boolean => next() < probability;
  const pick = <T>(items: T[]): T => items[int(0, items.length - 1)];
  const pickMany = <T>(items: T[], count: number): T[] => {
    if (count >= items.length) return [...items];
    const copy = [...items];
    const selected: T[] = [];
    while (selected.length < count && copy.length) {
      selected.push(copy.splice(int(0, copy.length - 1), 1)[0]);
    }
    return selected;
  };
  return { next, int, chance, pick, pickMany };
}

export function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

export async function createManyChunked<T>(
  runner: (data: T[]) => Promise<Prisma.BatchPayload>,
  rows: T[],
  batchSize = 1000,
): Promise<void> {
  for (const batch of chunk(rows, batchSize)) {
    if (!batch.length) continue;
    await runner(batch);
  }
}

export function nowMinusDays(days: number, referenceDate = new Date()): Date {
  const d = new Date(referenceDate);
  d.setUTCDate(d.getUTCDate() - days);
  return d;
}
export function dateOnly(base: Date): Date {
  return new Date(base.getFullYear(), base.getMonth(), base.getDate());
}
export function addDays(base: Date, days: number): Date {
  const d = new Date(base);
  d.setUTCDate(d.getUTCDate() + days);
  return d;
}

export function parseSeedReferenceDate(raw = process.env.SEED_REFERENCE_DATE): Date {
  if (!raw) return dateOnly(new Date());
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    throw new Error('SEED_REFERENCE_DATE must use YYYY-MM-DD');
  }
  const parsed = new Date(`${raw}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) throw new Error('SEED_REFERENCE_DATE is invalid');
  return parsed;
}

export function buildSeedAcademicCalendar(referenceDate: Date) {
  const currentStart = addDays(referenceDate, -120);
  const currentEnd = addDays(referenceDate, 245);
  const previousStart = addDays(currentStart, -365);
  const previousEnd = addDays(currentStart, -1);
  const futureStart = addDays(currentEnd, 1);
  const futureEnd = addDays(futureStart, 364);
  const term1End = addDays(currentStart, 110);
  const term2Start = addDays(term1End, 1);
  const term2End = addDays(currentStart, 230);
  const term3Start = addDays(term2End, 1);
  return {
    previous: {
      name: `${previousStart.getUTCFullYear()}-${currentStart.getUTCFullYear()}`,
      startDate: previousStart,
      endDate: previousEnd,
      status: 'closed' as const,
    },
    current: {
      name: `${currentStart.getUTCFullYear()}-${currentEnd.getUTCFullYear()}`,
      startDate: currentStart,
      endDate: currentEnd,
      status: 'active' as const,
    },
    future: {
      name: `${futureStart.getUTCFullYear()}-${futureEnd.getUTCFullYear()}`,
      startDate: futureStart,
      endDate: futureEnd,
      status: 'draft' as const,
    },
    terms: [
      {
        name: 'Term 1',
        nameAr: 'الفصل الدراسي الأول',
        startDate: currentStart,
        endDate: term1End,
        status: 'closed' as const,
      },
      {
        name: 'Term 2',
        nameAr: 'الفصل الدراسي الثاني',
        startDate: term2Start,
        endDate: term2End,
        status: 'active' as const,
      },
      {
        name: 'Term 3',
        nameAr: 'الفصل الدراسي الثالث',
        startDate: term3Start,
        endDate: currentEnd,
        status: 'draft' as const,
      },
    ],
  };
}
export function timeAt(hours: number, minutes: number): Date {
  const d = new Date();
  d.setHours(hours, minutes, 0, 0);
  return d;
}
export function makeEgyptianMobile(rng: Rng): string {
  const prefix = rng.pick(['10', '11', '12', '15']);
  const suffix = `${rng.int(0, 99999999)}`.padStart(8, '0');
  return `+20${prefix}${suffix}`;
}
export function makeArabicName(rng: Rng, female: boolean): string {
  const first = female ? rng.pick(FEMALE_FIRST_NAMES) : rng.pick(MALE_FIRST_NAMES);
  const second = rng.pick(MALE_FIRST_NAMES);
  const family = rng.pick(FAMILY_NAMES);
  return `${first} ${second} ${family}`;
}
export function emailFrom(domain: string, prefix: string, serial: number): string {
  const normalizedDomain = domain.trim().toLowerCase().replace(/^@+/, '');
  return `${prefix}.${serial}@${normalizedDomain}`;
}
export function weightedIndex(rng: Rng, weights: number[]): number {
  const sum = weights.reduce((a, b) => a + b, 0);
  let target = rng.next() * sum;
  for (let i = 0; i < weights.length; i++) {
    target -= weights[i];
    if (target <= 0) return i;
  }
  return weights.length - 1;
}

export function assertMinimums(summary: SeedSummary): void {
  const checks: Array<[string, number, number]> = [
    ['schools', summary.schools, 2],
    ['students', summary.students, 800],
    ['parents', summary.parents, 1200],
    ['teachers+staff', summary.teachers + summary.staff, 80],
    ['attendance', summary.attendance, 10000],
  ];
  for (const [label, value, min] of checks) {
    if (value < min)
      throw new Error(`Seed check failed: ${label} expected >= ${min}, got ${value}`);
  }
}
