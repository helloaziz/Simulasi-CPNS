#!/usr/bin/env python3
"""Zero-dependency validator for SKD CPNS question banks (.csv / .xlsx)."""

from __future__ import annotations

import argparse
import csv
import re
import sys
import tempfile
import urllib.error
import urllib.request
import zipfile
from pathlib import Path
from typing import Dict, List, Optional, Tuple
from xml.etree import ElementTree as ET

VALID_SUBTESTS = {"TWK", "TIU", "TKP"}
OPTION_KEYS = ("A", "B", "C", "D", "E")
EXPECTED_SKD_110 = {"TWK": 30, "TIU": 35, "TKP": 45}


def _norm_header(name: str) -> str:
    text = (name or "").strip().lower()
    text = re.sub(r"[^a-z0-9]+", "_", text)
    return text.strip("_")


def _norm_question(text: str) -> str:
    return re.sub(r"\s+", " ", (text or "").strip().lower())


def _local_tag(tag: str) -> str:
    return tag.split("}", 1)[-1] if "}" in tag else tag


def _col_ref_to_index(ref: str) -> int:
    match = re.match(r"([A-Za-z]+)", ref or "")
    if not match:
        return 0
    idx = 0
    for ch in match.group(1).upper():
        idx = idx * 26 + (ord(ch) - ord("A") + 1)
    return idx - 1


def read_xlsx_rows(path: Path) -> List[Dict[str, str]]:
    with zipfile.ZipFile(path, "r") as zf:
        shared_strings: List[str] = []
        if "xl/sharedStrings.xml" in zf.namelist():
            root = ET.fromstring(zf.read("xl/sharedStrings.xml"))
            for si in root:
                if _local_tag(si.tag) != "si":
                    continue
                parts = [
                    elem.text or ""
                    for elem in si.iter()
                    if _local_tag(elem.tag) == "t"
                ]
                shared_strings.append("".join(parts))

        sheets = sorted(
            n for n in zf.namelist() if re.fullmatch(r"xl/worksheets/sheet\d+\.xml", n)
        )
        if not sheets:
            raise ValueError(f"Tidak ada worksheet di dalam {path}")
        sheet_xml = "xl/worksheets/sheet1.xml" if "xl/worksheets/sheet1.xml" in sheets else sheets[0]
        sheet_root = ET.fromstring(zf.read(sheet_xml))

    raw_rows: List[Dict[int, str]] = []
    max_col = -1
    for elem in sheet_root.iter():
        if _local_tag(elem.tag) != "row":
            continue
        row_map: Dict[int, str] = {}
        fallback_col = 0
        for cell in elem:
            if _local_tag(cell.tag) != "c":
                continue
            ref = cell.attrib.get("r", "")
            col_idx = _col_ref_to_index(ref) if ref else fallback_col
            fallback_col = col_idx + 1
            ctype = cell.attrib.get("t", "")
            val = ""
            if ctype == "s":
                v = next((ch for ch in cell if _local_tag(ch.tag) == "v"), None)
                if v is not None and (v.text or "").strip().isdigit():
                    s_idx = int(v.text.strip())
                    if 0 <= s_idx < len(shared_strings):
                        val = shared_strings[s_idx]
            elif ctype == "inlineStr":
                val = "".join(
                    t.text or "" for t in cell.iter() if _local_tag(t.tag) == "t"
                )
            elif ctype == "b":
                v = next((ch for ch in cell if _local_tag(ch.tag) == "v"), None)
                val = "TRUE" if (v is not None and (v.text or "").strip() == "1") else "FALSE"
            else:
                v = next((ch for ch in cell if _local_tag(ch.tag) == "v"), None)
                val = v.text or "" if v is not None else ""
            row_map[col_idx] = val.strip()
            if col_idx > max_col:
                max_col = col_idx
        if any(row_map.values()):
            raw_rows.append(row_map)

    if not raw_rows:
        return []

    headers = [_norm_header(raw_rows[0].get(c, "")) for c in range(max_col + 1)]
    records: List[Dict[str, str]] = []
    for row_map in raw_rows[1:]:
        rec = {headers[c]: row_map.get(c, "").strip() for c in range(len(headers)) if headers[c]}
        if any(rec.values()):
            records.append(rec)
    return records


