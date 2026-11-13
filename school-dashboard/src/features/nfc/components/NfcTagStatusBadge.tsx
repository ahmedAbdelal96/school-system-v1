'use client';

import Badge from '@/components/ui/badge/Badge';
import { NFC_TAG_STATUSES, type NfcTagStatus } from '@/types/nfc';
import { useTranslations } from 'next-intl';

function getVariant(status: NfcTagStatus) {
  switch (status) {
    case 'ACTIVE':
      return 'success';
    case 'UNASSIGNED':
      return 'outline';
    case 'INACTIVE':
      return 'secondary';
    case 'LOST':
    case 'STOLEN':
    case 'BROKEN':
      return 'destructive';
    case 'REPLACED':
      return 'warning';
    default:
      return 'default';
  }
}

export function NfcTagStatusBadge({ status }: { status: NfcTagStatus }) {
  const t = useTranslations('nfc');
  const normalized = NFC_TAG_STATUSES.includes(status) ? status : 'UNASSIGNED';

  return <Badge variant={getVariant(normalized)}>{t(`status.${normalized.toLowerCase()}`)}</Badge>;
}

export default NfcTagStatusBadge;
