import {
  AttendanceContextType,
  AttendanceEventType,
  AttendanceLocationType,
  AttendanceStatus,
  ExamType,
  Prisma,
  PrismaClient,
  RecordingMethod,
} from '@prisma/client';
import { randomUUID } from 'crypto';
import {
  Rng,
  SchoolRuntime,
  addDays,
  createManyChunked,
  dateOnly,
  nowMinusDays,
  timeAt,
  weightedIndex,
} from './shared';

export async function seedAttendanceDomain(
  prisma: PrismaClient,
  rng: Rng,
  school: SchoolRuntime,
): Promise<{ attendance: number; classAttendance: number }> {
  const attendanceRows: Array<Prisma.AttendanceCreateManyInput> = [];
  const classAttendanceRows: Array<Prisma.ClassAttendanceCreateManyInput> = [];
  const days = [35, 32, 29, 26, 23, 20, 17, 14, 11, 8, 5, 2];

  for (const student of school.studentUsers) {
    for (const day of days) {
      const date = dateOnly(nowMinusDays(day, school.referenceDate));
      const sessionId = randomUUID();
      const checkInAt = new Date(date);
      checkInAt.setHours(7, rng.int(0, 45), 0, 0);
      const statusRoll = weightedIndex(rng, [0.78, 0.1, 0.07, 0.05]);
      const dailyStatus = [
        AttendanceStatus.Present,
        AttendanceStatus.Late,
        AttendanceStatus.Excused,
        AttendanceStatus.Absent,
      ][statusRoll];

      attendanceRows.push({
        id: randomUUID(),
        sessionId,
        schoolId: school.schoolId,
        studentId: student.studentId,
        contextType: AttendanceContextType.DAILY_MOVEMENT,
        attendanceDate: date,
        eventType: AttendanceEventType.CheckIn,
        timestamp: checkInAt,
        locationType: rng.chance(0.45)
          ? AttendanceLocationType.Bus
          : AttendanceLocationType.SchoolGate,
        method: rng.chance(0.55) ? RecordingMethod.NFC : RecordingMethod.Manual,
        status: dailyStatus,
        isDeleted: false,
      });

      if (dailyStatus !== AttendanceStatus.Absent && rng.chance(0.88)) {
        const checkOutAt = new Date(date);
        checkOutAt.setHours(13, rng.int(0, 50), 0, 0);
        attendanceRows.push({
          id: randomUUID(),
          sessionId,
          schoolId: school.schoolId,
          studentId: student.studentId,
          contextType: AttendanceContextType.DAILY_MOVEMENT,
          attendanceDate: date,
          eventType: AttendanceEventType.CheckOut,
          timestamp: checkOutAt,
          locationType: rng.chance(0.4)
            ? AttendanceLocationType.Bus
            : AttendanceLocationType.SchoolGate,
          method: rng.chance(0.6) ? RecordingMethod.NFC : RecordingMethod.Manual,
          status: dailyStatus === AttendanceStatus.Late ? AttendanceStatus.Present : dailyStatus,
          isDeleted: false,
        });
      }
    }
  }

  const timetableByClass = new Map<string, typeof school.timetables>();
  for (const t of school.timetables) {
    const list = timetableByClass.get(t.classId) ?? [];
    list.push(t);
    timetableByClass.set(t.classId, list);
  }

  const sessionDays = [12, 10, 8, 6, 4, 2];
  for (const [classId, students] of school.classStudents.entries()) {
    const classTimetables = timetableByClass.get(classId) ?? [];
    if (!classTimetables.length) continue;
    const scopedTimetables = classTimetables.slice(0, Math.min(5, classTimetables.length));
    for (const sessionDay of sessionDays) {
      const date = dateOnly(nowMinusDays(sessionDay, school.referenceDate));
      for (const tt of scopedTimetables) {
        for (const student of students) {
          const statusRoll = weightedIndex(rng, [0.82, 0.1, 0.06, 0.02]);
          const status = [
            AttendanceStatus.Present,
            AttendanceStatus.Late,
            AttendanceStatus.Absent,
            AttendanceStatus.Excused,
          ][statusRoll];
          classAttendanceRows.push({
            id: randomUUID(),
            schoolId: school.schoolId,
            timetableId: tt.id,
            studentId: student.studentId,
            date,
            status,
            recordingMethod: rng.chance(0.7) ? RecordingMethod.Manual : RecordingMethod.NFC,
            recordedBy: tt.teacherUserId,
            isDeleted: false,
          });
          attendanceRows.push({
            id: randomUUID(),
            sessionId: randomUUID(),
            schoolId: school.schoolId,
            studentId: student.studentId,
            contextType: AttendanceContextType.CLASS_SESSION,
            timetableId: tt.id,
            attendanceDate: date,
            eventType: AttendanceEventType.CheckIn,
            timestamp: new Date(
              date.getFullYear(),
              date.getMonth(),
              date.getDate(),
              9,
              rng.int(0, 35),
              0,
              0,
            ),
            locationType: AttendanceLocationType.Class,
            method: RecordingMethod.Manual,
            status,
            isDeleted: false,
          });
        }
      }
    }
  }

  await createManyChunked((data) => prisma.attendance.createMany({ data }), attendanceRows, 1200);
  await createManyChunked(
    (data) => prisma.classAttendance.createMany({ data }),
    classAttendanceRows,
    1200,
  );
  return { attendance: attendanceRows.length, classAttendance: classAttendanceRows.length };
}

