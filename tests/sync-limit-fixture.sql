\set ON_ERROR_STOP on
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN;
CREATE SCHEMA private;
CREATE TABLE private.sync_bank_control (
  fecha timestamptz NOT NULL,
  origen text NOT NULL DEFAULT 'automatico' CHECK (origen IN ('automatico','manual'))
);
ALTER TABLE private.sync_bank_control ENABLE ROW LEVEL SECURITY;
CREATE FUNCTION public.permitir_sync_bank() RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$ BEGIN RETURN false; END; $$;
CREATE FUNCTION public.permitir_sync_bank(p_origen text) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$ BEGIN RETURN false; END; $$;
REVOKE ALL ON FUNCTION public.permitir_sync_bank(),public.permitir_sync_bank(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.permitir_sync_bank(),public.permitir_sync_bank(text) TO service_role;
\ir ../docs/propuesta-limite-compartido.sql

DO $test$
BEGIN
 IF has_function_privilege('anon','public.permitir_sync_bank()','EXECUTE')
    OR has_function_privilege('authenticated','public.permitir_sync_bank(text)','EXECUTE')
    OR has_function_privilege('service_role','private.reserve_sync_bank_option_a(text)','EXECUTE')
    OR NOT has_function_privilege('service_role','public.permitir_sync_bank(text)','EXECUTE')
    OR NOT has_function_privilege('service_role','public.permitir_sync_bank()','EXECUTE')
 THEN RAISE EXCEPTION 'ACL regression'; END IF;
 RAISE NOTICE 'PASS: existing RPC permissions and private helper';
 IF public.permitir_sync_bank(NULL::text) OR public.permitir_sync_bank('unknown') THEN RAISE EXCEPTION 'Invalid origin accepted'; END IF;
 IF EXISTS(SELECT 1 FROM private.sync_bank_control) THEN RAISE EXCEPTION 'Invalid origin consumed quota'; END IF;
 RAISE NOTICE 'PASS: invalid origins rejected without reservation';
 IF NOT public.permitir_sync_bank('manual') THEN RAISE EXCEPTION 'First manual denied'; END IF;
 IF public.permitir_sync_bank('automatico') OR public.permitir_sync_bank() THEN RAISE EXCEPTION 'Spacing bypass'; END IF;
 RAISE NOTICE 'PASS: both signatures share 30-minute spacing';
 TRUNCATE private.sync_bank_control;
 INSERT INTO private.sync_bank_control VALUES
   (clock_timestamp()-interval '31 minutes','manual'),
   (clock_timestamp()-interval '6 hours','automatico'),
   (clock_timestamp()-interval '12 hours','manual'),
   (clock_timestamp()-interval '23 hours','automatico');
 IF public.permitir_sync_bank() OR public.permitir_sync_bank('automatico') OR public.permitir_sync_bank('manual') THEN RAISE EXCEPTION 'Shared quota bypass'; END IF;
 RAISE NOTICE 'PASS: mixed four reservations block every caller';
 TRUNCATE private.sync_bank_control;
 INSERT INTO private.sync_bank_control VALUES
   (clock_timestamp()-interval '24 hours 1 minute','manual'),
   (clock_timestamp()-interval '25 hours','automatico'),
   (clock_timestamp()-interval '30 hours','manual'),
   (clock_timestamp()-interval '49 hours','automatico');
 IF NOT public.permitir_sync_bank() THEN RAISE EXCEPTION 'Expired reservations counted'; END IF;
 IF (SELECT count(*) FROM private.sync_bank_control)<>4 THEN RAISE EXCEPTION 'Retention regression'; END IF;
 RAISE NOTICE 'PASS: rolling expiry, 48h retention, legacy insert';
 TRUNCATE private.sync_bank_control;
 INSERT INTO private.sync_bank_control VALUES(clock_timestamp()-interval '29 minutes','automatico');
 IF public.permitir_sync_bank('manual') THEN RAISE EXCEPTION '29 minutes accepted'; END IF;
 UPDATE private.sync_bank_control SET fecha=clock_timestamp()-interval '31 minutes';
 IF NOT public.permitir_sync_bank('manual') THEN RAISE EXCEPTION '31 minutes denied'; END IF;
 RAISE NOTICE 'PASS: spacing boundaries around 30 minutes';
 TRUNCATE private.sync_bank_control;
END;
$test$;

SET ROLE service_role;
SELECT public.permitir_sync_bank('manual') AS allowed \gset
\if :allowed
\echo PASS: service role can reserve
\else
\quit 3
\endif
RESET ROLE;
TRUNCATE private.sync_bank_control;
