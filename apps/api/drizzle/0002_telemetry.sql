ALTER TABLE "alerts" ADD COLUMN "alert_id" text NOT NULL;--> statement-breakpoint
ALTER TABLE "alerts" ADD COLUMN "is_closed" boolean NOT NULL;--> statement-breakpoint
ALTER TABLE "alerts" ADD COLUMN "device_id" text NOT NULL;--> statement-breakpoint
ALTER TABLE "alerts" ADD COLUMN "shipment_id" text;--> statement-breakpoint
ALTER TABLE "alerts" ADD COLUMN "occurred_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "alerts" ADD COLUMN "source" text DEFAULT 'webhook' NOT NULL;--> statement-breakpoint
ALTER TABLE "alerts" ADD COLUMN "alert_type" text;--> statement-breakpoint
ALTER TABLE "alerts" ADD COLUMN "raw" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "readings" ADD COLUMN "device_id" text NOT NULL;--> statement-breakpoint
ALTER TABLE "readings" ADD COLUMN "entry_time" timestamp with time zone NOT NULL;--> statement-breakpoint
ALTER TABLE "readings" ADD COLUMN "shipment_id" text;--> statement-breakpoint
ALTER TABLE "readings" ADD COLUMN "source" text DEFAULT 'webhook' NOT NULL;--> statement-breakpoint
ALTER TABLE "readings" ADD COLUMN "temperature_celsius" numeric;--> statement-breakpoint
ALTER TABLE "readings" ADD COLUMN "temperature_fahrenheit" numeric;--> statement-breakpoint
ALTER TABLE "readings" ADD COLUMN "humidity_percent" numeric;--> statement-breakpoint
ALTER TABLE "readings" ADD COLUMN "pressure_psi" numeric;--> statement-breakpoint
ALTER TABLE "readings" ADD COLUMN "light_lux" numeric;--> statement-breakpoint
ALTER TABLE "readings" ADD COLUMN "battery_percent" numeric;--> statement-breakpoint
ALTER TABLE "readings" ADD COLUMN "is_charging" boolean;--> statement-breakpoint
ALTER TABLE "readings" ADD COLUMN "latitude" numeric;--> statement-breakpoint
ALTER TABLE "readings" ADD COLUMN "longitude" numeric;--> statement-breakpoint
ALTER TABLE "readings" ADD COLUMN "location_address" text;--> statement-breakpoint
ALTER TABLE "readings" ADD COLUMN "location_method" text;--> statement-breakpoint
ALTER TABLE "readings" ADD COLUMN "raw" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "alerts" ADD CONSTRAINT "alerts_id_closed_unique" UNIQUE("alert_id","is_closed");--> statement-breakpoint
ALTER TABLE "readings" ADD CONSTRAINT "readings_device_entry_unique" UNIQUE("device_id","entry_time");--> statement-breakpoint
ALTER TABLE "alerts" ADD CONSTRAINT "alerts_source_check" CHECK ("alerts"."source" IN ('webhook', 'api'));--> statement-breakpoint
ALTER TABLE "readings" ADD CONSTRAINT "readings_source_check" CHECK ("readings"."source" IN ('webhook', 'api'));