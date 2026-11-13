# 📨 Messaging & Chats Module

## 🎯 Overview

**نظام المحادثات والرسائل المتقدم** للمدرسة - منصة شاملة للتواصل الداخلي تدعم المحادثات الفردية والجماعية والبث الجماعي مع إدارة متقدمة للأعضاء والمحتوى.

## 📋 Features

### 🎯 Chat Types

- **Individual**: محادثة 1:1 بين مستخدمين
- **Group**: مجموعة مع عدة أعضاء
- **Broadcast**: بث جماعي (للإعلانات)
- **Channel**: قناة عامة (للمحتوى الرسمي)

### 💬 Message Types

- **Text**: رسائل نصية
- **Image**: صور
- **Video**: فيديوهات
- **Audio**: تسجيلات صوتية
- **File**: ملفات
- **Location**: مواقع جغرافية
- **Contact**: جهات اتصال
- **System**: رسائل نظام تلقائية

## 🚀 API Endpoints

### 📨 Chat Management

#### Create Chat

```http
POST /messaging/chats
Authorization: Bearer <token>
Content-Type: application/json

{
  "type": "Group",
  "name": "Grade 10 Math Class",
  "nameAr": "صف عشرة رياضيات",
  "description": "Discussion group for Grade 10 Mathematics",
  "members": [
    {
      "userId": "123e4567-e89b-12d3-a456-426614174000",
      "isAdmin": false,
      "isMuted": false
    }
  ]
}
```

#### Get Chats

```http
GET /messaging/chats?page=1&limit=10&type=Group&includeMembers=true
Authorization: Bearer <token>
```

### 💬 Message Management

#### Send Message

```http
POST /messaging/chats/{chatId}/messages
Authorization: Bearer <token>
Content-Type: application/json

{
  "messageType": "Text",
  "content": "Hello everyone! How are you doing?",
  "replyToId": "123e4567-e89b-12d3-a456-426614174000"
}
```

#### Get Messages

```http
GET /messaging/chats/{chatId}/messages?page=1&limit=20&messageType=Text
Authorization: Bearer <token>
```

## 🎯 Business Logic

### 🏗️ Chat Creation Rules

1. **Individual Chats**: يجب أن تحتوي على عضو واحد فقط
2. **Group Chats**: يجب أن يكون لها اسم
3. **Broadcast/Channel**: للإعلانات والمحتوى الرسمي
4. **Auto-membership**: يتم إضافة المنشئ كعضو تلقائياً

### 📊 Message Status Flow

```
Sent → Delivered → Read
   ↓
Edited (only text messages)
   ↓
Deleted (soft delete)
```

## 🔒 Security Features

### 🛡️ Access Control

- **School Isolation**: لا يمكن الوصول لمحادثات مدرسة أخرى
- **Member Verification**: التحقق من عضوية المستخدم في المحادثة
- **Permission Checks**: فحص الصلاحيات لكل عملية

## 📈 Usage Examples

### 📝 Creating a Class Group

```typescript
const chat = await messagingService.createChat(
  {
    type: ChatType.Group,
    name: 'Grade 10 Science Class',
    description: 'Discussion group for science class',
    members: students.map((student) => ({
      userId: student.userId,
      isAdmin: false,
    })),
  },
  teacherUser,
);
```

### 💬 Sending a Message

```typescript
const message = await messagingService.createMessage(
  chatId,
  {
    messageType: MessageType.Text,
    content: 'Hello class! Today we will discuss photosynthesis.',
  },
  teacherUser,
);
```

---

**🎯 The Messaging & Chats module provides a comprehensive communication platform that enhances school communication and collaboration! 🚀**
