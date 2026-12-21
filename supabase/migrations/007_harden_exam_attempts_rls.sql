-- Hardening RLS pada public.exam_attempts
-- Audit src/ menunjukkan seluruh operasi UPDATE exam_attempts sudah berjalan
-- melalui createAdminClient() (service_role). Tidak ada alur klien yang
-- membutuhkan hak UPDATE langsung terhadap tabel ini.

-- 1. Kunci INSERT agar klien tidak dapat menyisipkan attempt dengan skor / timer palsu
DROP POLICY IF EXISTS "Users with access can insert own exam attempts" ON public.exam_attempts;
CREATE POLICY "Users with access can insert own exam attempts"
  ON public.exam_attempts FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_admin()
    OR (
      user_id = auth.uid()
      AND public.has_package_access(package_id)
      AND score = 0
      AND correct_count = 0
      AND finished_at IS NULL
      AND score_detail IS NULL
      AND started_at >= now() - interval '2 minutes'
      AND started_at <= now() + interval '2 minutes'
    )
  );

-- 2. Cabut hak UPDATE langsung bagi user biasa (cegah manipulasi score / started_at)
DROP POLICY IF EXISTS "Users can update own unfinished exam attempts or admin" ON public.exam_attempts;
DROP POLICY IF EXISTS "Only admin can update exam attempts directly" ON public.exam_attempts;
CREATE POLICY "Only admin can update exam attempts directly"
  ON public.exam_attempts FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());
