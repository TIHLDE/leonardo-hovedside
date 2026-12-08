ALTER TABLE "org_contract_signature" DROP CONSTRAINT "org_contract_signature_contract_id_org_contract_id_fkey";--> statement-breakpoint
DROP TABLE "org_contract";--> statement-breakpoint
DROP TABLE "org_contract_signature";--> statement-breakpoint
ALTER TABLE "org_group" DROP COLUMN "contract_signing_required";