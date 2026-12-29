'use client';

import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Card, CardContent } from '@/components/ui/card';
import Button from '@/components/ui/button/Button';
import ConfirmModal from '@/components/common/ConfirmModal';
import { Modal } from '@/components/ui/modal';
import { NfcTagStatusBadge } from './NfcTagStatusBadge';
import { AssignTagModal } from './AssignTagModal';
import { ReplaceTagModal } from './ReplaceTagModal';
import { NfcTagForm } from './NfcTagForm';
import {
  useActivateNfcTag,
  useDeactivateNfcTag,
  useMarkNfcTagBroken,
  useMarkNfcTagLost,
  useMarkNfcTagStolen,
  useUnassignNfcTag,
} from '@/lib/api/hooks/use-nfc';
import type { NfcTagEntity } from '@/types/nfc';

interface NfcTagDetailPanelProps {
  tagId: string;
  tag?: NfcTagEntity | null;
  loading?: boolean;
  onBack?: () => void;
}

type LifecycleAction = 'activate' | 'deactivate' | 'lost' | 'stolen' | 'broken' | 'unassign' | null;

function formatDate(value?: string | null) {
  return value ? new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : '-';
}

export function NfcTagDetailPanel({ tagId, tag, loading = false, onBack }: NfcTagDetailPanelProps) {
  const t = useTranslations('nfc');
  const common = useTranslations('common');
  const [editOpen, setEditOpen] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const [replaceOpen, setReplaceOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState<LifecycleAction>(null);

  const activateMutation = useActivateNfcTag();
  const deactivateMutation = useDeactivateNfcTag();
  const lostMutation = useMarkNfcTagLost();
  const stolenMutation = useMarkNfcTagStolen();
  const brokenMutation = useMarkNfcTagBroken();
  const unassignMutation = useUnassignNfcTag();

  const actionLabel = useMemo(() => {
    switch (pendingAction) {
      case 'activate':
        return t('actions.activate');
      case 'deactivate':
        return t('actions.deactivate');
      case 'lost':
        return t('actions.lost');
      case 'stolen':
        return t('actions.stolen');
      case 'broken':
        return t('actions.broken');
      case 'unassign':
        return t('actions.unassign');
      default:
        return t('actions.view');
    }
  }, [pendingAction, t]);

  const handleLifecycleAction = async () => {
    if (!pendingAction) return;

    switch (pendingAction) {
      case 'activate':
        await activateMutation.mutateAsync(tagId);
        break;
      case 'deactivate':
        await deactivateMutation.mutateAsync(tagId);
        break;
      case 'lost':
        await lostMutation.mutateAsync(tagId);
        break;
      case 'stolen':
        await stolenMutation.mutateAsync(tagId);
        break;
      case 'broken':
        await brokenMutation.mutateAsync(tagId);
        break;
      case 'unassign':
        await unassignMutation.mutateAsync(tagId);
        break;
    }

    setPendingAction(null);
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="h-6 w-56 animate-pulse rounded bg-surface-tertiary" />
          <div className="mt-4 space-y-3">
            <div className="h-4 w-full animate-pulse rounded bg-surface-tertiary" />
            <div className="h-4 w-4/5 animate-pulse rounded bg-surface-tertiary" />
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!tag) {
    return (
      <Card>
        <CardContent className="p-6">
          <p className="text-sm text-text-secondary">{t('messages.notFound')}</p>
          {onBack ? (
            <div className="mt-4">
              <Button variant="outline" onClick={onBack}>{t('actions.backToList')}</Button>
            </div>
          ) : null}
        </CardContent>
      </Card>
    );
  }

  const busy =
    activateMutation.isPending ||
    deactivateMutation.isPending ||
    lostMutation.isPending ||
    stolenMutation.isPending ||
    brokenMutation.isPending ||
    unassignMutation.isPending;

  return (
    <>
      <Card>
        <CardContent className="space-y-5 p-6">
          <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
            <div className="space-y-1">
              <h3 className="text-xl font-bold text-text-primary font-mono">{tag.tagUid}</h3>
              <p className="text-sm text-text-secondary">{t('tags.detailsTitle')}</p>
            </div>
            <NfcTagStatusBadge status={tag.status} />
          </div>

          <div className="grid gap-3 md:grid-cols-2 text-sm">
            <div>
              <p className="text-text-muted">{t('tags.studentId')}</p>
              <p className="font-mono text-text-primary">{tag.studentId || '-'}</p>
            </div>
            <div>
              <p className="text-text-muted">{t('tags.previousStudentId')}</p>
              <p className="font-mono text-text-primary">{tag.previousStudentId || '-'}</p>
            </div>
            <div>
              <p className="text-text-muted">{t('tags.issuedAt')}</p>
              <p>{formatDate(tag.issuedAt)}</p>
            </div>
            <div>
              <p className="text-text-muted">{t('tags.assignedAt')}</p>
              <p>{formatDate(tag.assignedAt)}</p>
            </div>
            <div>
              <p className="text-text-muted">{t('tags.activatedAt')}</p>
              <p>{formatDate(tag.activatedAt)}</p>
            </div>
            <div>
              <p className="text-text-muted">{t('tags.updatedAt')}</p>
              <p>{formatDate(tag.updatedAt)}</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setEditOpen(true)}>{t('actions.edit')}</Button>
            <Button variant="outline" onClick={() => setAssignOpen(true)}>{t('actions.assign')}</Button>
            <Button variant="outline" onClick={() => setReplaceOpen(true)}>{t('actions.replace')}</Button>
            <Button variant="outline" onClick={() => setPendingAction('activate')} disabled={busy || tag.status === 'ACTIVE'}>
              {t('actions.activate')}
            </Button>
            <Button variant="outline" onClick={() => setPendingAction('deactivate')} disabled={busy || tag.status === 'INACTIVE'}>
              {t('actions.deactivate')}
            </Button>
            <Button variant="outline" onClick={() => setPendingAction('lost')} disabled={busy || tag.status === 'LOST'}>
              {t('actions.lost')}
            </Button>
            <Button variant="outline" onClick={() => setPendingAction('stolen')} disabled={busy || tag.status === 'STOLEN'}>
              {t('actions.stolen')}
            </Button>
            <Button variant="outline" onClick={() => setPendingAction('broken')} disabled={busy || tag.status === 'BROKEN'}>
              {t('actions.broken')}
            </Button>
            <Button variant="destructive" onClick={() => setPendingAction('unassign')} disabled={busy || !tag.studentId}>
              {t('actions.unassign')}
            </Button>
          </div>
        </CardContent>
      </Card>

      <ConfirmModal
        isOpen={Boolean(pendingAction)}
        onClose={() => setPendingAction(null)}
        onConfirm={handleLifecycleAction}
        title={actionLabel}
        message={t('messages.confirmDelete')}
        confirmText={actionLabel}
        cancelText={common('cancel')}
        isLoading={busy}
        variant={pendingAction === 'unassign' ? 'warning' : 'danger'}
      />

      <ReplaceTagModal
        isOpen={replaceOpen}
        tagId={tagId}
        currentTagUid={tag.tagUid}
        onClose={() => setReplaceOpen(false)}
      />

      {assignOpen && tag ? (
        <AssignTagModal
          isOpen
          tagId={tagId}
          tagUid={tag.tagUid}
          onClose={() => setAssignOpen(false)}
        />
      ) : null}

      <Modal
        isOpen={editOpen}
        onClose={() => setEditOpen(false)}
        title={t('form.editTitle')}
        closeLabel={common('actions.close')}
        className="max-w-2xl p-6"
      >
        <NfcTagForm
          mode="edit"
          tagId={tagId}
          initialValues={tag}
          onSuccess={() => setEditOpen(false)}
          onCancel={() => setEditOpen(false)}
        />
      </Modal>
    </>
  );
}

export default NfcTagDetailPanel;
