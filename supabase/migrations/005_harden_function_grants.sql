-- Least-privilege hardening untuk function grants setelah 002_grant_api_access.sql
-- Audit SECURITY DEFINER (001_initial_schema.sql):
--   - Semua fungsi sudah memiliki SET search_path = public.
--   - approve_payment_proof & reject_payment_proof sudah memvalidasi public.is_admin() di dalam body.
--   - get_package_question_counts(), is_admin(), dan has_package_access(uuid) tetap terbuka
--     karena dibutuhkan oleh landing page publik dan evaluasi policy RLS anon/authenticated.
--
-- Catatan: PostgreSQL secara default memberi EXECUTE ke PUBLIC untuk fungsi baru;
-- setiap RPC sensitif baru wajib diikuti REVOKE EXECUTE FROM PUBLIC, anon secara eksplisit.

-- 1. Trigger functions tidak boleh dipanggil langsung lewat Data API oleh role klien
REVOKE EXECUTE ON FUNCTION public.set_updated_at() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.prevent_role_escalation() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.sync_role_to_auth_metadata() FROM PUBLIC, anon, authenticated;

-- 2. RPC pembayaran admin-only tidak perlu terekspos ke anon / PUBLIC
REVOKE EXECUTE ON FUNCTION public.approve_payment_proof(uuid, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.reject_payment_proof(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.approve_payment_proof(uuid, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.reject_payment_proof(uuid, text) TO authenticated, service_role;

-- 3. Hapus default grant EXECUTE otomatis untuk anon pada fungsi baru di schema public
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  REVOKE EXECUTE ON FUNCTIONS FROM anon;
