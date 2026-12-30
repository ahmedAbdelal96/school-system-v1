/**
 * Server-side entity lookups for searchable comboboxes.
 *
 * Every loader queries the existing paginated list endpoint with a `search`
 * term (school scoping is enforced server-side from the auth context), so no
 * screen ever needs a raw UUID or a capped preload. Results are
 * capped at one small page; typing more narrows the server search further.
 */
import type { ComboboxOption } from '@/components/ui/searchable-combobox';
import { studentsApi } from './students';
import { libraryApi } from './library';
import { subjectsApi } from './subjects';
import { rolesApi } from './roles';
import { schoolsApi } from './schools';
import { adminParentsApi } from './admin-parents';
import { usersApi } from './users';
import { classesApi } from './classes';
import { teachersApi } from './teachers';
import { activitiesApi } from './activities';
import { transportApi } from './transport';
import { academicYearsApi } from './academic-years';
import { gradeLevelsApi } from './grade-levels';
import { timetablesApi } from './timetables';
import { fetchAllPages } from './fetch-all-pages';

export { fetchAllPages };

const LOOKUP_PAGE_SIZE = 20;

function rows<T = any>(response: any): T[] {
  const payload = response?.data ?? response;
  const list = payload?.data ?? payload;
  return Array.isArray(list) ? list : [];
}

function joinParts(parts: Array<string | null | undefined>): string | undefined {
  const cleaned = parts.map((part) => part?.trim()).filter(Boolean) as string[];
  return cleaned.length ? cleaned.join(' • ') : undefined;
}

export function studentOption(student: any, isAr: boolean): ComboboxOption {
  const user = student?.user ?? student?.users;
  const name = isAr
    ? user?.nameAr || user?.fullName || student?.nameAr || student?.fullName
    : user?.fullName || student?.fullName || user?.nameAr || student?.nameAr;
  const className = isAr
    ? student?.class?.nameAr || student?.class?.name
    : student?.class?.name || student?.class?.nameAr;
  const gradeName = isAr
    ? student?.gradeLevel?.nameAr || student?.gradeLevel?.name
    : student?.gradeLevel?.name || student?.gradeLevel?.nameAr;
  return {
    value: student.id,
    label: name || student.studentCode || student.id,
    description: joinParts([student.studentCode, gradeName, className]),
  };
}

/** Students by name (Arabic/English) or student code, with class in the row. */
export async function searchStudentOptions(
  search: string,
  isAr: boolean,
  options?: { classId?: string },
): Promise<ComboboxOption[]> {
  const response = await studentsApi.getAll({
    page: 1,
    limit: LOOKUP_PAGE_SIZE,
    search,
    classId: options?.classId,
    sortBy: 'createdAt',
    sortOrder: 'desc',
  });
  return rows(response).map((student) => studentOption(student, isAr));
}

export function bookOption(book: any, isAr: boolean): ComboboxOption {
  const title = isAr ? book?.titleAr || book?.title : book?.title || book?.titleAr;
  const author = isAr ? book?.authorAr || book?.author : book?.author || book?.authorAr;
  const availability =
    book?.available === undefined
      ? undefined
      : book.available
        ? isAr
          ? 'متاح'
          : 'Available'
        : isAr
          ? 'مستعار'
          : 'Borrowed';
  return {
    value: book.id,
    label: title || book.isbn || book.id,
    description: joinParts([author, book?.isbn, availability]),
  };
}

/** Books by title/author/ISBN; pass availableOnly for the borrow flow. */
export async function searchBookOptions(
  search: string,
  isAr: boolean,
  options?: { availableOnly?: boolean },
): Promise<ComboboxOption[]> {
  const response = await libraryApi.getBooks({
    page: 1,
    limit: LOOKUP_PAGE_SIZE,
    search,
    available: options?.availableOnly ? true : undefined,
    sortBy: 'title',
    sortOrder: 'asc',
  });
  return rows(response).map((book) => bookOption(book, isAr));
}

/** Subjects by name/code. */
export async function searchSubjectOptions(
  search: string,
  isAr: boolean,
  options?: { schoolId?: string; includeDeleted?: boolean },
): Promise<ComboboxOption[]> {
  const response = await subjectsApi.getAll({
    page: 1,
    limit: LOOKUP_PAGE_SIZE,
    search,
    schoolId: options?.schoolId,
    includeDeleted: options?.includeDeleted,
    sortBy: 'name',
    sortOrder: 'asc',
  });
  return rows(response).map((subject: any) => ({
    value: subject.id,
    label: (isAr ? subject.nameAr || subject.name : subject.name || subject.nameAr) || subject.id,
    description: joinParts([subject.code]),
  }));
}

/** Roles by name/description. */
export async function searchRoleOptions(search: string): Promise<ComboboxOption[]> {
  const response = await rolesApi.getAll({
    page: 1,
    limit: LOOKUP_PAGE_SIZE,
    search,
    sortBy: 'name',
    sortOrder: 'asc',
  });
  return rows(response).map((role: any) => ({
    value: role.id,
    label: role.name || role.id,
    description: joinParts([role.description]),
  }));
}

