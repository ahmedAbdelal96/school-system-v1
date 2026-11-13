# Phase A - Form Contract Matrix (Teachers / Students / Auth / Users)

## Goal
Align frontend form validation and controls with backend contracts before API submission to reduce avoidable `400` errors and improve UX consistency.

## Backend Contract Summary

### Teachers (`POST /teachers/with-user`)
- Source: `nestjs-school-api-v1/src/modules/teachers/dto/create-teacher.dto.ts`
- Required:
  - `user.fullName` (string, non-empty, max 255)
  - `schoolId` (UUID v4)
- Optional:
  - `user.nameAr` (max 255)
  - `user.email` (email)
  - `user.phone` (max 20)
  - `user.password` (min 8; complexity enforced in user validation service)
  - `notification` object:
    - `sendNotification` (boolean)
    - `channels` (enum array: `sms|email|whatsapp`)
    - `language` (`en|ar`)

### Students (`POST /students/with-user`)
- Source: `nestjs-school-api-v1/src/modules/students/dto/create-student.dto.ts`
- Required:
  - `user.fullName` (string, non-empty, max 255)
  - `schoolId` (UUID v4)
  - `gradeLevelId` (UUID v4)
- Optional:
  - `classId` (UUID v4)
  - `status` (enum: `Active|Inactive|Suspended|Graduated|Transferred`)
  - `user.nameAr`, `user.email`, `user.phone`
  - `user.password` (min 8; complexity enforced in user validation service)
  - `notification` object with same enum rules as teachers

### Users (cross-cutting password rule)
- Source: `nestjs-school-api-v1/src/modules/users/services/user-validation.service.ts`
- Password policy:
  - min length `8`
  - must include uppercase + lowercase + digit

### Auth / Password flows
- `auth/login`: basic email+password required
- `auth/force-change-password`: strong password policy explicitly validated in DTO

---

## Frontend Controls Policy (Phase A)

1. Enum fields -> `Select` only.
2. Large datasets / searchable relationships -> `SearchableCombobox`.
3. Optional password in create-with-user flows:
   - allow empty (backend auto-generate),
   - if provided -> enforce full policy in FE.
4. Map backend validation/uniqueness errors to field-level errors (`setError`) rather than generic failure only.

---

## Implemented in this batch

1. Shared password policy helper:
   - `src/shared/forms/password-policy.ts`

2. Shared API->form error mapper:
   - `src/shared/forms/api-form-error-mapper.ts`

3. Teachers:
   - Use shared password policy in schema.
   - Use shared field-error mapping in `TeacherForm`.

4. Students:
   - Converted schema to i18n factory (`createStudentSchema(t)`).
   - Added backend-aligned password policy checks.
   - Added field-error mapping in `StudentForm`.
   - Added missing validation i18n keys in `messages/en/students.json` and `messages/ar/students.json`.

---

## Remaining Phase A tasks

1. Add notification UI block (`sendNotification`, `channels`, `language`) for Teachers/Students creation.
2. Normalize mutation error handling to avoid duplicate toast + field error (introduce optional `silent` mode in hooks).
3. Add shared form primitives:
   - password help block component,
   - common field mapping helpers for duplicate/UUID/enum errors.
4. Auth force-change-password screen parity:
   - use same shared password policy helper.
5. Add contract tests (see below).

---

## Regression Test Checklist

1. Teachers create:
   - empty password -> allowed.
   - invalid complexity -> blocked before request.
   - duplicate email/phone -> inline field error.

2. Students create:
   - `gradeLevelId` required.
   - `status` must be from enum select only.
   - invalid password complexity -> blocked before request.

3. Localization:
   - validation messages show in `ar` and `en`.

4. Payload shape:
   - empty optional fields are normalized correctly (`classId` omitted when empty, password omitted when empty for auto-generation).

