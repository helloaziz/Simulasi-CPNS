"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as XLSX from "xlsx";
import Papa from "papaparse";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  UploadCloud,
} from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { OptionKey, Package, SubtestType } from "@/types/database";

interface QuestionImportManagerProps {
  pkg: Package;
  startingOrderNum: number;
}

interface ParsedRow {
  rowNumber: number;
  subtest: SubtestType;
  question_text: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  option_e: string | null;
  correct_option: OptionKey | "";
  option_scores: Partial<Record<OptionKey, number>> | null;
  explanation: string;
  image_url: string | null;
  topic: string | null;
  errors: string[];
}

const OPTION_KEYS: OptionKey[] = ["A", "B", "C", "D", "E"];

function normalizeHeaderKey(key: string): string {
  return key
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "_");
}

function parseTkpScores(
  normalized: Record<string, string>,
  kunciRaw: string
): Partial<Record<OptionKey, number>> | null {
  const sA = Number(normalized["skor_a"] || normalized["poin_a"] || 0);
  const sB = Number(normalized["skor_b"] || normalized["poin_b"] || 0);
  const sC = Number(normalized["skor_c"] || normalized["poin_c"] || 0);
  const sD = Number(normalized["skor_d"] || normalized["poin_d"] || 0);
  const sE = Number(normalized["skor_e"] || normalized["poin_e"] || 0);

  if ([sA, sB, sC, sD, sE].every((n) => n >= 1 && n <= 5)) {
    return { A: sA, B: sB, C: sC, D: sD, E: sE };
  }

  // Alternatif di kolom kunci: "A=5,B=4,C=3,D=2,E=1" atau "5,4,3,2,1"
  const pairMatches = [...kunciRaw.matchAll(/([A-E])\s*[:=]\s*([1-5])/g)];
  if (pairMatches.length === 5) {
    const map: Partial<Record<OptionKey, number>> = {};
    for (const m of pairMatches) {
      map[m[1] as OptionKey] = Number(m[2]);
    }
    if (OPTION_KEYS.every((k) => typeof map[k] === "number")) {
      return map;
    }
  }

  const nums = kunciRaw
    .split(/[,;/\s]+/)
    .map((x) => Number(x.trim()))
    .filter((n) => !Number.isNaN(n));
  if (nums.length === 5 && nums.every((n) => n >= 1 && n <= 5)) {
    return { A: nums[0], B: nums[1], C: nums[2], D: nums[3], E: nums[4] };
  }

  return null;
}

