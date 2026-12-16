"use client";

import * as React from "react";
import { ChevronDown, Target } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { classifyQuestionTopic } from "@/lib/topic-classifier";
import type { OptionKey, QuestionWithAnswer, SubtestType } from "@/types/database";

interface SkdTopicBreakdownCardProps {
  questions: QuestionWithAnswer[];
  answersMap: Record<string, OptionKey | undefined>;
}

interface TopicStat {
  key: string;
  subtest: SubtestType;
  topic: string;
  isAuto: boolean;
  total: number;
  correct: number;
  earnedPoints: number;
  maxPoints: number;
  scorePct: number;
}

export function SkdTopicBreakdownCard({
  questions,
  answersMap,
}: SkdTopicBreakdownCardProps) {
  const [subFilter, setSubFilter] = React.useState<"ALL" | "TWK" | "TIU" | "TKP">("ALL");
  const [isExpanded, setIsExpanded] = React.useState(false);
  const panelId = React.useId();

  const { stats, hasAutoTag } = React.useMemo(() => {
    const map = new Map<string, TopicStat>();
    let anyAuto = false;

    for (const q of questions) {
      const subtest = (q.subtest || "TWK") as SubtestType;
      const cls = classifyQuestionTopic({
        subtest,
        topic: q.topic,
        questionText: q.question_text,
        explanation: q.question_answers?.explanation,
        imageUrl: q.image_url,
      });
      if (cls.isAuto) anyAuto = true;

      const key = `${subtest}::${cls.topic}`;
      const current = map.get(key) ?? {
        key,
        subtest,
        topic: cls.topic,
        isAuto: cls.isAuto,
        total: 0,
        correct: 0,
        earnedPoints: 0,
        maxPoints: 0,
        scorePct: 0,
      };

      current.total += 1;
      current.maxPoints += 5;
      if (!cls.isAuto) current.isAuto = false;

      const userChoice = answersMap[q.id];
      const correctOption = q.question_answers?.correct_option;
      const optionScores = q.question_answers?.option_scores;

      if (subtest === "TKP") {
        const pts = userChoice
          ? Math.max(
              0,
              Math.min(
                5,
                Number(
                  optionScores?.[userChoice] ??
                    (userChoice === correctOption ? 5 : 1)
                ) || 0
              )
            )
          : 0;
        current.earnedPoints += pts;
        if (pts === 5) current.correct += 1;
      } else if (correctOption && userChoice === correctOption) {
        current.correct += 1;
        current.earnedPoints += 5;
      }

      map.set(key, current);
    }

    const list = Array.from(map.values()).map((item) => ({
      ...item,
      scorePct:
        item.maxPoints > 0
          ? Math.round((item.earnedPoints / item.maxPoints) * 100)
          : 0,
    }));

    list.sort((a, b) => {
      if (a.scorePct !== b.scorePct) return a.scorePct - b.scorePct;
      return b.total - a.total;
    });

    return { stats: list, hasAutoTag: anyAuto };
  }, [questions, answersMap]);

  if (stats.length === 0) return null;

  const weakCount = stats.filter((item) => item.scorePct < 60).length;
  const visibleStats =
    subFilter === "ALL"
      ? stats
      : stats.filter((item) => item.subtest === subFilter);

  return (
    <Card className="border-slate-200">
      <CardContent className="p-5">
        <h2>
          <button
            type="button"
            onClick={() => setIsExpanded((prev) => !prev)}
            aria-expanded={isExpanded}
            aria-controls={panelId}
            className="flex w-full items-center justify-between gap-3 text-left cursor-pointer"
          >
            <span className="flex flex-wrap items-center gap-2">
              <Target className="h-4 w-4 shrink-0 text-[#1D63EC]" />
              <span className="text-sm font-bold text-[#0A2558]">
                Diagnosis Sub-Materi (Terlemah ke Terkuat)
              </span>
              <span className="text-[11px] font-medium text-slate-500">
                {stats.length} sub-materi
                {weakCount > 0 ? ` · ${weakCount} perlu fokus` : ""}
              </span>
            </span>

            <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50">
              <ChevronDown
                className={`h-4 w-4 transition-transform duration-200 ${
                  isExpanded ? "rotate-180" : ""
                }`}
              />
            </span>
          </button>
        </h2>

        {isExpanded && (
          <div
            id={panelId}
            className="mt-4 space-y-4 border-t border-slate-200 pt-4"
          >
            <div className="flex flex-wrap gap-1.5">
              {(["ALL", "TWK", "TIU", "TKP"] as const).map((sub) => (
                <button
                  key={sub}
                  type="button"
                  onClick={() => setSubFilter(sub)}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                    subFilter === sub
                      ? "bg-[#1D63EC] text-white"
                      : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {sub === "ALL" ? "Semua" : sub}
                </button>
              ))}
            </div>

            <div className="space-y-3">
              {visibleStats.map((item) => {
                const isWeak = item.scorePct < 60;
                const isStrong = item.scorePct >= 80;
                const barClass = isWeak
                  ? "bg-red-500"
                  : isStrong
                    ? "bg-emerald-500"
                    : "bg-amber-400";
                const badgeVariant = isWeak
                  ? "destructive"
                  : isStrong
                    ? "success"
                    : "default";
                const statusLabel = isWeak
                  ? "Perlu Fokus"
                  : isStrong
                    ? "Kuat"
                    : "Cukup";

                return (
                  <div
                    key={item.key}
                    className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="navy">{item.subtest}</Badge>
                        <span className="text-xs font-bold text-[#0A2558]">
                          {item.topic}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-xs">
                        <span className="tabular-nums font-mono text-slate-600">
                          {item.subtest === "TKP"
                            ? `${item.earnedPoints}/${item.maxPoints} poin (${item.total} soal)`
                            : `${item.correct}/${item.total} benar`}
                        </span>
                        <Badge variant={badgeVariant}>
                          {item.scorePct}% · {statusLabel}
                        </Badge>
                      </div>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200/80">
                      <div
                        className={`h-full rounded-full transition-all ${barClass}`}
                        style={{ width: `${item.scorePct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {hasAutoTag && (
              <p className="text-[11px] text-slate-500">
                Sebagian label sub-materi terdeteksi otomatis dari kata kunci soal.
                Isi kolom <code className="font-mono">topic</code> /{" "}
                <code className="font-mono">topik</code> saat import untuk tag kurasi
                manual.
              </p>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
