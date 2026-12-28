-- Eski kodlar brauzerga bog'lanmagan (ko'pi bilan 10 daqiqa amal qiladi), yangisi so'raladi
DELETE FROM "auth_codes";--> statement-breakpoint
ALTER TABLE "auth_codes" DROP CONSTRAINT "auth_codes_pkey";--> statement-breakpoint
ALTER TABLE "auth_codes" ADD COLUMN "flow_hash" text PRIMARY KEY NOT NULL;--> statement-breakpoint
CREATE INDEX "auth_codes_expires_idx" ON "auth_codes" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "pages_trashed_root_idx" ON "pages" USING btree ("trashed_root_id") WHERE "pages"."trashed_root_id" is not null;--> statement-breakpoint
CREATE INDEX "rate_limits_resets_idx" ON "rate_limits" USING btree ("resets_at");--> statement-breakpoint
CREATE INDEX "sessions_expires_idx" ON "sessions" USING btree ("expires_at");--> statement-breakpoint
-- 0001 dan oldingi, workspace'i bor foydalanuvchilar onboarding'dan qayta o'tmasin
UPDATE "users" SET "onboarded_at" = "created_at" WHERE "onboarded_at" IS NULL AND EXISTS (
  SELECT 1 FROM "workspace_members" m WHERE m."user_id" = "users"."id"
);
