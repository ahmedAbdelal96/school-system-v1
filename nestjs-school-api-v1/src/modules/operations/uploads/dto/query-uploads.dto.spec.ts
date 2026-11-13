import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { QueryUploadsDto } from './query-uploads.dto';

describe('QueryUploadsDto', () => {
  it.each([
    { page: '0', limit: '10' },
    { page: '-1', limit: '10' },
    { page: '1.5', limit: '10' },
    { page: '1', limit: '0' },
    { page: '1', limit: '101' },
    { page: 'one', limit: '10' },
  ])('rejects invalid pagination %#', async (input) => {
    const dto = plainToInstance(QueryUploadsDto, input);
    await expect(validate(dto)).resolves.toEqual(expect.arrayContaining([expect.any(Object)]));
  });

  it('parses the query-string false value as false', () => {
    const dto = plainToInstance(QueryUploadsDto, { includeDeleted: 'false' });
    expect(dto.includeDeleted).toBe(false);
  });

  it('parses the query-string true value as true', () => {
    const dto = plainToInstance(QueryUploadsDto, { includeDeleted: 'true' });
    expect(dto.includeDeleted).toBe(true);
  });
});
