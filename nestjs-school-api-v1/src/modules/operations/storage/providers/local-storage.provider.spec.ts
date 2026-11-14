import { ConfigService } from '@nestjs/config';
import { BadRequestException } from '@nestjs/common';
import { promises as fs } from 'fs';
import * as os from 'os';
import * as path from 'path';
import sharp from 'sharp';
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

describe('LocalStorageProvider image contracts', () => {
  it('persists JPEG bytes with a JPEG filename and MIME after compression', async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), 'smart-school-upload-test-'));
    const config = {
      get: jest.fn((key: string, fallback: unknown) => {
        if (key === 'UPLOAD_DIR') return root;
        if (key === 'FILE_BASE_URL') return '/gateway';
        return fallback;
      }),
    } as unknown as ConfigService;
    const provider = new LocalStorageProvider(config);
    const png = await sharp({
      create: { width: 2, height: 2, channels: 3, background: { r: 255, g: 0, b: 0 } },
    })
      .png()
      .toBuffer();

    try {
      const result = await provider.upload(
        { buffer: png, originalname: 'logo.png', mimetype: 'image/png', size: png.length } as any,
        {
          folder: 'schools',
          originalName: 'logo.png',
          compress: true,
          generateThumbnail: true,
        },
      );

      expect(result.fileName).toMatch(/\.jpg$/);
      expect(result.mimeType).toBe('image/jpeg');
      expect(result.path).toMatch(/\.jpg$/);
      expect(result.thumbnailPath).toMatch(/\.jpg$/);
      expect((await fs.readFile(path.resolve(result.path))).subarray(0, 3).toString('hex')).toBe(
        'ffd8ff',
      );
      expect((await sharp(path.resolve(result.path)).metadata()).format).toBe('jpeg');
    } finally {
      await fs.rm(root, { recursive: true, force: true });
    }
  });
});
