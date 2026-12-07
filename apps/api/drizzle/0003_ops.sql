ALTER TABLE "sync_checkpoints" ALTER COLUMN "key" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "incident_events" ADD COLUMN "incident_id" uuid NOT NULL;--> statement-breakpoint
ALTER TABLE "incident_events" ADD COLUMN "kind" text NOT NULL;--> statement-breakpoint
ALTER TABLE "incident_events" ADD COLUMN "occurred_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "incident_events" ADD COLUMN "detail" jsonb;--> statement-breakpoint
ALTER TABLE "incident_events" ADD COLUMN "actor_user_id" uuid;--> statement-breakpoint
ALTER TABLE "incidents" ADD COLUMN "status" text DEFAULT 'open' NOT NULL;--> statement-breakpoint
ALTER TABLE "incidents" ADD COLUMN "device_id" text NOT NULL;--> statement-breakpoint
ALTER TABLE "incidents" ADD COLUMN "shipment_id" text;--> statement-breakpoint
ALTER TABLE "incidents" ADD COLUMN "alert_id" text;--> statement-breakpoint
ALTER TABLE "incidents" ADD COLUMN "opened_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "incidents" ADD COLUMN "closed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "sync_checkpoints" ADD COLUMN "cursor_at" timestamp with time zone NOT NULL;--> statement-breakpoint
ALTER TABLE "sync_checkpoints" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "sync_checkpoints" ADD COLUMN "note" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "email" text NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "password_hash" text NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "role" text DEFAULT 'monitorista' NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "created_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "last_login_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "incident_events" ADD CONSTRAINT "incident_events_incident_id_incidents_id_fk" FOREIGN KEY ("incident_id") REFERENCES "public"."incidents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "incident_events" ADD CONSTRAINT "incident_events_actor_user_id_users_id_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "incidents_alert_id_unique" ON "incidents" USING btree ("alert_id") WHERE "incidents"."alert_id" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "users_email_lower_unique" ON "users" USING btree (lower("email"));--> statement-breakpoint
ALTER TABLE "incidents" ADD CONSTRAINT "incidents_status_check" CHECK ("incidents"."status" IN ('open', 'in_progress', 'resolved'));--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_role_check" CHECK ("users"."role" IN ('admin', 'monitorista'));