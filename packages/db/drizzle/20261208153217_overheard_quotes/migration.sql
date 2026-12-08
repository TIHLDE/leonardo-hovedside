CREATE TYPE "overheard_status" AS ENUM('pending', 'approved', 'rejected');--> statement-breakpoint
CREATE TABLE "overheard_quote" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"text" varchar(500) NOT NULL,
	"said_by" varchar(100),
	"status" "overheard_status" DEFAULT 'pending'::"overheard_status" NOT NULL,
	"reviewed_at" timestamp,
	"reviewed_by_user_id" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "overheard_quote_status_reviewed_at_idx" ON "overheard_quote" ("status","reviewed_at");--> statement-breakpoint
ALTER TABLE "overheard_quote" ADD CONSTRAINT "overheard_quote_reviewed_by_user_id_auth_user_id_fkey" FOREIGN KEY ("reviewed_by_user_id") REFERENCES "auth_user"("id") ON DELETE SET NULL;