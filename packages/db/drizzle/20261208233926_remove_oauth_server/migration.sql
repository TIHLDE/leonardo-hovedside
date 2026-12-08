ALTER TABLE "auth_oauth_access_token" DROP CONSTRAINT "auth_oauth_access_token_naGWi3hIwfxW_fkey";--> statement-breakpoint
ALTER TABLE "auth_oauth_access_token" DROP CONSTRAINT "auth_oauth_access_token_QVDqdup4UBCC_fkey";--> statement-breakpoint
ALTER TABLE "auth_oauth_consent" DROP CONSTRAINT "auth_oauth_consent_client_id_auth_oauth_client_client_id_fkey";--> statement-breakpoint
ALTER TABLE "auth_oauth_refresh_token" DROP CONSTRAINT "auth_oauth_refresh_token_UbPvdcQS9AKh_fkey";--> statement-breakpoint
ALTER TABLE "auth_oauth_client_resource" DROP CONSTRAINT "auth_oauth_client_resource_V3cS6twcRIpS_fkey";--> statement-breakpoint
ALTER TABLE "auth_oauth_client_resource" DROP CONSTRAINT "auth_oauth_client_resource_fHMpUNxGXloK_fkey";--> statement-breakpoint
DROP TABLE "auth_jwks";--> statement-breakpoint
DROP TABLE "auth_oauth_access_token";--> statement-breakpoint
DROP TABLE "auth_oauth_client";--> statement-breakpoint
DROP TABLE "auth_oauth_consent";--> statement-breakpoint
DROP TABLE "auth_oauth_refresh_token";--> statement-breakpoint
DROP TABLE "auth_oauth_client_assertion";--> statement-breakpoint
DROP TABLE "auth_oauth_client_resource";--> statement-breakpoint
DROP TABLE "auth_oauth_resource";