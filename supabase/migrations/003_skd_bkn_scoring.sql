-- =============================================================================
-- 003: Standar Penilaian & Subtes SKD CAT BKN (TWK, TIU, TKP)
-- =============================================================================

ALTER TABLE public.questions
  ADD COLUMN IF NOT EXISTS subtest text NOT NULL DEFAULT 'TWK'
  CHECK (subtest IN ('TWK', 'TIU', 'TKP', 'UMUM'));

ALTER TABLE public.question_answers
  ADD COLUMN IF NOT EXISTS option_scores jsonb NULL;

ALTER TABLE public.exam_attempts
  ALTER COLUMN score TYPE numeric(6, 2);

ALTER TABLE public.exam_attempts
  ADD COLUMN IF NOT EXISTS score_detail jsonb NULL;
