CREATE TABLE "incident_action_receipts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"incident_id" uuid NOT NULL,
	"actor_user_id" uuid NOT NULL,
	"idempotency_key" uuid NOT NULL,
	"action" text NOT NULL,
	"content_hash" text NOT NULL,
	"expected_status" text,
	"result_status" integer,
	"result_body" jsonb,
	"sync_status" text,
	"sync_reason" text,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "incident_action_receipts_actor_key_unique" UNIQUE("incident_id","actor_user_id","idempotency_key")
);
--> statement-breakpoint
CREATE TABLE "incident_tive_outbox" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"receipt_id" uuid NOT NULL,
	"incident_id" uuid NOT NULL,
	"shipment_id" text NOT NULL,
	"alert_id" text NOT NULL,
	"target_status" integer NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"next_attempt_at" timestamp with time zone DEFAULT now() NOT NULL,
	"state" text DEFAULT 'pending' NOT NULL,
	"claimed_by" text,
	"claimed_at" timestamp with time zone,
	"last_error_code" text,
	"synced_at" timestamp with time zone,
	"requeued_from_job_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "incident_tive_outbox_receipt_id_unique" UNIQUE("receipt_id"),
	CONSTRAINT "incident_tive_outbox_target_check" CHECK ("incident_tive_outbox"."target_status" IN (1, 2)),
	CONSTRAINT "incident_tive_outbox_state_check" CHECK ("incident_tive_outbox"."state" IN ('pending', 'retrying', 'synced', 'failed', 'superseded'))
);
--> statement-breakpoint
ALTER TABLE "incident_action_receipts" ADD CONSTRAINT "incident_action_receipts_incident_id_incidents_id_fk" FOREIGN KEY ("incident_id") REFERENCES "public"."incidents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "incident_action_receipts" ADD CONSTRAINT "incident_action_receipts_actor_user_id_users_id_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "incident_tive_outbox" ADD CONSTRAINT "incident_tive_outbox_receipt_id_incident_action_receipts_id_fk" FOREIGN KEY ("receipt_id") REFERENCES "public"."incident_action_receipts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "incident_tive_outbox" ADD CONSTRAINT "incident_tive_outbox_incident_id_incidents_id_fk" FOREIGN KEY ("incident_id") REFERENCES "public"."incidents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "incident_action_receipts_incident_occurred_idx" ON "incident_action_receipts" USING btree ("incident_id","occurred_at");--> statement-breakpoint
CREATE INDEX "incident_tive_outbox_eligible_idx" ON "incident_tive_outbox" USING btree ("state","next_attempt_at");--> statement-breakpoint
CREATE INDEX "incident_tive_outbox_incident_created_idx" ON "incident_tive_outbox" USING btree ("incident_id","created_at");