'use client';

import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useLocale, useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';

import Label from '@/components/form/Label';
import Input from '@/components/form/input/InputField';
import Button from '@/components/ui/button/Button';
import { useAuth } from '@/lib/auth';
import { errorMessage } from '@/lib/errors/messages';
import type { ErrorKind } from '@/lib/errors/classify';

type QuickLoginAccount = {
  label: string;
  email: string;
  password: string;
};

export default function LoginForm() {
  const t = useTranslations('auth');
  const locale = useLocale();
  const { login, isLoading: isPending } = useAuth();
  const [errorCode, setErrorCode] = useState<ErrorKind | null>(null);
  const searchParams = useSearchParams();
  const passwordChanged = searchParams.get('passwordChanged') === '1';

  const defaultSeedPassword = 'School@2026';
  const quickLoginAccounts: QuickLoginAccount[] = [
    { label: 'Super Admin', email: 'superadmin@seeded-eg.local', password: defaultSeedPassword },
    { label: 'IT Support', email: 'itsupport@seeded-eg.local', password: defaultSeedPassword },
    { label: 'Nursery Admin', email: 'admin.nursery-cairo@nilebuds.edu.eg', password: defaultSeedPassword },
    { label: 'Giza School Admin', email: 'admin.school-giza@mostaqbal.edu.eg', password: defaultSeedPassword },
    { label: 'Alex School Admin', email: 'admin.school-alex@medis.edu.eg', password: defaultSeedPassword },
    { label: 'Teacher (Sample)', email: 'teacher.1@nilebuds.edu.eg', password: defaultSeedPassword },
    { label: 'Student (Sample)', email: 'student.1@nilebuds.edu.eg', password: defaultSeedPassword },
    { label: 'Parent (Sample)', email: 'parent.1@nilebuds.edu.eg', password: defaultSeedPassword },
  ];

  const loginSchema = z.object({
    email: z.string().email({ message: t('invalidEmail') }),
    password: z.string().min(6, { message: t('passwordTooShort') }),
    rememberMe: z.boolean().optional(),
  });

  type LoginFormValues = z.infer<typeof loginSchema>;

  const {
    register,
    handleSubmit,
    setValue,
    clearErrors,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
      rememberMe: false,
    },
  });

  const onSubmit = async (data: LoginFormValues) => {
    setErrorCode(null);
    try {
      const result = await login(data.email, data.password);
      if (!result.success) setErrorCode(result.errorCode || 'unexpected');
    } catch (error) {
      setErrorCode(error instanceof TypeError ? 'connection' : 'unexpected');
    }
  };

  const handleQuickFill = (email: string, password: string) => {
    setValue('email', email, { shouldDirty: true, shouldValidate: true });
    setValue('password', password, { shouldDirty: true, shouldValidate: true });
    clearErrors(['email', 'password']);
  };

  return (
    <div className="w-full animate-fade-in-up">
      <div className="mb-10">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white lg:text-4xl">
          {t('welcomeBack')}
        </h1>
        <p className="mt-3 text-base text-gray-500 dark:text-gray-400">
          {t('signInDescription')}
        </p>
      </div>

      {errorCode && (
        <div role="alert" className="mb-6 p-4 text-sm text-red-600 bg-red-50 border border-red-100 rounded-xl dark:bg-red-900/10 dark:text-red-400 dark:border-red-900/20">
          {errorMessage(errorCode, locale)}
        </div>
      )}

      {passwordChanged && (
        <div className="mb-6 rounded-xl border border-emerald-100 bg-emerald-50 p-4 text-sm text-emerald-700 dark:border-emerald-900/20 dark:bg-emerald-900/10 dark:text-emerald-300">
          {t('passwordChangedReauthenticate')}
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        <div className="space-y-2">
          <Label htmlFor="email" className="text-gray-900 dark:text-gray-200 font-medium">
            {t('email')}
          </Label>
          <Input
            id="email"
            type="email"
            placeholder={t('emailPlaceholder')}
            error={!!errors.email}
            hint={errors.email?.message}
            {...register('email')}
            disabled={isPending}
            className="h-12 px-4 rounded-lg border-gray-200 focus:border-brand-500 focus:ring-brand-500/20 dark:bg-gray-800 dark:border-gray-700"
          />
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="password" className="text-gray-900 dark:text-gray-200 font-medium">
              {t('password')}
            </Label>
            <div className="flex items-center gap-3">
              <Link
                href="/force-change-password"
                className="text-sm font-semibold text-brand-600 hover:text-brand-700 dark:text-brand-400 dark:hover:text-brand-300"
              >
                {t('forceChangePasswordTitle')}
              </Link>
              <Link
                href="/forgot-password"
                className="text-sm font-semibold text-brand-600 hover:text-brand-700 dark:text-brand-400 dark:hover:text-brand-300"
              >
                {t('forgotPassword')}
              </Link>
            </div>
          </div>
          <Input
            id="password"
            type="password"
            placeholder={t('passwordPlaceholder')}
            error={!!errors.password}
            hint={errors.password?.message}
            {...register('password')}
            disabled={isPending}
            className="h-12 px-4 rounded-lg border-gray-200 focus:border-brand-500 focus:ring-brand-500/20 dark:bg-gray-800 dark:border-gray-700"
          />
        </div>

        <div className="flex items-center pt-2">
          <div className="flex items-center h-5">
            <input
              id="rememberMe"
              type="checkbox"
              className="w-5 h-5 text-brand-600 border-gray-300 rounded focus:ring-brand-500 dark:border-gray-600 dark:bg-gray-700 dark:ring-offset-gray-800 transition-colors cursor-pointer"
              {...register('rememberMe')}
              disabled={isPending}
            />
          </div>
          <label
            htmlFor="rememberMe"
            className="ml-3 text-sm font-medium text-gray-700 dark:text-gray-300 cursor-pointer select-none"
          >
            {t('rememberMe')}
          </label>
        </div>

        <Button
          type="submit"
          className="w-full h-12 text-base font-semibold shadow-lg shadow-brand-500/20 transition-all hover:shadow-brand-500/30 hover:-translate-y-0.5 active:translate-y-0"
          disabled={isPending}
        >
          {isPending ? (
            <div className="flex items-center justify-center gap-2">
              <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              {t('signingIn')}
            </div>
          ) : (
            t('signInButton')
          )}
        </Button>
      </form>

      <p className="mt-8 text-center text-sm text-gray-500 dark:text-gray-400">
        {t('dontHaveAccount')}{' '}
        <span className="font-semibold text-brand-600 dark:text-brand-400">{t('registerSchool')}</span>
      </p>

      <div className="mt-8 pt-6 border-t border-gray-200 dark:border-gray-700">
        <details className="group bg-gray-50 dark:bg-gray-800/50 rounded-lg overflow-hidden border border-gray-200 dark:border-gray-700">
          <summary className="flex items-center justify-between p-4 cursor-pointer font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors">
            <span>Login Credentials (Seed Data)</span>
            <span className="transition-transform group-open:rotate-180">
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="m6 9 6 6 6-6" />
              </svg>
            </span>
          </summary>

          <div className="p-4 pt-0 text-sm text-gray-600 dark:text-gray-400 space-y-3">
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Click any account to auto-fill email and password.
            </p>
            <div className="grid grid-cols-1 gap-2">
              {quickLoginAccounts.map((account) => (
                <button
                  key={account.email}
                  type="button"
                  onClick={() => handleQuickFill(account.email, account.password)}
                  className="text-left rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-2 hover:border-brand-400 hover:bg-brand-50/40 dark:hover:bg-brand-900/10 transition-colors"
                  disabled={isPending}
                >
                  <p className="font-semibold text-brand-600 dark:text-brand-400 text-xs">{account.label}</p>
                  <p className="font-mono text-xs text-gray-700 dark:text-gray-300">{account.email}</p>
                  <p className="font-mono text-[11px] text-gray-500 dark:text-gray-400">Pass: {account.password}</p>
                </button>
              ))}
            </div>
          </div>
        </details>
      </div>
    </div>
  );
}
