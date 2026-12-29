"use client";

import { useState } from "react";
import { useLocale } from "next-intl";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import httpClient from "@/lib/api/http-client";
import { openAuthenticatedUpload } from "@/lib/api/uploads-storage";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type Assignment = {
  id: string;
  title: string;
  titleAr: string | null;
  description: string;
  attachmentUrl: string | null;
  dueDate: string;
  totalMarks: number | null;
  subject: { name: string; nameAr: string | null };
  submission: null | {
    submittedAt: string;
    submittedText: string | null;
    submissionUrl: string | null;
    marksObtained: number | null;
    feedback: string | null;
    isLate: boolean;
  };
};
type Result = { data: Assignment[]; meta: { totalPages: number } };

export function ChildHomework({ studentId }: { studentId: string }) {
  const locale = useLocale();
  const ar = locale === "ar";
  const [page, setPage] = useState(1);
  const query = useQuery({
    queryKey: ["parent-child-homework", studentId, page],
    queryFn: async () =>
      (
        await httpClient.get<Result>(
          `/parents/dashboard/children/${studentId}/homework`,
          { params: { page, limit: 20 } },
        )
      ).data,
  });
  return (
    <main className="mx-auto max-w-4xl space-y-5 p-4 md:p-6">
      <Link
        className="inline-block py-3 text-primary"
        href={`/${locale}/parent/children/${studentId}`}
      >
        {ar ? "العودة لملف الطالب" : "Back to student profile"}
      </Link>
      <header>
        <h1 className="text-2xl font-bold">{ar ? "الواجبات" : "Homework"}</h1>
        <p className="mt-1 text-text-muted">
          {ar
            ? "تابع الواجبات والتسليم وملاحظات المعلم."
            : "Follow assignments, submissions and teacher feedback."}
        </p>
      </header>
      {query.isLoading ? (
        <p role="status">{ar ? "جاري تحميل الواجبات…" : "Loading homework…"}</p>
      ) : query.isError ? (
        <div role="alert">
          <p>
            {ar
              ? "تعذر عرض الواجبات أو لا تملك صلاحية عرضها."
              : "Homework is unavailable or you do not have access."}
          </p>
          <Button variant="outline" onClick={() => query.refetch()}>
            {ar ? "حاول مرة أخرى" : "Try again"}
          </Button>
        </div>
      ) : !query.data?.data.length ? (
        <Card>
          <CardContent className="py-10 text-center text-text-muted">
            {ar ? "لا توجد واجبات للعرض." : "No homework to show."}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {query.data.data.map((item) => (
            <Card key={item.id}>
              <CardHeader>
                <CardTitle>
                  {ar && item.titleAr ? item.titleAr : item.title}
                </CardTitle>
                <p className="text-sm text-text-muted">
                  {ar && item.subject.nameAr
                    ? item.subject.nameAr
                    : item.subject.name}{" "}
                  · {ar ? "آخر موعد: " : "Due: "}
                  {new Date(item.dueDate).toLocaleString(locale)}
                </p>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="whitespace-pre-wrap">{item.description}</p>
                {item.attachmentUrl &&
                  /^https?:\/\//i.test(item.attachmentUrl) && (
                    <a
                      href={item.attachmentUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-block min-h-11 py-3 text-primary underline"
                    >
                      {ar ? "فتح مرفق الواجب" : "Open attachment"}
                    </a>
                  )}
                {item.attachmentUrl?.startsWith('upload:') && (
                  <Button variant="outline" onClick={() => openAuthenticatedUpload(item.attachmentUrl!.slice(7), 'homework-attachment')}>
                    {ar ? 'فتح مرفق الواجب' : 'Open homework attachment'}
                  </Button>
                )}
                <p className="font-medium">
                  {item.submission
                    ? ar
                      ? "تم التسليم"
                      : "Submitted"
                    : new Date(item.dueDate) < new Date()
                      ? ar
                        ? "فات موعد التسليم"
                        : "Overdue"
                      : ar
                        ? "لم يُسلّم بعد"
                        : "Not submitted"}
                </p>
                {item.submission && (
                  <div className="space-y-2 border-t border-border-light pt-3">
                    <p>
                      {ar ? "تاريخ التسليم: " : "Submitted: "}
                      {new Date(item.submission.submittedAt).toLocaleString(
                        locale,
                      )}
                      {item.submission.isLate && (ar ? " (متأخر)" : " (late)")}
                    </p>
                    {item.submission.submittedText && (
                      <p className="whitespace-pre-wrap">
                        {item.submission.submittedText}
                      </p>
                    )}
                    {item.submission.submissionUrl &&
                      /^https?:\/\//i.test(item.submission.submissionUrl) && (
                        <a
                          href={item.submission.submissionUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-block min-h-11 py-3 text-primary underline"
                        >
                          {ar ? "فتح رابط الإجابة" : "Open submitted link"}
                        </a>
                      )}
                    {item.submission.submissionUrl?.startsWith("upload:") && (
                      <Button
                        variant="outline"
                        onClick={() =>
                          openAuthenticatedUpload(
                            item.submission!.submissionUrl!.slice(7),
                            "homework-answer",
                          )
                        }
                      >
                        {ar ? "فتح ملف الإجابة" : "Open answer file"}
                      </Button>
                    )}
                    {item.submission.marksObtained !== null && (
                      <p>
                        {ar ? "الدرجة: " : "Mark: "}
                        {item.submission.marksObtained}
                        {item.totalMarks !== null && ` / ${item.totalMarks}`}
                      </p>
                    )}
                    {item.submission.feedback && (
                      <p>
                        {ar ? "ملاحظة المعلم: " : "Teacher feedback: "}
                        {item.submission.feedback}
                      </p>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
      {(query.data?.meta.totalPages ?? 0) > 1 && (
        <nav className="flex items-center gap-3">
          <Button
            variant="outline"
            disabled={page <= 1}
            onClick={() => setPage(page - 1)}
          >
            {ar ? "السابق" : "Previous"}
          </Button>
          <span>
            {page} / {query.data?.meta.totalPages}
          </span>
          <Button
            variant="outline"
            disabled={page >= (query.data?.meta.totalPages ?? 1)}
            onClick={() => setPage(page + 1)}
          >
            {ar ? "التالي" : "Next"}
          </Button>
        </nav>
      )}
    </main>
  );
}
