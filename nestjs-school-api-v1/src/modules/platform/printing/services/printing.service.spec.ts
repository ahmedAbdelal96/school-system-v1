import { GovExportService } from './gov-export.service';
import { PrintingService } from './printing.service';

const admin = { userId: 'admin-1', roles: ['Admin'] };
const teacher = { userId: 'teacher-1', roles: ['Teacher'] };
const parent = { userId: 'parent-1', roles: ['Parent'] };
const SCHOOL = 'school-1';

function printingPrisma() {
  const state: any = {
    school: {
      name: 'Noor School',
      nameAr: 'مدرسة النور',
      logo: null,
      address: 'شارع 1',
      phone: '0100',
      email: 'a@b.com',
      website: null,
      countryCode: 'EG',
      currency: 'EGP',
    },
    settings: null,
    logs: [],
  };
  const prisma: any = {
    schools: {
      findFirst: jest.fn(async () => ({ id: SCHOOL, ...state.school })),
      update: jest.fn(async ({ data }: any) => {
        Object.assign(state.school, data);
        return state.school;
      }),
    },
    schoolPrintSettings: {
      findFirst: jest.fn(async () => state.settings),
      upsert: jest.fn(async ({ create, update }: any) => {
        state.settings = state.settings ? { ...state.settings, ...update } : { ...create };
        return state.settings;
      }),
    },
    printLogs: {
      create: jest.fn(async ({ data }: any) => {
        const entry = {
          id: 'log-1',
          ...data,
          createdAt: new Date(),
          printer: { fullName: 'Teacher One', nameAr: 'معلم واحد' },
        };
        state.logs.push(entry);
        return entry;
      }),
      findMany: jest.fn(async () => state.logs),
    },
    $transaction: jest.fn(async (fn: any) => fn(prisma)),
  };
  return { prisma, state };
}

describe('PrintingService (هوية الطباعة وسجلها)', () => {
  it('identity merges school + default settings in the contract shape', async () => {
    const { prisma } = printingPrisma();
    const service = new PrintingService(prisma);
    const identity = await service.identity(SCHOOL, teacher);
    expect(identity.school).toEqual({
      name: 'Noor School',
      nameAr: 'مدرسة النور',
      logo: '',
      address: 'شارع 1',
      phone: '0100',
      email: 'a@b.com',
      website: '',
      countryCode: 'EG',
      currency: 'EGP',
    });
    expect(identity.settings).toEqual({
      licenseNumber: '',
      footerNote: '',
      showPrintedBy: true,
      signatures: [],
    });
  });

  it('parents cannot read identity; teachers cannot change it', async () => {
    const { prisma } = printingPrisma();
    const service = new PrintingService(prisma);
    await expect(service.identity(SCHOOL, parent)).rejects.toThrow();
    await expect(
      service.updateIdentity(SCHOOL, teacher, { settings: { licenseNumber: '1' } }),
    ).rejects.toThrow();
  });

  it('admin updates nested school+settings, then identity reflects it', async () => {
    const { prisma } = printingPrisma();
    const service = new PrintingService(prisma);
    const identity = await service.updateIdentity(SCHOOL, admin, {
      school: { nameAr: 'مدرسة النور الحديثة', currency: 'egp' },
      settings: {
        licenseNumber: 'LIC-9',
        footerNote: 'شكرًا لكم',
        showPrintedBy: false,
        signatures: [{ role: 'مدير المدرسة', name: 'أحمد' }],
      },
    });
    expect(identity.school.nameAr).toBe('مدرسة النور الحديثة');
    expect(identity.school.currency).toBe('EGP');
    expect(identity.settings).toEqual({
      licenseNumber: 'LIC-9',
      footerNote: 'شكرًا لكم',
      showPrintedBy: false,
      signatures: [{ role: 'مدير المدرسة', name: 'أحمد' }],
    });
  });

  it('rejects empty name, bad email/currency, half signatures, empty patch', async () => {
    const { prisma } = printingPrisma();
    const service = new PrintingService(prisma);
    await expect(service.updateIdentity(SCHOOL, admin, { name: '  ' })).rejects.toThrow();
    await expect(
      service.updateIdentity(SCHOOL, admin, { email: 'not-an-email' }),
    ).rejects.toThrow();
    await expect(service.updateIdentity(SCHOOL, admin, { currency: 'EG' })).rejects.toThrow();
    await expect(
      service.updateIdentity(SCHOOL, admin, {
        signatures: [{ role: 'مدير المدرسة', name: '' }],
      }),
    ).rejects.toThrow();
    await expect(service.updateIdentity(SCHOOL, admin, {})).rejects.toThrow();
  });

  it('pdf capability is honest: no server PDF', () => {
    const { prisma } = printingPrisma();
    const service = new PrintingService(prisma);
    const capability = service.pdfCapability(teacher);
    expect(capability.serverPdf).toBe(false);
    expect(capability.reasonAr).toContain('المتصفح');
    expect(() => service.pdfCapability(parent)).toThrow();
  });

  it('staff logs a print with printer name; only admin lists the log', async () => {
    const { prisma } = printingPrisma();
    const service = new PrintingService(prisma);
    const entry = await service.logPrint(SCHOOL, teacher, {
      documentType: 'certificate',
      referenceId: 'cert-1',
      copies: 2,
    });
    expect(entry).toMatchObject({
      documentType: 'certificate',
      referenceId: 'cert-1',
      copies: 2,
      printedBy: 'teacher-1',
      printedByName: 'معلم واحد',
    });
    await expect(service.listLog(SCHOOL, teacher, {})).rejects.toThrow();
    await expect(service.logPrint(SCHOOL, parent, { documentType: 'x' })).rejects.toThrow();
    const list = await service.listLog(SCHOOL, admin, { documentType: 'certificate' });
    expect(list).toHaveLength(1);
  });
});

