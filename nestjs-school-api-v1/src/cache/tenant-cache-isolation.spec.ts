import { resolveCacheSchoolScope } from './tenant-cache-scope';
import { ClassQueryService } from '../modules/academics/classes/services/class-query.service';
import { TeacherQueryService } from '../modules/people/teachers/services/teacher-query.service';
import { TimetableQueryService } from '../modules/academics/timetables/services/timetable-query.service';
import { SubjectMaterialQueryService } from '../modules/academics/subject-materials/services/subject-material-query.service';

/**
 * Regression tests for cross-school cache leaks: an entity cached while
 * serving school A must never be returned to school B for the same UUID.
 */

const SCHOOL_A = 'school-a';
const SCHOOL_B = 'school-b';
const ENTITY_ID = '00000000-0000-4000-8000-000000000001';

function fakeCache() {
  const store = new Map<string, any>();
  return {
    store,
    get: jest.fn(async (key: string) => store.get(key)),
    set: jest.fn(async (key: string, value: any) => void store.set(key, value)),
    del: jest.fn(async (key: string) => void store.delete(key)),
  };
}

function fakeTenant() {
  const state = { schoolId: SCHOOL_A as string | null };
  return {
    state,
    getSchoolId: () => state.schoolId,
    isBypassed: () => false,
    hasContext: () => true,
  };
}

describe('resolveCacheSchoolScope', () => {
  it('prefers the explicit schoolId over the tenant context', () => {
    expect(resolveCacheSchoolScope(SCHOOL_B, fakeTenant() as any)).toBe(SCHOOL_B);
  });

  it('falls back to the tenant context school', () => {
    expect(resolveCacheSchoolScope(undefined, fakeTenant() as any)).toBe(SCHOOL_A);
    expect(resolveCacheSchoolScope(null, fakeTenant() as any)).toBe(SCHOOL_A);
  });

  it("uses 'unscoped' (never a real school) without explicit school or context", () => {
    expect(resolveCacheSchoolScope(undefined, undefined)).toBe('unscoped');
    const tenant = fakeTenant();
    tenant.state.schoolId = null;
    expect(resolveCacheSchoolScope(undefined, tenant as any)).toBe('unscoped');
  });
});

describe('ClassQueryService cache isolation', () => {
  it("does not serve school A's cached class to school B", async () => {
    const cache = fakeCache();
    const tenant = fakeTenant();
    const repo = {
      findById: jest
        .fn()
        .mockResolvedValueOnce({ id: ENTITY_ID, schoolId: SCHOOL_A, name: 'A class' })
        .mockResolvedValueOnce(null), // tenant-scoped DB lookup finds nothing for B
    };
    const service = new ClassQueryService(cache as any, repo as any, tenant as any);

    const forA = await service.findOne(ENTITY_ID);
    expect(forA?.schoolId).toBe(SCHOOL_A);

    tenant.state.schoolId = SCHOOL_B;
    await expect(service.findOne(ENTITY_ID)).rejects.toThrow('not found');
    expect(repo.findById).toHaveBeenCalledTimes(2); // cache miss for B, not a hit on A's entry

    // And A still hits its own cache entry.
    tenant.state.schoolId = SCHOOL_A;
    expect((await service.findOne(ENTITY_ID))?.schoolId).toBe(SCHOOL_A);
    expect(repo.findById).toHaveBeenCalledTimes(2);
  });
});

describe('TeacherQueryService cache isolation', () => {
  it("does not serve school A's cached teacher to school B", async () => {
    const cache = fakeCache();
    const tenant = fakeTenant();
    const repo = {
      findById: jest
        .fn()
        .mockResolvedValueOnce({ id: ENTITY_ID, schoolId: SCHOOL_A })
        .mockResolvedValueOnce(null),
    };
    const service = new TeacherQueryService(cache as any, repo as any, tenant as any);

    expect((await service.findOne(ENTITY_ID))?.schoolId).toBe(SCHOOL_A);
    tenant.state.schoolId = SCHOOL_B;
    await expect(service.findOne(ENTITY_ID)).rejects.toThrow('not found');
    expect(repo.findById).toHaveBeenCalledTimes(2);
  });
});

describe('TimetableQueryService cache isolation', () => {
  it("does not serve school A's cached timetable to school B", async () => {
    const cache = fakeCache();
    const tenant = fakeTenant();
    const validation = {
      validateTimetableExists: jest
        .fn()
        .mockResolvedValueOnce({ id: ENTITY_ID, schoolId: SCHOOL_A })
        .mockRejectedValueOnce(new Error('not found')),
    };
    const service = new TimetableQueryService(
      {} as any,
      validation as any,
      cache as any,
      tenant as any,
    );

    expect((await service.findOne(ENTITY_ID)).schoolId).toBe(SCHOOL_A);
    tenant.state.schoolId = SCHOOL_B;
    await expect(service.findOne(ENTITY_ID)).rejects.toThrow('not found');
    expect(validation.validateTimetableExists).toHaveBeenCalledTimes(2);
  });
});

describe('SubjectMaterialQueryService cache isolation (explicit schoolId)', () => {
  it("does not serve school A's cached material to school B", async () => {
    const cache = fakeCache();
    const repo = { incrementViewCount: jest.fn(async () => undefined) };
    const validation = {
      validateMaterialExists: jest.fn(async () => ({ id: ENTITY_ID, schoolId: SCHOOL_A })),
    };
    const service = new SubjectMaterialQueryService(cache as any, repo as any, validation as any);

    const forA = await service.findById(ENTITY_ID, SCHOOL_A, false);
    expect(forA.schoolId).toBe(SCHOOL_A);

    // B must miss A's cache entry and hit the school check instead.
    await expect(service.findById(ENTITY_ID, SCHOOL_B, false)).rejects.toThrow(
      'does not belong to this school',
    );
    expect(validation.validateMaterialExists).toHaveBeenCalledTimes(2);
  });
});
