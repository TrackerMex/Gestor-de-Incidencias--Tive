CREATE INDEX IF NOT EXISTS "incidents_opened_at_idx" ON "incidents" USING btree ("opened_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "incidents_status_opened_at_idx" ON "incidents" USING btree ("status","opened_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "incidents_device_opened_at_idx" ON "incidents" USING btree ("device_id","opened_at");