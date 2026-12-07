-- Migración personalizada de #11 (R9): notifica cambios confirmados en
-- `incidents` y `readings` por `pg_notify`. Solo emite cuando la sentencia
-- afecta al menos una fila (las tablas de transición omiten, p. ej., un
-- `INSERT ... ON CONFLICT DO NOTHING` sin inserciones). PostgreSQL entrega
-- las señales tras el commit y descarta las del rollback. `tive_events_raw`
-- y `alerts` quedan fuera: sus cambios se publican por la escritura en la
-- incidencia. Payload fijo '{}': el tablero relee las proyecciones.
--> statement-breakpoint
CREATE FUNCTION dashboard_notify() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  has_rows BOOLEAN := FALSE;
BEGIN
  EXECUTE format('SELECT EXISTS (SELECT 1 FROM %I)', TG_ARGV[0]) INTO has_rows;
  IF NOT has_rows AND TG_NARGS > 1 THEN
    EXECUTE format('SELECT EXISTS (SELECT 1 FROM %I)', TG_ARGV[1]) INTO has_rows;
  END IF;
  IF has_rows THEN
    PERFORM pg_notify('dashboard_invalidate', '{}');
  END IF;
  RETURN NULL;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER incidents_dashboard_notify_insert
  AFTER INSERT ON incidents
  REFERENCING NEW TABLE AS new_rows
  FOR EACH STATEMENT EXECUTE FUNCTION dashboard_notify('new_rows');
--> statement-breakpoint
CREATE TRIGGER incidents_dashboard_notify_update
  AFTER UPDATE ON incidents
  REFERENCING NEW TABLE AS new_rows OLD TABLE AS old_rows
  FOR EACH STATEMENT EXECUTE FUNCTION dashboard_notify('new_rows', 'old_rows');
--> statement-breakpoint
CREATE TRIGGER incidents_dashboard_notify_delete
  AFTER DELETE ON incidents
  REFERENCING OLD TABLE AS old_rows
  FOR EACH STATEMENT EXECUTE FUNCTION dashboard_notify('old_rows');
--> statement-breakpoint
CREATE TRIGGER readings_dashboard_notify_insert
  AFTER INSERT ON readings
  REFERENCING NEW TABLE AS new_rows
  FOR EACH STATEMENT EXECUTE FUNCTION dashboard_notify('new_rows');
--> statement-breakpoint
CREATE TRIGGER readings_dashboard_notify_update
  AFTER UPDATE ON readings
  REFERENCING NEW TABLE AS new_rows OLD TABLE AS old_rows
  FOR EACH STATEMENT EXECUTE FUNCTION dashboard_notify('new_rows', 'old_rows');
--> statement-breakpoint
CREATE TRIGGER readings_dashboard_notify_delete
  AFTER DELETE ON readings
  REFERENCING OLD TABLE AS old_rows
  FOR EACH STATEMENT EXECUTE FUNCTION dashboard_notify('old_rows');
