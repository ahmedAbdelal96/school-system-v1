'use client';

import { useTranslations } from 'next-intl';
import { useParams, useRouter } from 'next/navigation';
import PageHeader from '@/components/layout/PageHeader';
import { useAcademicYear } from '@/lib/api/hooks/use-academic-years';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { formatDate } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Edit } from 'lucide-react';
import { TermList } from '@/features/academic-years/components/TermList';

export default function AcademicYearDetailsPage() {
  const t = useTranslations('academicYears');
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;

  const { data: academicYear, isLoading, error } = useAcademicYear(id);

  if (isLoading) {
    return <LoadingSpinner />;
  }

  if (error || !academicYear) {
    return (
      <div className="text-center py-12">
        <h3 className="text-lg font-semibold text-red-500">Error loading academic year details</h3>
        <Button variant="outline" onClick={() => router.back()} className="mt-4">
          Go Back
        </Button>
      </div>
    );
  }

  const getStatusColor = (status: string) => {
    switch (status?.toLowerCase()) {
      case 'active':
        return 'bg-green-100 text-green-800';
      case 'upcoming': // Example statuses
        return 'bg-blue-100 text-blue-800';
      case 'completed':
        return 'bg-gray-100 text-gray-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={academicYear.name}
        description={t('details.description')}
        actions={
          <Button onClick={() => router.push(`edit`)}>
            <Edit className="mr-2 h-4 w-4" />
            {t('actions.edit')}
          </Button>
        }
      />

      <Card>
        <CardHeader>
          <CardTitle>{t('details.basicInfo')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="text-sm font-medium text-gray-500">{t('fields.name')}</label>
              <p className="text-lg font-semibold">{academicYear.name}</p>
            </div>
            <div>
              <label className="text-sm font-medium text-gray-500">{t('fields.nameAr')}</label>
              <p className="text-lg font-semibold font-arabic">{academicYear.nameAr || '-'}</p>
            </div>
            <div>
              <label className="text-sm font-medium text-gray-500">{t('fields.startDate')}</label>
              <p className="text-lg">{formatDate(academicYear.startDate)}</p>
            </div>
            <div>
              <label className="text-sm font-medium text-gray-500">{t('fields.endDate')}</label>
              <p className="text-lg">{formatDate(academicYear.endDate)}</p>
            </div>
            <div>
              <label className="text-sm font-medium text-gray-500">{t('fields.status')}</label>
              <div className="mt-1">
                <Badge className={getStatusColor(academicYear.status || 'active')}>
                  {t(`status.${academicYear.status?.toLowerCase() || 'active'}`)}
                </Badge>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Academic Terms Section */}
      <TermList academicYearId={id} />
    </div>
  );
}