describe('GovExportService (التصدير الحكومي)', () => {
  function govPrisma(students: any[]) {
    return {
      govExportColumnSettings: {
        findMany: jest.fn(async () => []),
        findFirst: jest.fn(async () => null),
        create: jest.fn(async ({ data }: any) => data),
        update: jest.fn(async ({ data }: any) => data),
      },
      students: { findMany: jest.fn(async () => students) },
      academicYears: { findFirst: jest.fn(async () => null) },
      academicTerms: { findFirst: jest.fn(async () => null) },
      classes: { findFirst: jest.fn(async () => null) },
      gradeLevels: { findFirst: jest.fn(async () => null) },
    } as any;
  }

  const complete = {
    id: 's1',
    studentCode: 'S1',
    nationalId: '123',
    birthDate: new Date('2015-01-01'),
    gender: 'male',
    nationality: 'مصري',
    admissionNumber: null,
    status: 'Active',
    users: { fullName: 'Ahmed', nameAr: 'أحمد' },
    classes: { name: 'A', nameAr: 'أ' },
    gradeLevels: { name: 'G5', nameAr: 'الصف الخامس' },
  };
  const incomplete = {
    ...complete,
    id: 's2',
    studentCode: 'S2',
    nationalId: null,
    birthDate: null,
    classes: null,
    users: { fullName: 'Sara', nameAr: 'سارة' },
  };

  it('templates list defaults and no saved columns initially; admin only', async () => {
    const service = new GovExportService(govPrisma([]));
    const templates = await service.templates(SCHOOL, admin);
    expect(templates.map((t) => t.key)).toEqual([
      'noor-students',
      'noor-grades',
      'emis-students',
      'emis-results',
    ]);
    expect(templates[0].savedColumns).toBeNull();
    expect(templates[0].columns).toEqual(templates[0].defaultColumns);
    await expect(service.templates(SCHOOL, teacher)).rejects.toThrow();
  });

  it('preview returns limited rows, total and missing list', async () => {
    const service = new GovExportService(govPrisma([complete, incomplete]));
    const preview = await service.preview(SCHOOL, admin, {
      template: 'noor-students',
    });
    expect(preview.total).toBe(2);
    expect(preview.rows).toHaveLength(2);
    expect(preview.rows[0].gender).toBe('ذكر');
    expect(preview.missingCount).toBeGreaterThan(0);
    expect(preview.missing.map((m) => m.field)).toContain('nationalId');
    expect(preview.missing.map((m) => m.field)).toContain('className');
    // academicYear has no active year in this fixture: reported, not hidden
    expect(preview.missing.map((m) => m.field)).toContain('academicYear');
  });

  it('export refuses incomplete data with 422 + missing, exports when confirmed', async () => {
    const service = new GovExportService(govPrisma([incomplete]));
    const error: any = await service
      .exportCsv(SCHOOL, admin, { template: 'noor-students' })
      .catch((caught) => caught);
    expect(error.getStatus()).toBe(422);
    expect(error.getResponse().missingCount).toBeGreaterThan(0);
    expect(error.getResponse().missing.length).toBeGreaterThan(0);

    const file = await service.exportCsv(SCHOOL, admin, {
      template: 'noor-students',
      confirmMissing: true,
    });
    expect(file.fileName).toMatch(/^gov-noor-students-\d{4}-\d{2}-\d{2}\.csv$/);
    expect(file.content.subarray(0, 3)).toEqual(Buffer.from([0xef, 0xbb, 0xbf]));
    expect(file.content.toString('utf8')).toContain('سارة');
  });

  it('export of complete data needs no confirmation', async () => {
    const prisma = govPrisma([complete]);
    prisma.academicYears.findFirst = jest.fn(async () => ({
      id: 'y1',
      name: '2026/2027',
      nameAr: '2026/2027',
    }));
    const service = new GovExportService(prisma);
    const file = await service.exportCsv(SCHOOL, admin, {
      template: 'noor-students',
    });
    expect(file.missingCount).toBe(0);
    expect(file.content.toString('utf8')).toContain('أحمد');
  });

  it('unknown scope ids from another school fail closed (404)', async () => {
    const service = new GovExportService(govPrisma([complete]));
    await expect(
      service.preview(SCHOOL, admin, {
        template: 'noor-students',
        classId: '00000000-0000-4000-8000-000000000000',
      }),
    ).rejects.toThrow();
  });

  it('saving columns validates against the template', async () => {
    const service = new GovExportService(govPrisma([]));
    const saved = await service.updateColumns(SCHOOL, admin, {
      template: 'emis-results',
      columns: [{ key: 'studentName', label: 'الاسم', enabled: true }],
    });
    expect(saved.columns[0]).toEqual({ key: 'studentName', label: 'الاسم', enabled: true });
    await expect(
      service.updateColumns(SCHOOL, admin, {
        template: 'emis-results',
        columns: [{ key: 'nope', label: 'x', enabled: true }],
      }),
    ).rejects.toThrow();
    await expect(
      service.updateColumns(SCHOOL, teacher, {
        template: 'emis-results',
        columns: [{ key: 'studentName', label: 'الاسم', enabled: true }],
      }),
    ).rejects.toThrow();
  });
});
