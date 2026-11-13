'use client';

import React, { useState } from 'react';
import { useLocale } from 'next-intl';
import { toast } from 'sonner';
import { Paperclip, Trash2, FileText, ExternalLink, Loader2 } from 'lucide-react';
import Button from '@/components/ui/button/Button';
import NativeSelect from '@/components/ui/native-select';
import { openAuthenticatedUpload, uploadsStorageApi } from '@/lib/api/uploads-storage';
import { usePartnerDocuments, useAddPartnerDocument, useRemovePartnerDocument } from '../hooks/use-partner-management';

interface PartnerDocumentsTabProps {
  partnerId: string;
}

export function PartnerDocumentsTab({ partnerId }: PartnerDocumentsTabProps) {
  const locale = useLocale();
  const isAr = locale === 'ar';

  const { data: documents = [], isLoading, isError, error } = usePartnerDocuments(partnerId);
  const addDocMutation = useAddPartnerDocument();
  const removeDocMutation = useRemovePartnerDocument();

  const [documentType, setDocumentType] = useState('CONTRACT');
  const [isUploading, setIsUploading] = useState(false);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setIsUploading(true);
    try {
      const file = files[0];
      const res = await uploadsStorageApi.uploadFile({ file, category: 'Document' });
      const uploadedData = res.data as any;

      if (uploadedData?.id) {
        await addDocMutation.mutateAsync({
          id: partnerId,
          payload: {
            uploadId: uploadedData.id,
            documentType,
          },
        });
        toast.success(isAr ? 'تم إرفاق المستند بنجاح' : 'Document attached successfully');
      }
    } catch (err: any) {
      const msg = err?.response?.data?.message;
      const errorStr = Array.isArray(msg) ? msg.join(', ') : msg;
      toast.error(errorStr || (isAr ? 'فشل رفع وتوثيق المستند' : 'Failed to attach document'));
    } finally {
      setIsUploading(false);
      e.target.value = '';
    }
  };

  const handleRemove = async (documentId: string) => {
    try {
      await removeDocMutation.mutateAsync({ id: partnerId, documentId });
      toast.success(isAr ? 'تم إزالة ربط المستند' : 'Document unlinked successfully');
    } catch (err: any) {
      toast.error(isAr ? 'فشل إزالة المستند' : 'Failed to remove document');
    }
  };

  return (
    <div className="space-y-4 text-xs">
      {/* Upload Action Bar */}
      <div className="rounded-2xl border border-border-strong bg-surface-primary p-4 shadow-theme-xs flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          <Paperclip className="h-5 w-5 text-primary shrink-0" />
          <div>
            <h4 className="font-bold text-text-primary">
              {isAr ? 'وثائق وعقود الشريك' : 'Partner Documents & Contracts'}
            </h4>
            <p className="text-[11px] text-text-secondary">
              {isAr ? 'إرفاق السجل التجاري، عقد الشراكة، وأوراق الأهلية القانونية' : 'Attach Commercial Register, Contracts, and Legal Eligibility Documents'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <NativeSelect
            value={documentType}
            onChange={(e) => setDocumentType(e.target.value)}
            className="w-40 text-xs"
          >
            <option value="CONTRACT">{isAr ? 'عقد شراكة (Contract)' : 'Contract'}</option>
            <option value="COMMERCIAL_REGISTER">{isAr ? 'سجل تجاري' : 'Commercial Register'}</option>
            <option value="TAX_CARD">{isAr ? 'بطاقة ضريبية' : 'Tax Card'}</option>
            <option value="OTHER">{isAr ? 'مستند آخر' : 'Other Document'}</option>
          </NativeSelect>

          <label className="cursor-pointer inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-primary hover:bg-primary/90 text-white text-xs font-semibold transition-colors">
            {isUploading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Paperclip className="h-4 w-4" />
            )}
            <span>{isAr ? 'رفع مستند' : 'Upload Document'}</span>
            <input
              type="file"
              onChange={handleFileUpload}
              className="hidden"
              disabled={isUploading}
            />
          </label>
        </div>
      </div>

      {/* Documents List Table */}
      <div className="rounded-2xl border border-border-strong bg-surface-primary shadow-theme-xs overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center text-text-secondary space-y-2">
            <div className="h-5 w-32 bg-surface-tertiary rounded animate-pulse mx-auto" />
            <p>{isAr ? 'جاري تحميل المستندات…' : 'Loading documents…'}</p>
          </div>
        ) : isError ? (
          <div className="p-8 text-center text-red-600">
            <p>{(error as any)?.response?.data?.message || (isAr ? 'حدث خطأ أثناء تحميل المستندات' : 'Error loading documents')}</p>
          </div>
        ) : documents.length === 0 ? (
          <div className="p-8 text-center text-text-secondary space-y-2">
            <FileText className="h-8 w-8 text-text-secondary mx-auto opacity-40" />
            <p className="font-bold text-text-primary">{isAr ? 'لا توجد وثائق مرفقة بعد' : 'No documents attached yet'}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-start">
              <thead className="bg-surface-tertiary border-b border-border-light text-text-secondary font-semibold">
                <tr>
                  <th className="px-4 py-3 text-start">{isAr ? 'نوع المستند' : 'Document Type'}</th>
                  <th className="px-4 py-3 text-start">{isAr ? 'اسم الملف' : 'File Name'}</th>
                  <th className="px-4 py-3 text-start">{isAr ? 'تاريخ الرفع' : 'Uploaded At'}</th>
                  <th className="px-4 py-3 text-start">{isAr ? 'الإجراءات' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-light text-text-primary">
                {documents.map((doc) => (
                  <tr key={doc.id} className="hover:bg-surface-tertiary/50 transition-colors">
                    <td className="px-4 py-3 font-bold text-primary">
                      {doc.documentType}
                    </td>
                    <td className="px-4 py-3 font-semibold">
                      {doc.upload?.originalName || 'Document'}
                    </td>
                    <td className="px-4 py-3 text-text-secondary">
                      {new Date(doc.createdAt).toLocaleDateString(isAr ? 'ar-EG' : 'en-US')}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        {doc.upload?.url && (
                          <button
                            type="button"
                            onClick={async () => {
                              if (!doc.upload) return;
                              try {
                                await openAuthenticatedUpload(doc.upload.id, doc.upload.originalName);
                              } catch (error: any) {
                                toast.error(error?.response?.data?.message || (isAr ? 'تعذر فتح المستند' : 'Unable to open document'));
                              }
                            }}
                            className="inline-flex items-center gap-1 text-primary hover:underline font-semibold"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            <span>{isAr ? 'عرض' : 'View'}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleRemove(doc.id)}
                          disabled={removeDocMutation.isPending}
                          className="text-red-500 hover:text-red-700 font-semibold inline-flex items-center gap-1"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>{isAr ? 'إزالة' : 'Remove'}</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default PartnerDocumentsTab;
