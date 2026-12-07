CREATE INDEX "alerts_device_id_idx" ON "alerts" USING btree ("device_id");--> statement-breakpoint
CREATE INDEX "alerts_shipment_id_idx" ON "alerts" USING btree ("shipment_id");--> statement-breakpoint
CREATE INDEX "alerts_occurred_at_idx" ON "alerts" USING btree ("occurred_at");--> statement-breakpoint
CREATE INDEX "incident_events_incident_occurred_idx" ON "incident_events" USING btree ("incident_id","occurred_at");--> statement-breakpoint
CREATE INDEX "incidents_shipment_id_idx" ON "incidents" USING btree ("shipment_id");--> statement-breakpoint
CREATE INDEX "incidents_status_idx" ON "incidents" USING btree ("status");--> statement-breakpoint
CREATE INDEX "readings_device_id_idx" ON "readings" USING btree ("device_id");--> statement-breakpoint
CREATE INDEX "readings_shipment_id_idx" ON "readings" USING btree ("shipment_id");--> statement-breakpoint
CREATE INDEX "readings_entry_time_idx" ON "readings" USING btree ("entry_time");--> statement-breakpoint
CREATE INDEX "tive_events_raw_status_received_idx" ON "tive_events_raw" USING btree ("status","received_at");