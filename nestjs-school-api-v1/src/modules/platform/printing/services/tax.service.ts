import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { UpdateTaxSettingsDto } from '../dto/tax.dto';
import { originalInvoiceAmount } from '../../../operations/fees-finance/finance-invoice-amount';
import { PrintingActor, requirePrintAdmin } from './printing-actor';
import {
  TaxCountry,
  TaxTreatment,
  detectSaudiNationality,
  isValidSaudiVatNumber,
  round2,
  splitVatInclusive,
  treatmentLabelAr,
  zatcaQrBase64,
  zatcaQrPngDataUrl,
} from './tax-calc';

/**
 * Tax settings + simplified tax invoice (ضرائب ZATCA وETA).
 *
 * Configuration is per-school data: country, VAT number/rate, the
 * Saudi vs non-Saudi treatment, and the ETA seller identity. Nothing
 * here submits anything to ZATCA or ETA and nothing claims official
 * accreditation:
 * - ZATCA: Phase-1 simplified-invoice QR (TLV Base64, plus a scannable
 *   PNG data URL of the same payload) is generated locally from the
 *   invoice data. A Saudi school without a VAT
 *   number fails closed with an Arabic error instead of emitting an
 *   invalid invoice/QR.
 * - ETA: an internal JSON document (seller/buyer/lines/tax) is built
 *   for review; status is 'ready' only when ETA is enabled AND the
 *   seller tax identity is complete, otherwise 'not_configured'.
 *   It is never sent anywhere.
 *
 * Buyer Saudi/non-Saudi comes from the student's recorded nationality.
 * When nationality is not recorded the default is explicit in the
 * response (nationalitySource: 'default', isSaudiDefaulted: true):
 * a Saudi school defaults to Saudi treatment until the nationality is
 * recorded. Fee invoice totals are VAT-inclusive (the amount owed),
 * so the tax invoice splits subtotal/VAT out of the total.
 */

interface TaxSettingsShape {
  country: TaxCountry;
  vatNumber: string;
  vatRate: number;
  saudiTreatment: TaxTreatment;
  nonSaudiTreatment: TaxTreatment;
  eta: {
    sellerTaxId: string;
    sellerNameAr: string;
    activityCode: string;
    branchCode: string;
    enabled: boolean;
  };
  configured: boolean;
}

@Injectable()
export class TaxService {
  constructor(private readonly prisma: PrismaService) {}

  async getSettings(schoolId: string, actor: PrintingActor) {
    requirePrintAdmin(actor);
    const school = await this.loadSchool(schoolId);
    const settings = await this.loadSettings(schoolId, school);
    return settingsToApi(settings);
  }

  async updateSettings(schoolId: string, actor: PrintingActor, dto: UpdateTaxSettingsDto) {
    requirePrintAdmin(actor);
    const school = await this.loadSchool(schoolId);
    const vatNumber = dto.vatNumber?.trim() || null;
    if (dto.country === 'SA' && vatNumber && !isValidSaudiVatNumber(vatNumber)) {
      throw new BadRequestException(
        'الرقم الضريبي السعودي يجب أن يكون 15 رقمًا — راجعه من شهادة التسجيل الضريبي ثم احفظ',
      );
    }
    const eta = dto.eta ?? {};
    if (eta.enabled && dto.country === 'EG' && !eta.sellerTaxId?.trim()) {
      throw new BadRequestException(
        'تفعيل ETA يحتاج الرقم الضريبي للبائع أولًا — أدخله ثم فعّل، ولن يتم إرسال أي مستند تلقائيًا',
      );
    }
    void school;
    await this.prisma.$transaction(async (tx: any) => {
      await tx.schoolTaxSettings.upsert({
        where: { schoolId },
        create: {
          schoolId,
          country: dto.country,
          vatNumber,
          vatRate: dto.vatRate,
          saudiTreatment: dto.saudiTreatment,
          nonSaudiTreatment: dto.nonSaudiTreatment,
          etaSellerTaxId: eta.sellerTaxId?.trim() || null,
          etaSellerNameAr: eta.sellerNameAr?.trim() || null,
          etaActivityCode: eta.activityCode?.trim() || null,
          etaBranchCode: eta.branchCode?.trim() || null,
          etaEnabled: Boolean(eta.enabled),
          updatedBy: actor.userId || null,
        },
        update: {
          country: dto.country,
          vatNumber,
          vatRate: dto.vatRate,
          saudiTreatment: dto.saudiTreatment,
          nonSaudiTreatment: dto.nonSaudiTreatment,
          etaSellerTaxId: eta.sellerTaxId?.trim() || null,
          etaSellerNameAr: eta.sellerNameAr?.trim() || null,
          etaActivityCode: eta.activityCode?.trim() || null,
          etaBranchCode: eta.branchCode?.trim() || null,
          etaEnabled: Boolean(eta.enabled),
          updatedBy: actor.userId || null,
        },
      });
      await tx.auditLogs.create({
        data: {
          userId: actor.userId || null,
          action: 'TAX_SETTINGS_UPDATED',
          category: 'finance',
          resourceType: 'School',
          resourceId: schoolId,
          details: {
            country: dto.country,
            vatRate: dto.vatRate,
            saudiTreatment: dto.saudiTreatment,
            nonSaudiTreatment: dto.nonSaudiTreatment,
            etaEnabled: Boolean(eta.enabled),
          },
        },
      });
    });
    return this.getSettings(schoolId, actor);
  }

