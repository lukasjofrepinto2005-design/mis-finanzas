-- CANDIDATO 4.9: opción A aprobada 27/12/2026.
-- NO ejecutar en producción hasta validar entorno aislado, llamadas RPC y autorización.
-- Conserva las dos firmas y la inserción histórica sin origen para clientes antiguos.
BEGIN;
SET LOCAL lock_timeout = '3s';
SET LOCAL statement_timeout = '15s';
DO $preflight$
BEGIN
  -- No sustituir funciones si hay una reserva activa que impida obtener el bloqueo.
  PERFORM pg_catalog.pg_advisory_xact_lock(726184);
  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_attribute a
    WHERE a.attrelid=to_regclass('private.sync_bank_control')
      AND a.attname='id' AND NOT a.attisdropped
      AND (a.attidentity IN ('a','d') OR a.atthasdef)
  ) THEN RAISE EXCEPTION 'Verificar generación automática del id'; END IF;
  IF EXISTS (SELECT 1 FROM pg_catalog.pg_trigger g
    WHERE g.tgrelid=to_regclass('private.sync_bank_control') AND NOT g.tgisinternal)
  THEN RAISE EXCEPTION 'Revisar triggers de control antes de aplicar'; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_class c WHERE c.oid=to_regclass('private.sync_bank_control')
      AND pg_catalog.pg_get_userbyid(c.relowner)=current_user AND NOT c.relforcerowsecurity
  ) THEN RAISE EXCEPTION 'Revisar propietario y RLS de control'; END IF;
  IF (SELECT count(*) FROM pg_catalog.pg_proc p
      JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace
      WHERE n.nspname='public' AND p.proname='permitir_sync_bank'
        AND pg_catalog.pg_get_userbyid(p.proowner)=current_user
        AND p.prosecdef AND p.prokind='f'
        AND pg_catalog.pg_get_function_identity_arguments(p.oid) IN ('','p_origen text')) <> 2
  THEN RAISE EXCEPTION 'Revisar propietario y firmas antes de aplicar'; END IF;
  IF pg_catalog.has_function_privilege('anon','public.permitir_sync_bank()','EXECUTE')
    OR pg_catalog.has_function_privilege('authenticated','public.permitir_sync_bank()','EXECUTE')
    OR pg_catalog.has_function_privilege('anon','public.permitir_sync_bank(text)','EXECUTE')
    OR pg_catalog.has_function_privilege('authenticated','public.permitir_sync_bank(text)','EXECUTE')
    OR NOT pg_catalog.has_function_privilege('service_role','public.permitir_sync_bank()','EXECUTE')
    OR NOT pg_catalog.has_function_privilege('service_role','public.permitir_sync_bank(text)','EXECUTE')
  THEN RAISE EXCEPTION 'Permisos RPC distintos de los auditados'; END IF;
END;
$preflight$;

-- Función privada común, no accesible directamente por los roles de aplicación.
CREATE FUNCTION private.reserve_sync_bank_option_a(p_origen text)
RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path TO ''
AS $function$
DECLARE ahora timestamptz;
BEGIN
  IF p_origen IS NOT NULL AND p_origen NOT IN ('automatico','manual') THEN
    RETURN false;
  END IF;
  PERFORM pg_catalog.pg_advisory_xact_lock(726184);
  ahora := pg_catalog.clock_timestamp();
  -- Conservar la retención de 48h de la variante más reciente.
  DELETE FROM private.sync_bank_control WHERE fecha < ahora - interval '48 hours';
  IF (SELECT count(*) FROM private.sync_bank_control
      WHERE fecha > ahora - interval '24 hours') >= 4
  THEN RETURN false; END IF;
  IF EXISTS (SELECT 1 FROM private.sync_bank_control
      WHERE fecha > ahora - interval '30 minutes')
  THEN RETURN false; END IF;
  -- La firma antigua conserva el valor por defecto de origen, si existe.
  IF p_origen IS NULL THEN
    INSERT INTO private.sync_bank_control(fecha) VALUES (ahora);
  ELSE
    INSERT INTO private.sync_bank_control(fecha,origen) VALUES (ahora,p_origen);
  END IF;
  RETURN true;
END;
$function$;
REVOKE ALL ON FUNCTION private.reserve_sync_bank_option_a(text) FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.permitir_sync_bank()
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
BEGIN
  RETURN private.reserve_sync_bank_option_a(NULL);
END;
$function$;

CREATE OR REPLACE FUNCTION public.permitir_sync_bank(p_origen text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
BEGIN
  IF p_origen IS NULL OR p_origen NOT IN ('automatico','manual') THEN
    RETURN false;
  END IF;
  RETURN private.reserve_sync_bank_option_a(p_origen);
END;
$function$;

-- CREATE OR REPLACE conserva propietario y ACL de las firmas existentes.
-- No tocar datos bancarios, conexiones ni RLS. El limitador no llama a la API.
COMMIT;
