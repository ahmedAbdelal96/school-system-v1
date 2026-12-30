'use client';

/**
 * School subscription banner: only renders when the school needs to act
 * (expiring soon, grace, expired). Reads/exports always keep working —
 * the message says exactly that.
 */
import { useQuery } from '@tanstack/react-query';
import { CircleAlert } from 'lucide-react';
import { platformOpsApi } from '../platform-ops-api';

export default function SubscriptionBanner() {
  const query = useQuery({
    queryKey: ['platform-ops', 'my-subscription'],
    queryFn: platformOpsApi.mySubscription,
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  const warning = query.data?.warningAr;
  if (!warning) return null;
  const expired = !query.data?.writesAllowed;

  return (
    <div
      role="alert"
      className={`mx-4 mt-4 flex items-start gap-3 rounded-2xl border p-4 text-sm sm:mx-6 ${
        expired
          ? 'border-rose-500/30 bg-rose-500/10 text-rose-800 dark:text-rose-200'
          : 'border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-200'
      }`}
    >
      <CircleAlert className="mt-0.5 h-5 w-5 shrink-0" />
      <p>{warning}</p>
    </div>
  );
}