  async taxInvoice(schoolId: string, actor: PrintingActor, invoiceId: string) {
    requirePrintAdmin(actor);
    const school = await this.loadSchool(schoolId);
    const settings = await this.loadSettings(schoolId, school);

    const invoice = await this.prisma.feeInvoices.findFirst({
      where: { id: invoiceId, schoolId },
      include: {
        adjustments: { select: { type: true, amount: true } },
        students: {
          select: {
            id: true,
            nationality: true,
            users: { select: { fullName: true, nameAr: true } },
          },
        },
      },
    });
    if (!invoice) {
      throw new NotFoundException('الفاتورة غير موجودة في هذه المدرسة');
    }
    if (invoice.isVoided) {
      throw new BadRequestException('هذه الفاتورة ملغاة — لا تصدر لها فاتورة ضريبية');
    }
    if (settings.country === 'SA' && !settings.vatNumber) {
      throw new BadRequestException(
        'لم يتم ضبط الرقم الضريبي للمدرسة السعودية — أدخله من إعدادات الضريبة أولًا، ولن تصدر فاتورة ضريبية بدونه',
      );
    }

    // Immutable snapshot: the first tax-invoice print freezes seller,
    // buyer, nationality treatment, rate and amounts. Later adjustments,
    // tax-setting changes or nationality edits never change a reprint.
    const existingSnapshot = (invoice as any).taxSnapshot as Record<string, any> | null;
    if (existingSnapshot && existingSnapshot.schemaVersion === 1) {
      return this.renderTaxSnapshot(settings, existingSnapshot);
    }

    const structure = invoice.structureId
      ? await this.prisma.feeStructures.findFirst({
          where: { id: invoice.structureId, schoolId },
          select: { title: true, titleAr: true, feeType: true },
        })
      : null;

    const nationality = invoice.students.nationality?.trim() || null;
    const detected = detectSaudiNationality(nationality);
    const isSaudi = detected ?? settings.country === 'SA';
    const nationalitySource = detected === null ? 'default' : 'student';
    const treatment: TaxTreatment = isSaudi ? settings.saudiTreatment : settings.nonSaudiTreatment;

    // Gross original amount, not today's adjusted totalAmount.
    const total = round2(originalInvoiceAmount(invoice as any).toNumber());
    const split = splitVatInclusive(total, treatment, settings.vatRate);
    const labelAr = structure?.titleAr?.trim() || structure?.title?.trim() || invoice.title;
    // Issuance is the invoice issue date, never the print/creation time.
    const issuedAt = new Date(invoice.issueDate).toISOString();
    const sellerNameAr = school.nameAr?.trim() || school.name;
    const buyerNameAr =
      invoice.students.users?.nameAr?.trim() || invoice.students.users?.fullName || '';
    const currency = invoice.currency?.trim() || school.currency;

    const snapshot = {
      schemaVersion: 1,
      invoiceNumber: invoice.invoiceNumber,
      issuedAt,
      seller: { nameAr: sellerNameAr, vatNumber: settings.vatNumber || null, address: school.address ?? '' },
      buyer: { nameAr: buyerNameAr, nationality, isSaudi, nationalitySource },
      labelAr,
      subtotal: split.subtotal,
      vatRate: split.vatRate,
      vatTotal: split.vatAmount,
      total: split.total,
      currency,
      country: settings.country,
      taxTreatment: treatment,
      frozenAt: new Date().toISOString(),
    };
    await this.prisma.feeInvoices.updateMany({
      where: { id: invoice.id, schoolId, taxSnapshot: { equals: Prisma.DbNull } },
      data: { taxSnapshot: snapshot as never },
    }).catch(async () => {
      // Json null filter shape differs across Prisma versions; fall back
      // to a plain update only when still absent.
      const fresh = await this.prisma.feeInvoices.findFirst({
        where: { id: invoice.id, schoolId }, select: { taxSnapshot: true } as never,
      }) as any;
      if (!fresh?.taxSnapshot) {
        await this.prisma.feeInvoices.updateMany({
          where: { id: invoice.id, schoolId },
          data: { taxSnapshot: snapshot as never },
        });
      }
    });
    return this.renderTaxSnapshot(settings, snapshot);
  }

