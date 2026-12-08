ALTER TABLE "application_hs_case" RENAME TO "application_board_case";--> statement-breakpoint
ALTER TYPE "application_budget_type" RENAME VALUE 'approved_hs_application' TO 'approved_board_application';--> statement-breakpoint
ALTER TYPE "application_budget_type" RENAME VALUE 'approved_idkom_application' TO 'approved_sports_application';--> statement-breakpoint
ALTER TYPE "application_type" RENAME VALUE 'hs_case' TO 'board_case';--> statement-breakpoint
UPDATE "org_group_position" SET "permissions" = array_replace(array_replace("permissions", 'applications:hs-case:view', 'applications:board-case:view'), 'applications:hs-case:manage', 'applications:board-case:manage');--> statement-breakpoint
UPDATE "org_group_position" SET "global_permissions" = array_replace(array_replace("global_permissions", 'applications:hs-case:view', 'applications:board-case:view'), 'applications:hs-case:manage', 'applications:board-case:manage');--> statement-breakpoint
UPDATE "rbac_role" SET "permissions" = array_replace(array_replace("permissions", 'applications:hs-case:view', 'applications:board-case:view'), 'applications:hs-case:manage', 'applications:board-case:manage');--> statement-breakpoint
UPDATE "rbac_user_permission" SET "permission" = replace("permission", 'applications:hs-case:', 'applications:board-case:') WHERE "permission" LIKE 'applications:hs-case:%';--> statement-breakpoint
UPDATE "apikey_api_key" SET "permissions" = replace("permissions", 'applications:hs-case:', 'applications:board-case:') WHERE "permissions" LIKE '%applications:hs-case:%';
