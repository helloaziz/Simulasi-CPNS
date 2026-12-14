"use client";

import * as React from "react";
import {
  AlertTriangle,
  BarChart3,
  Calculator,
  CheckCircle2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  SKD_MAX_SCORES,
  calculateSkdSkbFinalScore,
  calculateTkpDistribution,
  estimateRequiredSkbScore,
  type SkdScoreItem,
} from "@/lib/scoring";
import type { OptionKey, QuestionWithAnswer } from "@/types/database";

interface TkpDistributionProps {
  questions: QuestionWithAnswer[];
  answersMap: Record<string, OptionKey | undefined>;
}

const POINT_META: Array<{
  point: 5 | 4 | 3 | 2 | 1 | 0;
  label: string;
  barClass: string;
  textClass: string;
}> = [
  { point: 5, label: "Poin 5", barClass: "bg-emerald-500", textClass: "text-emerald-700" },
  { point: 4, label: "Poin 4", barClass: "bg-sky-500", textClass: "text-sky-700" },
  { point: 3, label: "Poin 3", barClass: "bg-amber-400", textClass: "text-amber-700" },
  { point: 2, label: "Poin 2", barClass: "bg-orange-400", textClass: "text-orange-700" },
  { point: 1, label: "Poin 1", barClass: "bg-red-400", textClass: "text-red-700" },
  { point: 0, label: "Kosong", barClass: "bg-slate-300", textClass: "text-slate-600" },
];

function toRecordScores(
  raw: Partial<Record<OptionKey, number>> | null | undefined,
  correctOption?: OptionKey
): Record<string, number> | null {
  const out: Record<string, number> = {};
  if (raw) {
    for (const [k, v] of Object.entries(raw)) {
      if (typeof v === "number" && Number.isFinite(v)) {
        out[k] = v;
      }
    }
  }
  if (Object.keys(out).length > 0) return out;
  if (correctOption) {
    for (const key of ["A", "B", "C", "D", "E"] as const) {
      out[key] = key === correctOption ? 5 : 1;
    }
    return out;
  }
  return null;
}