  private async renderTaxSnapshot(settings: TaxSettingsShape, snap: Record<string, any>) {
    const issuedAt = String(snap.issuedAt);
    const sellerNameAr = String(snap.seller?.nameAr ?? '');
    const vatNumber = snap.seller?.vatNumber ?? null;
    const buyerNameAr = String(snap.buyer?.nameAr ?? '');
    const nationality = snap.buyer?.nationality ?? null;
    const isSaudi = Boolean(snap.buyer?.isSaudi);
    const nationalitySource = String(snap.buyer?.nationalitySource ?? 'student');
    const treatment = snap.taxTreatment as TaxTreatment;
    const country = (snap.country ?? settings.country) as TaxCountry;
    let qr: string | null = null;
    if (country === 'SA') {
      try {
        qr = zatcaQrBase64({
          sellerName: sellerNameAr,
          vatNumber: vatNumber ?? '',
          timestampIso: issuedAt,
          total: Number(snap.total),
          vatTotal: Number(snap.vatTotal),
        });
      } catch (error) {
        throw new BadRequestException(
          error instanceof Error ? error.message : 'تعذر إنشاء رمز QR الضريبي',
        );
      }
    }
    const lines = [{
      labelAr: String(snap.labelAr ?? ''),
      amount: Number(snap.subtotal),
      vatRate: Number(snap.vatRate),
      vatAmount: Number(snap.vatTotal),
      total: Number(snap.total),
    }];
    return {
      invoiceNumber: String(snap.invoiceNumber),
      issuedAt,
      seller: { nameAr: sellerNameAr, vatNumber, address: String(snap.seller?.address ?? '') },
      buyer: {
        nameAr: buyerNameAr,
        nationality,
        isSaudi,
        nationalitySource,
        isSaudiDefaulted: nationalitySource === 'default',
        ...(nationalitySource === 'default'
          ? {
              nationalityNoteAr:
                country === 'SA'
                  ? 'جنسية الطالب غير مسجلة — عومل افتراضيًا كسعودي، سجّل الجنسية في ملف الطالب لتصحيح المعاملة الضريبية'
                  : 'جنسية الطالب غير مسجلة — عومل افتراضيًا كغير سعودي، سجّل الجنسية في ملف الطالب لتصحيح المعاملة الضريبية',
            }
          : {}),
      },
      lines,
      subtotal: Number(snap.subtotal),
      vatTotal: Number(snap.vatTotal),
      total: Number(snap.total),
      currency: String(snap.currency),
      taxTreatment: treatment,
      taxTreatmentLabelAr: treatmentLabelAr(treatment),
      zatcaQrBase64: qr,
      zatcaQrPngDataUrl: await zatcaQrPngDataUrl(qr),
      eta: this.etaDocument(settings, {
        invoiceNumber: String(snap.invoiceNumber),
        issuedAt,
        buyerNameAr,
        nationality,
        lines,
        subtotal: Number(snap.subtotal),
        vatTotal: Number(snap.vatTotal),
        total: Number(snap.total),
        currency: String(snap.currency),
      }),
    };
  }

  // ------------------------------------------------------------------

