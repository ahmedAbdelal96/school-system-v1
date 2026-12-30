import { TimetableView } from "@/features/student-portal/timetable-view";

export default function StudentTimetablePage() {
  return (
    <TimetableView
      endpoint="/students/me/timetable"
      queryKey={["student-self-timetable"]}
      variant="student"
    />
  );
}
