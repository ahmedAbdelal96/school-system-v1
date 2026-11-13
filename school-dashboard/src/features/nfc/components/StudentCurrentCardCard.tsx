'use client';

import { useRouter } from '@/i18n/navigation';
import { useTranslations } from 'next-intl';
import { Card, CardContent } from '@/components/ui/card';
import Button from '@/components/ui/button/Button';
import type { NfcTagEntity } from '@/types/nfc';
import { NfcTagStatusBadge } from './NfcTagStatusBadge';

interface StudentCurrentCardCardProps {
  studentId: string;
  card?: NfcTagEntity | null;
  loading?: boolean;
}

export function StudentCurrentCardCard({ studentId, card, loading = false }: StudentCurrentCardCardProps) {
  const t = useTranslations('nfc');
  const common = useTranslations('common');
  const router = useRouter();

  if (loading) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="h-6 w-44 animate-pulse rounded bg-surface-tertiary" />
          <div className="mt-4 space-y-3">
            <div className="h-4 w-64 animate-pulse rounded bg-surface-tertiary" />
            <div className="h-4 w-52 animate-pulse rounded bg-surface-tertiary" />
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!card) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="space-y-2">
            <h3 className="text-lg font-semibold text-text-primary">{t('studentCard.title')}</h3>
            <p className="text-sm text-text-secondary">{t('studentCard.empty')}</p>
            <p className="text-xs text-text-muted font-mono">{studentId}</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent className="p-6 space-y-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <h3 className="text-lg font-semibold text-text-primary">{t('studentCard.currentCard')}</h3>
            <p className="text-sm text-text-secondary font-mono">{card.tagUid}</p>
          </div>
          <NfcTagStatusBadge status={card.status} />
        </div>

        <div className="grid gap-3 md:grid-cols-2 text-sm">
          <div>
            <p className="text-text-muted">{t('tags.studentId')}</p>
            <p className="font-mono text-text-primary">{card.studentId || studentId}</p>
          </div>
          <div>
            <p className="text-text-muted">{t('tags.previousStudentId')}</p>
            <p className="font-mono text-text-primary">{card.previousStudentId || '-'}</p>
          </div>
          <div>
            <p className="text-text-muted">{t('tags.issuedAt')}</p>
            <p>{card.issuedAt ? new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(card.issuedAt)) : '-'}</p>
          </div>
          <div>
            <p className="text-text-muted">{t('tags.activatedAt')}</p>
            <p>{card.activatedAt ? new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(card.activatedAt)) : '-'}</p>
          </div>
        </div>

        <div className="flex justify-end">
          <Button variant="outline" onClick={() => router.push(`/admin/nfc/tags/${card.id}`)}>
            {common('actions.view')}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export default StudentCurrentCardCard;
