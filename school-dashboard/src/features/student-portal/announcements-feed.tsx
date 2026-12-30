"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useQuery } from "@tanstack/react-query";
import { Megaphone, Pin } from "lucide-react";
import httpClient from "@/lib/api/http-client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PortalEmpty, PortalError, PortalHeader, PortalSkeleton } from "./portal-states";

type Announcement = {
  id: string;
  title: string;
  titleAr: string | null;
  content: string | null;
  contentAr: string | null;
  summary: string | null;
  summaryAr: string | null;
  priority: string | null;
  isPinned: boolean;
  publishedAt: string | null;
  createdAt: string;
};

type AnnouncementsResponse = {
  data: Announcement[];
  pagination?: { page: number; totalPages: number };
};

const PRIORITY_VARIANTS: Record<string, "error" | "warning" | "info" | "secondary"> = {
  Urgent: "error",
  High: "warning",
  Medium: "info",
  Low: "secondary",
};

/** Published school announcements, shared by the student and parent screens. */
export function AnnouncementsFeed() {
  const locale = useLocale();
  const ar = locale === "ar";
  const t = useTranslations("announcements.portal");
  const tPriority = useTranslations("announcements.enums.priority");
  const [page, setPage] = useState(1);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  const query = useQuery({
    queryKey: ["portal-announcements", page],
    queryFn: async () =>
      (
        await httpClient.get<AnnouncementsResponse>("/announcements", {
          params: { publishedOnly: true, page, limit: 20 },
        })
      ).data,
  });

  const items = useMemo(() => {
    const list = [...(query.data?.data ?? [])];
    // Pinned first, then newest — regardless of the order the API returned.
    list.sort((a, b) => {
      if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
      const dateA = new Date(a.publishedAt ?? a.createdAt).getTime();
      const dateB = new Date(b.publishedAt ?? b.createdAt).getTime();
      return dateB - dateA;
    });
    return list;
  }, [query.data]);

  const totalPages = query.data?.pagination?.totalPages ?? 1;

  const toggleExpanded = (id: string) =>
    setExpanded((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <main className="mx-auto max-w-4xl space-y-5 p-4 md:p-6">
      <PortalHeader title={t("title")} subtitle={t("subtitle")} />

      {query.isLoading ? (
        <PortalSkeleton label={t("loading")} />
      ) : query.isError ? (
        <PortalError
          message={t("loadError")}
          retryLabel={t("retry")}
          onRetry={() => void query.refetch()}
        />
      ) : items.length === 0 ? (
        <PortalEmpty message={t("empty")} />
      ) : (
        <>
          <div className="space-y-4">
            {items.map((item) => {
              const title = ar && item.titleAr ? item.titleAr : item.title;
              const body =
                (ar && item.contentAr ? item.contentAr : item.content) ??
                (ar && item.summaryAr ? item.summaryAr : item.summary) ??
                "";
              const date = item.publishedAt ?? item.createdAt;
              const priorityVariant = item.priority
                ? PRIORITY_VARIANTS[item.priority]
                : undefined;
              const isLong = body.length > 280;
              const isExpanded = expanded.has(item.id);
              return (
                <Card key={item.id} className={item.isPinned ? "border-domain-people-border" : undefined}>
                  <CardContent className="space-y-3 p-5">
                    <div className="flex items-start gap-3">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-domain-people-border bg-domain-people-soft text-domain-people">
                        <Megaphone className="h-5 w-5" aria-hidden />
                      </span>
                      <div className="min-w-0 flex-1">
                        <h2 className="font-bold text-text-primary">{title}</h2>
                        <p className="text-sm text-text-muted">
                          {new Date(date).toLocaleDateString(locale, {
                            weekday: "long",
                            day: "numeric",
                            month: "long",
                            year: "numeric",
                          })}
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-wrap justify-end gap-2">
                        {item.isPinned && (
                          <Badge variant="info">
                            <Pin className="me-1 h-3 w-3" aria-hidden />
                            {t("pinned")}
                          </Badge>
                        )}
                        {item.priority && priorityVariant && (
                          <Badge variant={priorityVariant}>
                            {t("priorityLabel", { priority: tPriority(item.priority) })}
                          </Badge>
                        )}
                      </div>
                    </div>
                    {body && (
                      <p
                        className={`whitespace-pre-wrap text-text-secondary ${
                          isLong && !isExpanded ? "line-clamp-3" : ""
                        }`}
                      >
                        {body}
                      </p>
                    )}
                    {isLong && (
                      <Button
                        variant="outline"
                        className="min-h-11"
                        aria-expanded={isExpanded}
                        onClick={() => toggleExpanded(item.id)}
                      >
                        {isExpanded ? t("showLess") : t("showMore")}
                      </Button>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {totalPages > 1 && (
            <nav className="flex items-center gap-3" aria-label={t("pagesLabel")}>
              <Button
                variant="outline"
                className="min-h-11"
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
              >
                {t("previous")}
              </Button>
              <span>
                {page.toLocaleString(locale)} / {totalPages.toLocaleString(locale)}
              </span>
              <Button
                variant="outline"
                className="min-h-11"
                disabled={page >= totalPages}
                onClick={() => setPage(page + 1)}
              >
                {t("next")}
              </Button>
            </nav>
          )}
        </>
      )}
    </main>
  );
}
