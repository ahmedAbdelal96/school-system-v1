import { ConfigService } from '@nestjs/config';
import { BadRequestException } from '@nestjs/common';
import { LocalStorageProvider } from './local-storage.provider';

describe('LocalStorageProvider path safety', () => {
  it.each(['../outside.txt', '..\\outside.txt', '/absolute/outside.txt', 'C:\\outside.txt'])(
    'rejects a file path outside the configured root: %s',
    async (filePath) => {
      const config = {
        get: jest.fn((key: string, fallback: unknown) => {
          if (key === 'UPLOAD_DIR') return 'uploads-test';
          return fallback;
        }),
      } as unknown as ConfigService;
      const provider = new LocalStorageProvider(config);

      await expect(provider.delete(filePath)).rejects.toBeInstanceOf(BadRequestException);
    },
  );
});
