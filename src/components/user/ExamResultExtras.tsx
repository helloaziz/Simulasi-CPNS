"use client";

import * as React from "react";
import {
  AlertTriangle,
  Check,
  Clock,
  Copy,
  Download,
  Share2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { ExamAttempt, Package, SubtestType } from "@/types/database";

const SKD_IDEAL_SECONDS_PER_QUESTION = 54.5; // 100 menit / 110 soal

function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) return `${hrs}j ${mins}m ${secs}d`;
  if (mins > 0) return `${mins}m ${secs}d`;
  return `${secs}d`;
}

function fillRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
  ctx.fill();
}

export function ExamTimeAnalysisCard({
  attempt,
  durationMinutes,
  useTimer,
}: {
  attempt: ExamAttempt;
  durationMinutes: number;
  useTimer: boolean;
}) {
  const detail = attempt.score_detail;
  const isSkd = detail?.mode === "skd";

  const fallbackElapsed = React.useMemo(() => {
    if (!attempt.started_at || !attempt.finished_at) return null;
    const diff =
      (new Date(attempt.finished_at).getTime() -
        new Date(attempt.started_at).getTime()) /
      1000;
    return Number.isFinite(diff) && diff >= 0 ? Math.round(diff) : null;
  }, [attempt.started_at, attempt.finished_at]);

  const elapsedSeconds = detail?.elapsed_seconds ?? fallbackElapsed;
  const avgSec = detail?.avg_seconds_per_question;
  const subtestAvg = detail?.subtest_avg_seconds;
  const subtestEntries = (["TWK", "TIU", "TKP"] as SubtestType[]).filter(
    (code) => typeof subtestAvg?.[code] === "number"
  );

  if (
    elapsedSeconds === null &&
    typeof avgSec !== "number" &&
    subtestEntries.length === 0
  ) {
    return null;
  }

  const idealRef = isSkd
    ? SKD_IDEAL_SECONDS_PER_QUESTION
    : useTimer && attempt.total_questions > 0
      ? Number(((durationMinutes * 60) / attempt.total_questions).toFixed(1))
      : null;

  return (
    <Card className="border-slate-200">
      <CardContent className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-[#1D63EC]" />
            <h2 className="text-sm font-bold text-[#0A2558]">
              Analisis Manajemen Waktu
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {elapsedSeconds !== null && (
              <Badge variant="navy">
                Durasi: {formatDuration(elapsedSeconds)}
                {useTimer ? ` / ${durationMinutes}m` : ""}
              </Badge>
            )}
            {typeof avgSec === "number" && (
              <Badge
                variant={
                  idealRef && avgSec <= idealRef ? "success" : "default"
                }
              >
                Rata-rata: {avgSec.toFixed(1)} dtk/soal
                {idealRef ? ` (ideal ≤ ${idealRef} dtk)` : ""}
              </Badge>
            )}
            {detail?.submitted_late && (
              <Badge variant="destructive" className="gap-1">
                <AlertTriangle className="h-3 w-3" />
                Melewati Batas Server
              </Badge>
            )}
          </div>
        </div>

        {subtestEntries.length > 0 && (
          <div className="space-y-2.5">
            {subtestEntries.map((code) => {
              const val = subtestAvg?.[code] ?? 0;
              const maxBar = Math.max(90, idealRef ?? 60, val);
              const pct = Math.min(100, Math.round((val / maxBar) * 100));
              const withinIdeal = idealRef ? val <= idealRef : true;
              return (
                <div
                  key={code}
                  className="grid grid-cols-[52px_1fr_92px] items-center gap-3 text-xs"
                >
                  <span className="font-bold text-[#0A2558]">{code}</span>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full ${
                        withinIdeal ? "bg-emerald-500" : "bg-amber-400"
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="tabular-nums font-mono text-right text-slate-600">
                    {val.toFixed(1)} dtk/soal
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {subtestEntries.length === 0 && (
          <p className="text-xs text-slate-500">
            Rincian waktu per soal &amp; subtes tercatat otomatis untuk sesi
            ujian yang dikerjakan mulai pembaruan ini.
          </p>
        )}
      </CardContent>
    </Card>
  );
}

export function ShareableResultCard({
  pkg,
  attempt,
}: {
  pkg: Package;
  attempt: ExamAttempt;
}) {
  const [copied, setCopied] = React.useState(false);
  const [downloaded, setDownloaded] = React.useState(false);

  const detail = attempt.score_detail;
  const isSkd = detail?.mode === "skd";
  const passed = isSkd
    ? Boolean(detail?.passed_all)
    : Number(attempt.score) >= pkg.passing_grade;
  const maxScore = isSkd ? (detail?.max_score ?? 550) : 100;

  function buildSummaryText() {
    const lines = [
      `Hasil Simulasi CPNS — ${pkg.title}`,
      `Skor Total: ${Number(attempt.score)} / ${maxScore}`,
    ];
    if (isSkd) {
      if (detail?.twk) {
        lines.push(`TWK: ${detail.twk.score}/${detail.twk.max} (PG ${detail.twk.passing_grade})`);
      }
      if (detail?.tiu) {
        lines.push(`TIU: ${detail.tiu.score}/${detail.tiu.max} (PG ${detail.tiu.passing_grade})`);
      }
      if (detail?.tkp) {
        lines.push(`TKP: ${detail.tkp.score}/${detail.tkp.max} (PG ${detail.tkp.passing_grade})`);
      }
    }
    if (typeof detail?.elapsed_seconds === "number") {
      lines.push(`Durasi: ${formatDuration(detail.elapsed_seconds)}`);
    }
    lines.push(
      `Status: ${passed ? (isSkd ? "Memenuhi Passing Grade" : "Lulus Target") : "Belum Memenuhi Target"}`
    );
    lines.push("Latihan di https://cpns.hiaziz.com");
    return lines.join("\n");
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(buildSummaryText());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  function handleDownloadPng() {
    const canvas = document.createElement("canvas");
    canvas.width = 1200;
    canvas.height = 630;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Background
    ctx.fillStyle = "#0B1120";
    ctx.fillRect(0, 0, 1200, 630);

    // Outer card
    ctx.fillStyle = "#131C31";
    fillRoundRect(ctx, 48, 48, 1104, 534, 28);

    // Accent strip
    ctx.fillStyle = "#1D63EC";
    fillRoundRect(ctx, 48, 48, 1104, 12, 6);

    // Brand label
    ctx.fillStyle = "#7DD3FC";
    ctx.font = "bold 22px system-ui, -apple-system, sans-serif";
    ctx.fillText("SIMULASI CPNS — CPNS.HIAZIZ.COM", 96, 122);

    // Package title
    const safeTitle =
      pkg.title.length > 46 ? `${pkg.title.slice(0, 45)}…` : pkg.title;
    ctx.fillStyle = "#F8FAFC";
    ctx.font = "bold 40px system-ui, -apple-system, sans-serif";
    ctx.fillText(safeTitle, 96, 180);

    // Main score
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "bold 116px ui-monospace, SFMono-Regular, monospace";
    const scoreStr = String(Number(attempt.score));
    ctx.fillText(scoreStr, 96, 330);
    const scoreWidth = ctx.measureText(scoreStr).width;
    ctx.fillStyle = "#94A3B8";
    ctx.font = "bold 36px ui-monospace, SFMono-Regular, monospace";
    ctx.fillText(`/ ${maxScore}`, 114 + scoreWidth, 330);

    // Status pill
    const statusText = passed
      ? isSkd
        ? "MEMENUHI PASSING GRADE"
        : "LULUS TARGET"
      : isSkd
        ? "BELUM MEMENUHI PG"
        : "PERLU LATIHAN LAGI";
    ctx.fillStyle = passed ? "rgba(16, 185, 129, 0.2)" : "rgba(245, 158, 11, 0.2)";
    fillRoundRect(ctx, 730, 250, 370, 62, 16);
    ctx.fillStyle = passed ? "#6EE7B7" : "#FCD34D";
    ctx.font = "bold 22px system-ui, -apple-system, sans-serif";
    ctx.fillText(statusText, 760, 290);

    // Subtest cards
    if (isSkd) {
      const items = [
        { code: "TWK", data: detail?.twk },
        { code: "TIU", data: detail?.tiu },
        { code: "TKP", data: detail?.tkp },
      ].filter((item) => item.data);

      items.forEach((item, idx) => {
        const s = item.data!;
        const x = 96 + idx * 340;
        ctx.fillStyle = "#19243B";
        fillRoundRect(ctx, x, 392, 316, 130, 18);

        ctx.fillStyle = "#7DD3FC";
        ctx.font = "bold 24px ui-monospace, SFMono-Regular, monospace";
        ctx.fillText(item.code, x + 28, 438);

        ctx.fillStyle = s.passed ? "#6EE7B7" : "#FCA5A5";
        ctx.font = "bold 18px system-ui, -apple-system, sans-serif";
        ctx.fillText(s.passed ? "LULUS PG" : "DI BAWAH PG", x + 170, 436);

        ctx.fillStyle = "#F8FAFC";
        ctx.font = "bold 46px ui-monospace, SFMono-Regular, monospace";
        ctx.fillText(`${s.score}`, x + 28, 496);

        ctx.fillStyle = "#94A3B8";
        ctx.font = "22px ui-monospace, SFMono-Regular, monospace";
        ctx.fillText(`/ ${s.max} (PG ${s.passing_grade})`, x + 130, 494);
      });
    } else {
      ctx.fillStyle = "#94A3B8";
      ctx.font = "26px system-ui, -apple-system, sans-serif";
      ctx.fillText(
        `Benar: ${attempt.correct_count} dari ${attempt.total_questions} soal`,
        96,
        445
      );
    }

    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `skor-cpns-${attempt.id.slice(0, 8)}.png`;
      a.click();
      URL.revokeObjectURL(url);
      setDownloaded(true);
      setTimeout(() => setDownloaded(false), 2000);
    }, "image/png");
  }

  return (
    <Card className="border-slate-200">
      <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex items-center gap-2 text-xs text-slate-600">
          <Share2 className="h-4 w-4 text-[#1D63EC]" />
          <span>Bagikan progres hasil simulasi kamu dalam teks atau gambar.</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={handleCopy}>
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                Tersalin
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Salin Ringkasan
              </>
            )}
          </Button>
          <Button type="button" size="sm" onClick={handleDownloadPng}>
            {downloaded ? (
              <>
                <Check className="h-3.5 w-3.5" />
                PNG Diunduh
              </>
            ) : (
              <>
                <Download className="h-3.5 w-3.5" />
                Unduh Kartu Skor (PNG)
              </>
            )}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
