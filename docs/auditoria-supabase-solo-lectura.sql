-- Mis Finanzas: auditoría de solo lectura, sin datos bancarios, claves ni tokens.
-- Ejecutar exclusivamente por el propietario autorizado en el SQL Editor de Supabase.
-- No invoca funciones de la aplicación, no hace peticiones de red ni modifica datos.
-- El resultado es una sola fila JSON de metadatos. No copiar código ni columnas de secretos.
BEGIN TRANSACTION READ ONLY;
WITH expected(schema_name,table_name) AS (
  VALUES ('private','bank_account_identities'),('private','bank_authorizations'),
    ('private','invitations'),('private','sync_bank_control'),
    ('public','bank_connections'),('public','mybox_contracts'),
    ('public','mybox_payments'),('public','profiles'),('public','transactions')
), tables AS (
  SELECT e.schema_name,e.table_name,c.oid,c.relrowsecurity,c.relforcerowsecurity
  FROM expected e
  LEFT JOIN pg_catalog.pg_namespace n ON n.nspname=e.schema_name
  LEFT JOIN pg_catalog.pg_class c ON c.relnamespace=n.oid AND c.relname=e.table_name
), table_report AS (
  SELECT schema_name,table_name,oid IS NOT NULL AS exists,
    relrowsecurity AS rls_enabled,relforcerowsecurity AS rls_forced,
    CASE WHEN oid IS NOT NULL THEN pg_catalog.has_table_privilege('anon',oid,'SELECT') END AS anon_select,
    CASE WHEN oid IS NOT NULL THEN pg_catalog.has_table_privilege('authenticated',oid,'SELECT') END AS authenticated_select,
    CASE WHEN oid IS NOT NULL THEN pg_catalog.has_table_privilege('authenticated',oid,'INSERT,UPDATE,DELETE,TRUNCATE') END AS authenticated_any_table_write,
    CASE WHEN oid IS NOT NULL THEN pg_catalog.has_table_privilege('service_role',oid,'SELECT') END AS service_role_select,
    CASE WHEN oid IS NOT NULL THEN pg_catalog.has_table_privilege('service_role',oid,'INSERT,UPDATE,DELETE,TRUNCATE') END AS service_role_any_table_write
  FROM tables
), policies AS (
  SELECT p.schemaname,p.tablename,p.policyname,p.cmd,p.roles,p.permissive,
    COALESCE(p.qual ~* 'auth[.]uid',false) AS using_mentions_auth_uid,
    COALESCE(p.with_check ~* 'auth[.]uid',false) AS check_mentions_auth_uid
  FROM pg_catalog.pg_policies p
  JOIN expected e ON e.schema_name=p.schemaname AND e.table_name=p.tablename
), fn AS (
  SELECT p.oid,n.nspname AS schema_name,p.proname AS name,
    pg_catalog.pg_get_function_identity_arguments(p.oid) AS arguments,
    p.prosecdef AS security_definer,
    p.proconfig AS config,
    CASE WHEN p.proname='permitir_sync_bank' THEN pg_catalog.pg_get_functiondef(p.oid) END AS limiter_definition
  FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace
  WHERE n.nspname IN ('public','private') AND p.prokind='f'
    AND p.proname IN ('permitir_sync_bank','guardar_sync_bank','guardar_sync_bank_v2',
    'guardar_hashes_bancarios','save_bank_authorization','consume_bank_authorization',
    'obtener_cuentas_panel','obtener_identidades_sync','renovar_conexion_imagin')
), functions AS (
  SELECT schema_name,name,arguments,security_definer,
    EXISTS(SELECT 1 FROM unnest(config) c WHERE c LIKE 'search_path=%') AS explicit_search_path,
    pg_catalog.has_function_privilege('anon',oid,'EXECUTE') AS anon_execute,
    pg_catalog.has_function_privilege('authenticated',oid,'EXECUTE') AS authenticated_execute,
    pg_catalog.has_function_privilege('service_role',oid,'EXECUTE') AS service_role_execute,
    CASE WHEN limiter_definition IS NOT NULL THEN md5(limiter_definition) END AS limiter_definition_fingerprint,
    CASE WHEN limiter_definition IS NOT NULL THEN limiter_definition ILIKE '%pg_advisory_xact_lock%' END AS limiter_has_transaction_lock,
    CASE WHEN limiter_definition IS NOT NULL THEN limiter_definition ILIKE '%24 hours%' END AS limiter_mentions_24_hours,
    CASE WHEN limiter_definition IS NOT NULL THEN limiter_definition ILIKE '%30 minutes%' END AS limiter_mentions_30_minutes,
    CASE WHEN limiter_definition IS NOT NULL THEN limiter_definition ~* 'origen[[:space:]]*=' END AS limiter_has_origin_specific_predicate
  FROM fn
)
SELECT jsonb_pretty(jsonb_build_object(
  'audit_at_utc',to_char(now() AT TIME ZONE 'UTC','YYYY-MM-DD HH24:MI:SS'),
  'read_only',current_setting('transaction_read_only'),
  'tables',(SELECT jsonb_agg(to_jsonb(t) ORDER BY schema_name,table_name) FROM table_report t),
  'policies',(SELECT COALESCE(jsonb_agg(to_jsonb(p) ORDER BY schemaname,tablename,policyname),'[]'::jsonb) FROM policies p),
  'functions',(SELECT COALESCE(jsonb_agg(to_jsonb(f) ORDER BY schema_name,name,arguments),'[]'::jsonb) FROM functions f),
  'pg_cron_installed',EXISTS(SELECT 1 FROM pg_catalog.pg_extension WHERE extname='pg_cron')
)) AS audit_report;
ROLLBACK;

-- Segunda consulta opcional si pg_cron_installed=true y el propietario tiene acceso.
-- No devuelve jobname, command, URL, cabeceras, errores ni datos financieros.
-- Ejecutar por separado:
-- BEGIN TRANSACTION READ ONLY;
-- SELECT schedule,active,
--   CASE WHEN command ILIKE '%sync-bank%' THEN 'banco'
--        WHEN command ILIKE '%sync-sheets%' THEN 'hojas' ELSE 'otro' END AS tipo
-- FROM cron.job ORDER BY schedule,active;
-- ROLLBACK;

-- Interpretación: las menciones textuales de auth.uid, ventanas y bloqueos NO
-- demuestran la corrección del predicado ni qué versión llama cada Edge Function.
-- Un permiso SELECT de tabla no demuestra acceso a filas ni sustituye RLS.
-- Los permisos de escritura a nivel de tabla tampoco comprueban permisos por columna.
-- Falta cotejar las funciones desplegadas y pruebas de dos usuarios sintéticos.
-- Nunca ejecutar el sincronizador o una operación bancaria para este informe.
