#!/usr/bin/env python3
import argparse
import glob
import os
import shutil
import sys
import pandas as pd


def find_text_file(filename: str, target_dir: str) -> str | None:
    local_path = os.path.join(target_dir, filename)
    if os.path.isfile(local_path):
        return local_path

    search_patterns = [
        os.path.expanduser(f"~/Downloads/{filename}"),
        f"/mnt/c/Users/*/Downloads/{filename}",
        f"/mnt/c/Users/*/Desktop/{filename}",
        f"/mnt/d/**/{filename}",
    ]
    for pattern in search_patterns:
        matches = glob.glob(pattern, recursive=True)
        if matches:
            shutil.copy2(matches[0], local_path)
            print(f"File ditemukan & disalin dari: {matches[0]}")
            return local_path
    return None


def main():
    parser = argparse.ArgumentParser(description="Gabungkan 104 soal teks + 6 soal figural menjadi 110 soal SKD")
    parser.add_argument("--paket", type=int, required=True, help="Nomor paket (misal: 2 atau 3)")
    args = parser.parse_args()

    n = args.paket
    pack_dir = os.path.join("generated-figural", f"paket-{n}")
    teks_name = f"paket-{n}-skd-teks-104soal.xlsx"
    fig_path = os.path.join(pack_dir, f"soal-figural-paket-{n}.xlsx")
    out_path = os.path.join(pack_dir, f"paket-{n}-skd-lengkap-110soal.xlsx")

    if not os.path.isfile(fig_path):
        print(f"Error: File figural tidak ditemukan di {fig_path}")
        sys.exit(1)

    teks_path = find_text_file(teks_name, pack_dir)
    if not teks_path:
        print(f"Error: {teks_name} belum ditemukan di folder Downloads Windows/Linux.")
        sys.exit(1)

    df_teks = pd.read_excel(teks_path, sheet_name="Template SKD")
    df_fig = pd.read_excel(fig_path, sheet_name="Template SKD")

    if len(df_teks) != 104 or len(df_fig) != 6:
        print(f"Peringatan jumlah baris: teks={len(df_teks)} (harus 104), figural={len(df_fig)} (harus 6)")
        sys.exit(1)

    df_all = pd.concat([df_teks.iloc[:59], df_fig, df_teks.iloc[59:]], ignore_index=True)

    with pd.ExcelWriter(out_path, engine="openpyxl") as writer:
        df_all.to_excel(writer, sheet_name="Template SKD", index=False)

    print(f"SUKSES! File siap import: {out_path}")
    print("Total soal:", len(df_all))
    print("Distribusi subtes:", df_all["subtes"].value_counts().to_dict())
    print(f"Gambar untuk nomor 60-65: figural_p{n}_1.png s.d. figural_p{n}_6.png")


if __name__ == "__main__":
    main()