function mapRawRow(
  raw: Record<string, unknown>,
  rowNumber: number
): ParsedRow {
  const normalized: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw)) {
    normalized[normalizeHeaderKey(k)] = String(v ?? "").trim();
  }

  const subtestRaw = (
    normalized["subtes"] ||
    normalized["subtest"] ||
    normalized["kategori"] ||
    "TWK"
  )
    .toUpperCase()
    .trim();

  const validSubtests: SubtestType[] = ["TWK", "TIU", "TKP", "UMUM"];
  const subtest: SubtestType = validSubtests.includes(subtestRaw as SubtestType)
    ? (subtestRaw as SubtestType)
    : "TWK";

  const question_text =
    normalized["pertanyaan"] ||
    normalized["soal"] ||
    normalized["question_text"] ||
    "";
  const option_a = normalized["opsi_a"] || normalized["a"] || "";
  const option_b = normalized["opsi_b"] || normalized["b"] || "";
  const option_c = normalized["opsi_c"] || normalized["c"] || "";
  const option_d = normalized["opsi_d"] || normalized["d"] || "";
  const option_e_raw = normalized["opsi_e"] || normalized["e"] || "";
  const option_e = option_e_raw ? option_e_raw : null;

  const kunciRaw = (
    normalized["kunci"] ||
    normalized["kunci_jawaban"] ||
    normalized["correct_option"] ||
    ""
  )
    .toUpperCase()
    .trim();

  const explanation =
    normalized["pembahasan"] || normalized["explanation"] || "";
  const image_url_raw =
    normalized["image_url"] || normalized["gambar"] || "";
  const image_url = image_url_raw ? image_url_raw : null;
  const topic_raw = (
    normalized["topic"] ||
    normalized["topik"] ||
    normalized["sub_materi"] ||
    normalized["materi"] ||
    ""
  ).trim();
  const topic = topic_raw ? topic_raw : null;

  const errors: string[] = [];
  if (!validSubtests.includes(subtestRaw as SubtestType) && subtestRaw !== "") {
    errors.push("Subtes harus TWK, TIU, TKP, atau UMUM");
  }
  if (!question_text) errors.push("Pertanyaan kosong");
  if (!option_a) errors.push("Opsi A kosong");
  if (!option_b) errors.push("Opsi B kosong");
  if (!option_c) errors.push("Opsi C kosong");
  if (!option_d) errors.push("Opsi D kosong");

  let correct_option: OptionKey | "" = "";
  let option_scores: Partial<Record<OptionKey, number>> | null = null;

  if (subtest === "TKP") {
    if (!option_e) {
      errors.push("Soal TKP wajib memiliki Opsi E");
    }
    const parsedScores = parseTkpScores(normalized, kunciRaw);
    if (!parsedScores) {
      errors.push("TKP wajib mengisi skor_a..skor_e (1-5)");
    } else {
      option_scores = parsedScores;
      let bestKey: OptionKey = "A";
      for (const k of OPTION_KEYS) {
        if ((parsedScores[k] ?? 0) > (parsedScores[bestKey] ?? 0)) {
          bestKey = k;
        }
      }
      correct_option = bestKey;
    }
  } else {
    if (!OPTION_KEYS.includes(kunciRaw as OptionKey)) {
      errors.push("Kunci harus A, B, C, D, atau E");
    } else if (kunciRaw === "E" && !option_e) {
      errors.push("Kunci E tidak valid karena Opsi E kosong");
    } else {
      correct_option = kunciRaw as OptionKey;
    }
  }

  return {
    rowNumber,
    subtest,
    question_text,
    option_a,
    option_b,
    option_c,
    option_d,
    option_e,
    correct_option,
    option_scores,
    explanation,
    image_url,
    topic,
    errors,
  };
}

