CREATE TABLE "page_contents" (
	"page_id" uuid PRIMARY KEY NOT NULL,
	"blocks" json NOT NULL,
	"version" integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE "page_contents" ADD CONSTRAINT "page_contents_page_id_pages_id_fk" FOREIGN KEY ("page_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;