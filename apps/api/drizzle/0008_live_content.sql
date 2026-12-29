ALTER TABLE "page_contents" ALTER COLUMN "blocks" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "page_contents" ADD COLUMN "state" "bytea";