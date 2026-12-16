"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  MinusCircle,
  RotateCcw,
  XCircle,
} from "lucide-react";
import { QuestionTextRenderer } from "@/components/QuestionTextRenderer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { formatDateTimeID } from "@/lib/utils";
import { SkdSkbCalculatorCard, SkdTkpDistributionCard } from "@/components/user/SkdAnalysisPanels";
import { ExamTimeAnalysisCard, ShareableResultCard } from "@/components/user/ExamResultExtras";
import { SkdTopicBreakdownCard } from "@/components/user/SkdTopicBreakdownCard";
import type {
  ExamAttempt,
  OptionKey,
  Package,
  QuestionWithAnswer,
  SubtestType,
} from "@/types/database";

interface ExamResultClientProps {
  pkg: Package;
  attempt: ExamAttempt;
  questions: QuestionWithAnswer[];
}

export function ExamResultClient({
  pkg,
  attempt,
  questions,
}: ExamResultClientProps) {
  const [filter, setFilter] = React.useState<"all" | "correct" | "wrong">(
    "all"
  );
  const [subtestFilter, setSubtestFilter] = React.useState<
    "ALL" | SubtestType
  >("ALL");

  const answersMap = attempt.answers_json || {};
  const detail = attempt.score_detail;
  const isSkd = detail?.mode === "skd";

  const passed = isSkd
    ? Boolean(detail?.passed_all)
    : Number(attempt.score) >= pkg.passing_grade;

  const wrongOrEmptyCount = Math.max(
    0,
    attempt.total_questions - attempt.correct_count
  );

  const filteredQuestions = questions.filter((q) => {
    const sub = (q.subtest || "TWK") as SubtestType;
    if (subtestFilter !== "ALL" && sub !== subtestFilter) return false;

    const userChoice = answersMap[q.id];
    const correctOption = q.question_answers?.correct_option;
    const isCorrect = Boolean(correctOption && userChoice === correctOption);
    if (filter === "correct") return isCorrect;
    if (filter === "wrong") return !isCorrect;
    return true;
  });

  const subtestCards = isSkd
    ? [
        {
          code: "TWK",
          title: "Tes Wawasan Kebangsaan",
          data: detail?.twk,
        },
        {
          code: "TIU",
          title: "Tes Intelegensia Umum",
          data: detail?.tiu,
        },
        {
          code: "TKP",
          title: "Tes Karakteristik Pribadi",
          data: detail?.tkp,
        },
      ].filter((item) => (item.data?.total ?? 0) > 0)
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D63EC] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Kembali ke Katalog Paket
          </Link>
          <h1 className="text-2xl font-extrabold text-[#0A2558]">
            Hasil &amp; Pembahasan: {pkg.title}
          </h1>
          <p className="text-xs text-slate-500">
            Diselesaikan pada {formatDateTimeID(attempt.finished_at)}
          </p>
        </div>

        <Link href={`/dashboard/exam/${pkg.id}`}>
          <Button>
            <RotateCcw className="h-4 w-4" />
            Kerjakan Ulang
          </Button>
        </Link>
      </div>

      {/* Score Summary Banner */}
      <Card className="overflow-hidden border-slate-200">
        <div className="bg-[#1D63EC] p-6 text-white sm:flex sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Award className="h-5 w-5 text-amber-300" />
              <span className="text-xs font-semibold uppercase tracking-wider text-blue-200">
                {isSkd
                  ? "Rekap Skor SKD CAT BKN"
                  : "Rekap Evaluasi Ujian"}
              </span>
            </div>
            <div className="flex items-baseline gap-3">
              <span className="tabular-nums font-mono text-4xl font-extrabold">
                {Number(attempt.score)}
              </span>
              <span className="tabular-nums text-sm text-blue-200">
                / {isSkd ? detail?.max_score ?? 550 : 100}
              </span>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-3 sm:mt-0">
            <div className="rounded-lg bg-white/10 px-4 py-2.5 text-center">
              <p className="text-[11px] text-blue-200">
                {isSkd ? "Benar / Skor 5" : "Benar"}
              </p>
              <p className="tabular-nums font-mono text-lg font-extrabold text-emerald-300">
                {attempt.correct_count}
              </p>
            </div>
            <div className="rounded-lg bg-white/10 px-4 py-2.5 text-center">
              <p className="text-[11px] text-blue-200">
                {isSkd ? "Belum Maksimal" : "Salah / Kosong"}
              </p>
              <p className="tabular-nums font-mono text-lg font-extrabold text-red-300">
                {wrongOrEmptyCount}
              </p>
            </div>
            <div className="rounded-lg bg-white/10 px-4 py-2.5 text-center">
              <p className="text-[11px] text-blue-200">
                {isSkd ? "Status Ambang Batas" : `Status (PG ${pkg.passing_grade}%)`}
              </p>
              <p
                className={`text-sm font-extrabold mt-1 ${
                  passed ? "text-emerald-300" : "text-amber-300"
                }`}
              >
                {passed
                  ? isSkd
                    ? "Memenuhi Passing Grade"
                    : "Lulus Target"
                  : isSkd
                  ? "Tidak Memenuhi PG"
                  : "Perlu Latihan Lagi"}
              </p>
            </div>
          </div>
        </div>

        {/* Rincian Subtes SKD (TWK, TIU, TKP) */}
        {subtestCards.length > 0 && (
          <div className="grid gap-4 border-t border-slate-200 bg-slate-50/70 p-5 sm:grid-cols-3">
            {subtestCards.map((item) => {
              const s = item.data!;
              return (
                <div
                  key={item.code}
                  className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs"
                >
                  <div className="flex items-center justify-between">
                    <Badge variant="navy">{item.code}</Badge>
                    <Badge variant={s.passed ? "success" : "destructive"}>
                      {s.passed ? "Lulus PG" : "Di Bawah PG"}
                    </Badge>
                  </div>
                  <p className="mt-2 text-xs font-medium text-slate-500">
                    {item.title}
                  </p>
                  <div className="mt-2 flex items-baseline justify-between">
                    <div className="tabular-nums font-mono">
                      <span className="text-2xl font-extrabold text-[#0A2558]">
                        {s.score}
                      </span>
                      <span className="text-xs text-slate-400">
                        {" "}
                        / {s.max}
                      </span>
                    </div>
                    <span className="text-xs font-semibold text-slate-600">
                      PG: {s.passing_grade}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <ShareableResultCard pkg={pkg} attempt={attempt} />

      <ExamTimeAnalysisCard
        attempt={attempt}
        durationMinutes={pkg.duration_minutes}
        useTimer={pkg.use_timer}
      />

      {isSkd && (
        <>
          <SkdTkpDistributionCard
            questions={questions}
            answersMap={answersMap}
          />
          <SkdTopicBreakdownCard
            questions={questions}
            answersMap={answersMap}
          />
          <SkdSkbCalculatorCard
            skdScore={Number(attempt.score)}
            skdMax={detail?.max_score ?? 550}
          />
        </>
      )}

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-[#0A2558]">
          Pembahasan Kunci Jawaban
        </h2>
        <div className="flex flex-wrap gap-2">
          {isSkd && (
            <div className="flex gap-1.5 mr-2">
              {(["ALL", "TWK", "TIU", "TKP"] as const).map((sub) => (
                <button
                  key={sub}
                  type="button"
                  onClick={() => setSubtestFilter(sub)}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-bold cursor-pointer ${
                    subtestFilter === sub
                      ? "bg-[#1D63EC] text-white"
                      : "border border-slate-200 bg-white text-slate-600"
                  }`}
                >
                  {sub === "ALL" ? "Semua Subtes" : sub}
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={() => setFilter("all")}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
              filter === "all"
                ? "bg-[#1D63EC] text-white"
                : "border border-slate-200 bg-white text-slate-600"
            }`}
          >
            Semua ({questions.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter("correct")}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
              filter === "correct"
                ? "bg-emerald-600 text-white"
                : "border border-slate-200 bg-white text-slate-600"
            }`}
          >
            {isSkd ? "Benar / Poin 5" : "Benar"} ({attempt.correct_count})
          </button>
          <button
            type="button"
            onClick={() => setFilter("wrong")}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
              filter === "wrong"
                ? "bg-red-600 text-white"
                : "border border-slate-200 bg-white text-slate-600"
            }`}
          >
            {isSkd ? "Belum Maksimal" : "Salah / Kosong"} ({wrongOrEmptyCount})
          </button>
        </div>
      </div>

      {/* Detailed Explanations */}
      <div className="space-y-4">
        {filteredQuestions.map((q) => {
          const sub = (q.subtest || "TWK") as SubtestType;
          const isTkp = sub === "TKP";
          const userChoice = answersMap[q.id];
          const correctOption = q.question_answers?.correct_option;
          const optionScores = q.question_answers?.option_scores;
          const explanation = q.question_answers?.explanation || "";
          const isCorrect = Boolean(correctOption && userChoice === correctOption);
          const earnedTkpPoints =
            isTkp && userChoice
              ? Number(
                  optionScores?.[userChoice] ??
                    (userChoice === correctOption ? 5 : 1)
                )
              : 0;

          const options: Array<{ key: OptionKey; text: string | null }> = [
            { key: "A", text: q.option_a },
            { key: "B", text: q.option_b },
            { key: "C", text: q.option_c },
            { key: "D", text: q.option_d },
            { key: "E", text: q.option_e },
          ];

          return (
            <Card key={q.id}>
              <CardContent className="p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="navy">No. {q.order_num}</Badge>
                    {sub !== "UMUM" && <Badge variant="default">{sub}</Badge>}
                    {isTkp ? (
                      userChoice ? (
                        <Badge
                          variant={
                            earnedTkpPoints === 5
                              ? "success"
                              : earnedTkpPoints >= 3
                              ? "warning"
                              : "destructive"
                          }
                        >
                          Pilihan {userChoice}: +{earnedTkpPoints} Poin
                        </Badge>
                      ) : (
                        <Badge variant="warning">
                          <MinusCircle className="h-3.5 w-3.5" />
                          Tidak Dijawab (0 Poin)
                        </Badge>
                      )
                    ) : isCorrect ? (
                      <Badge variant="success">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Benar (+5 Poin)
                      </Badge>
                    ) : userChoice ? (
                      <Badge variant="destructive">
                        <XCircle className="h-3.5 w-3.5" />
                        Salah (Anda pilih {userChoice})
                      </Badge>
                    ) : (
                      <Badge variant="warning">
                        <MinusCircle className="h-3.5 w-3.5" />
                        Tidak Dijawab
                      </Badge>
                    )}
                  </div>
                  {correctOption && (
                    <span className="text-xs font-bold text-emerald-700">
                      {isTkp
                        ? `Poin Tertinggi (5): ${correctOption}`
                        : `Kunci Jawaban: ${correctOption}`}
                    </span>
                  )}
                </div>

                <QuestionTextRenderer
                  text={q.question_text}
                  className="text-sm font-medium leading-relaxed text-slate-900"
                />

                {q.image_url && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={q.image_url}
                    alt={`Gambar soal ${q.order_num}`}
                    className="max-h-56 rounded-lg border border-slate-200 object-contain"
                  />
                )}

                <div className="grid gap-2 sm:grid-cols-2">
                  {options
                    .filter((opt) => opt.text !== null && opt.text !== "")
                    .map((opt) => {
                      const optPoint = isTkp
                        ? Number(
                            optionScores?.[opt.key] ??
                              (opt.key === correctOption ? 5 : 1)
                          )
                        : opt.key === correctOption
                        ? 5
                        : 0;
                      const isKey = isTkp
                        ? optPoint === 5
                        : opt.key === correctOption;
                      const isPicked = opt.key === userChoice;
                      const isWrongPicked = !isTkp && isPicked && !isKey;

                      return (
                        <div
                          key={opt.key}
                          className={`flex items-start justify-between gap-2 rounded-lg border px-3 py-2 text-xs sm:text-sm ${
                            isKey
                              ? "border-emerald-300 bg-emerald-50 font-semibold text-emerald-950"
                              : isWrongPicked
                              ? "border-red-300 bg-red-50 text-red-900"
                              : isPicked
                              ? "border-blue-300 bg-blue-50 text-blue-950"
                              : "border-slate-200 bg-slate-50/50 text-slate-700"
                          }`}
                        >
                          <div>
                            <span className="mr-1.5 font-bold">{opt.key}.</span>
                            {opt.text}
                          </div>
                          {isTkp && (
                            <span className="shrink-0 rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[11px] font-bold text-[#0A2558]">
                              {optPoint} poin
                            </span>
                          )}
                        </div>
                      );
                    })}
                </div>

                <div className="rounded-lg border border-blue-100 bg-blue-50/70 p-3.5 text-xs leading-relaxed text-slate-700 sm:text-sm">
                  <p className="font-bold text-[#0A2558]">Pembahasan:</p>
                  <p className="mt-1 whitespace-pre-line">
                    {explanation || "Tidak ada catatan pembahasan tambahan."}
                  </p>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
