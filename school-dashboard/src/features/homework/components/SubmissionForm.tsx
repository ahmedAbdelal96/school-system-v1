/**
 * Submission Form Component
 * 
 * Form for students to submit their homework.
 * Supports both text answers and file uploads.
 * 
 * @component
 */

'use client';

import React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { submissionSchema, type SubmissionFormData } from '../utils/validation';
import { Loader2, Upload, FileText } from 'lucide-react';

interface SubmissionFormProps {
  onSubmit: (data: SubmissionFormData) => void | Promise<void>;
  isLoading?: boolean;
  disabled?: boolean;
}

export function SubmissionForm({ onSubmit, isLoading = false, disabled = false }: SubmissionFormProps) {
  const t = useTranslations('homework');
  const tValidation = useTranslations('homework.validation');

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<SubmissionFormData>({
    resolver: zodResolver(submissionSchema((key) => tValidation(key as any))),
    defaultValues: {
      submissionUrl: '',
      submittedText: '',
    },
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Upload className="h-5 w-5" />
          {t('actions.submit')}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {/* File Upload URL */}
          <div>
            <label className="block text-sm font-medium text-text-primary mb-2 flex items-center gap-2">
              <Upload className="h-4 w-4" />
              {t('fields.submissionUrl')}
            </label>
            <Input
              type="url"
              {...register('submissionUrl')}
              placeholder={t('placeholders.submissionUrl')}
              error={errors.submissionUrl?.message}
              disabled={disabled}
            />
            <p className="text-xs text-text-muted mt-1">
              Upload your file to a cloud service and paste the link here
            </p>
          </div>

          {/* OR Divider */}
          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-border"></div>
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-surface px-2 text-text-muted">OR</span>
            </div>
          </div>

          {/* Text Answer */}
          <div>
            <label className="block text-sm font-medium text-text-primary mb-2 flex items-center gap-2">
              <FileText className="h-4 w-4" />
              {t('fields.submittedText')}
            </label>
            <Textarea
              {...register('submittedText')}
              placeholder={t('placeholders.submittedText')}
              rows={8}
              error={errors.submittedText?.message}
              disabled={disabled}
            />
          </div>

          {/* Submit Button */}
          <Button type="submit" disabled={isLoading || disabled} className="w-full">
            {isLoading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            {t('actions.submit')}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