export function SkdTkpDistributionCard({
  questions,
  answersMap,
}: TkpDistributionProps) {
  const dist = React.useMemo(() => {
    const items: SkdScoreItem[] = questions
      .filter((q) => (q.subtest || "TWK") === "TKP")
      .map((q) => ({
        category: "TKP",
        selectedOption: answersMap[q.id] ?? null,
        correctOption: q.question_answers?.correct_option ?? null,
        optionScores: toRecordScores(
          q.question_answers?.option_scores,
          q.question_answers?.correct_option
        ),
      }));
    return calculateTkpDistribution(items);
  }, [questions, answersMap]);

  if (dist.totalQuestions === 0) return null;

  const optimalRate = Math.round((dist.counts[5] / dist.totalQuestions) * 100);

  return (
    <Card className="border-slate-200">
      <CardContent className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-[#1D63EC]" />
            <h2 className="text-sm font-bold text-[#0A2558]">
              Distribusi Poin TKP (1–5)
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Badge variant="navy">
              Rata-rata: {dist.averageScore.toFixed(2)} / 5.00
            </Badge>
            <Badge variant={optimalRate >= 60 ? "success" : "default"}>
              Poin 5: {dist.counts[5]}/{dist.totalQuestions} ({optimalRate}%)
            </Badge>
          </div>
        </div>

        <div className="space-y-2.5">
          {POINT_META.map(({ point, label, barClass, textClass }) => {
            const count = dist.counts[point];
            const pct =
              dist.totalQuestions > 0
                ? Math.round((count / dist.totalQuestions) * 100)
                : 0;
            return (
              <div
                key={point}
                className="grid grid-cols-[64px_1fr_72px] items-center gap-3 text-xs"
              >
                <span className={`font-semibold ${textClass}`}>{label}</span>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full transition-all ${barClass}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <span className="tabular-nums font-mono text-right text-slate-600">
                  {count} ({pct}%)
                </span>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}

interface SkdSkbCalculatorProps {
  skdScore: number;
  skdMax?: number;
}

export function SkdSkbCalculatorCard({
  skdScore,
  skdMax = SKD_MAX_SCORES.TOTAL,
}: SkdSkbCalculatorProps) {
  const [skdWeight, setSkdWeight] = React.useState(40);
  const [skbInput, setSkbInput] = React.useState(75);
  const [targetFinal, setTargetFinal] = React.useState(75);

  const safeSkdMax = skdMax > 0 ? skdMax : SKD_MAX_SCORES.TOTAL;
  const clampedSkd = Math.min(safeSkdMax, Math.max(0, Number(skdScore) || 0));

  const integration = calculateSkdSkbFinalScore({
    skdScore: clampedSkd,
    skbScore: skbInput,
    skdMax: safeSkdMax,
    skbMax: 100,
    skdWeightPercent: skdWeight,
  });

  const required = estimateRequiredSkbScore({
    skdScore: clampedSkd,
    targetFinalScore: targetFinal,
    skdMax: safeSkdMax,
    skbMax: 100,
    skdWeightPercent: skdWeight,
  });

  return (
    <Card className="border-slate-200">
      <CardContent className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Calculator className="h-4 w-4 text-[#1D63EC]" />
            <h2 className="text-sm font-bold text-[#0A2558]">
              Kalkulator Proyeksi Skor SKD + SKB
            </h2>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <span className="font-medium">Bobot SKD / SKB:</span>
            <select
              value={skdWeight}
              onChange={(e) => setSkdWeight(Number(e.target.value))}
              className="rounded-md border border-slate-200 bg-white px-2 py-1 font-mono text-xs font-semibold text-[#0A2558] focus:border-[#1D63EC] focus:outline-none"
            >
              <option value={40}>40% / 60% (Standar)</option>
              <option value={50}>50% / 50%</option>
              <option value={30}>30% / 70%</option>
            </select>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-[#0A2558]">
                Simulasi Nilai Akhir
              </p>
              <span className="tabular-nums font-mono text-xs text-slate-500">
                SKD: {clampedSkd}/{safeSkdMax}
              </span>
            </div>
            <label className="block space-y-1 text-xs text-slate-600">
              <span>Perkiraan Nilai SKB (skala 0–100)</span>
              <input
                type="number"
                min={0}
                max={100}
                step={0.5}
                value={skbInput}
                onChange={(e) =>
                  setSkbInput(
                    Math.min(100, Math.max(0, Number(e.target.value) || 0))
                  )
                }
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-mono text-sm font-semibold text-[#0A2558] focus:border-[#1D63EC] focus:outline-none"
              />
            </label>
            <div className="flex items-baseline justify-between border-t border-slate-200 pt-2.5 text-xs">
              <span className="text-slate-600">
                ({integration.skdContribution} + {integration.skbContribution})
              </span>
              <span className="tabular-nums font-mono text-lg font-extrabold text-[#0A2558]">
                {integration.finalScore.toFixed(2)}
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-[#0A2558]">
                Target Skor SKB Minimal
              </p>
              <span className="tabular-nums font-mono text-xs text-slate-500">
                Kontribusi SKD: {required.skdContribution.toFixed(2)}
              </span>
            </div>
            <label className="block space-y-1 text-xs text-slate-600">
              <span>Target Skor Akhir Integrasi (skala 0–100)</span>
              <input
                type="number"
                min={0}
                max={100}
                step={0.5}
                value={targetFinal}
                onChange={(e) =>
                  setTargetFinal(
                    Math.min(100, Math.max(0, Number(e.target.value) || 0))
                  )
                }
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-mono text-sm font-semibold text-[#0A2558] focus:border-[#1D63EC] focus:outline-none"
              />
            </label>
            <div className="flex items-center justify-between border-t border-slate-200 pt-2.5 text-xs">
              {required.alreadyAchieved ? (
                <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Sudah tercapai dari skor SKD
                </span>
              ) : required.reachable ? (
                <span className="text-slate-600">Nilai SKB minimal:</span>
              ) : (
                <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Di atas batas SKB 100
                </span>
              )}
              <span
                className={`tabular-nums font-mono text-lg font-extrabold ${
                  required.reachable ? "text-[#1D63EC]" : "text-amber-700"
                }`}
              >
                {required.requiredSkbPercent !== null
                  ? required.requiredSkbPercent.toFixed(2)
                  : "—"}
              </span>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
