ALTER TABLE "org_group_position" ADD COLUMN "contact_email" varchar(320);--> statement-breakpoint
ALTER TABLE "org_group_position" ADD COLUMN "sort_order" integer DEFAULT 0 NOT NULL;