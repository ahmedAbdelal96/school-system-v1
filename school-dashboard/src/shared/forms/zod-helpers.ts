import { z } from 'zod';

export const emptyStringToUndefined = (value: unknown) => {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return trimmed.length === 0 ? undefined : trimmed;
};

export const optionalTrimmedString = () =>
  z.preprocess(emptyStringToUndefined, z.string().optional());

export const optionalUuid = (message: string) =>
  z.preprocess(emptyStringToUndefined, z.string().uuid(message).optional());

export const requiredUuid = (message: string) =>
  z.preprocess(
    (value) => {
      if (typeof value !== 'string') return value;
      return value.trim();
    },
    z.string().uuid(message),
  );

export const optionalEmail = (message: string) =>
  z.preprocess(
    (value) => {
      if (typeof value !== 'string') return value;
      const trimmed = value.trim();
      return trimmed.length === 0 ? undefined : trimmed.toLowerCase();
    },
    z.string().email(message).optional(),
  );

export const optionalUrl = (message: string) =>
  z.preprocess(
    (value) => {
      if (typeof value !== 'string') return value;
      const trimmed = value.trim();
      return trimmed.length === 0 ? undefined : trimmed;
    },
    z.string().url(message).optional(),
  );
