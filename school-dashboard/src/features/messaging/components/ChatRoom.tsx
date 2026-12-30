'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { ArrowLeft, Plus, Send, UserMinus } from 'lucide-react';
import Button from '@/components/ui/button/Button';
import Input from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useMe } from '@/lib/api/hooks/use-auth';
import { useUserList } from '@/lib/api/hooks/use-users';
import {
  useAddGroupMembers,
  useChatFromMyChats,
  useMarkMessagesAsRead,
  useMessagingMessages,
  useMessagingUnreadCount,
  useRemoveGroupMember,
  useSendTextMessage,
} from '@/lib/api/hooks/use-messaging';

interface ChatRoomProps {
  chatId: string;
  basePath?: string;
  locale: string;
}

export default function ChatRoom({ chatId, basePath = '/admin', locale }: ChatRoomProps) {
  const t = useTranslations('messaging');
  const commonT = useTranslations('common');
  const router = useRouter();

  const [draft, setDraft] = useState('');
  const [memberSearch, setMemberSearch] = useState('');
  const [selectedAddIds, setSelectedAddIds] = useState<string[]>([]);

  const { data: me } = useMe();
  const myUserId = me?.user?.id;

  const chatQuery = useChatFromMyChats(chatId);
  const chat = chatQuery.chat;

  const messagesQuery = useMessagingMessages(chatId, {
    page: 1,
    limit: 50,
    sortOrder: 'asc' as any,
  } as any);

  const unreadCountQuery = useMessagingUnreadCount(chatId);

  const sendMessageMutation = useSendTextMessage(chatId);
  const markAsReadMutation = useMarkMessagesAsRead(chatId);
  const addMembersMutation = useAddGroupMembers(chatId);
  const removeMemberMutation = useRemoveGroupMember(chatId);

  const usersQuery = useUserList({ page: 1, limit: 20, status: 'Active' as any, search: memberSearch || undefined });

  useEffect(() => {
    if (!chatId) return;
    markAsReadMutation.mutate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chatId]);

  const messages = messagesQuery.data?.data || [];

  const groupMembers = useMemo(() => {
    if (chat?.type !== 'Group') return [];
    return (chat.members || []).filter((member) => !member.leftAt);
  }, [chat]);

  const availableUsersToAdd = useMemo(() => {
    const currentMemberIds = new Set(groupMembers.map((member) => member.userId));
    const users = usersQuery.data?.data || [];
    return users.filter((user) => user.id !== myUserId && !currentMemberIds.has(user.id));
  }, [usersQuery.data?.data, groupMembers, myUserId]);

  const toggleSelectedMember = (userId: string) => {
    setSelectedAddIds((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId],
    );
  };

  const handleSend = async () => {
    if (!draft.trim()) return;
    await sendMessageMutation.mutateAsync(draft.trim());
    setDraft('');
    markAsReadMutation.mutate();
  };

  const handleAddMembers = async () => {
    if (selectedAddIds.length === 0) return;
    await addMembersMutation.mutateAsync({ userIds: selectedAddIds });
    setSelectedAddIds([]);
  };

  const handleRemoveMember = async (targetUserId: string) => {
    await removeMemberMutation.mutateAsync(targetUserId);
  };

  const chatName = chat?.name || chat?.nameAr || (chat?.type === 'Group' ? t('labels.groupChat') : t('labels.individualChat'));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => router.push(`/${locale}${basePath}/messaging`)}>
              <ArrowLeft className="h-4 w-4" />
              {t('actions.backToChats')}
            </Button>
          </div>
          <h1 className="mt-3 text-2xl font-bold text-text-primary">{chatName}</h1>
          <p className="mt-1 text-sm text-text-secondary">
            {t('labels.chatUnread')}: {unreadCountQuery.data ?? 0}
          </p>
        </div>
      </div>

      {chat?.type === 'Group' ? (
        <div className="rounded-2xl border border-border-light bg-surface-elevated p-5 shadow-theme-xs">
          <h2 className="text-lg font-semibold text-text-primary">{t('group.membersTitle')}</h2>

          <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
            {groupMembers.map((member) => (
              <div key={member.id} className="flex items-center justify-between rounded-xl border border-border-light px-3 py-2">
                <div>
                  <p className="text-sm font-medium text-text-primary">{member.user?.fullName || member.userId}</p>
                  <p className="text-xs text-text-secondary">
                    {member.isAdmin ? t('group.admin') : t('group.member')}
                  </p>
                </div>
                {member.userId !== myUserId ? (
                  <Button
                    variant="ghost"
                    className="!h-9 !px-3"
                    onClick={() => handleRemoveMember(member.userId)}
                    isLoading={removeMemberMutation.isPending}
                  >
                    <UserMinus className="h-4 w-4" />
                  </Button>
                ) : null}
              </div>
            ))}
          </div>

          <div className="mt-4 rounded-xl border border-border-light p-3">
            <p className="mb-2 text-sm font-medium text-text-primary">{t('group.addMembers')}</p>
            <Input
              value={memberSearch}
              onChange={(event) => setMemberSearch(event.target.value)}
              placeholder={t('group.searchUsers')}
            />
            <div className="mt-3 grid max-h-44 grid-cols-1 gap-2 overflow-auto md:grid-cols-2">
              {usersQuery.isLoading ? (
                <p className="text-sm text-text-secondary">{commonT('loading')}</p>
              ) : availableUsersToAdd.length === 0 ? (
                <p className="text-sm text-text-secondary">{t('group.searchUsers')}</p>
              ) : null}
              {availableUsersToAdd.map((user) => (
                <label key={user.id} className="flex items-center gap-2 text-sm text-text-secondary">
                  <input
                    type="checkbox"
                    checked={selectedAddIds.includes(user.id)}
                    onChange={() => toggleSelectedMember(user.id)}
                  />
                  <span className="truncate">{user.fullName || user.email || user.id}</span>
                </label>
              ))}
            </div>
            <div className="mt-3 flex justify-end">
              <Button
                startIcon={<Plus className="h-4 w-4" />}
                onClick={handleAddMembers}
                disabled={selectedAddIds.length === 0}
                isLoading={addMembersMutation.isPending}
              >
                {t('actions.addMembers')}
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      <div className="rounded-2xl border border-border-light bg-surface-elevated p-4 shadow-theme-xs">
        <div className="max-h-[460px] space-y-3 overflow-auto px-1 py-2">
          {messagesQuery.isLoading ? (
            <p className="text-sm text-text-secondary">{commonT('loading')}</p>
          ) : messages.length === 0 ? (
            <p className="text-sm text-text-secondary">{t('chat.emptyMessages')}</p>
          ) : (
            messages.map((message) => {
              const isMine = message.senderId === myUserId;
              return (
                <div
                  key={message.id}
                  className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[80%] rounded-2xl px-4 py-2 ${
                      isMine
                        ? 'bg-primary text-white'
                        : 'bg-surface-tertiary text-text-primary'
                    }`}
                  >
                    {!isMine ? (
                      <p className="mb-1 text-xs font-semibold opacity-80">
                        {message.sender?.fullName || message.senderId}
                      </p>
                    ) : null}
                    <p className="text-sm leading-6">{message.content || ''}</p>
                    <p className={`mt-1 text-[11px] ${isMine ? 'text-white/80' : 'text-text-secondary'}`}>
                      {new Date(message.createdAt).toLocaleString()}
                    </p>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="mt-4 rounded-xl border border-border-light p-3">
          <Textarea
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder={t('chat.messagePlaceholder')}
            className="min-h-[90px]"
          />
          <div className="mt-3 flex justify-end">
            <Button
              startIcon={<Send className="h-4 w-4" />}
              onClick={handleSend}
              disabled={!draft.trim()}
              isLoading={sendMessageMutation.isPending}
            >
              {t('actions.send')}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