export async function seedAcademicWork(
  prisma: PrismaClient,
  rng: Rng,
  school: SchoolRuntime,
): Promise<{ exams: number; grades: number; homework: number; submissions: number }> {
  const examRows: Array<Prisma.ExamsCreateManyInput> = [];
  const gradeRows: Array<Prisma.GradesCreateManyInput> = [];
  const homeworkRows: Array<Prisma.HomeworkCreateManyInput> = [];
  const classSubjectMap = new Map<string, typeof school.classSubjects>();
  for (const cs of school.classSubjects) {
    const list = classSubjectMap.get(cs.classId) ?? [];
    list.push(cs);
    classSubjectMap.set(cs.classId, list);
  }

  const examTypes: ExamType[] = [ExamType.Quiz, ExamType.MidTerm, ExamType.Final];
  const examScoreRanges: Record<ExamType, [number, number]> = {
    [ExamType.Quiz]: [10, 20],
    [ExamType.MidTerm]: [40, 60],
    [ExamType.Final]: [80, 100],
    [ExamType.CheckTest]: [10, 15],
  };
  const teacherByUser = new Map(school.teacherUsers.map((t) => [t.userId, t.teacherId]));

  for (const classRec of school.classes) {
    const classSubjects = classSubjectMap.get(classRec.id) ?? [];
    const students = school.classStudents.get(classRec.id) ?? [];
    for (const cs of classSubjects) {
      for (let eIndex = 0; eIndex < examTypes.length; eIndex++) {
        const examType = examTypes[eIndex];
        const examId = randomUUID();
        const [marksMin, marksMax] = examScoreRanges[examType];
        const totalMarks = rng.int(marksMin, marksMax);
        const passingMarks = Math.round(totalMarks * 0.5);
        const examDate = addDays(school.referenceDate, -90 + rng.int(0, 90));
        examRows.push({
          id: examId,
          schoolId: school.schoolId,
          classId: classRec.id,
          subjectId: cs.subjectId,
          academicYearId: school.activeYearId,
          name: `${examType} - ${classRec.code}`,
          nameAr: `${examType} - ${classRec.code}`,
          type: examType,
          examDate: dateOnly(examDate),
          startTime: timeAt(9 + (eIndex % 3), 0),
          endTime: timeAt(9 + (eIndex % 3), 45),
          duration: 45,
          totalMarks,
          passingMarks,
          room: `Hall ${rng.int(1, 20)}`,
          instructions: 'Bring pen, pencil and student card.',
        });
        for (const student of students) {
          if (!rng.chance(0.86)) continue;
          const rawScore = rng.int(Math.floor(totalMarks * 0.3), totalMarks);
          const gradeLabel =
            rawScore >= passingMarks
              ? rawScore > totalMarks * 0.85
                ? 'A'
                : rawScore > totalMarks * 0.7
                  ? 'B'
                  : 'C'
              : 'F';
          gradeRows.push({
            id: randomUUID(),
            schoolId: school.schoolId,
            studentId: student.studentId,
            subjectId: cs.subjectId,
            academicYearId: school.activeYearId,
            teacherId: cs.teacherUserId,
            classId: classRec.id,
            examId,
            examType: examType,
            score: rawScore,
            maxScore: totalMarks,
            gradeLabel,
            gradeLabelAr: gradeLabel,
            gradeType: 'Exam',
            gradeTypeAr: 'اختبار',
            // Demo history is already published to families; a small
            // slice stays pending approval to exercise the workflow.
            status: rng.chance(0.04) ? 'pending_approval' : 'published',
            publishedAt: new Date(),
            isDeleted: false,
            remarks: rawScore < passingMarks ? 'Needs follow-up support.' : 'Good performance.',
          });
        }
      }
      for (let hw = 0; hw < 4; hw++) {
        homeworkRows.push({
          id: randomUUID(),
          schoolId: school.schoolId,
          classId: classRec.id,
          subjectId: cs.subjectId,
          teacherId: teacherByUser.get(cs.teacherUserId) as string,
          title: `Homework ${hw + 1} - ${classRec.code}`,
          titleAr: `واجب ${hw + 1} - ${classRec.code}`,
          description: 'Solve all required questions and submit before due date.',
          dueDate: addDays(school.referenceDate, -60 + rng.int(0, 75)),
          totalMarks: 20,
        });
      }
    }
  }

  await createManyChunked((data) => prisma.exams.createMany({ data }), examRows, 1000);
  await createManyChunked(
    (data) => prisma.grades.createMany({ data, skipDuplicates: true }),
    gradeRows,
    1000,
  );
  await createManyChunked((data) => prisma.homework.createMany({ data }), homeworkRows, 800);

  const homeworkEntities = await prisma.homework.findMany({
    where: { schoolId: school.schoolId },
    select: { id: true, classId: true, dueDate: true, totalMarks: true },
  });

  const submissionRows: Array<Prisma.HomeworkSubmissionsCreateManyInput> = [];
  for (const hw of homeworkEntities) {
    const students = school.classStudents.get(hw.classId) ?? [];
    for (const student of students) {
      if (!rng.chance(0.84)) continue;
      const late = rng.chance(0.14);
      const submittedAt = late
        ? addDays(hw.dueDate, rng.int(1, 5))
        : addDays(hw.dueDate, -rng.int(0, 2));
      const graded = rng.chance(0.74);
      const marks = graded ? rng.int(6, Number(hw.totalMarks ?? 20)) : null;
      submissionRows.push({
        id: randomUUID(),
        schoolId: school.schoolId,
        homeworkId: hw.id,
        studentId: student.studentId,
        submittedText: 'Submission generated for realistic seeding.',
        submittedAt,
        marksObtained: marks,
        feedback: graded ? (marks! >= 10 ? 'Good effort' : 'Needs revision') : null,
        gradedBy: graded ? school.adminUsers[0] : null,
        gradedAt: graded ? addDays(submittedAt, rng.int(0, 3)) : null,
        isLate: late,
      });
    }
  }
  await createManyChunked(
    (data) => prisma.homeworkSubmissions.createMany({ data, skipDuplicates: true }),
    submissionRows,
    1000,
  );
  return {
    exams: examRows.length,
    grades: gradeRows.length,
    homework: homeworkRows.length,
    submissions: submissionRows.length,
  };
}
