import { TimetableView } from "@/features/student-portal/timetable-view";

interface PageProps {
  params: Promise<{ locale: string; studentId: string }>;
}

export default async function ParentChildTimetablePage({ params }: PageProps) {
  const { studentId } = await params;
  return (
    <TimetableView
      endpoint={`/parents/dashboard/children/${studentId}/timetable`}
      queryKey={["parent-child-timetable", studentId]}
      variant="parent"
    />
  );
}
