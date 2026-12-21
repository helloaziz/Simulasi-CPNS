-- Fix privilege escalation pada public.profiles.role
-- Root cause (001_initial_schema.sql):
--   1. prevent_role_escalation() memakai SECURITY DEFINER sehingga current_user
--      berubah menjadi owner fungsi (postgres/supabase_admin), membuat pengecekan
--      current_user NOT IN ('postgres', 'supabase_admin') selalu false.
--   2. Policy UPDATE pada public.profiles hanya memeriksa id = auth.uid() tanpa
--      mengunci kolom role.

CREATE OR REPLACE FUNCTION public.prevent_role_escalation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_jwt_role text;
BEGIN
  v_jwt_role := COALESCE(
    NULLIF(current_setting('request.jwt.claim.role', true), ''),
    auth.jwt() ->> 'role',
    ''
  );

  IF NEW.role IS DISTINCT FROM OLD.role
     AND v_jwt_role <> 'service_role'
     AND current_user NOT IN ('postgres', 'supabase_admin', 'service_role')
     AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only administrators can change user roles.';
  END IF;

  RETURN NEW;
END;
$$;

-- Pertahankan least-privilege jika 006 dijalankan terpisah dari 005
REVOKE EXECUTE ON FUNCTION public.prevent_role_escalation() FROM PUBLIC, anon, authenticated;

-- Defense-in-depth pada RLS UPDATE public.profiles
DROP POLICY IF EXISTS "Users can update own profile or admin updates all" ON public.profiles;
CREATE POLICY "Users can update own profile or admin updates all"
  ON public.profiles FOR UPDATE
  USING (id = auth.uid() OR public.is_admin())
  WITH CHECK (
    public.is_admin()
    OR (
      id = auth.uid()
      AND role = (SELECT p.role FROM public.profiles p WHERE p.id = auth.uid())
    )
  );