def read_csv_rows(path: Path) -> List[Dict[str, str]]:
    text = path.read_text(encoding="utf-8-sig")
    sample = text[:4096]
    delimiter = ","
    try:
        dialect = csv.Sniffer().sniff(sample, delimiters=",;\t")
        delimiter = dialect.delimiter
    except csv.Error:
        if sample.count(";") > sample.count(","):
            delimiter = ";"

    reader = csv.DictReader(text.splitlines(), delimiter=delimiter)
    records: List[Dict[str, str]] = []
    for row in reader:
        rec = {_norm_header(k): (v or "").strip() for k, v in row.items() if k is not None and _norm_header(k)}
        if any(rec.values()):
            records.append(rec)
    return records


def _pick(row: Dict[str, str], *keys: str) -> str:
    for k in keys:
        val = row.get(k, "")
        if val:
            return val.strip()
    return ""


def _parse_tkp_scores(row: Dict[str, str], kunci_raw: str) -> Optional[Dict[str, int]]:
    scores: Dict[str, int] = {}
    for opt in OPTION_KEYS:
        low = opt.lower()
        raw = _pick(row, f"bobot_{low}", f"skor_{low}", f"score_{low}", f"poin_{low}", f"nilai_{low}")
        if raw:
            try:
                scores[opt] = int(float(raw))
            except ValueError:
                return None
    if len(scores) == 5:
        return scores

    upper_kunci = kunci_raw.upper()
    pair_matches = re.findall(r"([A-E])\s*[:=]\s*([1-5])", upper_kunci)
    if len(pair_matches) == 5:
        return {k: int(v) for k, v in pair_matches}

    nums = [int(x) for x in re.findall(r"\b[1-5]\b", upper_kunci)]
    if len(nums) == 5:
        return {OPTION_KEYS[i]: nums[i] for i in range(5)}

    return None


def _check_url_reachable(url: str, timeout: int = 5) -> Optional[str]:
    req = urllib.request.Request(url, method="HEAD", headers={"User-Agent": "simulasi-cpns-validator/1.0"})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            if resp.status >= 400:
                return f"HTTP {resp.status}"
            return None
    except urllib.error.HTTPError as exc:
        if exc.code in (403, 405):
            return None
        return f"HTTP {exc.code}"
    except Exception as exc:
        return str(exc)


