-- =============================================================================
-- 004: Tag Sub-Materi / Topik Soal SKD (opsional)
-- =============================================================================

ALTER TABLE public.questions
  ADD COLUMN IF NOT EXISTS topic text NULL;

CREATE INDEX IF NOT EXISTS idx_questions_subtest_topic
  ON public.questions (subtest, topic)
  WHERE topic IS NOT NULL;
