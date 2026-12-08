CREATE TABLE "incident_audio_arrival_counter" (
	"id" integer PRIMARY KEY NOT NULL,
	"next_seq" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "incident_audio_arrivals" (
	"seq" bigint PRIMARY KEY NOT NULL,
	"incident_id" uuid NOT NULL,
	"recorded_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "incident_audio_arrivals_incident_id_unique" UNIQUE("incident_id")
);
--> statement-breakpoint
ALTER TABLE "incident_audio_arrivals" ADD CONSTRAINT "incident_audio_arrivals_incident_id_incidents_id_fk" FOREIGN KEY ("incident_id") REFERENCES "public"."incidents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
INSERT INTO "incident_audio_arrival_counter" ("id", "next_seq") VALUES (1, 1);
--> statement-breakpoint
CREATE OR REPLACE FUNCTION "record_incident_audio_arrival"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE assigned_seq bigint;
BEGIN
  SELECT c.next_seq INTO assigned_seq FROM "incident_audio_arrival_counter" c WHERE c.id = 1 FOR UPDATE;
  UPDATE "incident_audio_arrival_counter" SET next_seq = next_seq + 1 WHERE id = 1;
  INSERT INTO "incident_audio_arrivals" ("seq", "incident_id", "recorded_at") VALUES (assigned_seq, NEW.id, now());
  RETURN NEW;
END; $$;
--> statement-breakpoint
CREATE TRIGGER "incident_audio_arrival_trigger" AFTER INSERT ON "incidents" FOR EACH ROW EXECUTE FUNCTION "record_incident_audio_arrival"();
