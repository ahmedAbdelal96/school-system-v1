'use client';

/**
 * Class certificates: publish the whole class in one click, list versions
 * and status, preview a student's certificate, and print one certificate
 * or the whole class (one A4 page per student) with school identity.
 */
import { useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Award, Eye, Loader2, Send } from 'lucide-react';
import Button from '@/components/ui/button/Button';
import { Modal } from '@/components/ui/modal';
import { ConfirmModal } from '@/components/common/ConfirmModal';
import { assessmentApi } from '@/lib/api/assessment';
import { PrintButton } from '@/features/printing';
import type { CertificateDetail, CertificateSummary } from '@/types/assessment';
import {
  cardClass,
  ClassCombobox,
  EmptyState,
  ErrorState,
  fmtNumber,
  fmtPercent,
  LoadingSkeleton,
  localizedName,
  StatusBadge,
  useAssessmentErrorMessage,
  useClassOptions,
  useYearTermGrade,
  YearTermGradeSelectors,
} from './shared';

function CertificateSheet({ detail }: { detail: CertificateDetail }) {
  const t = useTranslations('assessment');
  const locale = useLocale();
  const schoolName =
    localizedName(locale, detail.school.name, detail.school.nameAr) || '';
  const publishedDate = detail.publishedAt
    ? new Date(detail.publishedAt).toLocaleDateString(
        locale.startsWith('ar') ? 'ar-EG' : 'en-GB',
      )
    : null;
  return (
    <section
      className="mx-auto w-full max-w-[210mm] bg-white p-8 text-gray-900"
      dir={locale.startsWith('ar') ? 'rtl' : 'ltr'}
    >
      <div className="rounded-2xl border-4 border-double border-indigo-700 p-8">
        <header className="mb-6 text-center">
          {detail.school.logoUrl ? (
            // School logo comes from the published snapshot; plain img keeps
            // printing independent of the image optimizer.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={detail.school.logoUrl}
              alt={schoolName}
              className="mx-auto mb-3 h-20 w-20 object-contain"
            />
          ) : (
            <Award className="mx-auto mb-3 h-14 w-14 text-indigo-700" aria-hidden />
          )}
          {schoolName ? (
            <p className="text-2xl font-bold text-indigo-900">{schoolName}</p>
          ) : null}
          <h2 className="mt-2 text-3xl font-bold">{t('certificates.certificateTitle')}</h2>
          {detail.academicYearName || detail.termName ? (
            <p className="mt-1 text-base text-gray-600">
              {t('certificates.schoolYearTerm', {
                year: detail.academicYearName ?? '',
                term: detail.termName ?? '',
              })}
            </p>
          ) : null}
        </header>

        <dl className="mb-6 grid grid-cols-2 gap-x-8 gap-y-3 text-base md:grid-cols-4">
          <div>
            <dt className="text-sm text-gray-500">{t('certificates.studentName')}</dt>
            <dd className="font-bold">{detail.student.name}</dd>
          </div>
          {detail.student.code ? (
            <div>
              <dt className="text-sm text-gray-500">{t('certificates.studentCode')}</dt>
              <dd className="font-bold">{detail.student.code}</dd>
            </div>
          ) : null}
          {detail.gradeLevelName ? (
            <div>
              <dt className="text-sm text-gray-500">{t('certificates.gradeLevel')}</dt>
              <dd className="font-bold">{detail.gradeLevelName}</dd>
            </div>
          ) : null}
          {detail.className ? (
            <div>
              <dt className="text-sm text-gray-500">{t('certificates.className')}</dt>
              <dd className="font-bold">{detail.className}</dd>
            </div>
          ) : null}
        </dl>

        <table className="w-full border-collapse text-base">
          <thead>
            <tr className="bg-indigo-50 text-indigo-900">
              <th className="border border-indigo-200 px-3 py-2 text-start">
                {t('certificates.subject')}
              </th>
              <th className="border border-indigo-200 px-3 py-2 text-center">
                {t('certificates.total')}
              </th>
              <th className="border border-indigo-200 px-3 py-2 text-center">
                {t('certificates.maxTotal')}
              </th>
              <th className="border border-indigo-200 px-3 py-2 text-center">
                {t('certificates.subjectPercent')}
              </th>
              <th className="border border-indigo-200 px-3 py-2 text-center">
                {t('certificates.subjectBand')}
              </th>
            </tr>
          </thead>
          <tbody>
            {detail.subjects.map((subject, index) => (
              <tr key={index} className={subject.passed === false ? 'text-red-700' : ''}>
                <td className="border border-gray-200 px-3 py-2 font-medium">
                  {localizedName(locale, subject.name, subject.nameAr)}
                  {!subject.countsInTotal ? (
                    <span className="ms-2 text-xs text-gray-500">
                      ({t('certificates.outsideTotal')})
                    </span>
                  ) : null}
                </td>
                <td className="border border-gray-200 px-3 py-2 text-center font-bold">
                  {fmtNumber(subject.total)}
                </td>
                <td className="border border-gray-200 px-3 py-2 text-center">
                  {fmtNumber(subject.maxTotal)}
                </td>
                <td className="border border-gray-200 px-3 py-2 text-center">
                  {fmtPercent(subject.percent)}
                </td>
                <td className="border border-gray-200 px-3 py-2 text-center">
                  {subject.band ?? '—'}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="bg-indigo-50 font-bold text-indigo-900">
              <td className="border border-indigo-200 px-3 py-2">
                {t('certificates.grandTotal')}
              </td>
              <td className="border border-indigo-200 px-3 py-2 text-center">
                {fmtNumber(detail.total)}
              </td>
              <td className="border border-indigo-200 px-3 py-2 text-center">
                {fmtNumber(detail.maxTotal)}
              </td>
              <td className="border border-indigo-200 px-3 py-2 text-center">
                {fmtPercent(detail.percent)}
              </td>
              <td className="border border-indigo-200 px-3 py-2 text-center">
                {detail.band ?? '—'}
              </td>
            </tr>
          </tfoot>
        </table>

        <div className="mt-6 flex flex-wrap items-center gap-x-10 gap-y-2 text-base">
          <p>
            {t('certificates.resultStatus')}:{' '}
            <span className="font-bold">
              <StatusBadge status={detail.status} />
            </span>
          </p>
          {detail.rank !== null ? (
            <p>
              {t('certificates.rank')}:{' '}
              <span className="font-bold">{fmtNumber(detail.rank)}</span>
            </p>
          ) : null}
          <p className="text-sm text-gray-500">
            {t('common.version', { version: detail.version })}
            {publishedDate
              ? ` • ${t('certificates.publishedAt', { date: publishedDate })}`
              : ''}
          </p>
        </div>

        <footer className="mt-14 grid grid-cols-2 gap-8 text-center text-base">
          <div>
            <p className="mb-10">{t('certificates.controlSignature')}</p>
            <p className="border-t border-gray-400 pt-2 text-sm text-gray-500">
              {t('certificates.controlSignature')}
            </p>
          </div>
          <div>
            <p className="mb-10">{t('certificates.principalSignature')}</p>
            <p className="border-t border-gray-400 pt-2 text-sm text-gray-500">
              {t('certificates.principalSignature')}
            </p>
          </div>
        </footer>
      </div>
    </section>
  );
}

export default function CertificatesPanel() {
  const t = useTranslations('assessment');
  const queryClient = useQueryClient();
  const errorMessage = useAssessmentErrorMessage();
  const context = useYearTermGrade(false);
  const { classes, isLoading: classesLoading } = useClassOptions();

  const [pickedClassId, setClassId] = useState('');
  const classId = pickedClassId || classes[0]?.id || '';
  const [publishConfirm, setPublishConfirm] = useState(false);
  const [preview, setPreview] = useState<CertificateDetail | null>(null);
  const [previewLoadingId, setPreviewLoadingId] = useState('');

  const certificatesContext = {
    classId,
    academicYearId: context.academicYearId,
    termId: context.termId,
  };
  const ready = Boolean(classId && context.academicYearId && context.termId);
  const certificatesQuery = useQuery({
    queryKey: ['assessment', 'certificates', certificatesContext],
    queryFn: () => assessmentApi.listCertificates(certificatesContext),
    enabled: ready,
  });
  const certificates = useMemo(
    () => certificatesQuery.data ?? [],
    [certificatesQuery.data],
  );

  /** Latest published version per student — what printing uses. */
  const latestCertificates = useMemo(() => {
    const byStudent = new Map<string, CertificateSummary>();
    for (const certificate of certificates) {
      const current = byStudent.get(certificate.studentId);
      if (!current || certificate.version > current.version) {
        byStudent.set(certificate.studentId, certificate);
      }
    }
    return [...byStudent.values()];
  }, [certificates]);

  const publishMutation = useMutation({
    mutationFn: () => assessmentApi.publishCertificates(certificatesContext),
    onSuccess: async (result) => {
      setPublishConfirm(false);
      toast.success(t('certificates.publishSuccess', { count: result.created }));
      await queryClient.invalidateQueries({
        queryKey: ['assessment', 'certificates'],
      });
    },
    onError: (error) =>
      toast.error(errorMessage(error) || t('certificates.publishError')),
  });

  const openPreview = async (certificate: CertificateSummary) => {
    setPreviewLoadingId(certificate.id);
    try {
      const detail = await assessmentApi.getCertificate(certificate.id);
      setPreview(detail);
    } catch (error) {
      toast.error(errorMessage(error) || t('certificates.printError'));
    } finally {
      setPreviewLoadingId('');
    }
  };

  const classLabel = classes.find((item) => item.id === classId)?.label ?? '';
  const contextLine = [context.yearLabel, context.termLabel, classLabel]
    .filter(Boolean)
    .join(' • ');

  /** Bulk: latest published certificate per student, one page each. */
  const prepareClassCertificates = async () => {
    const details: CertificateDetail[] = [];
    // Small chunks: a whole class without hammering the server at once.
    for (let i = 0; i < latestCertificates.length; i += 5) {
      const chunk = latestCertificates.slice(i, i + 5);
      details.push(
        ...(await Promise.all(
          chunk.map((certificate) => assessmentApi.getCertificate(certificate.id)),
        )),
      );
    }
    const percents = details
      .map((detail) => detail.percent)
      .filter((value): value is number => value !== null && Number.isFinite(value));
    const average =
      percents.length > 0
        ? percents.reduce((sum, value) => sum + value, 0) / percents.length
        : null;
    return {
      overview: [
        { label: t('certificates.student'), value: String(details.length) },
        ...(average !== null
          ? [{ label: t('certificates.percent'), value: fmtPercent(average) }]
          : []),
      ],
      countLabel: `${details.length} • ${contextLine}`,
      content: (
        <div>
          {details.map((detail, index) => (
            <div
              key={detail.id}
              className={index < details.length - 1 ? 'printing-page-break' : ''}
            >
              <CertificateSheet detail={detail} />
            </div>
          ))}
        </div>
      ),
    };
  };

  return (
    <div className="space-y-5">
      <div className={`${cardClass} print:hidden`}>
        <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-end">
          <YearTermGradeSelectors context={context} showGrade={false} />
          <ClassCombobox
            value={classId}
            classes={classes}
            disabled={classesLoading}
            onChange={(value) => setClassId(value)}
          />
          <div className="flex flex-wrap gap-2 lg:ms-auto">
            <Button
              onClick={() => setPublishConfirm(true)}
              disabled={!ready || publishMutation.isPending}
              isLoading={publishMutation.isPending}
              startIcon={<Send className="h-4 w-4" aria-hidden />}
            >
              {t('certificates.publish')}
            </Button>
            <PrintButton
              label={t('certificates.printClass')}
              title={t('certificates.printClass')}
              contextLines={[contextLine]}
              documentType="certificates-class"
              referenceId={classId || undefined}
              sensitive
              showSignatures={false}
              shellVariant="minimal"
              disabled={!ready || latestCertificates.length === 0}
              prepare={prepareClassCertificates}
            />
          </div>
        </div>
      </div>

      <div className="print:hidden">
        {!ready ? (
          <EmptyState
            title={t('certificates.title')}
            description={t('common.chooseClassContext')}
          />
        ) : certificatesQuery.isError ? (
          <ErrorState
            error={certificatesQuery.error}
            onRetry={() => void certificatesQuery.refetch()}
          />
        ) : certificatesQuery.isLoading ? (
          <LoadingSkeleton />
        ) : certificates.length === 0 ? (
          <EmptyState
            title={t('certificates.emptyTitle')}
            description={t('certificates.emptyDescription')}
          />
        ) : (
          <div className={cardClass}>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-sm">
                <thead>
                  <tr className="border-b border-border-light bg-surface-tertiary text-text-muted">
                    <th className="px-4 py-3 text-start font-semibold">
                      {t('certificates.student')}
                    </th>
                    <th className="px-3 py-3 text-center font-semibold">
                      {t('certificates.percent')}
                    </th>
                    <th className="px-3 py-3 text-center font-semibold">
                      {t('certificates.band')}
                    </th>
                    <th className="px-3 py-3 text-center font-semibold">
                      {t('certificates.version')}
                    </th>
                    <th className="px-3 py-3 text-center font-semibold">
                      {t('certificates.status')}
                    </th>
                    <th className="px-3 py-3 text-center font-semibold">
                      {t('certificates.preview')}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {certificates.map((certificate) => (
                    <tr key={certificate.id} className="border-b border-border-light/60">
                      <td className="px-4 py-3 font-medium text-text-primary">
                        {certificate.studentName}
                      </td>
                      <td className="px-3 py-3 text-center font-bold text-text-primary">
                        {fmtPercent(certificate.percent)}
                      </td>
                      <td className="px-3 py-3 text-center text-text-primary">
                        {certificate.band ?? '—'}
                      </td>
                      <td className="px-3 py-3 text-center text-text-primary">
                        {t('common.version', { version: certificate.version })}
                      </td>
                      <td className="px-3 py-3 text-center">
                        <StatusBadge status={certificate.status} />
                      </td>
                      <td className="px-3 py-3 text-center">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={previewLoadingId === certificate.id}
                          isLoading={previewLoadingId === certificate.id}
                          startIcon={<Eye className="h-4 w-4" aria-hidden />}
                          onClick={() => void openPreview(certificate)}
                        >
                          {t('certificates.preview')}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Preview before printing */}
      <Modal
        isOpen={preview !== null}
        onClose={() => setPreview(null)}
        className="max-h-[92vh] w-full max-w-4xl overflow-auto p-4 sm:p-6"
      >
        {preview ? (
          <div>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
              <p className="text-sm text-text-muted">{t('certificates.previewHint')}</p>
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => setPreview(null)}>
                  {t('common.close')}
                </Button>
                <PrintButton
                  variant="primary"
                  label={t('certificates.printOne')}
                  title={t('certificates.certificateTitle')}
                  contextLines={[contextLine, preview.student.name]}
                  documentType="certificate"
                  referenceId={preview.id}
                  sensitive
                  showSignatures={false}
                  shellVariant="minimal"
                  content={<CertificateSheet detail={preview} />}
                />
              </div>
            </div>
            <div className="rounded-2xl border border-border-light bg-white">
              <CertificateSheet detail={preview} />
            </div>
          </div>
        ) : (
          <div className="flex h-40 items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-primary" aria-hidden />
          </div>
        )}
      </Modal>

      <ConfirmModal
        isOpen={publishConfirm}
        onClose={() => setPublishConfirm(false)}
        onConfirm={() => publishMutation.mutate()}
        title={t('certificates.publishConfirmTitle')}
        message={t('certificates.publishConfirmMessage')}
        confirmText={t('certificates.publish')}
        cancelText={t('common.cancel')}
        isLoading={publishMutation.isPending}
        variant="warning"
      />

    </div>
  );
}
