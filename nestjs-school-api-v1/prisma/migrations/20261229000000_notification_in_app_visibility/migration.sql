ALTER TABLE "user_notifications" ADD COLUMN "inAppVisible" BOOLEAN NOT NULL DEFAULT true;
CREATE INDEX "idx_user_notifications_visible_inbox" ON "user_notifications" ("userId", "isSent", "isRead") WHERE "inAppVisible" = true;
