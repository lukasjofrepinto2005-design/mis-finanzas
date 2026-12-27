\set ON_ERROR_STOP on
-- Fixture: políticas y permisos observados en la auditoría de 27/12/2026.
-- Esquema mínimo, identidades ficticias, auth.uid emulado. Solo PostgreSQL desechable.
-- No reproduce toda la base ni demuestra el comportamiento de Supabase desplegado.
CREATE SCHEMA auth;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE
AS $$ SELECT NULLIF(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
GRANT USAGE ON SCHEMA auth TO authenticated,anon;
GRANT EXECUTE ON FUNCTION auth.uid() TO authenticated,anon;
CREATE TABLE public.bank_connections (
 id uuid PRIMARY KEY,user_id uuid NOT NULL,bank_name text,status text,
 institution_id text,created_at timestamptz,session_id text,
 account_uids jsonb,account_balances jsonb
);
CREATE TABLE public.mybox_contracts(id uuid PRIMARY KEY,user_id uuid NOT NULL);
CREATE TABLE public.mybox_payments(id uuid PRIMARY KEY,contract_id uuid REFERENCES public.mybox_contracts(id));
CREATE TABLE public.profiles(id uuid PRIMARY KEY,role text);
CREATE TABLE public.transactions(id uuid PRIMARY KEY,user_id uuid NOT NULL,amount numeric);
CREATE TABLE private.bank_account_identities(id uuid PRIMARY KEY,user_id uuid);
CREATE TABLE private.bank_authorizations(id uuid PRIMARY KEY,user_id uuid);
CREATE TABLE private.invitations(id uuid PRIMARY KEY,user_id uuid);

-- A y B tienen una fila propia en cada recurso; C no tiene datos.
INSERT INTO public.bank_connections(id,user_id,bank_name,status,session_id)
VALUES ('10000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000001','imagin','connected','fake-A'),
       ('10000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000002','imagin','connected','fake-B');
INSERT INTO public.mybox_contracts SELECT id,user_id FROM public.bank_connections;
INSERT INTO public.mybox_payments SELECT id,id FROM public.mybox_contracts;
INSERT INTO public.profiles SELECT user_id,'user' FROM public.bank_connections;
INSERT INTO public.transactions SELECT id,user_id,10 FROM public.bank_connections;
INSERT INTO private.bank_account_identities SELECT id,user_id FROM public.bank_connections;
INSERT INTO private.bank_authorizations SELECT id,user_id FROM public.bank_connections;
INSERT INTO private.invitations SELECT id,user_id FROM public.bank_connections;

ALTER TABLE public.bank_connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mybox_contracts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mybox_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.bank_account_identities ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.bank_authorizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.invitations ENABLE ROW LEVEL SECURITY;

-- Reproducción literal de los predicados de lectura auditados.
CREATE POLICY own_connection ON public.bank_connections FOR SELECT TO authenticated
 USING ((SELECT auth.uid() AS uid)=user_id);
CREATE POLICY own_contract ON public.mybox_contracts FOR SELECT TO authenticated
 USING ((SELECT auth.uid() AS uid)=user_id);
CREATE POLICY own_payment ON public.mybox_payments FOR SELECT TO authenticated
 USING (EXISTS(SELECT 1 FROM public.mybox_contracts m
  WHERE m.id=mybox_payments.contract_id AND m.user_id=(SELECT auth.uid() AS uid)));
CREATE POLICY own_profile ON public.profiles FOR SELECT TO authenticated
 USING ((SELECT auth.uid() AS uid)=id);
CREATE POLICY own_transaction ON public.transactions FOR SELECT TO authenticated
 USING ((SELECT auth.uid() AS uid)=user_id);
GRANT SELECT(id,user_id,bank_name,institution_id,status,created_at,account_uids,account_balances)
 ON public.bank_connections TO authenticated;
GRANT SELECT ON public.mybox_contracts,public.mybox_payments,public.profiles,public.transactions TO authenticated;

SET ROLE authenticated;
DO $test$
DECLARE subject uuid; other_user uuid; own_connection uuid; other_connection uuid; stmt text;
BEGIN
 FOR subject IN SELECT unnest(ARRAY['00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000002']::uuid[]) LOOP
  PERFORM set_config('request.jwt.claim.sub',subject::text,true);
  other_user:=CASE WHEN right(subject::text,1)='1' THEN '00000000-0000-0000-0000-000000000002'::uuid ELSE '00000000-0000-0000-0000-000000000001'::uuid END;
  own_connection:=('10000000-0000-0000-0000-00000000000'||right(subject::text,1))::uuid;
  other_connection:=('10000000-0000-0000-0000-00000000000'||right(other_user::text,1))::uuid;
  IF (SELECT count(id) FROM public.bank_connections)<>1 OR NOT EXISTS(SELECT id FROM public.bank_connections WHERE id=own_connection)
   OR EXISTS(SELECT id FROM public.bank_connections WHERE id=other_connection)
   THEN RAISE EXCEPTION 'Connection isolation'; END IF;
  IF (SELECT count(*) FROM public.mybox_contracts)<>1 OR NOT EXISTS(SELECT 1 FROM public.mybox_contracts WHERE id=own_connection)
   OR EXISTS(SELECT 1 FROM public.mybox_contracts WHERE id=other_connection)
   THEN RAISE EXCEPTION 'Contract isolation'; END IF;
  IF (SELECT count(*) FROM public.mybox_payments)<>1 OR NOT EXISTS(SELECT 1 FROM public.mybox_payments WHERE contract_id=own_connection)
   OR EXISTS(SELECT 1 FROM public.mybox_payments WHERE contract_id=other_connection)
   THEN RAISE EXCEPTION 'Payment isolation'; END IF;
  IF (SELECT count(*) FROM public.profiles)<>1 OR NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=subject)
   OR EXISTS(SELECT 1 FROM public.profiles WHERE id=other_user)
   THEN RAISE EXCEPTION 'Profile isolation'; END IF;
  IF (SELECT count(*) FROM public.transactions)<>1 OR NOT EXISTS(SELECT 1 FROM public.transactions WHERE user_id=subject)
   OR EXISTS(SELECT 1 FROM public.transactions WHERE user_id=other_user)
   THEN RAISE EXCEPTION 'Transaction isolation'; END IF;
  RAISE NOTICE 'PASS: five resources, own and cross-user rows';
 END LOOP;
 PERFORM set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000003',true);
 IF EXISTS(SELECT id FROM public.bank_connections) OR EXISTS(SELECT 1 FROM public.mybox_contracts)
 OR EXISTS(SELECT 1 FROM public.mybox_payments) OR EXISTS(SELECT 1 FROM public.profiles)
 OR EXISTS(SELECT 1 FROM public.transactions) THEN RAISE EXCEPTION 'Unknown identity can read data'; END IF;
 RAISE NOTICE 'PASS: unknown identity sees no rows';
 PERFORM set_config('request.jwt.claim.sub','',true);
 IF EXISTS(SELECT id FROM public.bank_connections) OR EXISTS(SELECT 1 FROM public.mybox_contracts)
 OR EXISTS(SELECT 1 FROM public.mybox_payments) OR EXISTS(SELECT 1 FROM public.profiles)
 OR EXISTS(SELECT 1 FROM public.transactions) THEN RAISE EXCEPTION 'Missing identity can read data'; END IF;
 RAISE NOTICE 'PASS: missing identity sees no rows';
 PERFORM set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
 FOREACH stmt IN ARRAY ARRAY[
  'SELECT session_id FROM public.bank_connections','SELECT * FROM public.bank_connections',
  'SELECT * FROM private.bank_account_identities','SELECT * FROM private.bank_authorizations',
  'SELECT * FROM private.invitations','SELECT * FROM private.sync_bank_control',
  'UPDATE public.profiles SET role=''admin''','DELETE FROM public.transactions',
  'INSERT INTO public.transactions VALUES (gen_random_uuid(),auth.uid(),1)',
  'UPDATE public.bank_connections SET status=''connected''','DELETE FROM public.mybox_payments',
  'DELETE FROM public.mybox_contracts'
 ] LOOP
  BEGIN
   EXECUTE stmt;
   RAISE EXCEPTION 'Unexpected permission: %',stmt;
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
 END LOOP;
 RAISE NOTICE 'PASS: 12 denied operations, including session secrets, writes, invitations and role escalation';
END;
$test$;
RESET ROLE;

SET ROLE anon;
DO $test$
DECLARE stmt text;
BEGIN
 FOREACH stmt IN ARRAY ARRAY['SELECT id FROM public.bank_connections','SELECT * FROM public.mybox_contracts',
  'SELECT * FROM public.mybox_payments','SELECT * FROM public.profiles','SELECT * FROM public.transactions',
  'SELECT * FROM private.bank_account_identities','SELECT * FROM private.bank_authorizations',
  'SELECT * FROM private.invitations','SELECT * FROM private.sync_bank_control'] LOOP
  BEGIN
   EXECUTE stmt;
   RAISE EXCEPTION 'Anonymous access: %',stmt;
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
 END LOOP;
 RAISE NOTICE 'PASS: anonymous role denied on all nine resources';
END;
$test$;
RESET ROLE;
\echo 6 RLS test groups passed