export function QuestionImportManager({
  pkg,
  startingOrderNum,
}: QuestionImportManagerProps) {
  const router = useRouter();
  const [fileName, setFileName] = React.useState<string | null>(null);
  const [rows, setRows] = React.useState<ParsedRow[]>([]);
  const [dragActive, setDragActive] = React.useState(false);
  const [saving, setSaving] = React.useState(false);

  const validRows = rows.filter((r) => r.errors.length === 0);
  const invalidRows = rows.filter((r) => r.errors.length > 0);

  function downloadTemplate(format: "xlsx" | "csv") {
    const sampleRows = [
      {
        subtes: "TWK",
        pertanyaan:
          "Pancasila sebagai dasar negara tercantum secara resmi dan sah dalam Pembukaan UUD 1945 alinea ke...",
        opsi_a: "Pertama",
        opsi_b: "Kedua",
        opsi_c: "Ketiga",
        opsi_d: "Keempat",
        opsi_e: "Kelima",
        kunci: "D",
        skor_a: "",
        skor_b: "",
        skor_c: "",
        skor_d: "",
        skor_e: "",
        pembahasan:
          "Rumusan dasar negara Pancasila tercantum pada alinea keempat Pembukaan UUD 1945.",
        image_url: "",
      },
      {
        subtes: "TIU",
        pertanyaan: "Hasil dari 15 x 4 + 12 adalah...",
        opsi_a: "62",
        opsi_b: "72",
        opsi_c: "82",
        opsi_d: "92",
        opsi_e: "102",
        kunci: "B",
        skor_a: "",
        skor_b: "",
        skor_c: "",
        skor_d: "",
        skor_e: "",
        pembahasan: "Perkalian dikerjakan dahulu: (15 x 4) + 12 = 60 + 12 = 72.",
        image_url: "",
      },
      {
        subtes: "TKP",
        pertanyaan:
          "Saat loket pelayanan ramai, seorang warga lanjut usia tampak kebingungan mengisi formulir antrean. Sikap Anda adalah...",
        opsi_a:
          "Segera menghampiri, menyapa dengan ramah, dan membantu mengisikan formulir sesuai kebutuhannya",
        opsi_b:
          "Meminta rekan kerja yang sedang luang untuk membantu warga tersebut",
        opsi_c:
          "Menjelaskan tata cara pengisian dari meja pelayanan dengan suara jelas",
        opsi_d:
          "Memintanya menunggu hingga antrean loket utama selesai dilayani",
        opsi_e:
          "Menyarankannya meminta bantuan pengunjung lain di ruang tunggu",
        kunci: "A",
        skor_a: 5,
        skor_b: 4,
        skor_c: 3,
        skor_d: 2,
        skor_e: 1,
        pembahasan:
          "Aspek Pelayanan Publik: memberikan bantuan langsung secara proaktif, ramah, dan solutif mendapat poin tertinggi (5).",
        image_url: "",
      },
    ];

    if (format === "csv") {
      const csv = Papa.unparse(sampleRows);
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "template-soal-skd-cpns.csv";
      a.click();
      URL.revokeObjectURL(url);
      return;
    }

    const ws = XLSX.utils.json_to_sheet(sampleRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Template SKD");
    XLSX.writeFile(wb, "template-soal-skd-cpns.xlsx");
  }

  function processFile(file: File) {
    const ext = file.name.split(".").pop()?.toLowerCase();
    if (!ext || !["xlsx", "xls", "csv"].includes(ext)) {
      toast.error("Format file harus .xlsx, .xls, atau .csv.");
      return;
    }

    setFileName(file.name);

    if (ext === "csv") {
      Papa.parse<Record<string, unknown>>(file, {
        header: true,
        skipEmptyLines: true,
        complete: (results) => {
          const parsed = results.data.map((raw, idx) =>
            mapRawRow(raw, idx + 2)
          );
          setRows(parsed);
          toast.success(`Berhasil membaca ${parsed.length} baris dari CSV.`);
        },
        error: () => {
          toast.error("Gagal membaca file CSV.");
        },
      });
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const data = new Uint8Array(event.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: "array" });
        const firstSheet = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheet];
        const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(
          worksheet,
          { defval: "" }
        );
        const parsed = json.map((raw, idx) => mapRawRow(raw, idx + 2));
        setRows(parsed);
        toast.success(`Berhasil membaca ${parsed.length} baris dari Excel.`);
      } catch {
        toast.error("Gagal membaca file Excel. Pastikan format file valid.");
      }
    };
    reader.readAsArrayBuffer(file);
  }

  async function handleSaveAll() {
    if (validRows.length === 0) {
      toast.error("Tidak ada baris soal yang valid untuk disimpan.");
      return;
    }

    setSaving(true);
    try {
      const supabase = createClient();

      const questionsToInsert = validRows.map((r, index) => ({
        package_id: pkg.id,
        subtest: r.subtest,
        topic: r.topic,
        order_num: startingOrderNum + index,
        question_text: r.question_text,
        image_url: r.image_url,
        option_a: r.option_a,
        option_b: r.option_b,
        option_c: r.option_c,
        option_d: r.option_d,
        option_e: r.option_e,
      }));

      const { data: insertedQuestions, error: insertError } = await supabase
        .from("questions")
        .insert(questionsToInsert)
        .select("id, order_num");

      if (insertError) throw insertError;

      const sortedInserted = [...(insertedQuestions ?? [])].sort(
        (a, b) => a.order_num - b.order_num
      );

      const answersToInsert = sortedInserted.map((q, idx) => ({
        question_id: q.id,
        correct_option: validRows[idx].correct_option as OptionKey,
        option_scores: validRows[idx].option_scores,
        explanation: validRows[idx].explanation,
      }));

      if (answersToInsert.length > 0) {
        const { error: ansError } = await supabase
          .from("question_answers")
          .insert(answersToInsert);
        if (ansError) throw ansError;
      }

      toast.success(
        `${validRows.length} soal berhasil diimpor ke paket "${pkg.title}".`
      );
      router.push(`/admin/packages/${pkg.id}/questions`);
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal menyimpan soal ke database."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <Link
            href={`/admin/packages/${pkg.id}/questions`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D63EC] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Kembali ke Daftar Soal
          </Link>
          <h1 className="text-2xl font-extrabold text-[#0A2558]">
            Import Soal Massal: {pkg.title}
          </h1>
          <p className="text-sm text-slate-600">
            Unggah file Excel (.xlsx) atau CSV dengan kolom subtes (TWK/TIU/TKP)
            dan bobot skor TKP (1–5).
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => downloadTemplate("xlsx")}>
            <Download className="h-4 w-4 text-emerald-600" />
            Template Excel (.xlsx)
          </Button>
          <Button variant="outline" onClick={() => downloadTemplate("csv")}>
            <Download className="h-4 w-4" />
            Template CSV
          </Button>
        </div>
      </div>

      {/* Drag & Drop Zone */}
      <Card>
        <CardContent className="p-6">
          <label
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              const file = e.dataTransfer.files?.[0];
              if (file) processFile(file);
            }}
            className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-10 text-center transition-colors ${
              dragActive
                ? "border-[#1D63EC] bg-blue-50/70"
                : "border-slate-300 bg-slate-50/60 hover:border-blue-300"
            }`}
          >
            <UploadCloud className="h-10 w-10 text-[#1D63EC]" />
            <p className="mt-3 text-sm font-bold text-[#0A2558]">
              {fileName
                ? `File terpilih: ${fileName}`
                : "Seret & lepas file Excel/CSV di sini, atau klik untuk memilih"}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Kolom: subtes (TWK/TIU/TKP), pertanyaan, opsi_a..opsi_e, kunci,
              skor_a..skor_e (khusus TKP), pembahasan
            </p>
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) processFile(f);
              }}
              className="hidden"
            />
          </label>
        </CardContent>
      </Card>

      {/* Preview & Validation Table */}
      {rows.length > 0 && (
        <Card>
          <CardHeader className="flex flex-col justify-between gap-4 border-b border-slate-100 sm:flex-row sm:items-center">
            <div>
              <CardTitle className="flex items-center gap-2">
                <FileSpreadsheet className="h-5 w-5 text-[#1D63EC]" />
                Preview &amp; Validasi Soal
              </CardTitle>
              <div className="mt-2 flex flex-wrap gap-2">
                <Badge variant="secondary">Total: {rows.length} baris</Badge>
                <Badge variant="success">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Valid: {validRows.length}
                </Badge>
                {invalidRows.length > 0 && (
                  <Badge variant="destructive">
                    <AlertCircle className="h-3.5 w-3.5" />
                    Error: {invalidRows.length}
                  </Badge>
                )}
              </div>
            </div>

            <Button
              onClick={handleSaveAll}
              disabled={saving || validRows.length === 0}
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Simpan {validRows.length} Soal Valid ke Database
            </Button>
          </CardHeader>

          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Baris</th>
                    <th className="px-4 py-3">Subtes</th>
                    <th className="px-4 py-3">Pertanyaan</th>
                    <th className="px-4 py-3">Opsi</th>
                    <th className="px-4 py-3">Kunci / Bobot</th>
                    <th className="px-4 py-3">Status Validasi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((row) => {
                    const hasError = row.errors.length > 0;
                    return (
                      <tr
                        key={row.rowNumber}
                        className={
                          hasError ? "bg-red-50/70" : "hover:bg-slate-50/60"
                        }
                      >
                        <td className="px-4 py-3 font-mono font-semibold text-slate-600">
                          #{row.rowNumber}
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant="navy">{row.subtest}</Badge>
                        </td>
                        <td className="max-w-xs px-4 py-3">
                          <p className="line-clamp-2 font-medium text-slate-900">
                            {row.question_text || "(kosong)"}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          <div>A: {row.option_a || "-"}</div>
                          <div>B: {row.option_b || "-"}</div>
                          <div>C: {row.option_c || "-"}</div>
                          <div>D: {row.option_d || "-"}</div>
                          {row.option_e && <div>E: {row.option_e}</div>}
                        </td>
                        <td className="px-4 py-3">
                          {row.subtest === "TKP" && row.option_scores ? (
                            <span className="font-mono text-xs font-semibold text-[#0A2558]">
                              A:{row.option_scores.A} B:{row.option_scores.B}{" "}
                              C:{row.option_scores.C} D:{row.option_scores.D}{" "}
                              E:{row.option_scores.E}
                            </span>
                          ) : (
                            <Badge variant={hasError ? "destructive" : "default"}>
                              {row.correct_option || "-"}
                            </Badge>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          {hasError ? (
                            <div className="space-y-1 text-xs font-semibold text-red-700">
                              {row.errors.map((err) => (
                                <div key={err}>• {err}</div>
                              ))}
                            </div>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Siap disimpan
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
