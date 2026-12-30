import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { CreatePrintLogDto, QueryPrintLogDto, UpdatePrintIdentityDto } from '../dto/printing.dto';
import { PrintingActor, requirePrintAdmin, requirePrintStaff } from './printing-actor';

const SCHOOL_FIELDS = [
  'name',
  'nameAr',
  'logo',
  'address',
  'phone',
  'email',
  'website',
  'countryCode',
  'currency',
] as const;

/**
 * Unified print identity (هوية طباعة تُضبط مرة) + print log (سجل طباعة).
 * The identity merges the school row (name/logo/contact, edited here
 * only through the allowed fields) with per-school print settings
 * (license, footer, signatures). Every query is pinned to the
 * authenticated school; a school id from anywhere else never widens it.
 */
@Injectable()
export class PrintingService {
  constructor(private readonly prisma: PrismaService) {}

  requireSchool(schoolId?: string | null): string {
    if (!schoolId) {
      throw new BadRequestException('لم يتم تحديد المدرسة في سياق الطلب');
    }
    return schoolId;
  }

  async identity(schoolId: string, actor: PrintingActor) {
    requirePrintStaff(actor);
    const [school, settings] = await Promise.all([
      this.prisma.schools.findFirst({
        where: { id: schoolId, isDeleted: false },
        select: {
          name: true,
          nameAr: true,
          logo: true,
          address: true,
          phone: true,
          email: true,
          website: true,
          countryCode: true,
          currency: true,
        },
      }),
      this.prisma.schoolPrintSettings.findFirst({ where: { schoolId } }),
    ]);
    if (!school) {
      throw new NotFoundException('المدرسة غير موجودة');
    }
    return {
      school: {
        name: school.name ?? '',
        nameAr: school.nameAr ?? '',
        logo: school.logo ?? '',
        address: school.address ?? '',
        phone: school.phone ?? '',
        email: school.email ?? '',
        website: school.website ?? '',
        countryCode: school.countryCode ?? '',
        currency: school.currency ?? '',
      },
      settings: {
        licenseNumber: settings?.licenseNumber ?? '',
        footerNote: settings?.footerNote ?? '',
        showPrintedBy: settings?.showPrintedBy ?? true,
        signatures: normalizeSignatures(settings?.signatures),
      },
    };
  }

  async updateIdentity(schoolId: string, actor: PrintingActor, dto: UpdatePrintIdentityDto) {
    requirePrintAdmin(actor);

    const schoolInput: Record<string, string> = {};
    for (const field of SCHOOL_FIELDS) {
      const value = dto.school?.[field] ?? dto[field];
      if (value !== undefined) {
        schoolInput[field] = String(value).trim();
      }
    }
    if ('name' in schoolInput && !schoolInput.name) {
      throw new BadRequestException('اسم المدرسة لا يمكن أن يكون فارغًا');
    }
    if (schoolInput.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(schoolInput.email)) {
      throw new BadRequestException('البريد الإلكتروني غير صالح — راجعه ثم احفظ');
    }
    if (schoolInput.currency && !/^[A-Za-z]{3}$/.test(schoolInput.currency)) {
      throw new BadRequestException('العملة يجب أن تكون رمزًا من 3 حروف مثل EGP أو SAR');
    }
    if (schoolInput.currency) {
      schoolInput.currency = schoolInput.currency.toUpperCase();
    }
    if (schoolInput.countryCode) {
      schoolInput.countryCode = schoolInput.countryCode.toUpperCase();
    }

    const settingsInput: Record<string, unknown> = {};
    const licenseNumber = dto.settings?.licenseNumber ?? dto.licenseNumber;
    const footerNote = dto.settings?.footerNote ?? dto.footerNote;
    const showPrintedBy = dto.settings?.showPrintedBy ?? dto.showPrintedBy;
    const signatures = dto.settings?.signatures ?? dto.signatures;
    if (licenseNumber !== undefined) {
      settingsInput.licenseNumber = licenseNumber.trim() || null;
    }
    if (footerNote !== undefined) {
      settingsInput.footerNote = footerNote.trim() || null;
    }
    if (showPrintedBy !== undefined) {
      settingsInput.showPrintedBy = showPrintedBy;
    }
    if (signatures !== undefined) {
      settingsInput.signatures = signatures
        .map((item) => ({
          role: String(item.role ?? '').trim(),
          name: String(item.name ?? '').trim(),
        }))
        .filter((item) => item.role || item.name);
      for (const item of settingsInput.signatures as Array<{ role: string; name: string }>) {
        if (!item.role || !item.name) {
          throw new BadRequestException(
            'كل توقيع يحتاج المسمى والاسم معًا — أكمل الناقص أو احذف السطر',
          );
        }
      }
    }

    if (Object.keys(schoolInput).length === 0 && Object.keys(settingsInput).length === 0) {
      throw new BadRequestException('لا توجد بيانات لحفظها — عدّل حقلًا ثم احفظ');
    }

    const school = await this.prisma.schools.findFirst({
      where: { id: schoolId, isDeleted: false },
      select: { id: true },
    });
    if (!school) {
      throw new NotFoundException('المدرسة غير موجودة');
    }

    // School identity + print settings save together or not at all.
    await this.prisma.$transaction(async (tx) => {
      if (Object.keys(schoolInput).length > 0) {
        await tx.schools.update({
          where: { id: schoolId },
          data: schoolInput,
        });
      }
      if (Object.keys(settingsInput).length > 0) {
        await tx.schoolPrintSettings.upsert({
          where: { schoolId },
          create: { schoolId, ...settingsInput },
          update: settingsInput,
        });
      }
    });

    return this.identity(schoolId, actor);
  }

