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
import { useAppTheme } from "@/components/ThemeProvider";
import { QuestionTextRenderer } from "@/components/QuestionTextRenderer";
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

type PressedControl = OptionKey | "R" | "PREV" | "NEXT" | null;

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
  const { isDark: appIsDark, setExamActive } = useAppTheme();
  const storageKey = `cat_exam_draft_${attemptId}`;

  const [currentIndex, setCurrentIndex] = React.useState(0);
  const [answers, setAnswers] =
    React.useState<Record<string, OptionKey>>(initialAnswers);
  const [doubtfulIds, setDoubtfulIds] = React.useState<string[]>([]);
  const [examDarkMode, setExamDarkMode] = React.useState<boolean>(true);
  const [pressedControl, setPressedControl] =
    React.useState<PressedControl>(null);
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

  const timeStorageKey = `cat_exam_times_${attemptId}`;
  const [navFilter, setNavFilter] = React.useState<
    "all" | "unanswered" | "doubtful"
  >("all");

  const autoSubmittedRef = React.useRef(false);
  const hydratedRef = React.useRef(false);
  const answersRef = React.useRef(answers);
  const questionTimesMsRef = React.useRef<Record<string, number>>({});
  const activeQuestionRef = React.useRef<{
    id: string;
    enteredAt: number;
  } | null>(null);
  const pressTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(
    null
  );

  const triggerKeyPress = React.useCallback(
    (control: Exclude<PressedControl, null>) => {
      setPressedControl(control);
      if (pressTimerRef.current) {
        clearTimeout(pressTimerRef.current);
      }
      pressTimerRef.current = setTimeout(() => {
        setPressedControl(null);
      }, 110);
    },
    []
  );

  React.useEffect(() => {
    return () => {
      if (pressTimerRef.current) {
        clearTimeout(pressTimerRef.current);
      }
    };
  }, []);

  React.useEffect(() => {
    answersRef.current = answers;
  }, [answers]);

  React.useEffect(() => {
    try {
      const raw = window.localStorage.getItem(timeStorageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, number>;
        if (parsed && typeof parsed === "object") {
          questionTimesMsRef.current = parsed;
        }
      }
    } catch {
      // Abaikan jika localStorage tidak tersedia
    }
  }, [timeStorageKey]);

  const flushActiveQuestionTime = React.useCallback(() => {
    const active = activeQuestionRef.current;
    if (!active) return;
    const elapsed = Math.max(0, Date.now() - active.enteredAt);
    activeQuestionRef.current = null;
    if (elapsed <= 0) return;
    const prev = questionTimesMsRef.current[active.id] ?? 0;
    questionTimesMsRef.current[active.id] = Math.min(7200_000, prev + elapsed);
    try {
      window.localStorage.setItem(
        timeStorageKey,
        JSON.stringify(questionTimesMsRef.current)
      );
    } catch {
      // Abaikan
    }
  }, [timeStorageKey]);

  // Sembunyikan tombol switch navbar selama ujian aktif & kembalikan otomatis saat selesai/keluar
  React.useEffect(() => {
    setExamActive(true);
    try {
      const savedExam = window.localStorage.getItem(DARK_PREF_KEY);
      if (savedExam === "false") {
        setExamDarkMode(false);
      } else if (savedExam === "true") {
        setExamDarkMode(true);
      } else {
        setExamDarkMode(appIsDark);
      }
    } catch {
      setExamDarkMode(appIsDark);
    }

    return () => {
      setExamActive(false);
    };
  }, [appIsDark, setExamActive]);

  // Sinkronkan tema layar selama ujian dengan kartu Mode Gelap Ujian
  React.useEffect(() => {
    document.documentElement.setAttribute(
      "data-theme",
      examDarkMode ? "dark" : "light"
    );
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
      flushActiveQuestionTime();
      const questionTimesSec: Record<string, number> = {};
      for (const [qId, ms] of Object.entries(questionTimesMsRef.current)) {
        const secs = Math.round(ms / 1000);
        if (secs > 0) questionTimesSec[qId] = secs;
      }

      const res = await submitExamAttemptAction({
        attemptId,
        answers: answersRef.current,
        questionTimesSec,
      });

      if (!res.ok) {
        toast.error(res.error);
        setSubmitting(false);
        return;
      }

      try {
        window.localStorage.removeItem(storageKey);
        window.localStorage.removeItem(timeStorageKey);
      } catch {
        // Abaikan
      }

      setExamActive(false);
      toast.success("Ujian selesai! Memuat hasil dan pembahasan...");
      router.push(`/dashboard/exam/${res.packageId}/result/${res.attemptId}`);
      router.refresh();
    } catch {
      toast.error("Gagal mengirim jawaban ujian.");
      setSubmitting(false);
    }
  }, [
    attemptId,
    flushActiveQuestionTime,
    router,
    setExamActive,
    storageKey,
    submitting,
    timeStorageKey,
  ]);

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

  const currentQuestionId = currentQuestion?.id ?? null;

  // Catat durasi aktif pada tiap soal (aman saat pindah tab)
  React.useEffect(() => {
    if (!currentQuestionId) return;
    activeQuestionRef.current = {
      id: currentQuestionId,
      enteredAt: Date.now(),
    };
    return () => {
      flushActiveQuestionTime();
    };
  }, [currentQuestionId, flushActiveQuestionTime]);

  React.useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        flushActiveQuestionTime();
      } else if (document.visibilityState === "visible" && currentQuestionId) {
        activeQuestionRef.current = {
          id: currentQuestionId,
          enteredAt: Date.now(),
        };
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [currentQuestionId, flushActiveQuestionTime]);

  // Shortcut keyboard: A-E jawab, Panah kiri/kanan pindah soal, R ragu-ragu
  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (confirmOpen || submitting || zoomImageUrl || !currentQuestion) return;
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }

      const upper = e.key.toUpperCase();
      if (
        upper === "A" ||
        upper === "B" ||
        upper === "C" ||
        upper === "D" ||
        upper === "E"
      ) {
        const key: OptionKey = upper;
        const optMap: Record<OptionKey, string | null> = {
          A: currentQuestion.option_a,
          B: currentQuestion.option_b,
          C: currentQuestion.option_c,
          D: currentQuestion.option_d,
          E: currentQuestion.option_e,
        };
        if (optMap[key] !== null && optMap[key] !== "") {
          triggerKeyPress(key);
          setAnswers((prev) => ({ ...prev, [currentQuestion.id]: key }));
        }
        return;
      }

      if (upper === "R") {
        triggerKeyPress("R");
        setDoubtfulIds((prev) =>
          prev.includes(currentQuestion.id)
            ? prev.filter((id) => id !== currentQuestion.id)
            : [...prev, currentQuestion.id]
        );
        return;
      }

      if (e.key === "ArrowRight") {
        e.preventDefault();
        if (currentIndex < questions.length - 1) {
          triggerKeyPress("NEXT");
          setCurrentIndex((prev) => Math.min(questions.length - 1, prev + 1));
        }
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        if (currentIndex > 0) {
          triggerKeyPress("PREV");
          setCurrentIndex((prev) => Math.max(0, prev - 1));
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    confirmOpen,
    submitting,
    zoomImageUrl,
    currentQuestion,
    currentIndex,
    questions.length,
    triggerKeyPress,
  ]);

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

  return (
    <div className="space-y-5">
      {/* Top Bar */}
      <div className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-lg font-extrabold text-[#0A2558]">
              {pkg.title}
            </h1>
            <Badge variant="secondary">
              {pkg.package_type === "latihan"
                ? "Mode Latihan"
                : "Mode Simulasi"}
            </Badge>
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            Terjawab {answeredCount} dari {questions.length} soal (tersimpan otomatis)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {pkg.use_timer ? (
            <div
              className={`tabular-nums inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 font-mono text-sm font-bold ${
                remainingSeconds <= 300
                  ? "border-red-200 bg-red-50 text-red-700"
                  : "border-blue-200 bg-blue-50 text-[#0A2558]"
              }`}
            >
              <Clock className="h-4 w-4" />
              <span>{formatSeconds(remainingSeconds)}</span>
            </div>
          ) : (
            <Badge variant="secondary" className="py-1.5 px-3">
              Tanpa Batas Waktu
            </Badge>
          )}

          <Button
            type="button"
            variant="navy"
            disabled={submitting}
            onClick={() => setConfirmOpen(true)}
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
          <Card>
            <CardContent className="p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <span className="tabular-nums inline-flex items-center rounded-lg bg-[#0A2558] px-3 py-1 text-xs font-bold text-white">
                    Soal No. {currentIndex + 1} / {questions.length}
                  </span>
                  {currentSubtest !== "UMUM" && (
                    <Badge variant="default" className="font-bold">
                      {currentSubtest}
                    </Badge>
                  )}
                </div>

                <button
                  type="button"
                  data-pressed={pressedControl === "R"}
                  onClick={() => toggleDoubtful(currentQuestion.id)}
                  className={`btn-tactile inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D63EC] focus-visible:ring-offset-1 cursor-pointer ${
                    isDoubtful
                      ? "border-amber-300 bg-amber-50 text-amber-800"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <Flag className="h-3.5 w-3.5" />
                  {isDoubtful ? "Ditandai Ragu-ragu" : "Ragu-ragu"}
                </button>
              </div>

              <QuestionTextRenderer
                text={currentQuestion.question_text}
                className="text-base leading-relaxed font-medium text-slate-900"
              />

              {currentQuestion.image_url && (
                <div>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={currentQuestion.image_url}
                    alt={`Gambar soal ${currentIndex + 1}`}
                    onClick={() => setZoomImageUrl(currentQuestion.image_url)}
                    className="max-h-72 cursor-zoom-in rounded-lg border border-slate-200 object-contain"
                  />
                  <p className="mt-1 text-[11px] text-slate-400">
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

                    return (
                      <button
                        key={opt.key}
                        type="button"
                        data-pressed={pressedControl === opt.key}
                        onClick={() =>
                          selectOption(currentQuestion.id, opt.key)
                        }
                        className={`option-tactile group flex w-full items-start justify-between gap-3 rounded-xl border p-3.5 text-left text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D63EC] focus-visible:ring-offset-1 cursor-pointer ${
                          isCorrectRevealed
                            ? "border-emerald-400 bg-emerald-50 text-emerald-950 shadow-[inset_0_-1.5px_0_0_rgba(16,185,129,0.25)] active:shadow-none"
                            : isWrongPicked
                            ? "border-red-400 bg-red-50 text-red-950 shadow-[inset_0_-1.5px_0_0_rgba(239,68,68,0.25)] active:shadow-none"
                            : isPicked
                            ? "border-[#1D63EC] bg-blue-50/80 text-[#0A2558] shadow-[inset_0_-1.5px_0_0_rgba(29,99,236,0.22)] active:shadow-none"
                            : "border-slate-200 bg-white text-slate-800 shadow-[inset_0_-1.5px_0_0_rgba(15,23,42,0.06)] hover:border-slate-300 hover:bg-slate-50 active:shadow-none"
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <span
                            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold transition-transform duration-150 group-active:scale-95 ${
                              isCorrectRevealed
                                ? "scale-105 bg-emerald-600 text-white shadow-xs"
                                : isWrongPicked
                                ? "scale-105 bg-red-600 text-white shadow-xs"
                                : isPicked
                                ? "scale-105 bg-[#1D63EC] text-white shadow-xs"
                                : "bg-slate-100 text-slate-700"
                            }`}
                          >
                            {opt.key}
                          </span>
                          <span className="pt-0.5 leading-relaxed">
                            {opt.text}
                          </span>
                        </div>

                        {isTkpReveal && tkpOptPoint > 0 && (
                          <span className="shrink-0 rounded-md border border-slate-200 bg-white px-2 py-0.5 font-mono text-xs font-bold text-[#0A2558]">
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
                      className="border-blue-200 bg-blue-50/60 text-[#1D63EC] hover:bg-blue-100"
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
                          ? "border-emerald-200 bg-emerald-50"
                          : "border-amber-200 bg-amber-50"
                      }`}
                    >
                      <div className="flex items-center gap-2 text-sm font-bold">
                        {practiceReveal.subtest === "TKP" ? (
                          <>
                            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                            <span className="text-emerald-900">
                              Pilihan Anda ({selectedOption}):{" "}
                              {selectedOption && practiceReveal.option_scores
                                ? `${practiceReveal.option_scores[selectedOption] ?? 0} Poin`
                                : "Bobot TKP"}{" "}
                              (Opsi terbaik: {practiceReveal.correct_option})
                            </span>
                          </>
                        ) : selectedOption === practiceReveal.correct_option ? (
                          <>
                            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                            <span className="text-emerald-900">
                              Jawaban Benar! (+5 Poin — Kunci:{" "}
                              {practiceReveal.correct_option})
                            </span>
                          </>
                        ) : (
                          <>
                            <XCircle className="h-4 w-4 text-red-600" />
                            <span className="text-slate-900">
                              Kurang Tepat — Kunci Jawaban:{" "}
                              {practiceReveal.correct_option}
                            </span>
                          </>
                        )}
                      </div>
                      {practiceReveal.explanation && (
                        <p className="whitespace-pre-line text-xs leading-relaxed text-slate-700 sm:text-sm">
                          {practiceReveal.explanation}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Navigation Footer */}
              <div className="flex items-center justify-between border-t border-slate-100 pt-4">
                <Button
                  type="button"
                  variant="outline"
                  data-pressed={pressedControl === "PREV"}
                  disabled={currentIndex === 0}
                  onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                  className="data-[pressed=true]:duration-[35ms] data-[pressed=true]:translate-y-[1.5px] data-[pressed=true]:scale-[0.985] data-[pressed=true]:shadow-none"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Sebelumnya
                </Button>

                {currentIndex < questions.length - 1 ? (
                  <Button
                    type="button"
                    data-pressed={pressedControl === "NEXT"}
                    onClick={() =>
                      setCurrentIndex((i) =>
                        Math.min(questions.length - 1, i + 1)
                      )
                    }
                    className="data-[pressed=true]:duration-[35ms] data-[pressed=true]:translate-y-[1.5px] data-[pressed=true]:scale-[0.985] data-[pressed=true]:shadow-none"
                  >
                    Selanjutnya
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="navy"
                    onClick={() => setConfirmOpen(true)}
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
            <Card>
              <CardContent className="p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-[#0A2558]">
                    Navigasi Nomor Soal
                  </h2>
                  <span className="text-xs text-slate-500">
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
                          className={`tile-tactile rounded-md px-2.5 py-1 text-xs font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D63EC] cursor-pointer ${
                            active
                              ? "bg-[#0A2558] text-white"
                              : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                          }`}
                        >
                          {sub} (#{startIdx + 1})
                        </button>
                      );
                    })}
                  </div>
                )}

                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { key: "all", label: `Semua (${questions.length})` },
                      { key: "unanswered", label: `Kosong (${unansweredCount})` },
                      { key: "doubtful", label: `Ragu (${doubtfulIds.length})` },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setNavFilter(item.key)}
                      className={`tile-tactile rounded-md px-2 py-1 text-[11px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D63EC] cursor-pointer ${
                        navFilter === item.key
                          ? "bg-[#1D63EC] text-white"
                          : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-5 gap-2 max-h-80 overflow-y-auto pr-0.5">
                  {questions.map((q, idx) => {
                    const isCurrent = idx === currentIndex;
                    const isAnswered = Boolean(answers[q.id]);
                    const isDoubt = doubtfulIds.includes(q.id);
                    if (navFilter === "unanswered" && isAnswered) return null;
                    if (navFilter === "doubtful" && !isDoubt) return null;

                    let colorClass =
                      "border-slate-200 bg-white text-slate-700 shadow-[inset_0_-1.5px_0_0_rgba(15,23,42,0.06)] hover:bg-slate-50 active:shadow-none";
                    if (isDoubt) {
                      colorClass =
                        "border-amber-300 bg-amber-100 text-amber-900 shadow-[inset_0_-1.5px_0_0_rgba(180,83,9,0.18)] active:shadow-none";
                    } else if (isAnswered) {
                      colorClass =
                        "border-[#1D63EC] bg-[#1D63EC] text-white shadow-[inset_0_-1.5px_0_0_rgba(0,0,0,0.2)] active:shadow-none";
                    }

                    return (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => setCurrentIndex(idx)}
                        className={`tile-tactile tabular-nums font-mono h-10 rounded-lg border text-xs font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D63EC] cursor-pointer ${colorClass} ${
                          isCurrent ? "ring-2 ring-[#0A2558] ring-offset-1" : ""
                        }`}
                      >
                        {idx + 1}
                      </button>
                    );
                  })}
                  {((navFilter === "unanswered" && unansweredCount === 0) ||
                    (navFilter === "doubtful" && doubtfulIds.length === 0)) && (
                    <p className="col-span-5 py-4 text-center text-[11px] text-slate-400">
                      {navFilter === "doubtful"
                        ? "Belum ada soal ditandai ragu-ragu."
                        : "Semua soal sudah dijawab."}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5 border-t border-slate-100 pt-3 text-xs text-slate-600">
                  <div className="flex items-center gap-2">
                    <span className="h-3.5 w-3.5 rounded bg-[#1D63EC]" />
                    <span>Sudah Dijawab ({answeredCount})</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="h-3.5 w-3.5 rounded border border-amber-300 bg-amber-100" />
                    <span>Ragu-ragu ({doubtfulIds.length})</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="h-3.5 w-3.5 rounded border border-slate-200 bg-white" />
                    <span>Belum Dijawab ({unansweredCount})</span>
                  </div>
                  <div className="mt-2 border-t border-slate-100 pt-2 text-[11px] text-slate-500">
                    Pintasan: <kbd className="rounded border border-slate-200 bg-slate-50 px-1 font-mono text-[10px]">A–E</kbd> jawab · <kbd className="rounded border border-slate-200 bg-slate-50 px-1 font-mono text-[10px]">←/→</kbd> pindah · <kbd className="rounded border border-slate-200 bg-slate-50 px-1 font-mono text-[10px]">R</kbd> ragu
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Eye-Comfort Dark Mode Toggle Card (Khusus Layar Ujian) */}
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-[#0A2558]">
                      {examDarkMode ? (
                        <Moon className="h-4 w-4 text-[#7DD3FC]" />
                      ) : (
                        <Sun className="h-4 w-4 text-amber-500" />
                      )}
                    </div>
                    <div>
                      <p className="text-xs font-bold text-[#0A2558]">
                        Mode Gelap Ujian
                      </p>
                      <p className="text-[11px] leading-snug text-slate-500">
                        {examDarkMode
                          ? "Aktif · Redam silau untuk baca 100 menit"
                          : "Mode terang aktif selama sesi ujian ini"}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={examDarkMode}
                    aria-label="Ubah Mode Gelap Ujian"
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

                <div className="mt-2.5 flex items-center gap-1.5 border-t border-slate-100 pt-2 text-[10px] text-slate-400">
                  <Eye className="h-3 w-3 shrink-0" />
                  <span>
                    Kontrol tema khusus ujian (tombol navbar kembali muncul setelah selesai)
                  </span>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      {/* Confirm Submit Dialog */}
      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent onClose={() => setConfirmOpen(false)}>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-500" />
              Selesaikan Ujian Sekarang?
            </DialogTitle>
            <DialogDescription>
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
            >
              Lanjut Kerjakan
            </Button>
            <Button
              type="button"
              disabled={submitting}
              onClick={handleFinalSubmit}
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
          className="max-w-3xl p-4"
        >
          {zoomImageUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={zoomImageUrl}
              alt="Perbesaran gambar soal"
              className="mx-auto max-h-[80vh] w-full object-contain"
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
