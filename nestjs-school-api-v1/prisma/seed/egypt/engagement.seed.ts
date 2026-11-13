import {
  ChatType,
  MessageStatus,
  NotificationPriority,
  NotificationType,
  Prisma,
  PrismaClient,
} from '@prisma/client';
import { randomUUID } from 'crypto';
import { Rng, SchoolRuntime, addDays, createManyChunked, nowMinusDays } from './shared';

export async function seedEngagement(
  prisma: PrismaClient,
  rng: Rng,
  school: SchoolRuntime,
): Promise<{ chats: number; chatMessages: number; notifications: number }> {
  const usersPool = [
    ...school.adminUsers,
    ...school.staffUsers,
    ...school.teacherUsers.map((t) => t.userId),
    ...school.parentUsers.map((p) => p.userId),
    ...school.studentUsers.map((s) => s.userId),
  ];

  const chatsRows: Array<Prisma.ChatsCreateManyInput> = [];
  const memberRows: Array<Prisma.ChatMembersCreateManyInput> = [];
  const messageRows: Array<Prisma.ChatMessagesCreateManyInput> = [];

  for (const classRec of school.classes.slice(0, Math.min(18, school.classes.length))) {
    const chatId = randomUUID();
    const teacher = school.classSubjects.find((cs) => cs.classId === classRec.id)?.teacherUserId ?? school.teacherUsers[0].userId;
    const members = [teacher, ...rng.pickMany(usersPool.filter((u) => u !== teacher), 12)];
    chatsRows.push({
      id: chatId,
      schoolId: school.schoolId,
      type: ChatType.Group,
      name: `Class ${classRec.code} Updates`,
      nameAr: `مجموعة فصل ${classRec.code}`,
      description: 'Operational class communication',
      createdBy: teacher,
      isActive: true,
    });
    for (const memberId of members) {
      memberRows.push({
        id: randomUUID(),
        schoolId: school.schoolId,
        chatId,
        userId: memberId,
        isAdmin: memberId === teacher,
        unreadCount: rng.int(0, 9),
        lastReadAt: rng.chance(0.75) ? nowMinusDays(rng.int(0, 4)) : null,
      });
    }
    const messagesCount = rng.int(18, 36);
    for (let i = 0; i < messagesCount; i++) {
      const sender = rng.pick(members);
      messageRows.push({
        id: randomUUID(),
        schoolId: school.schoolId,
        chatId,
        senderId: sender,
        messageType: 'text',
        content: `Class message ${classRec.code}-${i + 1}`,
        status: rng.pick([MessageStatus.Sent, MessageStatus.Delivered, MessageStatus.Read]),
        createdAt: addDays(nowMinusDays(10), rng.int(0, 10)),
      });
    }
  }

  for (let i = 0; i < 180; i++) {
    const a = rng.pick(usersPool);
    let b = rng.pick(usersPool);
    while (b === a) b = rng.pick(usersPool);
    const chatId = randomUUID();
    chatsRows.push({ id: chatId, schoolId: school.schoolId, type: ChatType.Individual, createdBy: a, isActive: true });
    memberRows.push({ id: randomUUID(), schoolId: school.schoolId, chatId, userId: a, unreadCount: rng.int(0, 5), lastReadAt: rng.chance(0.6) ? nowMinusDays(rng.int(0, 5)) : null });
    memberRows.push({ id: randomUUID(), schoolId: school.schoolId, chatId, userId: b, unreadCount: rng.int(0, 8), lastReadAt: rng.chance(0.65) ? nowMinusDays(rng.int(0, 5)) : null });
    const messageCount = rng.int(8, 18);
    for (let m = 0; m < messageCount; m++) {
      messageRows.push({
        id: randomUUID(),
        schoolId: school.schoolId,
        chatId,
        senderId: m % 2 === 0 ? a : b,
        messageType: 'text',
        content: `Private conversation message ${i + 1}-${m + 1}`,
        status: rng.pick([MessageStatus.Sent, MessageStatus.Delivered, MessageStatus.Read]),
        createdAt: addDays(nowMinusDays(20), rng.int(0, 20)),
      });
    }
  }

  await createManyChunked((data) => prisma.chats.createMany({ data }), chatsRows, 500);
  await createManyChunked((data) => prisma.chatMembers.createMany({ data, skipDuplicates: true }), memberRows, 1000);
  await createManyChunked((data) => prisma.chatMessages.createMany({ data }), messageRows, 1200);

  const announcementRows: Array<Prisma.AnnouncementsCreateManyInput> = [];
  for (let i = 0; i < 40; i++) {
    announcementRows.push({
      id: randomUUID(),
      schoolId: school.schoolId,
      title: `Announcement ${i + 1}`,
      titleAr: `إعلان رقم ${i + 1}`,
      content: 'Synthetic school announcement for reporting and feed testing.',
      contentAr: 'إعلان تجريبي لتجربة النظام.',
      summary: 'Operational update',
      announcementType: 'General',
      announcementStatus: i < 28 ? 'Published' : 'Draft',
      priority: rng.pick([NotificationPriority.Low, NotificationPriority.Medium, NotificationPriority.High]),
      createdBy: school.adminUsers[0],
      publishedBy: i < 28 ? school.adminUsers[0] : null,
      publishedAt: i < 28 ? addDays(nowMinusDays(45), i) : null,
      publishAt: addDays(nowMinusDays(45), i),
      isPinned: i % 11 === 0,
      allowComments: true,
      allowReactions: true,
      isDeleted: false,
    });
  }
  await createManyChunked((data) => prisma.announcements.createMany({ data }), announcementRows, 300);

  const eventRows: Array<Prisma.EventsCreateManyInput> = [];
  for (let i = 0; i < 28; i++) {
    const start = addDays(nowMinusDays(25), i * 2);
    const end = addDays(start, 0);
    end.setHours(start.getHours() + 2);
    eventRows.push({
      id: randomUUID(),
      schoolId: school.schoolId,
      title: `School Event ${i + 1}`,
      titleAr: `فعالية مدرسية ${i + 1}`,
      summary: 'Event generated for realistic operations timeline.',
      description: 'Synthetic event for calendar and engagement testing.',
      eventType: 'SchoolEvent',
      eventStatus: i < 18 ? 'Completed' : i < 24 ? 'Confirmed' : 'Draft',
      priority: rng.pick([NotificationPriority.Low, NotificationPriority.Medium, NotificationPriority.High]),
      startTime: start,
      endTime: end,
      venue: rng.pick(['Main Hall', 'Lab Building', 'Playground', 'Auditorium']),
      venueAr: rng.pick(['القاعة الرئيسية', 'مبنى المعامل', 'الملعب', 'المسرح']),
      createdBy: school.adminUsers[0],
      isDeleted: false,
      allowComments: true,
      allowReactions: true,
      allowPhotos: true,
      timezone: 'Africa/Cairo',
    });
  }
  await createManyChunked((data) => prisma.events.createMany({ data }), eventRows, 300);

  const notificationRows: Array<Prisma.UserNotificationsCreateManyInput> = [];
  let notifSerial = 1;
  for (const userId of usersPool) {
    const count = rng.int(2, 6);
    for (let i = 0; i < count; i++) {
      const createdAt = addDays(nowMinusDays(30), rng.int(0, 30));
      notificationRows.push({
        id: randomUUID(),
        schoolId: school.schoolId,
        userId,
        type: rng.pick([NotificationType.Academic, NotificationType.Attendance, NotificationType.Payment, NotificationType.Message, NotificationType.Alert]),
        priority: rng.pick([NotificationPriority.Low, NotificationPriority.Medium, NotificationPriority.High, NotificationPriority.Urgent]),
        title: `Notification ${notifSerial}`,
        titleAr: `إشعار ${notifSerial}`,
        body: 'Synthetic notification body for unread/read testing.',
        isRead: rng.chance(0.62),
        readAt: rng.chance(0.62) ? addDays(createdAt, rng.int(0, 2)) : null,
        isSent: true,
        sentAt: createdAt,
        actionUrl: rng.chance(0.4) ? '/dashboard' : null,
        sendPushEnabled: true,
        sendEmailEnabled: rng.chance(0.25),
        sendSmsEnabled: rng.chance(0.12),
        createdAt,
      });
      notifSerial++;
    }
  }
  await createManyChunked((data) => prisma.userNotifications.createMany({ data }), notificationRows, 1000);

  const legacyMessages: Array<Prisma.MessagesCreateManyInput> = [];
  for (let i = 0; i < 450; i++) {
    const sender = rng.pick(usersPool);
    let receiver = rng.pick(usersPool);
    while (receiver === sender) receiver = rng.pick(usersPool);
    legacyMessages.push({
      id: randomUUID(),
      schoolId: school.schoolId,
      senderId: sender,
      receiverId: receiver,
      subject: `Direct message ${i + 1}`,
      content: 'Direct synthetic message record.',
      sentAt: addDays(nowMinusDays(40), rng.int(0, 40)),
    });
  }
  await createManyChunked((data) => prisma.messages.createMany({ data }), legacyMessages, 500);
  return { chats: chatsRows.length, chatMessages: messageRows.length, notifications: notificationRows.length };
}