  /**
   * Honest capability (فشل مغلق صادق): there is no server-side PDF
   * renderer in this stack, so the client prints/saves PDF from the
   * browser. Never claim a server PDF that does not exist.
   */
  pdfCapability(actor: PrintingActor) {
    requirePrintStaff(actor);
    return {
      serverPdf: false,
      reasonAr:
        'لا توجد طباعة PDF من الخادم حاليًا — اطبع أو احفظ PDF من المتصفح، وستظهر هوية المدرسة المضبوطة على المستند',
    };
  }

  async logPrint(schoolId: string, actor: PrintingActor, dto: CreatePrintLogDto) {
    requirePrintStaff(actor);
    const documentType = dto.documentType.trim();
    if (!documentType) {
      throw new BadRequestException('حدد نوع المستند المطبوع');
    }
    const entry = await this.prisma.printLogs.create({
      data: {
        schoolId,
        documentType,
        referenceId: dto.referenceId?.trim() || null,
        title: dto.title?.trim() || null,
        copies: dto.copies ?? 1,
        printedBy: actor.userId || null,
      },
      include: {
        printer: { select: { fullName: true, nameAr: true } },
      },
    });
    return printLogToApi(entry);
  }

  async listLog(schoolId: string, actor: PrintingActor, query: QueryPrintLogDto) {
    requirePrintAdmin(actor);
    const entries = await this.prisma.printLogs.findMany({
      where: {
        schoolId,
        ...(query.documentType?.trim() ? { documentType: query.documentType.trim() } : {}),
      },
      include: {
        printer: { select: { fullName: true, nameAr: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: query.limit ?? 100,
    });
    return entries.map(printLogToApi);
  }
}

export function normalizeSignatures(value: unknown): Array<{ role: string; name: string }> {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item) => item && typeof item === 'object')
    .map((item: any) => ({
      role: String(item.role ?? '').trim(),
      name: String(item.name ?? '').trim(),
    }))
    .filter((item) => item.role && item.name);
}

function printLogToApi(entry: any) {
  return {
    id: entry.id,
    documentType: entry.documentType,
    referenceId: entry.referenceId ?? null,
    title: entry.title ?? null,
    copies: entry.copies,
    printedBy: entry.printedBy ?? null,
    printedByName: entry.printer?.nameAr?.trim() || entry.printer?.fullName || '',
    createdAt: entry.createdAt,
  };
}