def validate_rows(
    rows: List[Dict[str, str]],
    source_name: str,
    public_dir: Path,
    check_urls: bool = False,
) -> Tuple[List[str], List[str], Dict[str, int]]:
    errors: List[str] = []
    warnings: List[str] = []
    counts: Dict[str, int] = {"TWK": 0, "TIU": 0, "TKP": 0}
    seen_questions: Dict[str, int] = {}

    if not rows:
        errors.append(f"[{source_name}] File tidak memiliki baris soal.")
        return errors, warnings, counts

    for idx, row in enumerate(rows, start=2):
        subtest = _pick(row, "subtes", "subtest", "kategori", "category").upper()
        q_text = _pick(row, "pertanyaan", "soal", "question_text", "question")
        opt_a = _pick(row, "opsi_a", "a", "option_a")
        opt_b = _pick(row, "opsi_b", "b", "option_b")
        opt_c = _pick(row, "opsi_c", "c", "option_c")
        opt_d = _pick(row, "opsi_d", "d", "option_d")
        opt_e = _pick(row, "opsi_e", "e", "option_e")
        kunci = _pick(row, "kunci", "kunci_jawaban", "correct_option", "answer").upper()
        explanation = _pick(row, "pembahasan", "explanation")
        image_url = _pick(row, "image_url", "gambar", "image")

        if subtest not in VALID_SUBTESTS:
            errors.append(f"[{source_name}:baris {idx}] subtest tidak valid: '{subtest}'")
        else:
            counts[subtest] += 1

        if not q_text:
            errors.append(f"[{source_name}:baris {idx}] teks pertanyaan kosong.")
        else:
            norm_q = _norm_question(q_text)
            if norm_q in seen_questions:
                errors.append(
                    f"[{source_name}:baris {idx}] pertanyaan duplikat dengan baris {seen_questions[norm_q]}."
                )
            else:
                seen_questions[norm_q] = idx

        for label, val in (("A", opt_a), ("B", opt_b), ("C", opt_c), ("D", opt_d)):
            if not val:
                errors.append(f"[{source_name}:baris {idx}] opsi {label} kosong.")

        if subtest == "TKP":
            if not opt_e:
                errors.append(f"[{source_name}:baris {idx}] soal TKP wajib memiliki opsi E.")
            scores = _parse_tkp_scores(row, kunci)
            if not scores:
                errors.append(
                    f"[{source_name}:baris {idx}] bobot TKP tidak terbaca (pakai bobot_a..bobot_e, 'A=5,...', atau '5,4,3,2,1')."
                )
            else:
                if set(scores.keys()) != set(OPTION_KEYS) or sorted(scores.values()) != [1, 2, 3, 4, 5]:
                    errors.append(
                        f"[{source_name}:baris {idx}] bobot TKP harus unik lengkap 1-5, ditemukan: {scores}"
                    )
        elif subtest in ("TWK", "TIU"):
            if kunci not in OPTION_KEYS:
                errors.append(f"[{source_name}:baris {idx}] kunci jawaban tidak valid: '{kunci}'")
            elif kunci == "E" and not opt_e:
                errors.append(f"[{source_name}:baris {idx}] kunci adalah E tetapi opsi E kosong.")

        if not explanation:
            warnings.append(f"[{source_name}:baris {idx}] pembahasan kosong.")

        if image_url:
            if image_url.startswith("/") and not image_url.startswith("//"):
                rel_path = image_url.split("?", 1)[0].split("#", 1)[0].lstrip("/")
                if not (public_dir / rel_path).is_file():
                    errors.append(
                        f"[{source_name}:baris {idx}] file gambar lokal tidak ditemukan di public/{rel_path}"
                    )
            elif re.match(r"^https?://", image_url, re.IGNORECASE):
                if check_urls:
                    err = _check_url_reachable(image_url)
                    if err:
                        errors.append(
                            f"[{source_name}:baris {idx}] image_url gagal diakses ({err}): {image_url}"
                        )
            else:
                errors.append(
                    f"[{source_name}:baris {idx}] format image_url tidak valid: '{image_url}'"
                )

    total = sum(counts.values())
    if total == 110 and counts != EXPECTED_SKD_110:
        warnings.append(
            f"[{source_name}] komposisi 110 soal berbeda dari standar SKD {EXPECTED_SKD_110}, ditemukan: {counts}"
        )

    return errors, warnings, counts


def load_file(path: Path) -> List[Dict[str, str]]:
    suffix = path.suffix.lower()
    if suffix == ".csv":
        return read_csv_rows(path)
    if suffix == ".xlsx":
        return read_xlsx_rows(path)
    raise ValueError(f"Ekstensi file tidak didukung: {path}")


