"use client";

import * as React from "react";
import { CheckCircle2, Clock, Flag, Sparkles } from "lucide-react";

const SAMPLE_QUESTIONS = [
  {
    no: 1,
    tag: "TWK",
    hint: "Skor Benar: +5 Poin",
    text: "Pancasila sebagai dasar negara tercantum secara resmi dan sah dalam Pembukaan UUD 1945 alinea ke...",
    options: ["A. Pertama", "B. Kedua", "C. Ketiga", "D. Keempat"],
    defaultSelected: 3,
  },
  {
    no: 2,
    tag: "TIU",
    hint: "Skor Benar: +5 Poin",
    text: "Jika semua ASN wajib mematuhi kode etik, dan Raka adalah seorang ASN, maka simpulan yang tepat adalah...",
    options: [
      "A. Raka wajib mematuhi kode etik",
      "B. Sebagian ASN adalah Raka",
      "C. Kode etik dibuat khusus untuk Raka",
      "D. Tidak dapat disimpulkan",
    ],
    defaultSelected: 0,
  },
  {
    no: 3,
    tag: "TKP",
    hint: "Bobot Jawaban: 1–5 Poin",
    text: "Saat antrean pelayanan publik membludak menjelang jam istirahat, sikap yang paling tepat sebagai petugas loket adalah...",
    options: [
      "A. Menutup loket tepat waktu sesuai jadwal",
      "B. Menyelesaikan warga yang sudah antre sebelum istirahat",
      "C. Meminta warga kembali pada hari berikutnya",
      "D. Melayani seadanya agar antrean cepat habis",
    ],
    defaultSelected: 1,
  },
];

export function CatPreviewMockup() {
  const [activeQ, setActiveQ] = React.useState(0);
  const [picked, setPicked] = React.useState<Record<number, number>>({
    0: 3,
    1: 0,
    2: 1,
  });

  const current = SAMPLE_QUESTIONS[activeQ];
  const selectedIdx = picked[activeQ] ?? current.defaultSelected;
  const gridItems = Array.from({ length: 20 }, (_, i) => i + 1);

  return (
    <div className="relative mx-auto w-full max-w-xl">
      {/* Ambient Color Glow di belakang kaca agar refraksi Liquid Glass terlihat */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-4 -z-10 rounded-[36px] bg-gradient-to-tr from-blue-200/55 via-sky-100/45 to-indigo-200/55 blur-2xl"
      />

      {/* Outer Liquid Glass Window Shell */}
      <div className="liquid-glass rounded-[28px] p-2.5 sm:p-3.5">
        {/* Window Top Bar */}
        <div className="mb-2.5 flex items-center justify-between px-2 pt-0.5">
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-400/80" />
            <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
            <span className="ml-2 text-[11px] font-semibold text-[#6E6E73]">
              Simulasi CAT &bull; Pratinjau Interaktif
            </span>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-white/80 px-2.5 py-0.5 text-[10px] font-semibold text-[#1D63EC]">
            <Sparkles className="h-3 w-3" />
            Klik nomor 1–3
          </span>
        </div>

        {/* Inner Crisp Exam Surface */}
        <div className="space-y-4 rounded-2xl border border-slate-200/70 bg-white/95 p-4 sm:p-5 shadow-[0_8px_24px_rgba(15,23,42,0.04)]">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <span className="tabular-nums rounded-full bg-blue-50 px-3 py-1 text-[11px] font-bold text-[#1D63EC]">
                Soal No. {current.no} &bull; {current.tag}
              </span>
              <span className="hidden sm:inline-flex items-center gap-1 rounded-full border border-amber-200/80 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800">
                <Flag className="h-3 w-3" />
                Ragu-ragu
              </span>
            </div>
            <div className="tabular-nums inline-flex items-center gap-1.5 rounded-full bg-[#F5F5F7] px-3 py-1 font-mono text-xs font-bold text-[#1D1D1F]">
              <Clock className="h-3.5 w-3.5 text-[#1D63EC]" />
              <span>01:38:45</span>
            </div>
          </div>

          <p className="text-sm font-medium leading-relaxed text-[#1D1D1F]">
            {current.text}
          </p>

          <div className="grid gap-2 sm:grid-cols-2">
            {current.options.map((opt, idx) => {
              const isActive = selectedIdx === idx;
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() =>
                    setPicked((prev) => ({ ...prev, [activeQ]: idx }))
                  }
                  className={`rounded-xl border px-3.5 py-2.5 text-left text-xs transition-all cursor-pointer ${
                    isActive
                      ? "border-[#1D63EC] bg-blue-50/90 font-semibold text-[#0A2558] shadow-[0_2px_8px_rgba(29,99,236,0.1)]"
                      : "border-slate-200/80 bg-[#F5F5F7]/70 font-medium text-[#6E6E73] hover:bg-[#F5F5F7] hover:text-[#1D1D1F]"
                  }`}
                >
                  {opt}
                </button>
              );
            })}
          </div>

          <div className="border-t border-slate-100 pt-3">
            <div className="mb-2 flex items-center justify-between text-[11px] text-[#6E6E73]">
              <span>Navigasi Nomor Soal</span>
              <span className="font-semibold text-emerald-600">
                {current.hint}
              </span>
            </div>
            <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-10">
              {gridItems.map((num) => {
                const isDoubt = num === 7 || num === 14;
                const isAnswered = num <= 12 && !isDoubt;
                const isSelected = num === current.no;
                let cls = "border-slate-200/80 bg-white text-slate-500";
                if (isDoubt) cls = "border-amber-300 bg-amber-400 text-white";
                else if (isAnswered)
                  cls = "border-[#1D63EC] bg-[#1D63EC] text-white";

                return (
                  <button
                    key={num}
                    type="button"
                    onClick={() => {
                      if (num <= SAMPLE_QUESTIONS.length) setActiveQ(num - 1);
                    }}
                    className={`tabular-nums font-mono h-8 rounded-lg border text-[11px] font-bold transition-transform cursor-pointer sm:h-7 ${cls} ${
                      isSelected ? "ring-2 ring-[#0A2558] ring-offset-1" : ""
                    }`}
                  >
                    {num}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Floating Liquid Glass Status Pill */}
      <div className="liquid-glass mt-3 ml-auto flex w-fit items-center gap-2 rounded-full px-3.5 py-1.5 text-[11px] font-semibold text-[#1D1D1F]">
        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
        <span>Auto-save jawaban real-time</span>
      </div>
    </div>
  );
}
