"use client";
import { useParams } from "next/navigation";
import { ChildHomework } from "@/features/parent-dashboard/components/homework/ChildHomework";
export default function ChildHomeworkPage() {
  const { studentId } = useParams<{ studentId: string }>();
  return <ChildHomework studentId={studentId} />;
}
