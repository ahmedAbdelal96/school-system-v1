"use client";

import { useState } from "react";
import Link from "next/link";
import { useLocale } from "next-intl";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import httpClient from "@/lib/api/http-client";
import { openAuthenticatedUpload } from "@/lib/api/uploads-storage";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";

type Homework = {
  id: string;
  title: string;
  titleAr: string | null;
  description: string;
  dueDate: string;
  totalMarks: number | null;
  attachmentUrl?: string | null;
  subject: { name: string; nameAr: string | null };
  submission: null | {
    submittedAt: string;
    submittedText?: string | null;
    submissionUrl?: string | null;
    marksObtained: number | null;
    feedback: string | null;
    gradedAt?: string | null;
    isLate: boolean;
  };
};
type List = { data: Homework[]; meta: { page: number; totalPages: number } };
const key = ["student-self-homework"];

export function StudentHomeworkList() {
  const locale = useLocale();
  const ar = locale === "ar";
  const [page, setPage] = useState(1);
  const q = useQuery({
    queryKey: [...key, page],
    queryFn: async () =>
      (
        await httpClient.get<List>("/students/me/homework", {
          params: { page, limit: 20 },
        })
      ).data,
  });
  return (
    <main className="mx-auto max-w-5xl space-y-5 p-4 md:p-6">
      <div>
        <h1 className="text-2xl font-bold">{ar ? "واجباتي" : "My homework"}</h1>
        <p className="mt-1 text-text-muted">
          {ar
            ? "تابع واجباتك وسلّم إجاباتك من هنا."
            : "View and submit your assignments."}
        </p>
      </div>
      {q.isLoading ? (
        <p role="status">{ar ? "جاري تحميل الواجبات…" : "Loading homework…"}</p>
      ) : q.isError ? (
        <div role="alert">
          <p>{ar ? "تعذر تحميل الواجبات." : "Could not load homework."}</p>
          <Button variant="outline" onClick={() => q.refetch()}>
            {ar ? "حاول مرة أخرى" : "Try again"}
          </Button>
        </div>
      ) : !q.data?.data.length ? (
        <Card>
          <CardContent className="py-10 text-center text-text-muted">
            {ar ? "لا توجد واجبات في هذه الصفحة." : "No homework on this page."}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {q.data.data.map((hw) => (
            <Link
              key={hw.id}
              href={`/${locale}/student/homework/${hw.id}`}
              className="block rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
            >
              <Card className="h-full transition-shadow hover:shadow-md">
                <CardContent className="space-y-2 p-5">
                  <h2 className="font-semibold">
                    {ar && hw.titleAr ? hw.titleAr : hw.title}
                  </h2>
                  <p className="text-sm text-text-muted">
                    {ar && hw.subject.nameAr
                      ? hw.subject.nameAr
                      : hw.subject.name}
                  </p>
                  <div className="flex flex-wrap justify-between gap-2 text-sm">
                    <span>
                      {ar ? "آخر موعد: " : "Due: "}
                      {new Date(hw.dueDate).toLocaleDateString(locale)}
                    </span>
                    <span>
                      {hw.submission
                        ? ar
                          ? "تم التسليم"
                          : "Submitted"
                        : new Date(hw.dueDate) < new Date()
                          ? ar
                            ? "فات موعد التسليم"
                            : "Overdue"
                          : ar
                            ? "لم يُسلّم بعد"
                            : "Not submitted"}
                    </span>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
      {(q.data?.meta.totalPages ?? 0) > 1 && (
        <nav
          className="flex items-center gap-3"
          aria-label={ar ? "صفحات الواجبات" : "Homework pages"}
        >
          <Button
            variant="outline"
            disabled={page <= 1}
            onClick={() => setPage(page - 1)}
          >
            {ar ? "السابق" : "Previous"}
          </Button>
          <span>
            {page} / {q.data?.meta.totalPages}
          </span>
          <Button
            variant="outline"
            disabled={page >= (q.data?.meta.totalPages ?? 1)}
            onClick={() => setPage(page + 1)}
          >
            {ar ? "التالي" : "Next"}
          </Button>
        </nav>
      )}
    </main>
  );
}

export function StudentHomeworkDetails({ id }: { id: string }) {
  const locale = useLocale();
  const ar = locale === "ar";
  const [answer, setAnswer] = useState("");
  const [url, setUrl] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [uploadedId, setUploadedId] = useState<string | null>(null);
  const client = useQueryClient();
  const q = useQuery({
    queryKey: [...key, "detail", id],
    queryFn: async () =>
      (await httpClient.get<{ data: Homework }>(`/students/me/homework/${id}`))
        .data.data,
  });
  const submit = useMutation({
    mutationFn: async () => {
      let fileId = uploadedId;
      if (file && !fileId) {
        const form = new FormData();
        form.append("file", file);
        const response = await httpClient.post<{ data: { id: string } }>(
          `/students/me/homework/${id}/attachments`,
          form,
          { headers: { "Content-Type": "multipart/form-data" } },
        );
        fileId = response.data.data.id;
        setUploadedId(fileId);
      }
      return httpClient.post(`/students/me/homework/${id}/submit`, {
        submittedText: answer,
        submissionUrl: fileId ? undefined : url,
        submissionUploadId: fileId ?? undefined,
      });
    },
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: key });
      setAnswer("");
      setUrl("");
      setFile(null);
      setUploadedId(null);
    },
  });
  const hw = q.data;
  return (
    <main className="mx-auto max-w-3xl space-y-5 p-4 md:p-6">
      <Link
        href={`/${locale}/student/homework`}
        className="inline-block py-3 text-primary"
      >
        {ar ? "العودة لواجباتي" : "Back to homework"}
      </Link>
      {q.isLoading ? (
        <p role="status">{ar ? "جاري تحميل الواجب…" : "Loading homework…"}</p>
      ) : q.isError || !hw ? (
        <div role="alert">
          <p>
            {ar
              ? "تعذر عرض الواجب أو لم يعد متاحًا لك."
              : "This homework could not be loaded or is no longer available."}
          </p>
          <Button variant="outline" onClick={() => q.refetch()}>
            {ar ? "حاول مرة أخرى" : "Try again"}
          </Button>
        </div>
      ) : (
        <>
          <Card>
            <CardHeader>
              <CardTitle>{ar && hw.titleAr ? hw.titleAr : hw.title}</CardTitle>
              <p className="text-sm text-text-muted">
                {ar && hw.subject.nameAr ? hw.subject.nameAr : hw.subject.name}{" "}
                · {ar ? "آخر موعد: " : "Due: "}
                {new Date(hw.dueDate).toLocaleString(locale)}
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="whitespace-pre-wrap">{hw.description}</p>
              {hw.attachmentUrl && /^https?:\/\//i.test(hw.attachmentUrl) && (
                <a
                  className="inline-block py-3 text-primary underline"
                  href={hw.attachmentUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {ar ? "فتح مرفق الواجب" : "Open attachment"}
                </a>
              )}
              {hw.attachmentUrl?.startsWith('upload:') && (
                <Button variant="outline" onClick={() => openAuthenticatedUpload(hw.attachmentUrl!.slice(7), 'homework-attachment')}>
                  {ar ? 'فتح مرفق الواجب' : 'Open homework attachment'}
                </Button>
              )}
            </CardContent>
          </Card>
          {hw.submission ? (
            <Card>
              <CardHeader>
                <CardTitle>{ar ? "إجابتك" : "Your submission"}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <p>
                  {ar ? "تم التسليم: " : "Submitted: "}
                  {new Date(hw.submission.submittedAt).toLocaleString(locale)}
                  {hw.submission.isLate && (ar ? " (متأخر)" : " (late)")}
                </p>
                {hw.submission.submittedText && (
                  <p className="whitespace-pre-wrap">
                    {hw.submission.submittedText}
                  </p>
                )}
                {hw.submission.submissionUrl &&
                  /^https?:\/\//i.test(hw.submission.submissionUrl) && (
                    <a
                      href={hw.submission.submissionUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-block py-3 text-primary underline"
                    >
                      {ar ? "فتح رابط الإجابة" : "Open submitted link"}
                    </a>
                  )}
                {hw.submission.submissionUrl?.startsWith("upload:") && (
                  <Button
                    variant="outline"
                    onClick={() =>
                      openAuthenticatedUpload(
                        hw.submission!.submissionUrl!.slice(7),
                        "homework-answer",
                      )
                    }
                  >
                    {ar ? "فتح ملف الإجابة" : "Open answer file"}
                  </Button>
                )}
                {hw.submission.marksObtained !== null && (
                  <p>
                    {ar ? "الدرجة: " : "Mark: "}
                    {hw.submission.marksObtained}
                    {hw.totalMarks !== null && ` / ${hw.totalMarks}`}
                  </p>
                )}
                {hw.submission.feedback && (
                  <p>
                    {ar ? "ملاحظة المعلم: " : "Teacher feedback: "}
                    {hw.submission.feedback}
                  </p>
                )}
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardHeader>
                <CardTitle>
                  {ar ? "سلّم إجابتك" : "Submit your answer"}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <form
                  className="space-y-3"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (answer.trim() || url.trim() || file) submit.mutate();
                  }}
                >
                  <label htmlFor="answer" className="block text-sm font-medium">
                    {ar ? "الإجابة" : "Answer"}
                  </label>
                  <Textarea
                    id="answer"
                    rows={7}
                    maxLength={10000}
                    value={answer}
                    onChange={(e) => setAnswer(e.target.value)}
                  />
                  <label
                    htmlFor="submission-url"
                    className="block text-sm font-medium"
                  >
                    {ar ? "أو رابط الإجابة" : "Or answer link"}
                  </label>
                  <input
                    id="submission-url"
                    type="url"
                    maxLength={500}
                    value={url}
                    disabled={!!file || submit.isPending}
                    onChange={(e) => setUrl(e.target.value)}
                    className="min-h-11 w-full rounded-md border border-border bg-surface-primary px-3"
                  />
                  <label
                    htmlFor="answer-file"
                    className="block text-sm font-medium"
                  >
                    {ar ? "أو أرفق ملف الإجابة" : "Or attach an answer file"}
                  </label>
                  <input
                    id="answer-file"
                    type="file"
                    accept=".pdf,.doc,.docx"
                    disabled={submit.isPending || !!url.trim()}
                    onChange={(e) => {
                      setFile(e.target.files?.[0] ?? null);
                      setUploadedId(null);
                    }}
                    className="block min-h-11 w-full text-sm"
                  />
                  {file && (
                    <p className="text-sm text-text-muted">{file.name}</p>
                  )}
                  {submit.isError && (
                    <p role="alert" className="text-danger">
                      {ar
                        ? "تعذر التسليم. حدّث الصفحة للتأكد من حالة الواجب ثم حاول مرة أخرى."
                        : "Could not submit. Refresh to check the assignment status, then try again."}
                    </p>
                  )}
                  <Button
                    type="submit"
                    disabled={
                      submit.isPending ||
                      (!answer.trim() && !url.trim() && !file)
                    }
                  >
                    {submit.isPending
                      ? ar
                        ? "جاري التسليم…"
                        : "Submitting…"
                      : ar
                        ? "تسليم الواجب"
                        : "Submit homework"}
                  </Button>
                </form>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </main>
  );
}
