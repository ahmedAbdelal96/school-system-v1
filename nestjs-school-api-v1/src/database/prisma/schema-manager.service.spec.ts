import { SchemaManagerService } from './schema-manager.service';

describe('SchemaManagerService tenant safety', () => {
  const prisma = {
    $executeRawUnsafe: jest.fn().mockResolvedValue(0),
    $queryRawUnsafe: jest.fn().mockResolvedValue([{ exists: false }]),
  };
  const service = new SchemaManagerService(prisma as any);

  beforeEach(() => jest.clearAllMocks());

  it.each([
    'x"; DROP SCHEMA public CASCADE; --',
    'not-a-uuid',
    '',
    '123e4567-e89b-12d3-a456-42661417400', // too short
    '123e4567e89b12d3a456426614174000', // no dashes
  ])('rejects non-UUID school id %j before any DDL', async (schoolId) => {
    await expect(service.createSchoolSchema(schoolId)).rejects.toThrow(
      'Invalid school id for schema operation',
    );
    await expect(service.dropSchoolSchema(schoolId)).rejects.toThrow(
      'Invalid school id for schema operation',
    );
    expect(prisma.$executeRawUnsafe).not.toHaveBeenCalled();
  });
});
