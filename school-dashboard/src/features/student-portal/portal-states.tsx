"use client";

import { AlertTriangle, Inbox } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

/** Shared loading / empty / error states for the student & parent portal screens. */

export function PortalSkeleton({ label }: { label: string }) {
  return (
    <div className="space-y-4" role="status" aria-busy="true" aria-label={label}>
      <Skeleton className="h-24 w-full rounded-2xl" />
      <div className="grid gap-4 md:grid-cols-2">
        <Skeleton className="h-40 w-full rounded-2xl" />
        <Skeleton className="h-40 w-full rounded-2xl" />
      </div>
      <Skeleton className="h-40 w-full rounded-2xl" />
    </div>
  );
}

export function PortalError({
  message,
  retryLabel,
  onRetry,
}: {
  message: string;
  retryLabel: string;
  onRetry: () => void;
}) {
  return (
    <Card>
      <CardContent className="space-y-3 py-10 text-center" role="alert">
        <AlertTriangle className="mx-auto h-10 w-10 text-error-500" aria-hidden />
        <p className="font-medium text-text-primary">{message}</p>
        <Button variant="outline" className="min-h-11" onClick={onRetry}>
          {retryLabel}
        </Button>
      </CardContent>
    </Card>
  );
}

export function PortalEmpty({ message }: { message: string }) {
  return (
    <Card>
      <CardContent className="space-y-2 py-10 text-center">
        <Inbox className="mx-auto h-10 w-10 text-text-muted" aria-hidden />
        <p className="text-text-muted">{message}</p>
      </CardContent>
    </Card>
  );
}

export function PortalHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div>
      <h1 className="text-2xl font-bold text-text-primary">{title}</h1>
      {subtitle && <p className="mt-1 text-text-muted">{subtitle}</p>}
    </div>
  );
}
