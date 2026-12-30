'use client';

import { useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Plus, MessageCircle } from 'lucide-react';
import { DataTable } from '@/components/ui/data-table/DataTable';
import type { ColumnDef } from '@/components/ui/data-table/types';
import Button from '@/components/ui/button/Button';
import Input from '@/components/ui/input';
import { DataTableActionButton } from '@/components/ui/data-table/DataTableActionButton';
import { useCreateChat, useMessagingChatList, useMessagingTotalUnreadCount } from '@/lib/api/hooks/use-messaging';
import { useUserList } from '@/lib/api/hooks/use-users';
import AsyncFilterCombobox from '@/components/form/AsyncFilterCombobox';
import { searchUserOptions } from '@/lib/api/entity-lookups';
import { useMe } from '@/lib/api/hooks/use-auth';
import type { ChatEntity, ChatType, CreateChatDto } from '@/types/messaging';

const CHAT_TYPES: ChatType[] = ['Individual', 'Group'];

interface MessagingListProps {
  basePath?: string;
}

export default function MessagingList({ basePath = '/admin' }: MessagingListProps) {
  const t = useTranslations('messaging');
  const commonT = useTranslations('common');
  const params = useParams();
  const locale = String(params.locale || 'ar');
  const router = useRouter();

  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [search, setSearch] = useState('');
  const [showCreate, setShowCreate] = useState(false);

  const [chatType, setChatType] = useState<ChatType>('Individual');
  const [chatName, setChatName] = useState('');
  const [chatNameAr, setChatNameAr] = useState('');
  const [individualUserId, setIndividualUserId] = useState('');
  const [groupMemberIds, setGroupMemberIds] = useState<string[]>([]);
  const [groupMemberSearch, setGroupMemberSearch] = useState('');

  const { data: me } = useMe();
  const myUserId = me?.user?.id;

  const chatsQuery = useMessagingChatList({
    page,
    limit,
    search: search.trim() || undefined,
    includeMembers: true,
    includeLastMessage: true,
    includeUnreadCount: true,
  });

  const totalUnreadQuery = useMessagingTotalUnreadCount();
  const usersQuery = useUserList({ page: 1, limit: 20, status: 'Active' as any, search: groupMemberSearch || undefined });
  const createChatMutation = useCreateChat();

  const chats = chatsQuery.data?.data || [];
  const pagination = chatsQuery.data?.pagination;

  const availableUsers = useMemo(() => {
    const source = usersQuery.data?.data || [];
    return source.filter((user) => user.id !== myUserId);
  }, [usersQuery.data?.data, myUserId]);

  const toggleGroupMember = (userId: string) => {
    setGroupMemberIds((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId],
    );
  };

  const resetCreateForm = () => {
    setChatType('Individual');
    setChatName('');
    setChatNameAr('');
    setIndividualUserId('');
    setGroupMemberIds([]);
  };

  const handleCreateChat = async () => {
    const payload: CreateChatDto =
      chatType === 'Individual'
        ? {
            type: 'Individual',
            members: individualUserId ? [{ userId: individualUserId }] : [],
          }
        : {
            type: 'Group',
            name: chatName,
            nameAr: chatNameAr || undefined,
            members: groupMemberIds.map((userId) => ({ userId })),
          };

    const response = await createChatMutation.mutateAsync(payload);
    const createdId = response.data?.data?.id;

    setShowCreate(false);
    resetCreateForm();

    if (createdId) {
      router.push(`/${locale}${basePath}/messaging/${createdId}`);
    }
  };

  const isCreateDisabled =
    createChatMutation.isPending ||
    (chatType === 'Individual' ? !individualUserId : !chatName.trim());

  const columns: ColumnDef<ChatEntity>[] = [
    {
      id: 'name',
      header: t('table.chat'),
      cell: (row) => {
        const fallbackName = row.type === 'Individual' ? t('labels.individualChat') : t('labels.groupChat');
        return (
          <div>
            <p className="font-medium text-text-primary">{row.name || row.nameAr || fallbackName}</p>
            <p className="text-xs text-text-secondary">{t(`types.${row.type.toLowerCase()}`)}</p>
          </div>
        );
      },
    },
    {
      id: 'lastMessage',
      header: t('table.lastMessage'),
      cell: (row) => (
        <p className="max-w-[380px] truncate text-sm text-text-secondary">
          {row.lastMessage?.content || t('table.noMessages')}
        </p>
      ),
    },
    {
      id: 'unread',
      header: t('table.unread'),
      cell: (row) => (
        <span className="inline-flex min-w-8 items-center justify-center rounded-full bg-primary/10 px-2 py-1 text-xs font-semibold text-primary">
          {row.unreadCount || 0}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">{t('page.heading')}</h1>
          <p className="mt-1 text-sm text-text-secondary">{t('page.description')}</p>
          <p className="mt-2 text-sm font-medium text-primary">
            {t('labels.totalUnread')}: {totalUnreadQuery.data ?? 0}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Input
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder={t('filters.searchPlaceholder')}
            className="w-72"
          />
          <Button
            startIcon={<Plus className="h-4 w-4" />}
            onClick={() => setShowCreate((prev) => !prev)}
          >
            {t('actions.createChat')}
          </Button>
        </div>
      </div>

      {showCreate ? (
        <div className="rounded-2xl border border-border-light bg-surface-elevated p-5 shadow-theme-xs">
          <h2 className="text-lg font-semibold text-text-primary">{t('create.title')}</h2>
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium text-text-primary">{t('create.chatType')}</label>
              <select
                value={chatType}
                onChange={(event) => {
                  setChatType(event.target.value as ChatType);
                  setIndividualUserId('');
                  setGroupMemberIds([]);
                }}
                className="h-11 w-full rounded-xl border border-border-strong bg-surface-primary px-3 text-sm text-text-primary"
              >
                {CHAT_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {t(`types.${type.toLowerCase()}`)}
                  </option>
                ))}
              </select>
            </div>

            {chatType === 'Group' ? (
              <>
                <div>
                  <label className="mb-1 block text-sm font-medium text-text-primary">{t('create.groupName')}</label>
                  <Input value={chatName} onChange={(e) => setChatName(e.target.value)} />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-text-primary">{t('create.groupNameAr')}</label>
                  <Input value={chatNameAr} onChange={(e) => setChatNameAr(e.target.value)} />
                </div>
              </>
            ) : (
              <div>
                <label className="mb-1 block text-sm font-medium text-text-primary">{t('create.selectUser')}</label>
                <AsyncFilterCombobox
                  value={individualUserId}
                  placeholder={t('create.selectUserPlaceholder')}
                  searchPlaceholder={locale.startsWith('ar') ? 'ابحث بالاسم أو البريد...' : 'Search by name or email...'}
                  minChars={1}
                  loadOptions={async (search) =>
                    (await searchUserOptions(search, locale.startsWith('ar'), { status: 'Active' })).filter(
                      (option) => option.value !== myUserId,
                    )
                  }
                  onChange={setIndividualUserId}
                />
              </div>
            )}
          </div>

          {chatType === 'Group' ? (
            <div className="mt-4">
              <p className="mb-2 text-sm font-medium text-text-primary">{t('create.groupMembers')}{groupMemberIds.length ? ` (${groupMemberIds.length})` : ''}</p>
              <Input
                value={groupMemberSearch}
                onChange={(event) => setGroupMemberSearch(event.target.value)}
                placeholder={t('group.searchUsers')}
                className="mb-2"
              />
              <div className="grid max-h-48 grid-cols-1 gap-2 overflow-auto rounded-xl border border-border-light p-3 md:grid-cols-2">
                {usersQuery.isLoading ? (
                  <p className="text-sm text-text-secondary">{commonT('loading')}</p>
                ) : availableUsers.length === 0 ? (
                  <p className="text-sm text-text-secondary">{t('group.searchUsers')}</p>
                ) : null}
                {availableUsers.map((user) => (
                  <label key={user.id} className="flex items-center gap-2 text-sm text-text-secondary">
                    <input
                      type="checkbox"
                      checked={groupMemberIds.includes(user.id)}
                      onChange={() => toggleGroupMember(user.id)}
                    />
                    <span className="truncate">{user.fullName || user.email || user.id}</span>
                  </label>
                ))}
              </div>
            </div>
          ) : null}

          <div className="mt-4 flex items-center justify-end gap-2">
            <Button variant="outline" onClick={() => { setShowCreate(false); resetCreateForm(); }}>
              {commonT('actions.cancel')}
            </Button>
            <Button onClick={handleCreateChat} isLoading={createChatMutation.isPending} disabled={isCreateDisabled}>
              {t('actions.create')}
            </Button>
          </div>
        </div>
      ) : null}

      <DataTable
        data={chats}
        columns={columns}
        loading={chatsQuery.isLoading || usersQuery.isLoading}
        getRowId={(row) => row.id}
        pagination={
          pagination
            ? {
                page: pagination.page,
                limit: pagination.limit,
                total: pagination.total,
                totalPages: pagination.totalPages,
              }
            : undefined
        }
        onPageChange={setPage}
        onPageSizeChange={(nextLimit) => {
          setLimit(nextLimit);
          setPage(1);
        }}
        emptyState={{
          title: t('table.emptyTitle'),
          description: t('table.emptyDescription'),
        }}
        rowActions={(row) => (
          <DataTableActionButton
            label={t('actions.openChat')}
            icon={<MessageCircle className="h-4 w-4" />}
            onClick={() => router.push(`/${locale}${basePath}/messaging/${row.id}`)}
          />
        )}
      />
    </div>
  );
}
