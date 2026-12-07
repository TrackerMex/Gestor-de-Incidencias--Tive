ALTER TABLE "tive_events_raw" ADD COLUMN "receipt_id" uuid NOT NULL;--> statement-breakpoint
ALTER TABLE "tive_events_raw" ADD COLUMN "received_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "tive_events_raw" ADD COLUMN "source" text DEFAULT 'webhook' NOT NULL;--> statement-breakpoint
ALTER TABLE "tive_events_raw" ADD COLUMN "status" text DEFAULT 'pending' NOT NULL;--> statement-breakpoint
ALTER TABLE "tive_events_raw" ADD COLUMN "attempts" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "tive_events_raw" ADD COLUMN "last_error" text;--> statement-breakpoint
ALTER TABLE "tive_events_raw" ADD COLUMN "payload" jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "tive_events_raw" ADD CONSTRAINT "tive_events_raw_receipt_id_unique" UNIQUE("receipt_id");--> statement-breakpoint
ALTER TABLE "tive_events_raw" ADD CONSTRAINT "tive_events_raw_source_check" CHECK ("tive_events_raw"."source" IN ('webhook', 'api'));--> statement-breakpoint
ALTER TABLE "tive_events_raw" ADD CONSTRAINT "tive_events_raw_status_check" CHECK ("tive_events_raw"."status" IN ('pending', 'processing', 'done', 'error'));