/** Schools by name (super-admin contexts without a current school). */
export async function searchSchoolOptions(
  search: string,
  isAr: boolean,
): Promise<ComboboxOption[]> {
  const response = await schoolsApi.getAll({
    page: 1,
    limit: LOOKUP_PAGE_SIZE,
    search,
    sortBy: 'name',
    sortOrder: 'asc',
  });
  return rows(response).map((school: any) => ({
    value: school.id,
    label: (isAr ? school.nameAr || school.name : school.name || school.nameAr) || school.id,
  }));
}

/**
 * Parents by name/phone/email. The option value is the parent's *user* id,
 * which is what partner redemption (and ParentStudents.parentId) expects.
 */
export async function searchParentOptions(
  search: string,
  isAr: boolean,
): Promise<ComboboxOption[]> {
  const response = await adminParentsApi.getAll({
    page: 1,
    limit: LOOKUP_PAGE_SIZE,
    search,
    sortBy: 'fullName',
    sortOrder: 'asc',
  });
  return rows(response)
    .filter((parent: any) => parent?.userId)
    .map((parent: any) => {
      const user = parent.users;
      const name = isAr ? user?.nameAr || user?.fullName : user?.fullName || user?.nameAr;
      return {
        value: parent.userId,
        label: name || user?.email || parent.userId,
        description: joinParts([parent.relationship, user?.phone, user?.email]),
      };
    });
}

/** Staff/users by name/email/phone (option value is the user id). */
export async function searchUserOptions(
  search: string,
  isAr: boolean,
  options?: { status?: string },
): Promise<ComboboxOption[]> {
  const response = await usersApi.getAll({
    page: 1,
    limit: LOOKUP_PAGE_SIZE,
    search,
    status: options?.status as never,
    sortBy: 'fullName',
    sortOrder: 'asc',
  });
  return rows(response).map((user: any) => {
    const name = isAr ? user.nameAr || user.fullName : user.fullName || user.nameAr;
    const roleName =
      user.role?.name ||
      user.roles?.[0]?.name ||
      (typeof user.roles?.[0] === 'string' ? user.roles[0] : undefined);
    return {
      value: user.id,
      label: name || user.email || user.id,
      description: joinParts([roleName, user.email, user.phone]),
    };
  });
}

export function classOption(classItem: any, isAr: boolean): ComboboxOption {
  const gradeName = isAr
    ? classItem?.gradeLevels?.nameAr || classItem?.gradeLevels?.name || classItem?.gradeLevel?.nameAr || classItem?.gradeLevel?.name
    : classItem?.gradeLevels?.name || classItem?.gradeLevels?.nameAr || classItem?.gradeLevel?.name || classItem?.gradeLevel?.nameAr;
  return {
    value: classItem.id,
    label: (isAr ? classItem.nameAr || classItem.name : classItem.name || classItem.nameAr) || classItem.id,
    description: joinParts([gradeName]),
  };
}

/** Classes by name, optionally scoped to a grade level / school. */
export async function searchClassOptions(
  search: string,
  isAr: boolean,
  options?: { gradeLevelId?: string; schoolId?: string },
): Promise<ComboboxOption[]> {
  const response = await classesApi.getAll({
    page: 1,
    limit: LOOKUP_PAGE_SIZE,
    search,
    gradeLevelId: options?.gradeLevelId,
    schoolId: options?.schoolId,
    sortBy: 'name',
    sortOrder: 'asc',
  });
  return rows(response).map((classItem: any) => classOption(classItem, isAr));
}

export function teacherOption(
  teacher: any,
  isAr: boolean,
  valueField: 'id' | 'userId' = 'id',
): ComboboxOption {
  const user = teacher?.users ?? teacher?.user;
  const name = isAr ? user?.nameAr || user?.fullName : user?.fullName || user?.nameAr;
  return {
    value: valueField === 'userId' ? teacher.userId : teacher.id,
    label: name || user?.email || teacher.id,
    description: joinParts([user?.email, user?.phone]),
  };
}

/**
 * Teachers by name/email/phone. `valueField` preserves each screen's existing
 * contract: most filters/forms store the teacher record id, timetable and
 * transport-driver flows store the teacher's user id.
 */
export async function searchTeacherOptions(
  search: string,
  isAr: boolean,
  options?: { valueField?: 'id' | 'userId'; schoolId?: string },
): Promise<ComboboxOption[]> {
  const response = await teachersApi.getAll({
    page: 1,
    limit: LOOKUP_PAGE_SIZE,
    search,
    schoolId: options?.schoolId,
    sortBy: 'fullName',
    sortOrder: 'asc',
  });
  return rows(response)
    .filter((teacher: any) => (options?.valueField === 'userId' ? teacher?.userId : teacher?.id))
    .map((teacher: any) => teacherOption(teacher, isAr, options?.valueField ?? 'id'));
}

