ALTER TABLE "school_settings"
  ADD COLUMN "notificationInAppEnabled" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "notificationPushEnabled" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "notificationEmailEnabled" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "notificationSmsEnabled" BOOLEAN NOT NULL DEFAULT false;
