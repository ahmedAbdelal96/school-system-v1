'use client';

import * as React from 'react';
import {
  Controller,
  ControllerProps,
  FieldPath,
  FieldValues,
  FormProvider,
  useFormContext,
} from 'react-hook-form';
import { cn } from '@/lib/utils';

const Form = FormProvider;

type FormFieldContextValue = {
  name: string;
};

const FormFieldContext = React.createContext<FormFieldContextValue | null>(null);

export function FormField<
  TFieldValues extends FieldValues = FieldValues,
  TName extends FieldPath<TFieldValues> = FieldPath<TFieldValues>,
>(props: ControllerProps<TFieldValues, TName>) {
  return (
    <FormFieldContext.Provider value={{ name: String(props.name) }}>
      <Controller {...props} />
    </FormFieldContext.Provider>
  );
}

function getValueByPath(object: any, path: string) {
  return path
    .split('.')
    .reduce((acc: any, key) => (acc == null ? undefined : acc[key]), object);
}

function useFormField() {
  const context = React.useContext(FormFieldContext);
  const { formState } = useFormContext();

  const error = context?.name ? getValueByPath(formState.errors, context.name) : undefined;

  return {
    error,
  };
}

export function FormItem({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('form-field', className)} {...props} />;
}

export function FormLabel({
  className,
  ...props
}: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className={cn('form-label', className)} {...props} />;
}

export function FormControl({ children }: { children: React.ReactElement }) {
  return children;
}

export function FormMessage({ className, ...props }: React.HTMLAttributes<HTMLParagraphElement>) {
  const { error } = useFormField();
  const message =
    typeof error?.message === 'string' ? error.message : error ? 'Invalid field' : '';

  if (!message) {
    return null;
  }

  return (
    <p className={cn('form-error', className)} {...props}>
      {message}
    </p>
  );
}

export function FieldHint({ className, ...props }: React.HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn('form-hint', className)} {...props} />;
}

export function FormSection({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return <section className={cn('form-section', className)} {...props} />;
}

export function FormSectionHeader({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('form-section-header', className)} {...props} />;
}

export function FormSectionTitle({
  className,
  ...props
}: React.HTMLAttributes<HTMLHeadingElement>) {
  return <h3 className={cn('form-section-title', className)} {...props} />;
}

export function FormSectionDescription({
  className,
  ...props
}: React.HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn('form-section-description', className)} {...props} />;
}

export function FormSectionContent({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('form-section-content', className)} {...props} />;
}

export function FormActions({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('form-actions', className)} {...props} />;
}

export { Form };
