"use client";

import * as React from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

interface FaqItem {
  question: string;
  answer: string;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    question: "Apakah Simulasi CPNS bisa digunakan secara gratis?",
    answer:
      "Ya. Setelah mendaftar akun gratis, Anda dapat langsung mengakses dan mengerjakan berbagai paket latihan maupun simulasi tryout CAT gratis tanpa biaya langganan, lengkap dengan skor dan pembahasannya.",
  },
  {
    question: "Apa perbedaan Mode Latihan dan Mode Simulasi?",
    answer:
      "Pada Mode Latihan, Anda dapat melihat kunci jawaban dan pembahasan secara langsung di setiap nomor setelah memilih jawaban. Pada Mode Simulasi, pengerjaan menggunakan hitung mundur seperti ujian CAT asli dan seluruh kunci beserta pembahasan baru terbuka setelah ujian selesai.",
  },
  {
    question: "Apakah komposisi soal dan penilaian sudah sesuai standar SKD BKN?",
    answer:
      "Ya. Paket simulasi SKD disusun mengikuti komposisi 110 soal (30 TWK, 35 TIU, dan 45 TKP) dengan durasi 100 menit, pembobotan nilai TKP 1–5 poin, serta acuan ambang batas (passing grade) resmi.",
  },
  {
    question: "Bagaimana jika koneksi internet terputus saat sedang ujian?",
    answer:
      "Setiap jawaban yang Anda pilih langsung tersimpan otomatis di penyimpanan lokal browser (localStorage) sekaligus disinkronkan ke server secara berkala, sehingga progres pengerjaan Anda tetap aman saat halaman dimuat ulang.",
  },
  {
    question: "Apakah paket soal yang sudah dikerjakan bisa diulang kembali?",
    answer:
      "Bisa. Seluruh paket gratis maupun paket berbayar yang aksesnya sudah aktif dapat Anda kerjakan berulang kali kapan saja untuk melatih kecepatan dan memantau perkembangan skor di halaman Profil & Nilai.",
  },
  {
    question: "Bagaimana cara membuka akses paket soal berbayar?",
    answer:
      "Pilih paket berbayar yang diinginkan dari Katalog Soal, lakukan pembayaran sesuai nominal yang tertera pada halaman Pembayaran, lalu unggah bukti transfer. Admin akan memverifikasi dan mengaktifkan akses paket Anda.",
  },
];

export function LandingFaqAccordion() {
  const [openIndex, setOpenIndex] = React.useState<number | null>(0);

  function toggleItem(index: number) {
    setOpenIndex((prev) => (prev === index ? null : index));
  }

  return (
    <div className="mx-auto max-w-3xl space-y-3">
      {FAQ_ITEMS.map((item, idx) => {
        const isOpen = openIndex === idx;
        const panelId = `faq-panel-${idx}`;
        const buttonId = `faq-trigger-${idx}`;

        return (
          <div
            key={item.question}
            className={cn(
              "apple-card overflow-hidden rounded-2xl transition-colors duration-200",
              isOpen && "border-slate-300/80 shadow-[0_6px_22px_rgba(15,23,42,0.04)]"
            )}
          >
            <h3>
              <button
                id={buttonId}
                type="button"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => toggleItem(idx)}
                className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-bold tracking-[-0.01em] text-[#1D1D1F] transition-colors duration-150 hover:bg-[#F5F5F7]/50 active:scale-[0.996] [-webkit-tap-highlight-color:transparent] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1D63EC] sm:px-6 sm:py-4.5 sm:text-[15px] cursor-pointer"
              >
                <span>{item.question}</span>
                <span
                  className={cn(
                    "flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#F5F5F7] text-slate-600 transition-all duration-300 ease-[cubic-bezier(0.25,0.1,0.25,1)]",
                    isOpen && "rotate-180 bg-blue-50 text-[#1D63EC]"
                  )}
                >
                  <ChevronDown className="h-4 w-4" />
                </span>
              </button>
            </h3>

            <div
              id={panelId}
              role="region"
              aria-labelledby={buttonId}
              className={cn(
                "grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.25,0.1,0.25,1)]",
                isOpen
                  ? "grid-rows-[1fr] opacity-100"
                  : "grid-rows-[0fr] opacity-0"
              )}
            >
              <div className="overflow-hidden">
                <div className="border-t border-slate-100 px-5 pt-3 pb-4.5 text-xs leading-relaxed text-[#6E6E73] sm:px-6 sm:pb-5 sm:text-sm">
                  {item.answer}
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
