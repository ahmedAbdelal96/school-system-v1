'use client';

import { useParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useSchool, useSchoolStats } from '@/lib/api/hooks/use-schools';
import Badge from '@/components/ui/badge/Badge';
import Button from '@/components/ui/button/Button';
import Link from 'next/link';
import { Edit, Globe, Mail, Phone, MapPin, Building2 } from 'lucide-react';

export default function SchoolDetailsPage() {
  const params = useParams();
  const id = params.id as string;
  const locale = params.locale as string;
  const t = useTranslations('schools');

  const { data: school, isLoading } = useSchool(id);
  const { data: statsData } = useSchoolStats(id);

  if (isLoading) {
    return <div className="p-8 text-center text-muted-foreground">{t('common.loading')}</div>;
  }

  if (!school) {
    return <div className="p-8 text-center text-muted-foreground">{t('messages.notFound')}</div>;
  }

  const stats = statsData?.stats;

  const getStatusVariant = (status: string) => {
    switch (status) {
      case 'Active': return 'success' as const;
      case 'Inactive': return 'warning' as const;
      case 'Deleted': return 'destructive' as const;
      default: return 'default' as const;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-4">
          {school.logo ? (
            <img src={school.logo} alt={school.name} className="h-16 w-16 rounded-lg object-cover border" />
          ) : (
            <div className="h-16 w-16 rounded-lg bg-muted flex items-center justify-center">
              <Building2 className="h-8 w-8 text-muted-foreground" />
            </div>
          )}
          <div>
            <h1 className="text-2xl font-bold">{school.name}</h1>
            {school.nameAr && <p className="text-muted-foreground" dir="rtl">{school.nameAr}</p>}
            <div className="flex items-center gap-2 mt-1">
              <Badge variant={getStatusVariant(school.status)}>
                {t(`status.${school.status.toLowerCase()}`)}
              </Badge>
              {school.type && (
                <Badge color="info">{t(`types.${school.type.toLowerCase()}`)}</Badge>
              )}
            </div>
          </div>
        </div>
        <Link href={`/${locale}/super-admin/schools/${id}/edit`}>
          <Button variant="outline">
            <Edit className="h-4 w-4 mr-2" />
            {t('common.edit')}
          </Button>
        </Link>
      </div>

      {/* Stats */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: t('stats.students'), value: stats.totalStudents },
            { label: t('stats.teachers'), value: stats.totalTeachers },
            { label: t('stats.classes'), value: stats.totalClasses },
            { label: t('stats.users'), value: stats.totalUsers },
          ].map((stat) => (
            <div key={stat.label} className="rounded-lg border bg-card p-4 text-center">
              <p className="text-2xl font-bold">{stat.value}</p>
              <p className="text-sm text-muted-foreground">{stat.label}</p>
            </div>
          ))}
        </div>
      )}

      {/* Details */}
      <div className="rounded-lg border bg-card p-6 space-y-4">
        <h2 className="font-semibold">{t('sections.contact')}</h2>
        <div className="grid gap-3 md:grid-cols-2">
          {school.email && (
            <div className="flex items-center gap-2 text-sm">
              <Mail className="h-4 w-4 text-muted-foreground" />
              <span>{school.email}</span>
            </div>
          )}
          {school.phone && (
            <div className="flex items-center gap-2 text-sm">
              <Phone className="h-4 w-4 text-muted-foreground" />
              <span>{school.countryCode} {school.phone}</span>
            </div>
          )}
          {school.website && (
            <div className="flex items-center gap-2 text-sm">
              <Globe className="h-4 w-4 text-muted-foreground" />
              <a href={school.website} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                {school.website}
              </a>
            </div>
          )}
          {school.address && (
            <div className="flex items-center gap-2 text-sm">
              <MapPin className="h-4 w-4 text-muted-foreground" />
              <span>{school.address}</span>
            </div>
          )}
          <div className="flex items-center gap-2 text-sm">
            <span className="text-muted-foreground">{t('fields.currency')}:</span>
            <span className="font-mono font-medium">{school.currency}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
