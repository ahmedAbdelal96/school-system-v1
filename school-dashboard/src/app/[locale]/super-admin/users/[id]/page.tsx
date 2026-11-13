'use client';

import { useParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useUser } from '@/lib/api/hooks/use-users';
import Badge from '@/components/ui/badge/Badge';
import Button from '@/components/ui/button/Button';
import Link from 'next/link';
import { Edit, Mail, Phone, UserCircle, Shield, Clock } from 'lucide-react';
import { format } from 'date-fns';

const getStatusVariant = (status: string) => {
  switch (status) {
    case 'Active': return 'success' as const;
    case 'Inactive': return 'warning' as const;
    case 'Suspended': return 'warning' as const;
    case 'Deleted': return 'destructive' as const;
    case 'Locked': return 'destructive' as const;
    case 'Pending': return 'secondary' as const;
    default: return 'default' as const;
  }
};

export default function UserDetailsPage() {
  const params = useParams();
  const id = params.id as string;
  const locale = params.locale as string;
  const t = useTranslations('users');

  const { data: user, isLoading } = useUser(id);

  if (isLoading) {
    return <div className="p-8 text-center text-muted-foreground">{t('common.loading')}</div>;
  }

  if (!user) {
    return <div className="p-8 text-center text-muted-foreground">{t('messages.notFound')}</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-4">
          {user.avatar ? (
            <img src={user.avatar} alt={user.fullName} className="h-16 w-16 rounded-full object-cover border" />
          ) : (
            <UserCircle className="h-16 w-16 text-muted-foreground" />
          )}
          <div>
            <h1 className="text-2xl font-bold">{user.fullName}</h1>
            {user.nameAr && <p className="text-muted-foreground" dir="rtl">{user.nameAr}</p>}
            <div className="flex items-center gap-2 mt-1">
              <Badge variant={getStatusVariant(user.status)}>
                {t(`status.${user.status.toLowerCase()}`)}
              </Badge>
              {user.role && <Badge color="info">{user.role.name}</Badge>}
            </div>
          </div>
        </div>
        <Link href={`/${locale}/super-admin/users/${id}/edit`}>
          <Button variant="outline">
            <Edit className="h-4 w-4 mr-2" />
            {t('common.edit')}
          </Button>
        </Link>
      </div>

      <div className="rounded-lg border bg-card p-6 space-y-4">
        <h2 className="font-semibold">{t('sections.contactInfo')}</h2>
        <div className="grid gap-3 md:grid-cols-2">
          {user.email && (
            <div className="flex items-center gap-2 text-sm">
              <Mail className="h-4 w-4 text-muted-foreground" />
              <span>{user.email}</span>
            </div>
          )}
          {user.phone && (
            <div className="flex items-center gap-2 text-sm">
              <Phone className="h-4 w-4 text-muted-foreground" />
              <span>{user.phone}</span>
            </div>
          )}
          {user.lastLogin && (
            <div className="flex items-center gap-2 text-sm">
              <Clock className="h-4 w-4 text-muted-foreground" />
              <span>{t('fields.lastLogin')}: {format(new Date(user.lastLogin), 'MMM d, yyyy HH:mm')}</span>
            </div>
          )}
          {user.schoolId && (
            <div className="flex items-center gap-2 text-sm">
              <span className="text-muted-foreground">{t('fields.schoolId')}:</span>
              <span className="font-mono text-xs">{user.schoolId}</span>
            </div>
          )}
        </div>
      </div>

      {user.permissions && user.permissions.length > 0 && (
        <div className="rounded-lg border bg-card p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4" />
            <h2 className="font-semibold">{t('sections.permissions')}</h2>
          </div>
          <div className="flex flex-wrap gap-2">
            {user.permissions.map((p) => (
              <Badge key={p.id} variant="default">{p.name}</Badge>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
