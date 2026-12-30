'use client';

/**
 * The school's print identity, fetched once and cached for every
 * document. Honest fallback: if the identity endpoint fails (not
 * deployed yet, no permission, network), documents still print with
 * the current school name from the session — and the preview says
 * so — instead of inventing an identity or blocking printing.
 */
import { useQuery } from '@tanstack/react-query';
import { useMe } from '@/lib/api/hooks/use-auth';
import {
  printingApi,
  type PrintIdentity,
} from '@/lib/api/printing';

export const printIdentityQueryKey = ['printing', 'identity'] as const;

export type PrintIdentitySource = 'server' | 'fallback' | 'none';

export interface ResolvedPrintIdentity {
  identity: PrintIdentity;
  source: PrintIdentitySource;
  isLoading: boolean;
  /** Name of the signed-in user, for the "printed by" line. */
  printedByName: string;
}

const EMPTY_IDENTITY: PrintIdentity = {
  school: {
    name: '',
    nameAr: '',
    logo: '',
    address: '',
    phone: '',
    email: '',
    website: '',
    countryCode: '',
    currency: '',
  },
  settings: {
    licenseNumber: '',
    footerNote: '',
    showPrintedBy: true,
    signatures: [],
  },
};

export function usePrintIdentity(): ResolvedPrintIdentity {
  const meQuery = useMe();
  const identityQuery = useQuery({
    queryKey: printIdentityQueryKey,
    queryFn: () => printingApi.getIdentity(),
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });

  const me = meQuery.data as
    | {
        user?: {
          fullName?: string;
          nameAr?: string;
          schoolName?: string;
          schoolNameAr?: string;
          school?: { name?: string; nameAr?: string; logo?: string };
        };
        school?: { name?: string; nameAr?: string; logo?: string };
      }
    | undefined;
  const printedByName = me?.user?.nameAr || me?.user?.fullName || '';

  if (identityQuery.data) {
    const hasIdentity = Boolean(
      identityQuery.data.school.nameAr || identityQuery.data.school.name,
    );
    return {
      identity: identityQuery.data,
      source: hasIdentity ? 'server' : 'none',
      isLoading: false,
      printedByName,
    };
  }

  // Fallback only after the fetch actually failed — while loading we
  // report loading so the preview never flashes a wrong header.
  if (identityQuery.isError) {
    const fallbackName =
      me?.user?.schoolName ?? me?.user?.school?.name ?? me?.school?.name ?? '';
    const fallbackNameAr =
      me?.user?.schoolNameAr ?? me?.user?.school?.nameAr ?? me?.school?.nameAr ?? '';
    const fallbackLogo = me?.user?.school?.logo ?? me?.school?.logo ?? '';
    if (fallbackName || fallbackNameAr) {
      return {
        identity: {
          school: {
            ...EMPTY_IDENTITY.school,
            name: fallbackName,
            nameAr: fallbackNameAr,
            logo: fallbackLogo,
          },
          settings: EMPTY_IDENTITY.settings,
        },
        source: 'fallback',
        isLoading: false,
        printedByName,
      };
    }
    return {
      identity: EMPTY_IDENTITY,
      source: 'none',
      isLoading: false,
      printedByName,
    };
  }

  return {
    identity: EMPTY_IDENTITY,
    source: 'none',
    isLoading: true,
    printedByName,
  };
}
