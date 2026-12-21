-- 1. All tables in public schema must have RLS enabled
DO $$
DECLARE
  v_missing text;
BEGIN
  SELECT string_agg(c.relname, ', ' ORDER BY c.relname)
  INTO v_missing
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public'
    AND c.relkind = 'r'
    AND NOT c.relrowsecurity;

  IF v_missing IS NOT NULL THEN
    RAISE EXCEPTION 'RLS disabled on public tables: %', v_missing;
  END IF;
  RAISE NOTICE 'PASS [1/5]: All public tables have RLS enabled.';
END $$;

-- 2. All SECURITY DEFINER functions in public schema must explicitly pin search_path
DO $$
DECLARE
  v_missing text;
BEGIN
  SELECT string_agg(p.proname, ', ' ORDER BY p.proname)
  INTO v_missing
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public'
    AND p.prosecdef
    AND NOT (COALESCE(array_to_string(p.proconfig, ','), '') LIKE '%search_path=%');

  IF v_missing IS NOT NULL THEN
    RAISE EXCEPTION 'SECURITY DEFINER functions missing search_path: %', v_missing;
  END IF;
  RAISE NOTICE 'PASS [2/5]: All SECURITY DEFINER functions set search_path.';
END $$;

-- 3. Verify least-privilege function EXECUTE grants (after 005_harden_function_grants.sql)
DO $$
DECLARE
  fn text;
BEGIN
  FOREACH fn IN ARRAY ARRAY[
    'public.set_updated_at()',
    'public.handle_new_user()',
    'public.prevent_role_escalation()',
    'public.sync_role_to_auth_metadata()'
  ] LOOP
    IF has_function_privilege('anon', fn, 'EXECUTE')
       OR has_function_privilege('authenticated', fn, 'EXECUTE') THEN
      RAISE EXCEPTION 'Trigger function % must not be executable by anon/authenticated', fn;
    END IF;
  END LOOP;

  FOREACH fn IN ARRAY ARRAY[
    'public.approve_payment_proof(uuid, text)',
    'public.reject_payment_proof(uuid, text)'
  ] LOOP
    IF has_function_privilege('anon', fn, 'EXECUTE') THEN
      RAISE EXCEPTION 'Admin RPC % must not be executable by anon', fn;
    END IF;
    IF NOT has_function_privilege('authenticated', fn, 'EXECUTE') THEN
      RAISE EXCEPTION 'Admin RPC % must remain executable by authenticated (body enforces is_admin)', fn;
    END IF;
  END LOOP;

  IF NOT has_function_privilege('anon', 'public.get_package_question_counts()', 'EXECUTE') THEN
    RAISE EXCEPTION 'Public landing RPC get_package_question_counts() must remain executable by anon';
  END IF;

  RAISE NOTICE 'PASS [3/5]: Function EXECUTE grants match least-privilege policy.';
END $$;

-- 4. Verify auth signup & metadata sync triggers
DO $$
DECLARE
  v_user_id constant uuid := '00000000-0000-0000-0000-000000000001';
  v_role text;
  v_meta_role text;
BEGIN
  INSERT INTO auth.users (id, email, raw_user_meta_data)
  VALUES (v_user_id, 'ci-user@example.com', '{"full_name":"CI User"}'::jsonb);

  SELECT role INTO v_role FROM public.profiles WHERE id = v_user_id;
  IF v_role IS DISTINCT FROM 'user' THEN
    RAISE EXCEPTION 'Expected handle_new_user trigger to create role=user, got %', v_role;
  END IF;

  SELECT raw_app_meta_data->>'role' INTO v_meta_role FROM auth.users WHERE id = v_user_id;
  IF v_meta_role IS DISTINCT FROM 'user' THEN
    RAISE EXCEPTION 'Expected sync_role_to_auth_metadata to sync role=user, got %', v_meta_role;
  END IF;
  RAISE NOTICE 'PASS [4/5]: handle_new_user & sync_role_to_auth_metadata triggers work.';
END $$;

-- 5a. anon must be denied EXECUTE on payment RPC
BEGIN;
SET LOCAL ROLE anon;
DO $$
BEGIN
  BEGIN
    PERFORM public.approve_payment_proof('00000000-0000-0000-0000-000000000099'::uuid, 'x');
    RAISE EXCEPTION 'SECURITY FAIL: anon executed approve_payment_proof';
  EXCEPTION
    WHEN insufficient_privilege THEN
      RAISE NOTICE 'PASS [5a/5]: anon blocked from executing approve_payment_proof.';
  END;
END $$;
ROLLBACK;

-- 5b/5c. authenticated non-admin must be rejected inside payment RPCs
BEGIN;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', true);
SELECT set_config('request.jwt.claim.role', 'authenticated', true);
DO $$
BEGIN
  BEGIN
    PERFORM public.approve_payment_proof('00000000-0000-0000-0000-000000000099'::uuid, 'x');
    RAISE EXCEPTION 'SECURITY FAIL: non-admin executed approve_payment_proof';
  EXCEPTION
    WHEN raise_exception THEN
      IF SQLERRM NOT LIKE '%Unauthorized%' THEN
        RAISE;
      END IF;
      RAISE NOTICE 'PASS [5b/5]: non-admin rejected inside approve_payment_proof.';
  END;

  BEGIN
    PERFORM public.reject_payment_proof('00000000-0000-0000-0000-000000000099'::uuid, 'x');
    RAISE EXCEPTION 'SECURITY FAIL: non-admin executed reject_payment_proof';
  EXCEPTION
    WHEN raise_exception THEN
      IF SQLERRM NOT LIKE '%Unauthorized%' THEN
        RAISE;
      END IF;
      RAISE NOTICE 'PASS [5c/5]: non-admin rejected inside reject_payment_proof.';
  END;
