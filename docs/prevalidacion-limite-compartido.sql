-- PREVALIDACION de la migración 4.9: SOLO LECTURA.
-- No ejecuta RPC, no consume cuota ni realiza llamadas bancarias.
BEGIN TRANSACTION READ ONLY;
WITH funcs AS (
 SELECT p.oid,p.proowner,p.prosecdef,p.proconfig,p.proacl,
   pg_get_function_identity_arguments(p.oid) AS args,
   pg_get_functiondef(p.oid) AS definition
 FROM pg_catalog.pg_proc p
 JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace
 WHERE n.nspname='public' AND p.proname='permitir_sync_bank' AND p.prokind='f'
), table_info AS (
 SELECT c.oid,c.relowner,c.relrowsecurity,c.relforcerowsecurity
 FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace
 WHERE n.nspname='private' AND c.relname='sync_bank_control' AND c.relkind='r'
), cols AS (
 SELECT a.attname AS name,format_type(a.atttypid,a.atttypmod) AS type,
   a.attnotnull AS not_null,a.atthasdef AS has_default
 FROM pg_catalog.pg_attribute a JOIN table_info t ON t.oid=a.attrelid
 WHERE a.attnum>0 AND NOT a.attisdropped
)
SELECT jsonb_pretty(jsonb_build_object(
 'read_only',current_setting('transaction_read_only'),
 'function_count',(SELECT count(*) FROM funcs),
 'same_owner_as_executor',(SELECT coalesce(bool_and(pg_get_userbyid(proowner)=current_user),false) FROM funcs),
 'function_fingerprints',(SELECT jsonb_agg(jsonb_build_object('args',args,'md5',md5(definition)) ORDER BY args) FROM funcs),
 'both_security_definer',(SELECT coalesce(bool_and(prosecdef),false) FROM funcs),
 'table_owner_is_executor',(SELECT pg_get_userbyid(relowner)=current_user FROM table_info),
 'table_rls_forced',(SELECT relforcerowsecurity FROM table_info),
 'columns',(SELECT jsonb_agg(to_jsonb(c) ORDER BY name) FROM cols c),
 'origin_default_is_automatico',COALESCE((SELECT pg_get_expr(d.adbin,d.adrelid) ~ '^''automatico''(::text)?$'
    FROM pg_catalog.pg_attrdef d JOIN table_info t ON t.oid=d.adrelid
    JOIN pg_catalog.pg_attribute a ON a.attrelid=d.adrelid AND a.attnum=d.adnum
    WHERE a.attname='origen'),false),
 'user_triggers',(SELECT count(*) FROM pg_catalog.pg_trigger g JOIN table_info t ON t.oid=g.tgrelid WHERE NOT g.tgisinternal),
 'helper_exists',to_regprocedure('private.reserve_sync_bank_option_a(text)') IS NOT NULL,
 'reservations_24h',(SELECT count(*) FROM private.sync_bank_control WHERE fecha>now()-interval '24 hours'),
 'reservations_30min',(SELECT count(*) FROM private.sync_bank_control WHERE fecha>now()-interval '30 minutes'),
 'reservations_future',(SELECT count(*) FROM private.sync_bank_control WHERE fecha>now())
)) AS preflight;
ROLLBACK;

-- Revisar antes de compartir. No devuelve fechas individuales ni registros,
-- valores de credenciales, usuarios, cuentas o comandos del cron.