def run_self_test() -> int:
    valid_csv = (
        "subtes,pertanyaan,opsi_a,opsi_b,opsi_c,opsi_d,opsi_e,kunci,pembahasan,image_url\n"
        "TWK,Apa dasar negara Indonesia?,Pancasila,UUD 1945,Bhinneka,NKRI,GBHN,A,Dasar negara adalah Pancasila,\n"
        'TIU,Lanjutan deret 2 4 6 adalah?,7,8,9,10,11,B,Pola tambah 2,https://example.com/fig.png\n'
        'TKP,Sikap melayani warga dengan ramah?,Diam saja,Marah,Cuek,Biasa,Ramah dan cekatan,"A=1,B=2,C=3,D=4,E=5",Mengutamakan pelayanan,\n'
    )
    invalid_csv = (
        "subtes,pertanyaan,opsi_a,opsi_b,opsi_c,opsi_d,opsi_e,kunci,pembahasan,image_url\n"
        "TWK,Soal ganda?,A,B,C,D,,Z,,/images/tidak-ada.png\n"
        "TWK,Soal ganda?,A,B,C,D,,A,,\n"
        'TKP,Bobot rusak?,A,B,C,D,E,"A=5,B=5,C=3,D=2,E=1",Cek bobot,\n'
    )

    with tempfile.TemporaryDirectory() as tmp:
        tmp_dir = Path(tmp)
        valid_path = tmp_dir / "valid.csv"
        invalid_path = tmp_dir / "invalid.csv"
        valid_path.write_text(valid_csv, encoding="utf-8")
        invalid_path.write_text(invalid_csv, encoding="utf-8")

        v_errs, v_warns, v_counts = validate_rows(load_file(valid_path), "valid.csv", tmp_dir)
        assert not v_errs, f"Self-test valid seharusnya 0 error, dapat: {v_errs}"
        assert not v_warns, f"Self-test valid seharusnya 0 warning, dapat: {v_warns}"
        assert v_counts == {"TWK": 1, "TIU": 1, "TKP": 1}, f"Counts salah: {v_counts}"

        i_errs, _, _ = validate_rows(load_file(invalid_path), "invalid.csv", tmp_dir)
        assert len(i_errs) >= 4, f"Self-test invalid seharusnya menangkap >=4 error, dapat: {i_errs}"

    print("Self-test validator OK (valid passed, invalid defects caught).")
    return 0


def discover_default_files() -> List[Path]:
    found: List[Path] = []
    for folder in ("generated-figural", "data"):
        root = Path(folder)
        if not root.exists():
            continue
        for ext in ("*.xlsx", "*.csv"):
            found.extend(sorted(root.rglob(ext)))
    return found


def main() -> int:
    parser = argparse.ArgumentParser(description="Validate SKD CPNS question bank files (.csv/.xlsx)")
    parser.add_argument("files", nargs="*", help="Path ke file .csv atau .xlsx yang ingin divalidasi")
    parser.add_argument("--self-test", action="store_true", help="Jalankan unit self-test validator")
    parser.add_argument("--scan-default", action="store_true", help="Scan folder generated-figural/ dan data/ jika ada")
    parser.add_argument("--public-dir", default="public", help="Direktori asset publik untuk cek image_url lokal")
    parser.add_argument("--check-urls", action="store_true", help="Uji HTTP status untuk image_url eksternal")
    args = parser.parse_args()

    if args.self_test:
        run_self_test()

    targets = [Path(f) for f in args.files]
    if args.scan_default:
        targets.extend(discover_default_files())

    # Hilangkan duplikat path
    unique_targets: List[Path] = []
    seen_paths = set()
    for t in targets:
        rp = str(t)
        if rp not in seen_paths:
            seen_paths.add(rp)
            unique_targets.append(t)

    if not unique_targets:
        if not args.self_test:
            print("Tidak ada file bank soal (.csv/.xlsx) ditemukan untuk divalidasi.")
        return 0

    public_dir = Path(args.public_dir)
    all_errors: List[str] = []
    all_warnings: List[str] = []

    for path in unique_targets:
        if not path.is_file():
            all_errors.append(f"[{path}] File tidak ditemukan.")
            continue
        rows = load_file(path)
        errs, warns, counts = validate_rows(rows, str(path), public_dir, check_urls=args.check_urls)
        all_errors.extend(errs)
        all_warnings.extend(warns)
        print(f"{path}: {len(rows)} soal | distribusi={counts} | errors={len(errs)} | warnings={len(warns)}")

    for warn in all_warnings:
        print(f"WARN: {warn}")
    for err in all_errors:
        print(f"ERROR: {err}", file=sys.stderr)

    if all_errors:
        print(f"Validasi gagal dengan {len(all_errors)} error.", file=sys.stderr)
        return 1

    print("Semua file bank soal lolos validasi.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
