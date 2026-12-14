import type { SubtestType } from "@/types/database";

export interface TopicClassification {
  topic: string;
  isAuto: boolean;
}

export function classifyQuestionTopic(input: {
  subtest: SubtestType;
  topic?: string | null;
  questionText: string;
  explanation?: string | null;
  imageUrl?: string | null;
}): TopicClassification {
  const manual = input.topic?.trim();
  if (manual) {
    return { topic: manual, isAuto: false };
  }

  const text = `${input.questionText} ${input.explanation ?? ""}`.toLowerCase();

  if (input.subtest === "TIU") {
    if (
      input.imageUrl ||
      /\b(figural|rotasi|pencerminan|pola gambar|deret gambar|analogi gambar|jaring-jaring|kubus)\b/.test(
        text
      )
    ) {
      return { topic: "Figural", isAuto: true };
    }
    if (
      /\b(silogisme|premis|modus ponens|modus tollens|ekuivalen|negasi|kesimpulan yang tepat)\b/.test(
        text
      )
    ) {
      return { topic: "Silogisme", isAuto: true };
    }
    if (/\b(analogi|padanan kata|hubungan kata)\b/.test(text)) {
      return { topic: "Analogi Verbal", isAuto: true };
    }
    if (
      /\b(deret|barisan|pola angka|angka selanjutnya|bilangan berikutnya)\b/.test(
        text
      )
    ) {
      return { topic: "Deret Angka", isAuto: true };
    }
    if (
      /\b(meja bundar|duduk berjajar|urutan|jadwal|bersebelahan|sebelah kiri|sebelah kanan|paling tinggi|lebih tinggi)\b/.test(
        text
      )
    ) {
      return { topic: "Penalaran Analitis", isAuto: true };
    }
    if (
      /\b(kecepatan|jarak|waktu tempuh|perbandingan|pekerja|persen|diskon|bunga|rata-rata|peluang|kombinasi|permutasi|luas|volume|umur|usia|tabungan|keuntungan|kerugian)\b/.test(
        text
      )
    ) {
      return { topic: "Numerik & Soal Cerita", isAuto: true };
    }
    return { topic: "Verbal & Penalaran Lainnya", isAuto: true };
  }

  if (input.subtest === "TWK") {
    if (
      /\b(pancasila|sila pertama|sila kedua|sila ketiga|sila keempat|sila kelima|sila ke|bpupki|ppki|piagam jakarta|ideologi terbuka)\b/.test(
        text
      )
    ) {
      return { topic: "Pancasila", isAuto: true };
    }
    if (
      /\b(uud|pasal \d+|amandemen|mpr|dpr|dpd|mahkamah|konstitusi|perpu|undang-undang|presiden)\b/.test(
        text
      )
    ) {
      return { topic: "UUD 1945 & Ketatanegaraan", isAuto: true };
    }
    if (
      /\b(bhinneka|keberagaman|toleransi|suku|adat|persatuan|multikultural|integrasi nasional)\b/.test(
        text
      )
    ) {
      return { topic: "Bhinneka Tunggal Ika & NKRI", isAuto: true };
    }
    if (
      /\b(bela negara|wawasan nusantara|pertahanan|patriotisme|nasionalisme|spionase|sabotase|sumpah pemuda|proklamasi|sejarah|kolonial|penjajahan|boedi oetomo)\b/.test(
        text
      )
    ) {
      return { topic: "Nasionalisme & Bela Negara", isAuto: true };
    }
    if (
      /\b(integritas|korupsi|kpk|gratifikasi|suap|jujur|akuntabilitas|amanah|tanggung jawab|etik|disiplin|kejujuran)\b/.test(
        text
      )
    ) {
      return { topic: "Integritas", isAuto: true };
    }
    if (
      /\b(kalimat efektif|ejaan|eyd|puebi|paragraf|ide pokok|gagasan utama|baku|tidak baku|imbuhan|konjungsi|tanda baca)\b/.test(
        text
      )
    ) {
      return { topic: "Bahasa Indonesia", isAuto: true };
    }
    return { topic: "Wawasan Kebangsaan Lainnya", isAuto: true };
  }

  if (input.subtest === "TKP") {
    if (
      /\b(radikalisme|intoleran|terorisme|ekstrem|ujaran kebencian|provokasi|hoaks|nkri|ideologi)\b/.test(
        text
      )
    ) {
      return { topic: "Anti-Radikalisme", isAuto: true };
    }
    if (
      /\b(aplikasi|sistem|digital|teknologi|komputer|software|email|daring|online|cloud|basis data|server|otomatis)\b/.test(
        text
      )
    ) {
      return { topic: "Teknologi Informasi & Komunikasi", isAuto: true };
    }
    if (
      /\b(pelayanan|masyarakat|warga|nasabah|pelanggan|pasien|antrean|keluhan|ramah|melayani|publik)\b/.test(
        text
      )
    ) {
      return { topic: "Pelayanan Publik", isAuto: true };
    }
    if (
      /\b(budaya|adat|suku|agama|ras|perbedaan|keragaman|toleransi|minoritas|tradisi|daerah)\b/.test(
        text
      )
    ) {
      return { topic: "Sosial Budaya", isAuto: true };
    }
    if (
      /\b(rekan|tim|kolaborasi|koordinasi|divisi|rapat|musyawarah|jejaring|relasi|kerjasama|kerja sama|mentor|atasan|bawahan)\b/.test(
        text
      )
    ) {
      return { topic: "Jejaring Kerja", isAuto: true };
    }
    if (
      /\b(target|deadline|tenggat|kualitas|kompetensi|pelatihan|seminar|karier|profesional|evaluasi|lembur|tugas)\b/.test(
        text
      )
    ) {
      return { topic: "Profesionalisme", isAuto: true };
    }
    return { topic: "Karakteristik Pribadi Lainnya", isAuto: true };
  }

  return { topic: "Umum", isAuto: true };
}