  private etaDocument(
    settings: TaxSettingsShape,
    invoice: {
      invoiceNumber: string;
      issuedAt: string;
      buyerNameAr: string;
      nationality: string | null;
      lines: Array<Record<string, unknown>>;
      subtotal: number;
      vatTotal: number;
      total: number;
      currency: string;
    },
  ) {
    if (settings.country !== 'EG') {
      return { status: 'not_configured' as const, document: null };
    }
    const missing: string[] = [];
    if (!settings.eta.sellerTaxId) missing.push('الرقم الضريبي للبائع');
    if (!settings.eta.sellerNameAr) missing.push('اسم البائع');
    if (!settings.eta.activityCode) missing.push('كود النشاط');
    const ready = settings.eta.enabled && missing.length === 0;
    return {
      status: ready ? ('ready' as const) : ('not_configured' as const),
      // Internal review document only — never submitted to ETA here.
      document: {
        documentType: 'invoice',
        internal: true,
        submitted: false,
        invoiceNumber: invoice.invoiceNumber,
        issuedAt: invoice.issuedAt,
        seller: {
          taxId: settings.eta.sellerTaxId || null,
          nameAr: settings.eta.sellerNameAr || null,
          activityCode: settings.eta.activityCode || null,
          branchCode: settings.eta.branchCode || null,
        },
        buyer: { nameAr: invoice.buyerNameAr, nationality: invoice.nationality },
        lines: invoice.lines,
        tax: { subtotal: invoice.subtotal, vatTotal: invoice.vatTotal, total: invoice.total },
        currency: invoice.currency,
      },
      ...(ready
        ? {}
        : {
            missingAr: settings.eta.enabled
              ? missing
              : ['ETA غير مفعّل في إعدادات الضريبة', ...missing],
            noteAr:
              'مستند ETA داخلي للمراجعة فقط ولم يتم إرساله إلى مصلحة الضرائب — التفعيل والإرسال يتم لاحقًا بحساب المدرسة',
          }),
    };
  }

  private async loadSchool(schoolId: string) {
    const school = await this.prisma.schools.findFirst({
      where: { id: schoolId, isDeleted: false },
      select: {
        id: true,
        name: true,
        nameAr: true,
        address: true,
        countryCode: true,
        currency: true,
      },
    });
    if (!school) throw new NotFoundException('المدرسة غير موجودة');
    return school;
  }

  private async loadSettings(
    schoolId: string,
    school: { countryCode: string | null },
  ): Promise<TaxSettingsShape> {
    const row = await this.prisma.schoolTaxSettings.findFirst({ where: { schoolId } });
    if (row) {
      return {
        country: row.country as TaxCountry,
        vatNumber: row.vatNumber ?? '',
        vatRate: Number(row.vatRate),
        saudiTreatment: row.saudiTreatment as TaxTreatment,
        nonSaudiTreatment: row.nonSaudiTreatment as TaxTreatment,
        eta: {
          sellerTaxId: row.etaSellerTaxId ?? '',
          sellerNameAr: row.etaSellerNameAr ?? '',
          activityCode: row.etaActivityCode ?? '',
          branchCode: row.etaBranchCode ?? '',
          enabled: row.etaEnabled,
        },
        configured: true,
      };
    }
    // Editable defaults derived from the school country; the admin
    // reviews and saves them explicitly. Saudi education defaults:
    // Saudi students exempt, non-Saudi standard — configuration, not
    // a legal claim.
    const code = (school.countryCode ?? '').trim().toUpperCase();
    const country: TaxCountry = code === 'SA' ? 'SA' : code === 'EG' ? 'EG' : 'OTHER';
    return {
      country,
      vatNumber: '',
      vatRate: country === 'SA' ? 15 : country === 'EG' ? 14 : 0,
      saudiTreatment: 'exempt',
      nonSaudiTreatment: 'standard',
      eta: { sellerTaxId: '', sellerNameAr: '', activityCode: '', branchCode: '', enabled: false },
      configured: false,
    };
  }
}

function settingsToApi(settings: TaxSettingsShape) {
  return {
    country: settings.country,
    vatNumber: settings.vatNumber,
    vatRate: settings.vatRate,
    saudiTreatment: settings.saudiTreatment,
    nonSaudiTreatment: settings.nonSaudiTreatment,
    eta: settings.eta,
    configured: settings.configured,
  };
}
