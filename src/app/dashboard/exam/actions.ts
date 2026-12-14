"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ExamScoreDetail, OptionKey, SubtestScoreBreakdown, SubtestType } from "@/types/database";

export async function saveExamDraftAction(input: {
  attemptId: string;
  answers: Record<string, OptionKey>;
}): Promise<{ ok: boolean; error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Unauthorized" };

  const admin = createAdminClient();
  const { error } = await admin
    .from("exam_attempts")
    .update({ answers_json: input.answers })
    .eq("id", input.attemptId)
    .eq("user_id", user.id)
    .is("finished_at", null);

  if (error) {
    return { ok: false, error: error.message };
  }
  return { ok: true };
}

export async function checkPracticeAnswerAction(input: {
  attemptId: string;
  questionId: string;
}): Promise<
  | {
      ok: true;
      subtest: SubtestType;
      correct_option: OptionKey;
      option_scores?: Partial<Record<OptionKey, number>> | null;
      explanation: string;
    }
  | { ok: false; error: string }
> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: "Sesi login telah berakhir." };
  }

  const { data: attempt } = await supabase
    .from("exam_attempts")
    .select("id, user_id, package_id, finished_at")
    .eq("id", input.attemptId)
    .single();

  if (!attempt || attempt.user_id !== user.id) {
    return { ok: false, error: "Percobaan ujian tidak ditemukan." };
  }

  const { data: hasAccess } = await supabase.rpc("has_package_access", {
    p_package_id: attempt.package_id,
  });

  if (!hasAccess) {
    return { ok: false, error: "Anda tidak memiliki akses ke paket ini." };
  }

  const { data: pkg } = await supabase
    .from("packages")
    .select("package_type")
    .eq("id", attempt.package_id)
    .single();

  if (!pkg || pkg.package_type !== "latihan") {
    return {
      ok: false,
      error: "Pembahasan per soal hanya tersedia pada mode Latihan.",
    };
  }

  const admin = createAdminClient();
  const { data: question } = await admin
    .from("questions")
    .select("id, package_id, subtest")
    .eq("id", input.questionId)
    .single();

  if (!question || question.package_id !== attempt.package_id) {
    return { ok: false, error: "Soal tidak cocok dengan paket ini." };
  }

  const { data: answer } = await admin
    .from("question_answers")
    .select("correct_option, option_scores, explanation")
    .eq("question_id", input.questionId)
    .single();

  if (!answer) {
    return { ok: false, error: "Kunci jawaban belum tersedia." };
  }

  return {
    ok: true,
    subtest: (question.subtest || "TWK") as SubtestType,
    correct_option: answer.correct_option as OptionKey,
    option_scores:
      (answer.option_scores as Partial<Record<OptionKey, number>> | null) ??
      null,
    explanation: answer.explanation || "",
  };
}

export async function submitExamAttemptAction(input: {
  attemptId: string;
  answers: Record<string, OptionKey>;
  questionTimesSec?: Record<string, number>;
}): Promise<
  | { ok: true; packageId: string; attemptId: string }
  | { ok: false; error: string }
> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: "Sesi login telah berakhir." };
  }

  const { data: attempt } = await supabase
    .from("exam_attempts")
    .select("id, user_id, package_id, started_at, finished_at")
    .eq("id", input.attemptId)
    .single();

  if (!attempt || attempt.user_id !== user.id) {
    return { ok: false, error: "Data ujian tidak ditemukan." };
  }

  if (attempt.finished_at) {
    return {
      ok: true,
      packageId: attempt.package_id,
      attemptId: attempt.id,
    };
  }

  const { data: hasAccess } = await supabase.rpc("has_package_access", {
    p_package_id: attempt.package_id,
  });

  if (!hasAccess) {
    return { ok: false, error: "Akses paket soal tidak aktif." };
  }

  const admin = createAdminClient();
  const { data: questions } = await admin
    .from("questions")
    .select("id, subtest, question_answers(correct_option, option_scores)")
    .eq("package_id", attempt.package_id);

  const list = questions ?? [];
  const totalQuestions = list.length;

  const isSkdPackage = list.some((q) =>
    ["TWK", "TIU", "TKP"].includes(String(q.subtest || "").toUpperCase())
  );

  let correctCount = 0;
  let finalScore = 0;
  let scoreDetail: ExamScoreDetail = { mode: "standard" };

  if (isSkdPackage) {
    const twk: SubtestScoreBreakdown = {
      score: 0,
      max: 0,
      passing_grade: 65,
      passed: true,
      correct: 0,
      total: 0,
    };
    const tiu: SubtestScoreBreakdown = {
      score: 0,
      max: 0,
      passing_grade: 80,
      passed: true,
      correct: 0,
      total: 0,
    };
    const tkp: SubtestScoreBreakdown = {
      score: 0,
      max: 0,
      passing_grade: 166,
      passed: true,
      correct: 0,
      total: 0,
    };

    for (const q of list) {
      const sub = String(q.subtest || "TWK").toUpperCase();
      const ansObj = Array.isArray(q.question_answers)
        ? q.question_answers[0]
        : q.question_answers;
      const correctOption = ansObj?.correct_option as OptionKey | undefined;
      const optionScores = ansObj?.option_scores as
        | Partial<Record<OptionKey, number>>
        | null
        | undefined;
      const userChoice = input.answers[q.id];

      if (sub === "TWK") {
        twk.total += 1;
        twk.max += 5;
        if (correctOption && userChoice === correctOption) {
          twk.score += 5;
          twk.correct += 1;
          correctCount += 1;
        }
      } else if (sub === "TIU") {
        tiu.total += 1;
        tiu.max += 5;
        if (correctOption && userChoice === correctOption) {
          tiu.score += 5;
          tiu.correct += 1;
          correctCount += 1;
        }
      } else if (sub === "TKP") {
        tkp.total += 1;
        const maxOpt =
          optionScores && Object.values(optionScores).length > 0
            ? Math.max(
                ...Object.values(optionScores).map((v) => Number(v) || 0),
                5
              )
            : 5;
        tkp.max += maxOpt;

        if (userChoice) {
          const earned =
            optionScores && typeof optionScores[userChoice] === "number"
              ? Number(optionScores[userChoice])
              : userChoice === correctOption
              ? 5
              : 1;
          tkp.score += earned;
          if (earned >= maxOpt) {
            tkp.correct += 1;
            correctCount += 1;
          }
        }
      } else {
        if (correctOption && userChoice === correctOption) {
          correctCount += 1;
        }
      }
    }

    twk.passed = twk.total > 0 ? twk.score >= twk.passing_grade : true;
    tiu.passed = tiu.total > 0 ? tiu.score >= tiu.passing_grade : true;
    tkp.passed = tkp.total > 0 ? tkp.score >= tkp.passing_grade : true;

    const totalScore = twk.score + tiu.score + tkp.score;
    const maxScore = twk.max + tiu.max + tkp.max;
    const passedAll = twk.passed && tiu.passed && tkp.passed;

    finalScore = totalScore;
    scoreDetail = {
      mode: "skd",
      twk,
      tiu,
      tkp,
      total_score: totalScore,
      max_score: maxScore,
      passed_all: passedAll,
    };
  } else {
    for (const q of list) {
      const ansObj = Array.isArray(q.question_answers)
        ? q.question_answers[0]
        : q.question_answers;
      const correctOption = ansObj?.correct_option;
      const userChoice = input.answers[q.id];
      if (correctOption && userChoice === correctOption) {
        correctCount += 1;
      }
    }

    finalScore =
      totalQuestions > 0
        ? Math.round((correctCount / totalQuestions) * 10000) / 100
        : 0;
  }

  const nowIso = new Date().toISOString();
  const startedMs = attempt.started_at
    ? new Date(attempt.started_at).getTime()
    : NaN;
  const rawElapsedSec = Number.isFinite(startedMs)
    ? Math.max(0, Math.round((new Date(nowIso).getTime() - startedMs) / 1000))
    : undefined;

  const { data: timerPkg } = await admin
    .from("packages")
    .select("use_timer, duration_minutes")
    .eq("id", attempt.package_id)
    .single();

  const GRACE_SECONDS = 30;
  const maxAllowedSec =
    timerPkg?.use_timer &&
    typeof timerPkg.duration_minutes === "number" &&
    timerPkg.duration_minutes > 0
      ? timerPkg.duration_minutes * 60
      : null;

  const submittedLate = Boolean(
    maxAllowedSec !== null &&
      rawElapsedSec !== undefined &&
      rawElapsedSec > maxAllowedSec + GRACE_SECONDS
  );
  const clampedElapsedSec =
    rawElapsedSec !== undefined && maxAllowedSec !== null
      ? Math.min(rawElapsedSec, maxAllowedSec)
      : rawElapsedSec;

  const sanitizedTimes: Record<string, number> = {};
  if (input.questionTimesSec && typeof input.questionTimesSec === "object") {
    const validIds = new Set(list.map((q) => q.id));
    for (const [qId, val] of Object.entries(input.questionTimesSec)) {
      if (!validIds.has(qId)) continue;
      if (typeof val === "number" && Number.isFinite(val) && val > 0) {
        sanitizedTimes[qId] = Math.min(7200, Math.round(val));
      }
    }
  }

  const timeValues = Object.values(sanitizedTimes);
  const avgSecondsPerQuestion =
    timeValues.length > 0
      ? Number(
          (timeValues.reduce((a, b) => a + b, 0) / timeValues.length).toFixed(1)
        )
      : undefined;

  const subtestTotals: Record<string, { sum: number; count: number }> = {};
  for (const q of list) {
    const t = sanitizedTimes[q.id];
    if (typeof t !== "number") continue;
    const subKey = (
      (q as { subtest?: string | null }).subtest || "UMUM"
    ).toUpperCase();
    if (!subtestTotals[subKey]) {
      subtestTotals[subKey] = { sum: 0, count: 0 };
    }
    subtestTotals[subKey].sum += t;
    subtestTotals[subKey].count += 1;
  }

  const subtestAvgSeconds: Partial<Record<SubtestType, number>> = {};
  for (const [sub, stat] of Object.entries(subtestTotals)) {
    if (
      stat.count > 0 &&
      (sub === "TWK" || sub === "TIU" || sub === "TKP" || sub === "UMUM")
    ) {
      subtestAvgSeconds[sub] = Number((stat.sum / stat.count).toFixed(1));
    }
  }

  const baseDetail: ExamScoreDetail = scoreDetail ?? { mode: "standard" };
  const finalScoreDetail: ExamScoreDetail = {
    ...baseDetail,
    ...(Object.keys(sanitizedTimes).length > 0
      ? {
          question_times_sec: sanitizedTimes,
          avg_seconds_per_question: avgSecondsPerQuestion,
          subtest_avg_seconds: subtestAvgSeconds,
        }
      : {}),
    ...(clampedElapsedSec !== undefined
      ? { elapsed_seconds: clampedElapsedSec }
      : {}),
    ...(submittedLate ? { submitted_late: true } : {}),
  };

  const { error: updateErr } = await admin
    .from("exam_attempts")
    .update({
      score: finalScore,
      score_detail: finalScoreDetail,
      correct_count: correctCount,
      total_questions: totalQuestions,
      answers_json: input.answers,
      finished_at: nowIso,
    })
    .eq("id", attempt.id)
    .eq("user_id", user.id);

  if (updateErr) {
    return { ok: false, error: updateErr.message };
  }

  return {
    ok: true,
    packageId: attempt.package_id,
    attemptId: attempt.id,
  };
}
