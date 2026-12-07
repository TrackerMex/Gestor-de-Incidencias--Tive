CREATE TABLE "alert_catalog" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"alert_type" text NOT NULL,
	"alert_type_id" integer,
	"label" text NOT NULL,
	"severity" text NOT NULL,
	"protocol_steps" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"response_target_minutes" integer NOT NULL,
	"is_default_pending" boolean DEFAULT false NOT NULL,
	"updated_by_user_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "alert_catalog_alert_type_unique" UNIQUE("alert_type"),
	CONSTRAINT "alert_catalog_severity_check" CHECK ("alert_catalog"."severity" IN ('critica', 'relevante', 'ordinaria')),
	CONSTRAINT "alert_catalog_target_check" CHECK ("alert_catalog"."response_target_minutes" > 0)
);
--> statement-breakpoint
ALTER TABLE "alert_catalog" ADD CONSTRAINT "alert_catalog_updated_by_user_id_users_id_fk" FOREIGN KEY ("updated_by_user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;