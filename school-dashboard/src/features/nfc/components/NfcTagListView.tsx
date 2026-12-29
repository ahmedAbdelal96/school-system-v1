'use client';

import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/navigation';
import Button from '@/components/ui/button/Button';
import InputField from '@/components/form/input/InputField';
import Select from '@/components/form/Select';
import { PageBreadCrumb } from '@/components/common/PageBreadCrumb';
import { Modal } from '@/components/ui/modal';
import { useNfcTags } from '@/lib/api/hooks/use-nfc';
import { NfcTagTable } from './NfcTagTable';
import { NfcTagForm } from './NfcTagForm';
import { NFC_TAG_STATUSES, type NfcTagStatus } from '@/types/nfc';

interface NfcTagListViewProps {
  initialCreateOpen?: boolean;
}

export function NfcTagListView({ initialCreateOpen = false }: NfcTagListViewProps) {
  const t = useTranslations('nfc');
  const common = useTranslations('common');
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<NfcTagStatus | ''>('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [createOpen, setCreateOpen] = useState(initialCreateOpen);

  const query = useMemo(
    () => ({
      q: search.trim() || undefined,
      status: status || undefined,
    }),
    [search, status],
  );

  const { data, isLoading } = useNfcTags(query);

  const tags = useMemo(() => data || [], [data]);
  const pagination = useMemo(
    () => ({
      page,
      limit,
      total: tags.length,
      totalPages: tags.length > 0 ? Math.max(1, Math.ceil(tags.length / limit)) : 1,
    }),
    [limit, page, tags.length],
  );

  const visibleTags = useMemo(() => {
    const start = (page - 1) * limit;
    return tags.slice(start, start + limit);
  }, [page, limit, tags]);

  const resetFilters = () => {
    setSearch('');
    setStatus('');
    setPage(1);
  };

  const closeCreateModal = () => {
    setCreateOpen(false);
    if (initialCreateOpen) {
      router.replace('/admin/nfc/tags');
    }
  };

  return (
    <div className="space-y-6">
      <PageBreadCrumb
        pageTitle={t('page.title')}
        items={[
          { label: t('breadcrumb.admin'), href: '/admin/dashboard' },
          { label: t('breadcrumb.tags') },
        ]}
      />

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">{t('tags.listTitle')}</h1>
          <p className="mt-1 text-sm text-text-secondary">{t('page.description')}</p>
        </div>
        <Button type="button" onClick={() => setCreateOpen(true)}>
          {t('actions.addNew')}
        </Button>
      </div>

      <section className="rounded-2xl border border-border-light bg-surface-primary p-5">
        <div className="grid gap-4 md:grid-cols-3">
          <InputField
            label={common('actions.search')}
            placeholder={t('tags.searchPlaceholder')}
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
          />
          <Select
            label={t('tags.status')}
            value={status}
            onChange={(value) => {
              setStatus(value as NfcTagStatus | '');
              setPage(1);
            }}
            options={[
              { value: '', label: t('common.select') },
              ...NFC_TAG_STATUSES.map((item) => ({
                value: item,
                label: t(`status.${item.toLowerCase()}`),
              })),
            ]}
          />
          <div className="flex items-end">
            <Button variant="outline" onClick={resetFilters}>
              {common('actions.reset')}
            </Button>
          </div>
        </div>
      </section>

      <NfcTagTable
        data={visibleTags}
        loading={isLoading}
        pagination={pagination}
        onPageChange={setPage}
        onPageSizeChange={(nextLimit) => {
          setLimit(nextLimit);
          setPage(1);
        }}
      />

      <Modal
        isOpen={createOpen}
        onClose={closeCreateModal}
        title={t('form.createTitle')}
        closeLabel={common('actions.close')}
        className="max-w-xl p-6 sm:p-7"
      >
        <NfcTagForm
          mode="create"
          onCancel={closeCreateModal}
          onSuccess={closeCreateModal}
        />
      </Modal>
    </div>
  );
}

export default NfcTagListView;
