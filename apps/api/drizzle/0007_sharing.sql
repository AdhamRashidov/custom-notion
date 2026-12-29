CREATE TABLE "page_grants" (
	"page_id" uuid NOT NULL,
	"email" text NOT NULL,
	"level" text NOT NULL,
	CONSTRAINT "page_grants_page_id_email_pk" PRIMARY KEY("page_id","email")
);
--> statement-breakpoint
ALTER TABLE "pages" ADD COLUMN "workspace_access" text;--> statement-breakpoint
ALTER TABLE "pages" ADD COLUMN "web_access" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "page_grants" ADD CONSTRAINT "page_grants_page_id_pages_id_fk" FOREIGN KEY ("page_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "page_grants_email_idx" ON "page_grants" USING btree ("email");