"use client";
import { useParams } from "next/navigation";
import { StudentHomeworkDetails } from "@/features/student-homework/student-homework";
export default function StudentHomeworkDetailsPage() {
  const params = useParams<{ id: string }>();
  return <StudentHomeworkDetails id={params.id} />;
}
