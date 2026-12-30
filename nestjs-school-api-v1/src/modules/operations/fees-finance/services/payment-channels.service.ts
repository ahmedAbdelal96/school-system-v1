import { BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { TenantContextService } from '../../../../common/tenant/tenant-context.service';

/**
 * Country payment channels for parent tuition payment.
 *
 * The catalog is configuration, not hardcoded country logic in flows: a
 * school's countryCode picks its channel list, the admin toggles channels
 * per school (school_payment_settings), and a channel is only offered when
 * its gateway is actually configured in the environment. Unconfigured
 * channels report «غير مفعّل» with the missing env-key names — never a
 * fake button.
 *
 * Egypt via Paymob (one integration id per method in the Paymob dashboard):
 * card, Fawry cash reference, mobile wallet / InstaPay.
 * Saudi via Moyasar hosted invoice: mada, Apple Pay, card.
 */
export type PaymentChannelId = 'card' | 'fawry' | 'wallet' | 'mada' | 'applepay';

export interface PaymentChannelDef {
  id: PaymentChannelId;
  labelAr: string;
  hintAr: string;
  gateway: 'paymob' | 'moyasar';
  /** Env keys that must exist for this channel (names only in responses). */
  requiredEnvKeys: string[];
}

const PAYMOB_BASE = [
  'PAYMOB_SECRET_KEY',
  'PAYMOB_PUBLIC_KEY',
  'PAYMOB_BASE_URL',
  'PAYMOB_HMAC_SECRET',
];
const MOYASAR_BASE = ['MOYASAR_SECRET_KEY', 'MOYASAR_WEBHOOK_SECRET'];

export const CHANNEL_CATALOG: Record<string, PaymentChannelDef[]> = {
  EG: [
    {
      id: 'card',
      labelAr: 'بطاقة بنكية',
      hintAr: 'فيزا / ماستركارد / ميزة',
      gateway: 'paymob',
      requiredEnvKeys: [...PAYMOB_BASE, 'PAYMOB_INTEGRATION_ID'],
    },
    {
      id: 'fawry',
      labelAr: 'فوري',
      hintAr: 'كود دفع يُسدد في أي منفذ فوري',
      gateway: 'paymob',
      requiredEnvKeys: [...PAYMOB_BASE, 'PAYMOB_INTEGRATION_ID_FAWRY'],
    },
    {
      id: 'wallet',
      labelAr: 'محفظة / InstaPay',
      hintAr: 'محفظة موبايل أو تحويل InstaPay',
      gateway: 'paymob',
      requiredEnvKeys: [...PAYMOB_BASE, 'PAYMOB_INTEGRATION_ID_WALLET'],
    },
  ],
  SA: [
    {
      id: 'mada',
      labelAr: 'مدى',
      hintAr: 'بطاقة مدى السعودية',
      gateway: 'moyasar',
      requiredEnvKeys: MOYASAR_BASE,
    },
    {
      id: 'applepay',
      labelAr: 'Apple Pay',
      hintAr: 'الدفع من آيفون ببصمة الوجه',
      gateway: 'moyasar',
      requiredEnvKeys: MOYASAR_BASE,
    },
    {
      id: 'card',
      labelAr: 'بطاقة بنكية',
      hintAr: 'فيزا / ماستركارد',
      gateway: 'moyasar',
      requiredEnvKeys: MOYASAR_BASE,
    },
  ],
};

const DEFAULT_CHANNELS: PaymentChannelDef[] = [
  {
    id: 'card',
    labelAr: 'بطاقة بنكية',
    hintAr: 'فيزا / ماستركارد',
    gateway: 'paymob',
    requiredEnvKeys: [...PAYMOB_BASE, 'PAYMOB_INTEGRATION_ID'],
  },
];

export interface PaymentChannelStatus extends PaymentChannelDef {
  /** Admin toggle for this school. */
  enabled: boolean;
  /** Gateway env complete. */
  configured: boolean;
  missingEnvKeys: string[];
  /** Offered to parents: enabled AND configured. */
  available: boolean;
}

@Injectable()
export class PaymentChannelsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tenantContext: TenantContextService,
    private readonly configService: ConfigService,
  ) {}

  catalogFor(countryCode?: string | null): PaymentChannelDef[] {
    return CHANNEL_CATALOG[(countryCode || '').toUpperCase()] ?? DEFAULT_CHANNELS;
  }

  private missingKeys(def: PaymentChannelDef): string[] {
    return def.requiredEnvKeys.filter(
      (key) => !this.configService.get<string>(key)?.trim(),
    );
  }

  /** Paymob integration id for a channel (card falls back to the base id). */
  paymobIntegrationId(channel: PaymentChannelId): string | null {
    const key =
      channel === 'fawry'
        ? 'PAYMOB_INTEGRATION_ID_FAWRY'
        : channel === 'wallet'
          ? 'PAYMOB_INTEGRATION_ID_WALLET'
          : 'PAYMOB_INTEGRATION_ID_CARD';
    return (
      this.configService.get<string>(key)?.trim() ||
      (channel === 'card'
        ? this.configService.get<string>('PAYMOB_INTEGRATION_ID')?.trim()
        : null) ||
      null
    );
  }

  async statusForSchool(schoolId: string) {
    const school = await this.tenantContext.runAsSystem(() =>
      this.prisma.schools.findUnique({
        where: { id: schoolId },
        select: { countryCode: true, currency: true },
      }),
    );
    const rows = await this.tenantContext.runAsSystem(() =>
      this.prisma.$queryRawUnsafe<any[]>(
        `SELECT enabled_channels AS "enabledChannels" FROM school_payment_settings WHERE school_id = $1::uuid`,
        schoolId,
      ),
    );
    const catalog = this.catalogFor(school?.countryCode);
    // No settings row yet: every catalog channel is admin-enabled by
    // default; the gateway configuration alone decides availability.
    const enabledSet = rows.length
      ? new Set<string>(rows[0].enabledChannels ?? [])
      : new Set(catalog.map((c) => c.id));
    const channels: PaymentChannelStatus[] = catalog.map((def) => {
      const missingEnvKeys = this.missingKeys(def);
      const configured = missingEnvKeys.length === 0;
      const enabled = enabledSet.has(def.id);
      return { ...def, enabled, configured, missingEnvKeys, available: enabled && configured };
    });
    return {
      countryCode: school?.countryCode ?? null,
      currency: school?.currency ?? null,
      channels,
      anyAvailable: channels.some((c) => c.available),
    };
  }

  async updateEnabled(schoolId: string, enabledChannels: string[]) {
    const { channels } = await this.statusForSchool(schoolId);
    const allowed = new Set(channels.map((c) => c.id));
    const next = [...new Set(enabledChannels)].filter((c) =>
      allowed.has(c as PaymentChannelId),
    );
    if (next.length !== new Set(enabledChannels).size) {
      throw new BadRequestException('قناة دفع غير متاحة لبلد المدرسة');
    }
    await this.tenantContext.runAsSystem(() =>
      this.prisma.$executeRawUnsafe(
        `INSERT INTO school_payment_settings (school_id, enabled_channels, updated_at)
         VALUES ($1::uuid, $2::text[], NOW())
         ON CONFLICT (school_id) DO UPDATE SET
           enabled_channels = EXCLUDED.enabled_channels, updated_at = NOW()`,
        schoolId,
        next,
      ),
    );
    return this.statusForSchool(schoolId);
  }

  /** Resolve a parent-chosen channel or fail closed in Arabic. */
  async requireAvailable(
    schoolId: string,
    channelId?: string | null,
  ): Promise<PaymentChannelStatus> {
    const { channels } = await this.statusForSchool(schoolId);
    const picked = channelId
      ? channels.find((c) => c.id === channelId)
      : channels.find((c) => c.available);
    if (!picked) {
      throw new BadRequestException('قناة الدفع المختارة غير متاحة في المدرسة');
    }
    if (!picked.available) {
      throw new BadRequestException(
        `قناة «${picked.labelAr}» غير مفعّلة حاليًا في المدرسة. اختر قناة أخرى أو سدّد لدى إدارة المدرسة.`,
      );
    }
    return picked;
  }
}
