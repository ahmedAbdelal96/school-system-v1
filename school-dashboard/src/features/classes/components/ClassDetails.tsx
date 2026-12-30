'use client';

import { useParams, useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useClass, useClassCapacity } from '@/lib/api/hooks/use-classes';
import ComponentCard from '@/components/common/ComponentCard';
import Badge from '@/components/ui/badge/Badge';
import Button from '@/components/ui/button/Button';
import { Loader2, Pencil, Users, TrendingUp, CheckCircle2, XCircle, ChevronLeft } from 'lucide-react';
import { ClassRosterPrintActions } from './ClassRosterPrint';

interface ClassDetailsProps {
  basePath?: string;
}

export default function ClassDetails({ basePath = '' }: ClassDetailsProps) {
  const t = useTranslations('classes');
  const params = useParams();
  const router = useRouter();
  const locale = params.locale as string;
  const classId = params.id as string;

  const { data: classData, isLoading, error } = useClass(classId);
  const { data: capacityData } = useClassCapacity(classId);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error || !classData) {
    return (
      <div className="p-6">
        <div className="text-center py-12">
          <p className="text-error-600">{t('messages.updateError')}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="outline" size="sm" onClick={() => router.back()}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold text-gray-800 dark:text-white">
              {classData.name}
            </h1>
            {classData.nameAr && (
              <p className="text-sm text-gray-500 mt-1 dark:text-gray-400" dir="rtl">
                {classData.nameAr}
              </p>
            )}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <ClassRosterPrintActions
            classId={classId}
            classLabel={classData.nameAr || classData.name}
            gradeLabel={classData.gradeLevels?.nameAr || classData.gradeLevels?.name}
          />
          <Button
            onClick={() => router.push(`${basePath}/classes/${classId}/edit`)}
            variant="primary"
            startIcon={<Pencil className="h-4 w-4" />}
          >
            {t('actions.edit')}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {/* Overview Card */}
        <ComponentCard title={t('details.overview')}>
          <div className="space-y-4">
            <div>
              <p className="text-sm text-gray-500 mb-1">{t('table.gradeLevel')}</p>
              <p className="text-base font-medium text-gray-800 dark:text-white">
                {classData.gradeLevels?.name || '-'}
              </p>
              {classData.gradeLevels?.nameAr && (
                <p className="text-sm text-gray-500" dir="rtl">
                  {classData.gradeLevels.nameAr}
                </p>
              )}
            </div>
            <div>
              <p className="text-sm text-gray-500 mb-2">{t('table.status')}</p>
              <Badge 
                variant={classData.isDeleted ? 'light' : 'solid'} 
                color={classData.isDeleted ? 'error' : 'success'}
              >
                {classData.isDeleted ? t('status.inactive') : t('status.active')}
              </Badge>
            </div>
          </div>
        </ComponentCard>

        {/* Students Card */}
        <ComponentCard title={t('details.students')}>
          <div className="space-y-4">
            <div className="flex items-center gap-2 mb-2">
               <Users className="h-5 w-5 text-gray-500" />
               <span className="text-sm font-medium text-gray-500">{t('details.students')}</span>
            </div>
            <div>
              <p className="text-sm text-gray-500">{t('details.currentStudents')}</p>
              <p className="text-3xl font-bold text-gray-800 dark:text-white">
                {classData.studentCount || 0}
              </p>
            </div>
            {capacityData && (
              <div>
                <p className="text-sm text-gray-500">{t('details.availableSlots')}</p>
                <p className="text-xl font-semibold text-success-600">
                  {capacityData.availableSlots}
                </p>
              </div>
            )}
          </div>
        </ComponentCard>

        {/* Capacity Card */}
        {capacityData && (
          <ComponentCard title={t('details.capacity')}>
            <div className="space-y-4">
               <div className="flex items-center gap-2 mb-2">
                 <TrendingUp className="h-5 w-5 text-gray-500" />
                 <span className="text-sm font-medium text-gray-500">{t('details.capacity')}</span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-500">{t('details.isFull')}</span>
                <div className="flex items-center gap-2">
                  {capacityData.isFull ? (
                    <>
                      <XCircle className="h-4 w-4 text-error-600" />
                      <span className="text-sm font-medium text-error-600">{t('details.yes')}</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-4 w-4 text-success-600" />
                      <span className="text-sm font-medium text-success-600">{t('details.no')}</span>
                    </>
                  )}
                </div>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-500">{t('details.meetsMinimum')}</span>
                <div className="flex items-center gap-2">
                  {capacityData.meetsMinimum ? (
                    <>
                      <CheckCircle2 className="h-4 w-4 text-success-600" />
                      <span className="text-sm font-medium text-success-600">{t('details.yes')}</span>
                    </>
                  ) : (
                    <>
                      <XCircle className="h-4 w-4 text-warning-600" />
                      <span className="text-sm font-medium text-warning-600">{t('details.no')}</span>
                    </>
                  )}
                </div>
              </div>
              <div className="pt-2 border-t border-gray-100 dark:border-gray-800">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">Min: {capacityData.minStudents}</span>
                  <span className="text-gray-500">Max: {capacityData.maxStudents}</span>
                </div>
                <div className="mt-2 w-full h-2 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all ${
                      capacityData.isFull
                        ? 'bg-error-500'
                        : capacityData.currentStudents / capacityData.maxStudents >= 0.8
                        ? 'bg-warning-500'
                        : 'bg-success-500'
                    }`}
                    style={{
                      width: `${Math.min(
                        (capacityData.currentStudents / capacityData.maxStudents) * 100,
                        100
                      )}%`,
                    }}
                  />
                </div>
              </div>
            </div>
          </ComponentCard>
        )}
      </div>
    </div>
  );
}