END $$;
ROLLBACK;

-- 5d. authenticated non-admin must NOT be able to escalate profiles.role to 'admin'
BEGIN;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', true);
SELECT set_config('request.jwt.claim.role', 'authenticated', true);
DO $$
DECLARE
  v_new_role text;
BEGIN
  BEGIN
    UPDATE public.profiles SET role = 'admin' WHERE id = '00000000-0000-0000-0000-000000000001';
    SELECT role INTO v_new_role FROM public.profiles WHERE id = '00000000-0000-0000-0000-000000000001';
    IF v_new_role = 'admin' THEN
      RAISE EXCEPTION 'SECURITY FAIL: regular user escalated profiles.role to admin (prevent_role_escalation uses SECURITY DEFINER with current_user check)';
    END IF;
    RAISE NOTICE 'PASS [5d/5]: profiles.role remained non-admin.';
  EXCEPTION
    WHEN insufficient_privilege THEN
      RAISE NOTICE 'PASS [5d/5]: role escalation blocked by RLS WITH CHECK.';
    WHEN raise_exception THEN
      IF SQLERRM LIKE '%SECURITY FAIL%' THEN
        RAISE;
      END IF;
      RAISE NOTICE 'PASS [5d/5]: role escalation blocked by trigger (%).', SQLERRM;
  END;
END $$;
ROLLBACK;

-- 5e. authenticated non-admin must STILL be able to update own full_name
BEGIN;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', true);
SELECT set_config('request.jwt.claim.role', 'authenticated', true);
DO $$
DECLARE
  v_name text;
BEGIN
  UPDATE public.profiles SET full_name = 'CI User Updated' WHERE id = '00000000-0000-0000-0000-000000000001';
  SELECT full_name INTO v_name FROM public.profiles WHERE id = '00000000-0000-0000-0000-000000000001';
  IF v_name IS DISTINCT FROM 'CI User Updated' THEN
    RAISE EXCEPTION 'REGRESSION: regular user failed to update own full_name (got %)', v_name;
  END IF;
  RAISE NOTICE 'PASS [5e/5]: regular user can still update own full_name.';
END $$;
ROLLBACK;

-- 5f-5h. exam_attempts anti-tampering tests (requires 007_harden_exam_attempts_rls.sql)
BEGIN;
INSERT INTO public.packages (id, title, is_paid, is_published)
VALUES ('00000000-0000-0000-0000-000000000010', 'CI Free Package', false, true);

INSERT INTO public.exam_attempts (id, user_id, package_id)
VALUES (
  '00000000-0000-0000-0000-000000000020',
  '00000000-0000-0000-0000-000000000001',
  '00000000-0000-0000-0000-000000000010'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', true);
SELECT set_config('request.jwt.claim.role', 'authenticated', true);

-- 5f. Direct UPDATE by regular user must affect 0 rows and leave score = 0
DO $$
DECLARE
  v_rows integer;
BEGIN
  UPDATE public.exam_attempts
  SET score = 550, correct_count = 110
  WHERE id = '00000000-0000-0000-0000-000000000020';
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows <> 0 THEN
    RAISE EXCEPTION 'SECURITY FAIL: regular user updated % exam_attempts row(s)', v_rows;
  END IF;
  RAISE NOTICE 'PASS [5f/5]: direct UPDATE on exam_attempts affected 0 rows for non-admin.';
END $$;

RESET ROLE;
DO $$
DECLARE
  v_score numeric;
BEGIN
  SELECT score INTO v_score FROM public.exam_attempts WHERE id = '00000000-0000-0000-0000-000000000020';
  IF v_score <> 0 THEN
    RAISE EXCEPTION 'SECURITY FAIL: exam_attempts.score mutated to %', v_score;
  END IF;
END $$;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', true);
SELECT set_config('request.jwt.claim.role', 'authenticated', true);

-- 5g. Pre-scored or future-dated INSERT must be rejected by RLS WITH CHECK
DO $$
BEGIN
  BEGIN
    INSERT INTO public.exam_attempts (user_id, package_id, score, correct_count)
    VALUES ('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000010', 550, 110);
    RAISE EXCEPTION 'SECURITY FAIL: regular user inserted pre-scored exam_attempt';
  EXCEPTION
    WHEN insufficient_privilege THEN
      RAISE NOTICE 'PASS [5g/5]: pre-scored INSERT on exam_attempts blocked by RLS.';
  END;

  BEGIN
    INSERT INTO public.exam_attempts (user_id, package_id, started_at)
    VALUES ('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000010', now() + interval '1 hour');
    RAISE EXCEPTION 'SECURITY FAIL: regular user inserted future-dated exam_attempt';
  EXCEPTION
    WHEN insufficient_privilege THEN
      RAISE NOTICE 'PASS [5g-2/5]: future-dated INSERT on exam_attempts blocked by RLS.';
  END;
END $$;

-- 5h. Clean unfinished INSERT must still succeed for entitled user
DO $$
BEGIN
  INSERT INTO public.exam_attempts (user_id, package_id)
  VALUES ('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000010');
  RAISE NOTICE 'PASS [5h/5]: clean exam_attempts INSERT still allowed for entitled user.';
END $$;
ROLLBACK;
