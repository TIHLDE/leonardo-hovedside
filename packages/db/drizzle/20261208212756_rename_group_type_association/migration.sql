ALTER TYPE "org_group_type" RENAME VALUE 'tihlde' TO 'association';--> statement-breakpoint
UPDATE "org_group" SET "type" = CASE WHEN "type" = lower("type") THEN 'association' ELSE 'ASSOCIATION' END WHERE lower("type") = 'tihlde';