/** Activities by name. */
export async function searchActivityOptions(
  search: string,
  isAr: boolean,
): Promise<ComboboxOption[]> {
  const response = await activitiesApi.getAll({
    page: 1,
    limit: LOOKUP_PAGE_SIZE,
    search,
    sortBy: 'name',
    sortOrder: 'asc',
  });
  return rows(response).map((activity: any) => ({
    value: activity.id,
    label: (isAr ? activity.nameAr || activity.name : activity.name || activity.nameAr) || activity.id,
    description: joinParts([activity.category, activity.location]),
  }));
}

/** Buses by bus number / plate. */
export async function searchBusOptions(
  search: string,
  isAr: boolean,
): Promise<ComboboxOption[]> {
  const response = await transportApi.getAllBuses({
    page: 1,
    limit: LOOKUP_PAGE_SIZE,
    search,
    sortBy: 'busNumber',
    sortOrder: 'asc',
  });
  return rows(response).map((bus: any) => ({
    value: bus.id,
    label: bus.busNumber || bus.plateNumber || bus.id,
    description: joinParts([bus.plateNumber, bus.model, bus.status]),
  }));
}

/** Transport routes by name. */
export async function searchRouteOptions(
  search: string,
  isAr: boolean,
): Promise<ComboboxOption[]> {
  const response = await transportApi.getAllRoutes({
    page: 1,
    limit: LOOKUP_PAGE_SIZE,
    search,
    sortBy: 'name',
    sortOrder: 'asc',
  });
  return rows(response).map((route: any) => ({
    value: route.id,
    label: (isAr ? route.nameAr || route.name : route.name || route.nameAr) || route.id,
    description: joinParts([
      isAr ? route.startPointAr || route.startPoint : route.startPoint || route.startPointAr,
      isAr ? route.endPointAr || route.endPoint : route.endPoint || route.endPointAr,
    ]),
  }));
}

// ---------------------------------------------------------------------------
// Structural lists (academic years, grade levels, scoped timetable entries):
// these are bounded by school structure, not by people, so screens may keep a
// plain select — but every page is fetched, never a silent first-page cap.
// ---------------------------------------------------------------------------

/** All academic years, every page. */
export function fetchAllAcademicYears(params?: { search?: string }): Promise<any[]> {
  return fetchAllPages((page, limit) =>
    academicYearsApi.getAll({ page, limit, search: params?.search }),
  );
}

/** All grade levels, every page, preserving caller filters/sort. */
export function fetchAllGradeLevels(params?: {
  search?: string;
  schoolId?: string;
  includeDeleted?: boolean;
  sortBy?: 'displayOrder' | 'name' | 'nameAr' | 'code' | 'createdAt';
  sortOrder?: 'asc' | 'desc';
}): Promise<any[]> {
  return fetchAllPages((page, limit) =>
    gradeLevelsApi.getAll({ ...params, page, limit }),
  );
}

/** All timetable entries matching a scoped filter (class/year/teacher...). */
export function fetchAllTimetables(params?: Record<string, unknown>): Promise<any[]> {
  return fetchAllPages((page, limit) =>
    timetablesApi.getAll({ ...(params as object), page, limit } as never),
  );
}

/** All students matching a scoped filter (e.g. one class roster). */
export function fetchAllStudents(params?: { classId?: string }): Promise<any[]> {
  return fetchAllPages((page, limit) =>
    studentsApi.getAll({ classId: params?.classId, page, limit }),
  );
}

/** All teachers (substitution candidate computation, not a picker). */
export function fetchAllTeachers(params?: { schoolId?: string }): Promise<any[]> {
  return fetchAllPages((page, limit) =>
    teachersApi.getAll({ schoolId: params?.schoolId, page, limit }),
  );
}

/** Label resolvers for values set externally (preset filters / edit forms). */
function entityOf(response: any): any {
  const payload = response?.data ?? response;
  return payload?.data ?? payload;
}

export async function resolveClassLabel(id: string, isAr: boolean): Promise<string | undefined> {
  const classItem = entityOf(await classesApi.getById(id));
  return classItem ? classOption(classItem, isAr).label : undefined;
}

export async function resolveTeacherLabel(id: string, isAr: boolean): Promise<string | undefined> {
  const teacher = entityOf(await teachersApi.getById(id));
  return teacher ? teacherOption(teacher, isAr).label : undefined;
}

export async function resolveSubjectLabel(id: string, isAr: boolean): Promise<string | undefined> {
  const subject = entityOf(await subjectsApi.getById(id));
  if (!subject) return undefined;
  return (isAr ? subject.nameAr || subject.name : subject.name || subject.nameAr) || undefined;
}

export async function resolveStudentLabel(id: string, isAr: boolean): Promise<string | undefined> {
  const student = entityOf(await studentsApi.getById(id));
  return student ? studentOption(student, isAr).label : undefined;
}
/** All classes, every page (counts / structural grids, not a picker). */
export function fetchAllClasses(params?: { schoolId?: string; gradeLevelId?: string }): Promise<any[]> {
  return fetchAllPages((page, limit) =>
    classesApi.getAll({ ...params, page, limit, sortBy: 'name', sortOrder: 'asc' }),
  );
}
