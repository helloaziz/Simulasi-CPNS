"use client";

import * as React from "react";
import { Plus, X } from "lucide-react";

interface FaqItem {
  question: string;
  answer: string;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    question: "Apakah seluruh paket soal di Simulasi CPNS gratis?",
    answer:
      "Ya. Setelah mendaftar akun, Anda langsung dapat mengerjakan seluruh paket latihan dan simulasi CAT berlabel Gratis di dashboard tanpa biaya apa pun.",
  },
  {
    question: "Bagaimana cara mulai mengerjakan simulasi tryout?",
    answer:
      "Daftar akun melalui halaman Registrasi, masuk ke Dashboard, pilih paket soal yang tersedia di Katalog Soal, lalu klik Mulai Ujian.",
  },
  {
    question: "Apakah paket soal dapat dikerjakan berulang kali?",
    answer:
      "Ya, seluruh paket yang tersedia dapat dikerjakan berulang kali untuk latihan, dan setiap riwayat skor akan tersimpan otomatis di halaman Profil & Nilai.",
  },
  {
    question: "Apakah Simulasi CPNS bisa diakses lewat HP?",
    answer:
      "Bisa. Seluruh halaman, katalog soal, hingga simulasi CAT dirancang responsif agar tetap nyaman digunakan di HP, tablet, maupun laptop.",
  },
  {
    question: "Apa perbedaan mode Latihan dan mode Simulasi?",
    answer:
      "Pada mode Latihan, Anda dapat melihat kunci jawaban dan pembahasan langsung per nomor soal. Pada mode Simulasi, seluruh kunci jawaban dan pembahasan muncul setelah ujian selesai.",
  },
  {
    question: "Apakah semua paket soal menggunakan timer?",
    answer:
      "Tidak selalu. Pengaturan timer diatur per paket oleh admin — ada paket simulasi berdurasi hitung mundur seperti ujian CAT asli dan ada paket latihan tanpa batas waktu.",
  },
  {
    question: "Apa itu fitur Live Quiz di dashboard?",
    answer:
      "Live Quiz adalah mode kuis serentak menggunakan kode room sehingga peserta dapat mengerjakan soal bersama-sama dan melihat peringkat skor secara langsung.",
  },
  {
    question: "Apakah nilai ambang batas (passing grade) mengikuti aturan SKD?",
    answer:
      "Komposisi subtes TWK (30 soal), TIU (35 soal), dan TKP (45 soal) dengan durasi 100 menit disusun mengacu pada standar seleksi SKD CPNS sebagai bahan evaluasi mandiri.",
  },
];

export function LandingFaqAccordion() {
  const [openIndices, setOpenIndices] = React.useState<number[]>([]);

  const leftItems = FAQ_ITEMS.slice(0, Math.ceil(FAQ_ITEMS.length / 2)).map(
    (item, idx) => ({ item, index: idx })
  );
  const rightItems = FAQ_ITEMS.slice(Math.ceil(FAQ_ITEMS.length / 2)).map(
    (item, idx) => ({
      item,
      index: idx + Math.ceil(FAQ_ITEMS.length / 2),
    })
  );

  function toggleItem(index: number) {
    setOpenIndices((prev) =>
      prev.includes(index)
        ? prev.filter((i) => i !== index)
        : [...prev, index]
    );
  }

  function renderCard(item: FaqItem, index: number) {
    const isOpen = openIndices.includes(index);
    return (
      <div
        key={item.question}
        className={`rounded-xl border bg-white transition-all duration-200 ${
          isOpen
            ? "border-blue-200 shadow-[0_10px_28px_rgba(29,99,236,0.08)]"
            : "border-slate-200/80 shadow-[0_6px_22px_rgba(15,23,42,0.04)] hover:border-blue-200 hover:shadow-[0_10px_28px_rgba(15,23,42,0.07)]"
        }`}
      >
        <button
          type="button"
          onClick={() => toggleItem(index)}
          aria-expanded={isOpen}
          className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left cursor-pointer"
        >
          <span className="text-sm font-bold text-[#0A2558]">
            {item.question}
          </span>
          <span
            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition-colors duration-200 ${
              isOpen
                ? "bg-[#1D63EC] text-white"
                : "bg-blue-50 text-[#1D63EC]"
            }`}
          >
            {isOpen ? (
              <X className="h-3.5 w-3.5" />
            ) : (
              <Plus className="h-3.5 w-3.5" />
            )}
          </span>
        </button>

        <div
          className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
            isOpen
              ? "grid-rows-[1fr] opacity-100"
              : "grid-rows-[0fr] opacity-0"
          }`}
        >
          <div className="overflow-hidden">
            <div className="border-t border-slate-100 px-5 py-3.5 text-xs leading-relaxed text-slate-600 sm:text-sm">
              {item.answer}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-3.5 md:grid-cols-2 md:items-start">
      <div className="flex flex-col gap-3.5">
        {leftItems.map(({ item, index }) => renderCard(item, index))}
      </div>
      <div className="flex flex-col gap-3.5">
        {rightItems.map(({ item, index }) => renderCard(item, index))}
      </div>
    </div>
  );
}
