-- Segunda auditoría de solo lectura: políticas exactas, permisos por columna,
-- versiones del limitador y cron. No invoca sincronizadores ni lee movimientos.
-- Antes de compartir, revisar las definiciones por si contienen información sensible.
BEGIN TRANSACTION READ ONLY;
WITH jobs AS (
  SELECT j.jobid,j.schedule,j.active,
    CASE WHEN j.command ILIKE '%sync-bank%' THEN 'banco'
         WHEN j.command ILIKE '%sync-sheets%' THEN 'hojas' ELSE 'otro' END AS tipo
  FROM cron.job j
), runs AS (
  SELECT jobid,count(*) FILTER (WHERE status='succeeded') AS ok,
    count(*) FILTER (WHERE status='failed') AS failed,
    max(start_time) AS last_start,
    max(end_time) FILTER (WHERE status='succeeded') AS last_success
  FROM cron.job_run_details
  WHERE start_time >= now()-interval '7 days'
  GROUP BY jobid
)
SELECT jsonb_pretty(jsonb_build_object(
  'read_only',current_setting('transaction_read_only'),
  'politicas',(SELECT jsonb_agg(jsonb_build_object(
    'tabla',tablename,'policy',policyname,'using',qual,'with_check',with_check
  ) ORDER BY tablename,policyname)
  FROM pg_catalog.pg_policies
  WHERE schemaname='public' AND tablename IN
    ('bank_connections','mybox_contracts','mybox_payments','profiles','transactions')),
  'columnas_conexion',(SELECT jsonb_agg(jsonb_build_object(
    'columna',a.attname,
    'authenticated_select',has_column_privilege('authenticated',c.oid,a.attnum,'SELECT'),
    'anon_select',has_column_privilege('anon',c.oid,a.attnum,'SELECT')
  ) ORDER BY a.attnum)
  FROM pg_catalog.pg_attribute a
  JOIN pg_catalog.pg_class c ON c.oid=a.attrelid
  JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace
  WHERE n.nspname='public' AND c.relname='bank_connections'
    AND a.attnum>0 AND NOT a.attisdropped),
  'limitadores',(SELECT jsonb_agg(jsonb_build_object(
    'argumentos',pg_get_function_identity_arguments(p.oid),
    'definicion',pg_get_functiondef(p.oid)
  ) ORDER BY p.oid)
  FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace
  WHERE n.nspname='public' AND p.proname='permitir_sync_bank' AND p.prokind='f'),
  'cron',(SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'tipo',j.tipo,'horario',j.schedule,'activo',j.active,
    'ok_7d',COALESCE(r.ok,0),'fallos_7d',COALESCE(r.failed,0),
    'ultima_ejecucion',r.last_start,'ultimo_exito',r.last_success
  ) ORDER BY j.jobid),'[]'::jsonb)
  FROM jobs j LEFT JOIN runs r USING(jobid)
  WHERE j.tipo IN ('banco','hojas'))
)) AS audit_report;
ROLLBACK;

-- Los estados de cron corresponden a la ejecución SQL del job, no garantizan
-- HTTP 2xx ni importación correcta. Revisar las Edge Functions y logs saneados.
-- Si no se dispone de cron.job_run_details, no ejecutar alternativas de escritura.
