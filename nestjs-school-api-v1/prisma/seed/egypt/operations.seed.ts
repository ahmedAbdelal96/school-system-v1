import { ActivityStatus, AttendanceStatus, Prisma, PrismaClient } from '@prisma/client';
import { randomUUID } from 'crypto';
import { DISTRICTS, Rng, SchoolRuntime, addDays, createManyChunked, nowMinusDays } from './shared';

export async function seedOperationsDomains(
  prisma: PrismaClient,
  rng: Rng,
  school: SchoolRuntime,
): Promise<void> {
  const buses: Array<Prisma.BusesCreateManyInput> = [];
  const routes: Array<Prisma.BusRoutesCreateManyInput> = [];
  const busAssignments: Array<Prisma.StudentBusRoutesCreateManyInput> = [];
  const busCount = school.plan.isNursery ? 4 : 8;
  const routeIds: string[] = [];

  for (let i = 0; i < busCount; i++) {
    const busId = randomUUID();
    const busCapacity = school.plan.isNursery ? rng.int(18, 25) : rng.int(32, 48);
    buses.push({
      id: busId,
      schoolId: school.schoolId,
      busDriverId: school.driverUsers?.[i],
      busNumber: `BUS-${school.plan.key.slice(0, 3).toUpperCase()}-${i + 1}`,
      capacity: busCapacity,
      plateNumber: `EG-${rng.int(1000, 9999)}`,
      model: rng.pick(['Toyota Coaster', 'Hyundai County', 'Mitsubishi Rosa']),
      year: rng.int(2014, 2023),
      status: rng.chance(0.08) ? 'Maintenance' : 'Active',
      isDeleted: false,
    });
    for (let r = 0; r < 2; r++) {
      const routeId = randomUUID();
      routeIds.push(routeId);
      routes.push({
        id: routeId,
        schoolId: school.schoolId,
        busId,
        name: `Route ${i + 1}-${r + 1}`,
        nameAr: `خط السير ${i + 1}-${r + 1}`,
        startPoint: rng.pick(['Maadi', 'Nasr City', 'Faisal', 'Haram', 'Smouha', 'Sidi Bishr']),
        endPoint: school.plan.city,
        estimatedTime: rng.int(25, 65),
        isActive: true,
        isDeleted: false,
      });
    }
  }

  await prisma.buses.createMany({ data: buses });
  await prisma.busRoutes.createMany({ data: routes });
  for (const student of school.studentUsers) {
    if (!rng.chance(0.58)) continue;
    const routeId = rng.pick(routeIds);
    busAssignments.push({
      id: randomUUID(),
      schoolId: school.schoolId,
      studentId: student.studentId,
      busRouteId: routeId,
      pickupPoint: rng.pick(DISTRICTS),
      pickupPointAr: rng.pick(DISTRICTS),
      pickupTime: `${rng.int(6, 7)}:${rng.pick(['00', '10', '20', '30', '40'])}`,
      dropoffPoint: rng.pick(DISTRICTS),
      dropoffPointAr: rng.pick(DISTRICTS),
      dropoffTime: `${rng.int(13, 15)}:${rng.pick(['00', '10', '20', '30', '40'])}`,
      isDeleted: false,
    });
  }
  await createManyChunked(
    (data) => prisma.studentBusRoutes.createMany({ data, skipDuplicates: true }),
    busAssignments,
    1000,
  );

  const bookRows: Array<Prisma.LibraryBooksCreateManyInput> = [];
  const borrowRows: Array<Prisma.BorrowRecordsCreateManyInput> = [];
  for (let i = 0; i < 380; i++) {
    bookRows.push({
      id: randomUUID(),
      schoolId: school.schoolId,
      title: `Library Book ${i + 1}`,
      titleAr: `كتاب مكتبة ${i + 1}`,
      author: `Author ${i + 1}`,
      authorAr: `مؤلف ${i + 1}`,
      isbn: `${school.plan.key.toUpperCase().slice(0, 3)}-ISBN-${(i + 1).toString().padStart(5, '0')}`,
      available: true,
    });
  }
  await prisma.libraryBooks.createMany({ data: bookRows });
  const bookIds = bookRows.map((b) => b.id as string);
  for (let i = 0; i < 1400; i++) {
    const student = rng.pick(school.studentUsers);
    const bookId = rng.pick(bookIds);
    const borrowDate = addDays(nowMinusDays(120, school.referenceDate), rng.int(0, 120));
    const expectedReturnDate = addDays(borrowDate, rng.int(7, 18));
    const overdue = rng.chance(0.2);
    const returned = !overdue && rng.chance(0.7);
    borrowRows.push({
      id: randomUUID(),
      schoolId: school.schoolId,
      studentId: student.studentId,
      bookId,
      borrowDate,
      expectedReturnDate,
      returnDate: returned ? addDays(expectedReturnDate, rng.int(-2, 3)) : null,
      renewCount: rng.int(0, 2),
      status: overdue ? 'Overdue' : returned ? 'Returned' : 'Borrowed',
    });
  }
  await createManyChunked((data) => prisma.borrowRecords.createMany({ data }), borrowRows, 1000);

  const medicalRows: Array<Prisma.MedicalRecordsCreateManyInput> = [];
  const conditions = [
    'Asthma Follow-up',
    'Food Allergy',
    'Seasonal Allergy',
    'Fever Visit',
    'Minor Injury',
    'Diabetes Monitoring',
    'Vision Check',
    'Hearing Review',
  ];
  for (const student of school.studentUsers) {
    if (!rng.chance(0.22)) continue;
    const records = rng.int(1, 4);
    for (let r = 0; r < records; r++) {
      const date = addDays(nowMinusDays(150, school.referenceDate), rng.int(0, 150));
      medicalRows.push({
        id: randomUUID(),
        schoolId: school.schoolId,
        studentId: student.studentId,
        diagnosis: rng.pick(conditions),
        treatment: rng.pick([
          'Observation and parent notification',
          'Medication at clinic',
          'Rest and hydration',
          'Referral to specialist',
        ]),
        doctorName: `Dr ${rng.int(1, 90)}`,
        doctorNameAr: `د. ${rng.int(1, 90)}`,
        date,
      });
    }
  }
  await createManyChunked((data) => prisma.medicalRecords.createMany({ data }), medicalRows, 1000);

  const activityRows: Array<Prisma.ActivitiesCreateManyInput> = [];
  const activityAttendanceRows: Array<Prisma.ActivityAttendanceCreateManyInput> = [];
  for (let i = 0; i < 12; i++) {
    const activityId = randomUUID();
    const startDate = addDays(nowMinusDays(40, school.referenceDate), i * 2);
    activityRows.push({
      id: activityId,
      schoolId: school.schoolId,
      name: `Activity ${i + 1}`,
      nameAr: `نشاط ${i + 1}`,
      category: rng.pick(['Sports', 'Arts', 'STEM', 'Music']),
      location: rng.pick(['Playground', 'Art Room', 'Lab', 'Auditorium']),
      startDate,
      endDate: addDays(startDate, 0),
      maxParticipants: rng.int(25, 60),
      currentParticipants: 0,
      status: i < 8 ? ActivityStatus.Active : ActivityStatus.Completed,
    });
    const attendees = rng.pickMany(school.studentUsers, rng.int(25, 70));
    attendees.forEach((student) => {
      activityAttendanceRows.push({
        id: randomUUID(),
        activityId,
        schoolId: school.schoolId,
        studentId: student.studentId,
        date: startDate,
        status: rng.pick([
          AttendanceStatus.Present,
          AttendanceStatus.Absent,
          AttendanceStatus.Excused,
        ]),
      });
    });
  }
  await prisma.activities.createMany({ data: activityRows });
  await createManyChunked(
    (data) => prisma.activityAttendance.createMany({ data }),
    activityAttendanceRows,
    1000,
  );
}
