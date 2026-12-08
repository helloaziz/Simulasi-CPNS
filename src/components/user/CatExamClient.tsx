"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  Flag,
  Lightbulb,
  Loader2,
  Moon,
  Send,
  Sun,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import {
  checkPracticeAnswerAction,
  saveExamDraftAction,
  submitExamAttemptAction,
} from "@/app/dashboard/exam/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type {
  OptionKey,
  Package,
  Question,
  SubtestType,
} from "@/types/database";

interface CatExamClientProps {
  attemptId: string;
  startedAt: string;
  pkg: Package;
  questions: Question[];
  initialAnswers: Record<string, OptionKey>;
}

const DARK_PREF_KEY = "cat_exam_dark_mode";

function formatSeconds(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  if (hrs > 0) {
    return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
  }
  return `${pad(mins)}:${pad(secs)}`;
}

export function CatExamClient({
  attemptId,
  startedAt,
  pkg,
  questions,
  initialAnswers,
}: CatExamClientProps) {
  const router = useRouter();
  const storageKey = `cat_exam_draft_${attemptId}`;

  const [currentIndex, setCurrentIndex] = React.useState(0);
  const [answers, setAnswers] =
    React.useState<Record<string, OptionKey>>(initialAnswers);
  const [doubtfulIds, setDoubtfulIds] = React.useState<string[]>([]);
  const [examDarkMode, setExamDarkMode] = React.useState(false);
  const [revealed, setRevealed] = React.useState<
    Record<
      string,
      {
        subtest: SubtestType;
        correct_option: OptionKey;
        option_scores?: Partial<Record<OptionKey, number>> | null;
        explanation: string;
      }
    >
  >({});
  const [checkingId, setCheckingId] = React.useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [zoomImageUrl, setZoomImageUrl] = React.useState<string | null>(null);
  const [remainingSeconds, setRemainingSeconds] = React.useState<number>(() => {
    if (!pkg.use_timer) return 0;
    const endTime =
      new Date(startedAt).getTime() + pkg.duration_minutes * 60 * 1000;
    return Math.max(0, Math.floor((endTime - Date.now()) / 1000));
  });

  const autoSubmittedRef = React.useRef(false);
  const hydratedRef = React.useRef(false);
  const answersRef = React.useRef(answers);

  React.useEffect(() => {
    answersRef.current = answers;
  }, [answers]);

  // Pulihkan preferensi dark mode khusus ujian
  React.useEffect(() => {
    try {
      if (window.localStorage.getItem(DARK_PREF_KEY) === "true") {
        setExamDarkMode(true);
      }
    } catch {
      // Abaikan jika localStorage tidak tersedia
    }
  }, []);

  // Aktifkan atribut dark mode hanya selama komponen ujian terpasang (unmount = kembali terang)
  React.useEffect(() => {
    const root = document.documentElement;
    if (examDarkMode) {
      root.setAttribute("data-exam-dark", "true");
    } else {
      root.removeAttribute("data-exam-dark");
    }
    return () => {
      root.removeAttribute("data-exam-dark");
    };
  }, [examDarkMode]);

  function toggleExamDarkMode() {
    setExamDarkMode((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(DARK_PREF_KEY, String(next));
      } catch {
        // Abaikan
      }
      return next;
    });
  }

  // Pulihkan draf lokal (jawaban terakhir, tanda ragu-ragu, dan nomor aktif) saat halaman dimuat/di-refresh
  React.useEffect(() => {
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          answers?: Record<string, OptionKey>;
          doubtfulIds?: string[];
          currentIndex?: number;
        };
        if (parsed.answers && typeof parsed.answers === "object") {
          setAnswers((prev) => ({ ...prev, ...parsed.answers }));
        }
        if (Array.isArray(parsed.doubtfulIds)) {
          setDoubtfulIds(parsed.doubtfulIds);
        }
        if (
          typeof parsed.currentIndex === "number" &&
          parsed.currentIndex >= 0 &&
          parsed.currentIndex < questions.length
        ) {
          setCurrentIndex(parsed.currentIndex);
        }
      }
    } catch {
      // Abaikan jika localStorage tidak tersedia
    } finally {
      hydratedRef.current = true;
    }
  }, [storageKey, questions.length]);

  // Simpan instan ke localStorage setiap kali jawaban, ragu-ragu, atau nomor soal berubah
  React.useEffect(() => {
    if (!hydratedRef.current) return;
    try {
      window.localStorage.setItem(
        storageKey,
        JSON.stringify({
          answers,
          doubtfulIds,
          currentIndex,
          updatedAt: Date.now(),
        })
      );
    } catch {
      // Abaikan kuota storage penuh
    }
  }, [storageKey, answers, doubtfulIds, currentIndex]);

  // Sinkronkan jawaban ke database Supabase
  React.useEffect(() => {
    if (!hydratedRef.current) return;
    if (Object.keys(answers).length === 0) return;

    const timer = setTimeout(() => {
      void saveExamDraftAction({ attemptId, answers });
    }, 250);
    return () => clearTimeout(timer);
  }, [attemptId, answers]);

  const handleFinalSubmit = React.useCallback(async () => {
    if (submitting) return;
    setSubmitting(true);
    try {
      const res = await submitExamAttemptAction({
        attemptId,
        answers: answersRef.current,
      });

      if (!res.ok) {
        toast.error(res.error);
        setSubmitting(false);
        return;
      }

      try {
        window.localStorage.removeItem(storageKey);
      } catch {
        // Abaikan
      }

      toast.success("Ujian selesai! Memuat hasil dan pembahasan...");
      router.push(`/dashboard/exam/${res.packageId}/result/${res.attemptId}`);
      router.refresh();
    } catch {
      toast.error("Gagal mengirim jawaban ujian.");
      setSubmitting(false);
    }
  }, [attemptId, router, storageKey, submitting]);

  React.useEffect(() => {
    if (!pkg.use_timer) return;

    const endTime =
      new Date(startedAt).getTime() + pkg.duration_minutes * 60 * 1000;

    const tick = () => {
      const left = Math.max(0, Math.floor((endTime - Date.now()) / 1000));
      setRemainingSeconds(left);
      if (left <= 0 && !autoSubmittedRef.current) {
        autoSubmittedRef.current = true;
        toast.info("Waktu habis! Jawaban Anda otomatis dikumpulkan.");
        void handleFinalSubmit();
      }
    };

    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [pkg.use_timer, pkg.duration_minutes, startedAt, handleFinalSubmit]);

  const currentQuestion = questions[currentIndex];
  const answeredCount = Object.keys(answers).length;
  const unansweredCount = questions.length - answeredCount;

  const subtestStarts = React.useMemo(() => {
    const map: Partial<Record<SubtestType, number>> = {};
    questions.forEach((q, idx) => {
      const sub = (q.subtest || "TWK") as SubtestType;
      if (map[sub] === undefined) {
        map[sub] = idx;
      }
    });
    return map;
  }, [questions]);

  function selectOption(questionId: string, option: OptionKey) {
    setAnswers((prev) => ({ ...prev, [questionId]: option }));
  }

  function toggleDoubtful(questionId: string) {
    setDoubtfulIds((prev) =>
      prev.includes(questionId)
        ? prev.filter((id) => id !== questionId)
        : [...prev, questionId]
    );
  }

  async function handleCheckPractice(questionId: string) {
    setCheckingId(questionId);
    try {
      const res = await checkPracticeAnswerAction({ attemptId, questionId });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setRevealed((prev) => ({
        ...prev,
        [questionId]: {
          subtest: res.subtest,
          correct_option: res.correct_option,
          option_scores: res.option_scores,
          explanation: res.explanation,
        },
      }));
    } catch {
      toast.error("Gagal memuat kunci jawaban.");
    } finally {
      setCheckingId(null);
    }
  }

  if (!currentQuestion) {
    return null;
  }

  const options: Array<{ key: OptionKey; text: string | null }> = [
    { key: "A", text: currentQuestion.option_a },
    { key: "B", text: currentQuestion.option_b },
    { key: "C", text: currentQuestion.option_c },
    { key: "D", text: currentQuestion.option_d },
    { key: "E", text: currentQuestion.option_e },
  ];

  const currentSubtest = (currentQuestion.subtest || "TWK") as SubtestType;
  const selectedOption = answers[currentQuestion.id];
  const practiceReveal = revealed[currentQuestion.id];
  const isDoubtful = doubtfulIds.includes(currentQuestion.id);

  // Palet warna ramah mata (Soft Midnight Slate)
  const cardSurfaceClass = examDarkMode
    ? "border-[#24324D] bg-[#131C31] text-[#E2E8F0] shadow-none"
    : "";

  return (
    <div className="space-y-5">
      {/* Scoped full-viewport dark styling: aktif hanya saat ujian & mode gelap menyala */}
      {examDarkMode && (
        <style>{`
          html[data-exam-dark="true"],
          html[data-exam-dark="true"] body,
          html[data-exam-dark="true"] body > div,
          html[data-exam-dark="true"] .min-h-screen,
          html[data-exam-dark="true"] main {
            background-color: #0B1120 !important;
            color: #E2E8F0 !important;
          }
          html[data-exam-dark="true"] header,
          html[data-exam-dark="true"] nav {
            background-color: #11192C !important;
            border-color: #1E293B !important;
            color: #CBD5E1 !important;
          }
          html[data-exam-dark="true"] header p,
          html[data-exam-dark="true"] header span,
          html[data-exam-dark="true"] header div {
            color: #CBD5E1 !important;
          }
          html[data-exam-dark="true"] header a[class*="bg-"],
          html[data-exam-dark="true"] header button {
            background-color: #19243B !important;
            border-color: #2C3E5E !important;
            color: #E2E8F0 !important;
          }
          html[data-exam-dark="true"] header a[class*="bg-"]:hover,
          html[data-exam-dark="true"] header button:hover {
            background-color: #202E4A !important;
          }
        `}</style>
      )}

      {/* Top Bar */}
      <div
        className={`flex flex-col justify-between gap-3 rounded-xl border p-4 transition-colors sm:flex-row sm:items-center ${
          examDarkMode
            ? "border-[#24324D] bg-[#131C31]"
            : "border-slate-200 bg-white shadow-xs"
        }`}
      >
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1
              className={`text-lg font-extrabold ${
                examDarkMode ? "text-[#F1F5F9]" : "text-[#0A2558]"
              }`}
            >
              {pkg.title}
            </h1>
            <Badge
              variant="secondary"
              className={
                examDarkMode
                  ? "border border-[#2C3E5E] bg-[#19243B] text-[#93C5FD]"
                  : ""
              }
            >
              {pkg.package_type === "latihan"
                ? "Mode Latihan"
                : "Mode Simulasi"}
            </Badge>
          </div>
          <p
            className={`mt-0.5 text-xs ${
              examDarkMode ? "text-[#94A3B8]" : "text-slate-500"
            }`}
          >
            Terjawab {answeredCount} dari {questions.length} soal (tersimpan otomatis)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {pkg.use_timer ? (
            <div
              className={`tabular-nums inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 font-mono text-sm font-bold ${
                remainingSeconds <= 300
                  ? examDarkMode
                    ? "border-red-500/40 bg-red-950/50 text-red-300"
                    : "border-red-200 bg-red-50 text-red-700"
                  : examDarkMode
                  ? "border-[#2C3E5E] bg-[#19243B] text-[#7DD3FC]"
                  : "border-blue-200 bg-blue-50 text-[#0A2558]"
              }`}
            >
              <Clock className="h-4 w-4" />
              <span>{formatSeconds(remainingSeconds)}</span>
            </div>
          ) : (
            <Badge
              variant="secondary"
              className={`py-1.5 px-3 ${
                examDarkMode
                  ? "border border-[#2C3E5E] bg-[#19243B] text-[#CBD5E1]"
                  : ""
              }`}
            >
              Tanpa Batas Waktu
            </Badge>
          )}

          <Button
            type="button"
            variant="navy"
            disabled={submitting}
            onClick={() => setConfirmOpen(true)}
            className={
              examDarkMode
                ? "bg-[#2563EB] text-white hover:bg-[#1D4ED8]"
                : ""
            }
          >
            <Send className="h-4 w-4" />
            Selesai Ujian
          </Button>
        </div>
      </div>

      {/* Main CAT Grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Question Card */}
        <div className="lg:col-span-8 space-y-4">
          <Card className={cardSurfaceClass}>
            <CardContent className="p-5 sm:p-6 space-y-5">
              <div
                className={`flex flex-wrap items-center justify-between gap-2 border-b pb-3 ${
                  examDarkMode ? "border-[#24324D]" : "border-slate-100"
                }`}
              >
                <div className="flex items-center gap-2">
                  <span
                    className={`tabular-nums inline-flex items-center rounded-lg px-3 py-1 text-xs font-bold ${
                      examDarkMode
                        ? "bg-[#1D4ED8] text-white"
                        : "bg-[#0A2558] text-white"
                    }`}
                  >
                    Soal No. {currentIndex + 1} / {questions.length}
                  </span>
                  {currentSubtest !== "UMUM" && (
                    <Badge
                      variant="default"
                      className={`font-bold ${
                        examDarkMode
                          ? "border border-[#38BDF8]/30 bg-[#38BDF8]/15 text-[#7DD3FC]"
                          : ""
                      }`}
                    >
                      {currentSubtest}
                    </Badge>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => toggleDoubtful(currentQuestion.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    isDoubtful
                      ? examDarkMode
                        ? "border-amber-400/50 bg-amber-400/15 text-amber-300"
                        : "border-amber-300 bg-amber-50 text-amber-800"
                      : examDarkMode
                      ? "border-[#2C3E5E] bg-[#19243B] text-[#CBD5E1] hover:bg-[#202E4A]"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <Flag className="h-3.5 w-3.5" />
                  {isDoubtful ? "Ditandai Ragu-ragu" : "Ragu-ragu"}
                </button>
              </div>

              <div
                className={`whitespace-pre-line text-base leading-relaxed font-medium ${
                  examDarkMode ? "text-[#E2E8F0]" : "text-slate-900"
                }`}
              >
                {currentQuestion.question_text}
              </div>

              {currentQuestion.image_url && (
                <div>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={currentQuestion.image_url}
                    alt={`Gambar soal ${currentIndex + 1}`}
                    onClick={() => setZoomImageUrl(currentQuestion.image_url)}
                    className={`max-h-72 cursor-zoom-in rounded-lg border object-contain ${
                      examDarkMode
                        ? "border-[#2C3E5E] bg-slate-100 p-1.5 brightness-95 contrast-105"
                        : "border-slate-200"
                    }`}
                  />
                  <p
                    className={`mt-1 text-[11px] ${
                      examDarkMode ? "text-[#94A3B8]" : "text-slate-400"
                    }`}
                  >
                    Klik gambar untuk memperbesar
                  </p>
                </div>
              )}

              {/* Options */}
              <div className="space-y-2.5 pt-1">
                {options
                  .filter((opt) => opt.text !== null && opt.text !== "")
                  .map((opt) => {
                    const isPicked = selectedOption === opt.key;
                    const isTkpReveal =
                      practiceReveal?.subtest === "TKP" &&
                      Boolean(practiceReveal?.option_scores);
                    const tkpOptPoint = isTkpReveal
                      ? Number(practiceReveal?.option_scores?.[opt.key] ?? 0)
                      : 0;
                    const isCorrectRevealed = isTkpReveal
                      ? tkpOptPoint === 5
                      : practiceReveal?.correct_option === opt.key;
                    const isWrongPicked =
                      Boolean(practiceReveal) &&
                      !isTkpReveal &&
                      isPicked &&
                      !isCorrectRevealed;

                    let optionStyle =
                      "border-slate-200 bg-white text-slate-800 hover:border-slate-300 hover:bg-slate-50";
                    let badgeStyle = "bg-slate-100 text-slate-700";

                    if (examDarkMode) {
                      optionStyle =
                        "border-[#2C3E5E] bg-[#19243B] text-[#E2E8F0] hover:border-[#3E5682] hover:bg-[#202E4A]";
                      badgeStyle = "bg-[#24324D] text-[#CBD5E1]";

                      if (isCorrectRevealed) {
                        optionStyle =
                          "border-emerald-500/50 bg-emerald-950/45 text-emerald-100";
                        badgeStyle = "bg-emerald-600 text-white";
                      } else if (isWrongPicked) {
                        optionStyle =
                          "border-red-500/50 bg-red-950/45 text-red-100";
                        badgeStyle = "bg-red-600 text-white";
                      } else if (isPicked) {
                        optionStyle =
                          "border-[#38BDF8] bg-[#38BDF8]/15 text-[#F8FAFC]";
                        badgeStyle = "bg-[#0284C7] text-white";
                      }
                    } else {
                      if (isCorrectRevealed) {
                        optionStyle =
                          "border-emerald-400 bg-emerald-50 text-emerald-950";
                        badgeStyle = "bg-emerald-600 text-white";
                      } else if (isWrongPicked) {
                        optionStyle = "border-red-400 bg-red-50 text-red-950";
                        badgeStyle = "bg-red-600 text-white";
                      } else if (isPicked) {
                        optionStyle =
                          "border-[#1D63EC] bg-blue-50/80 text-[#0A2558]";
                        badgeStyle = "bg-[#1D63EC] text-white";
                      }
                    }

                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() =>
                          selectOption(currentQuestion.id, opt.key)
                        }
                        className={`flex w-full items-start justify-between gap-3 rounded-xl border p-3.5 text-left text-sm transition-colors cursor-pointer ${optionStyle}`}
                      >
                        <div className="flex items-start gap-3">
                          <span
                            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${badgeStyle}`}
                          >
                            {opt.key}
                          </span>
                          <span className="pt-0.5 leading-relaxed">
                            {opt.text}
                          </span>
                        </div>

                        {isTkpReveal && tkpOptPoint > 0 && (
                          <span
                            className={`shrink-0 rounded-md border px-2 py-0.5 font-mono text-xs font-bold ${
                              examDarkMode
                                ? "border-[#2C3E5E] bg-[#131C31] text-[#7DD3FC]"
                                : "border-slate-200 bg-white text-[#0A2558]"
                            }`}
                          >
                            {tkpOptPoint} poin
                          </span>
                        )}
                      </button>
                    );
                  })}
              </div>

              {/* Latihan Mode: Check Answer Button & Instant Explanation */}
              {pkg.package_type === "latihan" && (
                <div className="pt-2 space-y-3">
                  {selectedOption && !practiceReveal && (
                    <Button
                      type="button"
                      variant="outline"
                      disabled={checkingId === currentQuestion.id}
                      onClick={() => handleCheckPractice(currentQuestion.id)}
                      className={
                        examDarkMode
                          ? "border-[#38BDF8]/40 bg-[#38BDF8]/10 text-[#7DD3FC] hover:bg-[#38BDF8]/20"
                          : "border-blue-200 bg-blue-50/60 text-[#1D63EC] hover:bg-blue-100"
                      }
                    >
                      {checkingId === currentQuestion.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Lightbulb className="h-4 w-4" />
                      )}
                      Lihat Kunci &amp; Pembahasan
                    </Button>
                  )}

                  {practiceReveal && (
                    <div
                      className={`rounded-xl border p-4 space-y-2 ${
                        practiceReveal.subtest === "TKP" ||
                        selectedOption === practiceReveal.correct_option
                          ? examDarkMode
                            ? "border-emerald-500/40 bg-emerald-950/35"
                            : "border-emerald-200 bg-emerald-50"
                          : examDarkMode
                          ? "border-amber-500/40 bg-amber-950/35"
                          : "border-amber-200 bg-amber-50"
                      }`}
                    >
                      <div className="flex items-center gap-2 text-sm font-bold">
                        {practiceReveal.subtest === "TKP" ? (
                          <>
                            <CheckCircle2
                              className={`h-4 w-4 ${
                                examDarkMode
                                  ? "text-emerald-400"
                                  : "text-emerald-600"
                              }`}
                            />
                            <span
                              className={
                                examDarkMode
                                  ? "text-emerald-200"
                                  : "text-emerald-900"
                              }
                            >
                              Pilihan Anda ({selectedOption}):{" "}
                              {selectedOption && practiceReveal.option_scores
                                ? `${
                                    practiceReveal.option_scores[
                                      selectedOption
                                    ] ?? 0
                                  } Poin`
                                : "Bobot TKP"}{" "}
                              (Opsi terbaik: {practiceReveal.correct_option})
                            </span>
                          </>
                        ) : selectedOption === practiceReveal.correct_option ? (
                          <>
                            <CheckCircle2
                              className={`h-4 w-4 ${
                                examDarkMode
                                  ? "text-emerald-400"
                                  : "text-emerald-600"
                              }`}
                            />
                            <span
                              className={
                                examDarkMode
                                  ? "text-emerald-200"
                                  : "text-emerald-900"
                              }
                            >
                              Jawaban Benar! (+5 Poin — Kunci:{" "}
                              {practiceReveal.correct_option})
                            </span>
                          </>
                        ) : (
                          <>
                            <XCircle
                              className={`h-4 w-4 ${
                                examDarkMode ? "text-red-400" : "text-red-600"
                              }`}
                            />
                            <span
                              className={
                                examDarkMode
                                  ? "text-[#F1F5F9]"
                                  : "text-slate-900"
                              }
                            >
                              Kurang Tepat — Kunci Jawaban:{" "}
                              {practiceReveal.correct_option}
                            </span>
                          </>
                        )}
                      </div>
                      {practiceReveal.explanation && (
                        <p
                          className={`whitespace-pre-line text-xs leading-relaxed sm:text-sm ${
                            examDarkMode ? "text-[#CBD5E1]" : "text-slate-700"
                          }`}
                        >
                          {practiceReveal.explanation}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Navigation Footer */}
              <div
                className={`flex items-center justify-between border-t pt-4 ${
                  examDarkMode ? "border-[#24324D]" : "border-slate-100"
                }`}
              >
                <Button
                  type="button"
                  variant="outline"
                  disabled={currentIndex === 0}
                  onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                  className={
                    examDarkMode
                      ? "border-[#2C3E5E] bg-[#19243B] text-[#E2E8F0] hover:bg-[#202E4A] disabled:opacity-40"
                      : ""
                  }
                >
                  <ChevronLeft className="h-4 w-4" />
                  Sebelumnya
                </Button>

                {currentIndex < questions.length - 1 ? (
                  <Button
                    type="button"
                    onClick={() =>
                      setCurrentIndex((i) =>
                        Math.min(questions.length - 1, i + 1)
                      )
                    }
                    className={
                      examDarkMode
                        ? "bg-[#2563EB] text-white hover:bg-[#1D4ED8]"
                        : ""
                    }
                  >
                    Selanjutnya
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="navy"
                    onClick={() => setConfirmOpen(true)}
                    className={
                      examDarkMode
                        ? "bg-[#2563EB] text-white hover:bg-[#1D4ED8]"
                        : ""
                    }
                  >
                    Selesai Ujian
                    <Send className="h-4 w-4" />
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right: Question Number Grid + Exam Dark Mode Toggle */}
        <div className="lg:col-span-4">
          <div className="sticky top-24 space-y-4">
            <Card className={cardSurfaceClass}>
              <CardContent className="p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2
                    className={`text-sm font-bold ${
                      examDarkMode ? "text-[#F1F5F9]" : "text-[#0A2558]"
                    }`}
                  >
                    Navigasi Nomor Soal
                  </h2>
                  <span
                    className={`text-xs ${
                      examDarkMode ? "text-[#94A3B8]" : "text-slate-500"
                    }`}
                  >
                    {questions.length} Soal
                  </span>
                </div>

                {/* Quick Subtest Jump Buttons */}
                {(subtestStarts.TWK !== undefined ||
                  subtestStarts.TIU !== undefined ||
                  subtestStarts.TKP !== undefined) && (
                  <div className="flex flex-wrap gap-1.5">
                    {(["TWK", "TIU", "TKP"] as SubtestType[]).map((sub) => {
                      const startIdx = subtestStarts[sub];
                      if (startIdx === undefined) return null;
                      const active = currentSubtest === sub;
                      return (
                        <button
                          key={sub}
                          type="button"
                          onClick={() => setCurrentIndex(startIdx)}
                          className={`rounded-md px-2.5 py-1 text-xs font-bold transition-colors cursor-pointer ${
                            active
                              ? examDarkMode
                                ? "bg-[#2563EB] text-white"
                                : "bg-[#0A2558] text-white"
                              : examDarkMode
                              ? "border border-[#2C3E5E] bg-[#19243B] text-[#CBD5E1] hover:bg-[#202E4A]"
                              : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                          }`}
                        >
                          {sub} (#{startIdx + 1})
                        </button>
                      );
                    })}
                  </div>
                )}

                <div className="grid grid-cols-5 gap-2 max-h-80 overflow-y-auto pr-0.5">
                  {questions.map((q, idx) => {
                    const isCurrent = idx === currentIndex;
                    const isAnswered = Boolean(answers[q.id]);
                    const isDoubt = doubtfulIds.includes(q.id);

                    let colorClass = examDarkMode
                      ? "border-[#2C3E5E] bg-[#19243B] text-[#CBD5E1] hover:bg-[#202E4A]"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50";

                    if (isDoubt) {
                      colorClass = examDarkMode
                        ? "border-amber-400/50 bg-amber-400/20 text-amber-200"
                        : "border-amber-300 bg-amber-100 text-amber-900";
                    } else if (isAnswered) {
                      colorClass = examDarkMode
                        ? "border-[#38BDF8] bg-[#0284C7] text-white"
                        : "border-[#1D63EC] bg-[#1D63EC] text-white";
                    }

                    const ringClass = isCurrent
                      ? examDarkMode
                        ? "ring-2 ring-[#7DD3FC] ring-offset-1 ring-offset-[#131C31]"
                        : "ring-2 ring-[#0A2558] ring-offset-1"
                      : "";

                    return (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => setCurrentIndex(idx)}
                        className={`tabular-nums font-mono h-10 rounded-lg border text-xs font-bold transition-all cursor-pointer ${colorClass} ${ringClass}`}
                      >
                        {idx + 1}
                      </button>
                    );
                  })}
                </div>

                <div
                  className={`space-y-1.5 border-t pt-3 text-xs ${
                    examDarkMode
                      ? "border-[#24324D] text-[#94A3B8]"
                      : "border-slate-100 text-slate-600"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`h-3.5 w-3.5 rounded ${
                        examDarkMode ? "bg-[#0284C7]" : "bg-[#1D63EC]"
                      }`}
                    />
                    <span>Sudah Dijawab ({answeredCount})</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`h-3.5 w-3.5 rounded border ${
                        examDarkMode
                          ? "border-amber-400/50 bg-amber-400/20"
                          : "border-amber-300 bg-amber-100"
                      }`}
                    />
                    <span>Ragu-ragu ({doubtfulIds.length})</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`h-3.5 w-3.5 rounded border ${
                        examDarkMode
                          ? "border-[#2C3E5E] bg-[#19243B]"
                          : "border-slate-200 bg-white"
                      }`}
                    />
                    <span>Belum Dijawab ({unansweredCount})</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Eye-Comfort Dark Mode Toggle Card (Khusus Layar Ujian) */}
            <Card className={cardSurfaceClass}>
              <CardContent className="p-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                        examDarkMode
                          ? "border-[#38BDF8]/30 bg-[#38BDF8]/15 text-[#7DD3FC]"
                          : "border-slate-200 bg-slate-50 text-[#0A2558]"
                      }`}
                    >
                      {examDarkMode ? (
                        <Moon className="h-4 w-4" />
                      ) : (
                        <Sun className="h-4 w-4" />
                      )}
                    </div>
                    <div>
                      <p
                        className={`text-xs font-bold ${
                          examDarkMode ? "text-[#F1F5F9]" : "text-[#0A2558]"
                        }`}
                      >
                        Mode Gelap Ujian
                      </p>
                      <p
                        className={`text-[11px] leading-snug ${
                          examDarkMode ? "text-[#94A3B8]" : "text-slate-500"
                        }`}
                      >
                        {examDarkMode
                          ? "Aktif · Redam silau untuk baca 100 menit"
                          : "Kurangi lelah mata saat mengerjakan soal"}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={examDarkMode}
                    aria-label="Aktifkan Mode Gelap Ujian"
                    onClick={toggleExamDarkMode}
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
                      examDarkMode
                        ? "border-[#38BDF8] bg-[#0284C7]"
                        : "border-slate-300 bg-slate-200"
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform ${
                        examDarkMode ? "translate-x-6" : "translate-x-1"
                      }`}
                    />
                  </button>
                </div>

                <div
                  className={`mt-2.5 flex items-center gap-1.5 border-t pt-2 text-[10px] ${
                    examDarkMode
                      ? "border-[#24324D] text-[#94A3B8]"
                      : "border-slate-100 text-slate-400"
                  }`}
                >
                  <Eye className="h-3 w-3 shrink-0" />
                  <span>
                    Hanya aktif selama ujian berlangsung (otomatis kembali terang setelah selesai)
                  </span>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      {/* Confirm Submit Dialog */}
      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent
          onClose={() => setConfirmOpen(false)}
          className={
            examDarkMode
              ? "border-[#24324D] bg-[#131C31] text-[#E2E8F0]"
              : ""
          }
        >
          <DialogHeader>
            <DialogTitle
              className={`flex items-center gap-2 ${
                examDarkMode ? "text-[#F1F5F9]" : ""
              }`}
            >
              <AlertTriangle className="h-5 w-5 text-amber-500" />
              Selesaikan Ujian Sekarang?
            </DialogTitle>
            <DialogDescription
              className={examDarkMode ? "text-[#94A3B8]" : ""}
            >
              Anda telah menjawab <strong>{answeredCount}</strong> dari{" "}
              <strong>{questions.length}</strong> soal.
              {unansweredCount > 0 &&
                ` Masih ada ${unansweredCount} soal yang belum dijawab.`}
            </DialogDescription>
          </DialogHeader>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={submitting}
              onClick={() => setConfirmOpen(false)}
              className={
                examDarkMode
                  ? "border-[#2C3E5E] bg-[#19243B] text-[#E2E8F0] hover:bg-[#202E4A]"
                  : ""
              }
            >
              Lanjut Kerjakan
            </Button>
            <Button
              type="button"
              disabled={submitting}
              onClick={handleFinalSubmit}
              className={
                examDarkMode
                  ? "bg-[#2563EB] text-white hover:bg-[#1D4ED8]"
                  : ""
              }
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Ya, Kumpulkan Jawaban
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Image Lightbox */}
      <Dialog
        open={Boolean(zoomImageUrl)}
        onOpenChange={(open) => {
          if (!open) setZoomImageUrl(null);
        }}
      >
        <DialogContent
          onClose={() => setZoomImageUrl(null)}
          className={`max-w-3xl p-4 ${
            examDarkMode ? "border-[#24324D] bg-[#131C31]" : ""
          }`}
        >
          {zoomImageUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={zoomImageUrl}
              alt="Perbesaran gambar soal"
              className={`mx-auto max-h-[80vh] w-full object-contain ${
                examDarkMode
                  ? "rounded-lg bg-slate-100 p-2 brightness-95 contrast-105"
                  : ""
              }`}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
