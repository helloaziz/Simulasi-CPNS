#!/usr/bin/env python3
"""
Generator Soal TIU Kemampuan Figural HOTS (Serial, Analogi, Penalaran Matriks)
Mengacu pada KepmenPANRB No. 674 Tahun 2026 & format Template SKD.

Penggunaan:
  python3 scripts/generate_figural_pack.py --paket 1
  python3 scripts/generate_figural_pack.py --paket 2
"""

import argparse
import os
import random
import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import matplotlib.patches as patches
import pandas as pd


def setup_canvas(title_top: str, title_bot: str = "PILIHAN JAWABAN (A – E)"):
    fig, ax = plt.subplots(figsize=(10, 5.8), dpi=180)
    ax.set_xlim(0, 10)
    ax.set_ylim(0, 5.8)
    ax.axis("off")
    fig.patch.set_facecolor("white")
    ax.plot([0.3, 9.7], [2.55, 2.55], color="#CBD5E1", lw=1.2, ls="--")
    ax.text(0.4, 5.45, title_top, fontsize=10, fontweight="bold", color="#0A2558", va="center")
    ax.text(0.4, 2.28, title_bot, fontsize=10, fontweight="bold", color="#0A2558", va="center")
    return fig, ax


def draw_box(ax, x: float, y: float, w: float, h: float, label=None, is_question_mark: bool = False, lw: float = 1.8):
    rect = patches.FancyBboxPatch(
        (x, y), w, h,
        boxstyle="round,pad=0.02,rounding_size=0.06",
        facecolor="#F8FAFC" if is_question_mark else "white",
        edgecolor="#1D63EC" if is_question_mark else "#1E293B",
        linewidth=lw,
        linestyle="--" if is_question_mark else "-",
    )
    ax.add_patch(rect)
    if is_question_mark:
        ax.text(x + w / 2, y + h / 2, "?", fontsize=24, fontweight="bold", color="#1D63EC", ha="center", va="center")
    if label:
        ax.text(x + w / 2, y - 0.25, label, fontsize=11, fontweight="bold", color="#0F172A", ha="center", va="center")


def draw_poly(ax, cx: float, cy: float, r: float, sides: int, rot_deg: float = 90, fill: str = "white", lw: float = 1.8):
    angles = np.deg2rad(np.linspace(0, 360, sides, endpoint=False) + rot_deg)
    pts = np.column_stack([cx + r * np.cos(angles), cy + r * np.sin(angles)])
    ax.add_patch(patches.Polygon(pts, closed=True, facecolor=fill, edgecolor="black", linewidth=lw))


# 1. SERIAL A: Rotasi panah + penambahan titik + selang-seling warna lingkaran
def build_serial_arrow(rng: random.Random, out_path: str):
    start_ang = rng.choice([90, 45, 0, -45, -90, 135])
    step_ang = rng.choice([-45, 45, -90, 90])
    start_dots = rng.choice([1, 2])
    start_fill = rng.choice(["white", "#1E293B"])

    def state(idx: int):
        ang = (start_ang + idx * step_ang) % 360
        dots = start_dots + idx
        fill = start_fill if idx % 2 == 0 else ("#1E293B" if start_fill == "white" else "white")
        return (ang, dots, fill)

    correct = state(4)
    pool = [
        ((correct[0] + 45) % 360, correct[1], correct[2]),
        ((correct[0] - 45) % 360, correct[1], correct[2]),
        ((correct[0] + 180) % 360, correct[1], correct[2]),
        (correct[0], max(1, correct[1] - 1), correct[2]),
        (correct[0], correct[1] + 1, correct[2]),
        (correct[0], correct[1], "#1E293B" if correct[2] == "white" else "white"),
    ]
    rng.shuffle(pool)
    distractors = []
    for p in pool:
        if p != correct and p not in distractors and len(distractors) < 4:
            distractors.append(p)
    choices = [correct] + distractors
    rng.shuffle(choices)
    ans_key = "ABCDE"[choices.index(correct)]

    fig, ax = setup_canvas("TIU FIGURAL — SERIAL (Tentukan gambar kelima untuk melengkapi deret)")

    def draw_item(cx, cy, size, st):
        ang, dots, fill = st
        ax.add_patch(patches.Circle((cx, cy + 0.06), size * 0.33, facecolor=fill, edgecolor="black", lw=1.5))
        arrow_col = "white" if fill == "#1E293B" else "black"
        rad = np.deg2rad(ang)
        dx, dy = size * 0.23 * np.cos(rad), size * 0.23 * np.sin(rad)
        ax.annotate(
            "", xy=(cx + dx, cy + 0.06 + dy), xytext=(cx - dx * 0.65, cy + 0.06 - dy * 0.65),
            arrowprops=dict(arrowstyle="->,head_width=0.22,head_length=0.22", lw=2.3, color=arrow_col),
        )
        dot_y = cy - size * 0.39
        xs = np.linspace(cx - (dots - 1) * 0.08, cx + (dots - 1) * 0.08, dots)
        for xp in xs:
            ax.add_patch(patches.Circle((xp, dot_y), 0.032, facecolor="black"))

    w, sx, gap = 1.45, 0.65, 0.35
    for i in range(4):
        bx = sx + i * (w + gap)
        draw_box(ax, bx, 3.25, w, w, label=f"({i + 1})")
        draw_item(bx + w / 2, 3.25 + w / 2, w, state(i))
    draw_box(ax, sx + 4 * (w + gap), 3.25, w, w, label="(5)", is_question_mark=True)

    ow, ogap, osx = 1.35, 0.45, 0.65
    for i, st in enumerate(choices):
        bx = osx + i * (ow + ogap)
        draw_box(ax, bx, 0.55, ow, ow, label="ABCDE"[i])
        draw_item(bx + ow / 2, 0.55 + ow / 2, ow, st)

    plt.savefig(out_path, bbox_inches="tight", pad_inches=0.15)
    plt.close(fig)

    arah = "searah jarum jam" if step_ang < 0 else "berlawanan arah jarum jam"
    pembahasan = (
        f"Kemampuan Figural (Serial): Terdapat 3 pola yang berjalan bersamaan: "
        f"(1) Panah berotasi {abs(step_ang)}° {arah} pada setiap langkah; "
        f"(2) Jumlah titik hitam di bawah lingkaran bertambah 1 secara berurutan menjadi {correct[1]} titik pada kotak ke-5; "
        f"(3) Warna isian lingkaran berganti selang-seling antara putih dan hitam. Jawaban yang tepat adalah {ans_key}."
    )
    return ans_key, pembahasan


# 2. SERIAL B: Pertambahan sisi poligon + rotasi posisi sudut penanda
def build_serial_polygon(rng: random.Random, out_path: str):
    start_sides = rng.choice([3, 4])
    start_fill = rng.choice(["white", "#1E293B"])
    dot_corners = rng.choice([["TL", "TR", "BR", "BL", "TL"], ["BL", "TL", "TR", "BR", "BL"]])

    def state(idx: int):
        sides = start_sides + idx
        fill = start_fill if idx % 2 == 0 else ("#1E293B" if start_fill == "white" else "white")
        corner = dot_corners[idx]
        return (sides, fill, corner)

    correct = state(4)
    opp_fill = "#1E293B" if correct[1] == "white" else "white"
    other_corner = "BR" if correct[2] == "TL" else "TL"
    pool = [
        (correct[0], opp_fill, correct[2]),
        (correct[0] + 1, correct[1], correct[2]),
        (correct[0] - 1, correct[1], correct[2]),
        (correct[0], correct[1], other_corner),
        (correct[0] + 1, opp_fill, other_corner),
    ]
    rng.shuffle(pool)
    distractors = []
    for p in pool:
        if p != correct and p not in distractors and len(distractors) < 4:
            distractors.append(p)
    choices = [correct] + distractors
    rng.shuffle(choices)
    ans_key = "ABCDE"[choices.index(correct)]

    fig, ax = setup_canvas("TIU FIGURAL — SERIAL (Tentukan bangun selanjutnya pada deret berikut)")

    def draw_item(bx, by, w, st):
        sides, fill, corner = st
        draw_poly(ax, bx + w / 2, by + w / 2, 0.34 * w, sides, rot_deg=90, fill=fill)
        c_map = {
            "TL": (bx + 0.16 * w, by + 0.84 * w),
            "TR": (bx + 0.84 * w, by + 0.84 * w),
            "BR": (bx + 0.84 * w, by + 0.16 * w),
            "BL": (bx + 0.16 * w, by + 0.16 * w),
        }
        ax.add_patch(patches.Circle(c_map[corner], 0.045 * w, facecolor="#1D63EC", edgecolor="black", lw=1.0))

    w, sx, gap = 1.45, 0.65, 0.35
    for i in range(4):
        bx = sx + i * (w + gap)
        draw_box(ax, bx, 3.25, w, w, label=f"({i + 1})")
        draw_item(bx, 3.25, w, state(i))
    draw_box(ax, sx + 4 * (w + gap), 3.25, w, w, label="(5)", is_question_mark=True)

    ow, ogap, osx = 1.35, 0.45, 0.65
    for i, st in enumerate(choices):
        bx = osx + i * (ow + ogap)
        draw_box(ax, bx, 0.55, ow, ow, label="ABCDE"[i])
        draw_item(bx, 0.55, ow, st)

    plt.savefig(out_path, bbox_inches="tight", pad_inches=0.15)
    plt.close(fig)

    pembahasan = (
        f"Kemampuan Figural (Serial): (1) Jumlah sisi poligon bertambah 1 pada tiap langkah ({start_sides} → {correct[0]} sisi); "
        f"(2) Warna bangun berganti selang-seling; (3) Titik biru berpindah searah jarum jam ke sudut berikutnya ({correct[2]}). "
        f"Pilihan yang tepat adalah {ans_key}."
    )
    return ans_key, pembahasan


# 3. ANALOGI A: Pencerminan (horizontal/vertikal) + invers warna
def build_analogi_mirror(rng: random.Random, out_path: str):
    shapes_pair_1 = rng.choice([("circle", "triangle"), ("square", "diamond")])
    shapes_pair_2 = ("square", "diamond") if shapes_pair_1 == ("circle", "triangle") else ("circle", "triangle")
    flip_dir = rng.choice(["horizontal", "vertical"])

    def draw_scene(bx, by, w, big_pos, big_sh, big_fill, sm_pos, sm_sh, sm_fill):
        coords = {
            "BL": (bx + 0.30 * w, by + 0.32 * w),
            "BR": (bx + 0.70 * w, by + 0.32 * w),
            "TL": (bx + 0.30 * w, by + 0.70 * w),
            "TR": (bx + 0.70 * w, by + 0.70 * w),
        }
        bx_c, by_c = coords[big_pos]
        if big_sh == "circle":
            ax.add_patch(patches.Circle((bx_c, by_c), 0.19 * w, facecolor=big_fill, edgecolor="black", lw=1.8))
        else:
            ax.add_patch(patches.Rectangle((bx_c - 0.17 * w, by_c - 0.17 * w), 0.34 * w, 0.34 * w, facecolor=big_fill, edgecolor="black", lw=1.8))

        sx_c, sy_c = coords[sm_pos]
        if sm_sh == "triangle":
            draw_poly(ax, sx_c, sy_c, 0.14 * w, 3, rot_deg=90, fill=sm_fill)
        else:
            draw_poly(ax, sx_c, sy_c, 0.14 * w, 4, rot_deg=0, fill=sm_fill)

    if flip_dir == "horizontal":
        g1 = ("BL", shapes_pair_1[0], "white", "TR", shapes_pair_1[1], "#1E293B")
        g2 = ("BR", shapes_pair_1[0], "#1E293B", "TL", shapes_pair_1[1], "white")
        g3 = ("BL", shapes_pair_2[0], "#1E293B", "TR", shapes_pair_2[1], "white")
        correct = ("BR", shapes_pair_2[0], "white", "TL", shapes_pair_2[1], "#1E293B")
        distractors = [
            ("BL", shapes_pair_2[0], "white", "TR", shapes_pair_2[1], "#1E293B"),
            ("BR", shapes_pair_2[0], "#1E293B", "TL", shapes_pair_2[1], "white"),
            ("BR", shapes_pair_2[0], "white", "TR", shapes_pair_2[1], "#1E293B"),
            ("TL", shapes_pair_2[0], "white", "BR", shapes_pair_2[1], "#1E293B"),
        ]
    else:
        g1 = ("BL", shapes_pair_1[0], "white", "TR", shapes_pair_1[1], "#1E293B")
        g2 = ("TL", shapes_pair_1[0], "#1E293B", "BR", shapes_pair_1[1], "white")
        g3 = ("BL", shapes_pair_2[0], "#1E293B", "TR", shapes_pair_2[1], "white")
        correct = ("TL", shapes_pair_2[0], "white", "BR", shapes_pair_2[1], "#1E293B")
        distractors = [
            ("BL", shapes_pair_2[0], "white", "TR", shapes_pair_2[1], "#1E293B"),
            ("TL", shapes_pair_2[0], "#1E293B", "BR", shapes_pair_2[1], "white"),
            ("BR", shapes_pair_2[0], "white", "TL", shapes_pair_2[1], "#1E293B"),
            ("TL", shapes_pair_2[0], "white", "TR", shapes_pair_2[1], "#1E293B"),
        ]

    choices = [correct] + distractors
    rng.shuffle(choices)
    ans_key = "ABCDE"[choices.index(correct)]

    fig, ax = setup_canvas("TIU FIGURAL — ANALOGI (Hubungan gambar 1 ke 2 sama dengan gambar 3 ke ?)")
    w = 1.45
    draw_box(ax, 0.55, 3.25, w, w, label="Gambar 1")
    draw_scene(0.55, 3.25, w, *g1)
    ax.text(2.22, 3.98, "→", fontsize=20, fontweight="bold", ha="center", va="center")

    draw_box(ax, 2.45, 3.25, w, w, label="Gambar 2")
    draw_scene(2.45, 3.25, w, *g2)

    ax.text(4.55, 3.98, "::", fontsize=20, fontweight="bold", color="#1D63EC", ha="center", va="center")

    draw_box(ax, 5.20, 3.25, w, w, label="Gambar 3")
    draw_scene(5.20, 3.25, w, *g3)
    ax.text(6.87, 3.98, "→", fontsize=20, fontweight="bold", ha="center", va="center")

    draw_box(ax, 7.10, 3.25, w, w, label="Gambar 4", is_question_mark=True)

    ow, ogap, osx = 1.35, 0.45, 0.65
    for i, st in enumerate(choices):
        bx = osx + i * (ow + ogap)
        draw_box(ax, bx, 0.55, ow, ow, label="ABCDE"[i])
        draw_scene(bx, 0.55, ow, *st)

    plt.savefig(out_path, bbox_inches="tight", pad_inches=0.15)
    plt.close(fig)

    arah_cermin = "horizontal (kiri ↔ kanan)" if flip_dir == "horizontal" else "vertikal (atas ↔ bawah)"
    pembahasan = (
        f"Kemampuan Figural (Analogi): Transformasi Gambar 1 ke Gambar 2 adalah pencerminan {arah_cermin} "
        f"sekaligus pembalikan warna (hitam ↔ putih) pada kedua bangun. Menerapkan aturan yang sama pada Gambar 3 menghasilkan {ans_key}."
    )
    return ans_key, pembahasan


# 4. ANALOGI B: Perubahan bangun luar + rotasi kuadran arsiran
def build_analogi_quadrant(rng: random.Random, out_path: str):
    q1 = rng.choice([0, 1, 2, 3])
    rot_step = rng.choice([1, -1])
    q2 = (q1 + rot_step) % 4
    q3 = (q1 + 2) % 4
    q4 = (q3 + rot_step) % 4

    correct = ("square", q4)
    distractors = [
        ("square", (q4 + 1) % 4),
        ("square", (q4 + 2) % 4),
        ("square", (q4 + 3) % 4),
        ("circle", q4),
    ]
    choices = [correct] + distractors
    rng.shuffle(choices)
    ans_key = "ABCDE"[choices.index(correct)]

    fig, ax = setup_canvas("TIU FIGURAL — ANALOGI (Tentukan pasangan gambar yang sepola)")

    def draw_quad(bx, by, w, outer, shaded_q):
        cx, cy = bx + w / 2, by + w / 2
        r = 0.34 * w
        if outer == "circle":
            q_angles = [(0, 90), (270, 360), (180, 270), (90, 180)]
            for idx_q, (t1, t2) in enumerate(q_angles):
                ax.add_patch(patches.Wedge((cx, cy), r, t1, t2, facecolor="#1E293B" if idx_q == shaded_q else "white", edgecolor="black", lw=1.6))
        else:
            q_offsets = [(0, 0), (0, -r), (-r, -r), (-r, 0)]
            for idx_q, (ox, oy) in enumerate(q_offsets):
                ax.add_patch(patches.Rectangle((cx + ox, cy + oy), r, r, facecolor="#1E293B" if idx_q == shaded_q else "white", edgecolor="black", lw=1.6))

    w = 1.45
    draw_box(ax, 0.55, 3.25, w, w, label="Gambar 1")
    draw_quad(0.55, 3.25, w, "circle", q1)
    ax.text(2.22, 3.98, "→", fontsize=20, fontweight="bold", ha="center", va="center")

    draw_box(ax, 2.45, 3.25, w, w, label="Gambar 2")
    draw_quad(2.45, 3.25, w, "square", q2)

    ax.text(4.55, 3.98, "::", fontsize=20, fontweight="bold", color="#1D63EC", ha="center", va="center")

    draw_box(ax, 5.20, 3.25, w, w, label="Gambar 3")
    draw_quad(5.20, 3.25, w, "circle", q3)
    ax.text(6.87, 3.98, "→", fontsize=20, fontweight="bold", ha="center", va="center")

    draw_box(ax, 7.10, 3.25, w, w, label="Gambar 4", is_question_mark=True)

    ow, ogap, osx = 1.35, 0.45, 0.65
    for i, (out_sh, sq_idx) in enumerate(choices):
        bx = osx + i * (ow + ogap)
        draw_box(ax, bx, 0.55, ow, ow, label="ABCDE"[i])
        draw_quad(bx, 0.55, ow, out_sh, sq_idx)

    plt.savefig(out_path, bbox_inches="tight", pad_inches=0.15)
    plt.close(fig)

    arah_rot = "searah jarum jam" if rot_step == 1 else "berlawanan arah jarum jam"
    pembahasan = (
        f"Kemampuan Figural (Analogi): Bingkai luar berubah dari lingkaran menjadi persegi bersekat empat, "
        f"sementara sektor arsiran hitam berotasi 90° {arah_rot}. Gambar 4 yang memenuhi kedua pola adalah {ans_key}."
    )
    return ans_key, pembahasan


# 5. PENALARAN MATRIKS A: Superposisi (Kolom 1 + Kolom 2 = Kolom 3)
def build_matriks_superposisi(rng: random.Random, out_path: str):
    row_sets = [
        (["H"], ["V"], ["H", "V"]),
        (["D1"], ["D2"], ["D1", "D2"]),
        (["SQ"], ["CI"], ["SQ", "CI"]),
    ]
    rng.shuffle(row_sets)
    target_c3 = tuple(sorted(row_sets[2][2]))
    grid = [
        [row_sets[0][0], row_sets[0][1], row_sets[0][2]],
        [row_sets[1][0], row_sets[1][1], row_sets[1][2]],
        [row_sets[2][0], row_sets[2][1], None],
    ]

    pool = [
        ("SQ", "H", "V"),
        ("CI", "H"),
        ("SQ", "D1"),
        ("CI", "V"),
        ("SQ", "CI"),
        ("H", "D1"),
    ]
    rng.shuffle(pool)
    distractors = []
    for p in pool:
        if tuple(sorted(p)) != target_c3 and p not in distractors and len(distractors) < 4:
            distractors.append(p)
    choices = [target_c3] + distractors
    rng.shuffle(choices)
    ans_key = "ABCDE"[choices.index(target_c3)]

    fig, ax = setup_canvas("TIU FIGURAL — PENALARAN MATRIKS (Lengkapi sel kosong pada matriks 3×3)")

    def draw_symbol(cx, cy, s, code):
        if "H" in code:
            ax.plot([cx - s, cx + s], [cy, cy], color="black", lw=2.2)
        if "V" in code:
            ax.plot([cx, cx], [cy - s, cy + s], color="black", lw=2.2)
        if "D1" in code:
            ax.plot([cx - s * 0.8, cx + s * 0.8], [cy - s * 0.8, cy + s * 0.8], color="black", lw=2.2)
        if "D2" in code:
            ax.plot([cx - s * 0.8, cx + s * 0.8], [cy + s * 0.8, cy - s * 0.8], color="black", lw=2.2)
        if "SQ" in code:
            ax.add_patch(patches.Rectangle((cx - s * 0.85, cy - s * 0.85), s * 1.7, s * 1.7, facecolor="none", edgecolor="black", lw=2.0))
        if "CI" in code:
            ax.add_patch(patches.Circle((cx, cy), s * 0.48, facecolor="none", edgecolor="black", lw=2.0))

    cw, gx0, gy0 = 0.78, 3.65, 4.55
    for r in range(3):
        for c in range(3):
            bx = gx0 + c * (cw + 0.08)
            by = gy0 - r * (cw + 0.08)
            is_q = grid[r][c] is None
            draw_box(ax, bx, by, cw, cw, is_question_mark=is_q, lw=1.4)
            if not is_q:
                draw_symbol(bx + cw / 2, by + cw / 2, cw * 0.32, grid[r][c])

    ow, ogap, osx = 1.35, 0.45, 0.65
    for i, code in enumerate(choices):
        bx = osx + i * (ow + ogap)
        draw_box(ax, bx, 0.55, ow, ow, label="ABCDE"[i])
        draw_symbol(bx + ow / 2, 0.55 + ow / 2, ow * 0.32, code)

    plt.savefig(out_path, bbox_inches="tight", pad_inches=0.15)
    plt.close(fig)

    pembahasan = (
        f"Kemampuan Figural (Penalaran Matriks): Pada setiap baris, gambar di kolom ke-3 merupakan penggabungan (superposisi) "
        f"elemen pada kolom ke-1 dan kolom ke-2. Menggabungkan baris ke-3 menghasilkan {ans_key}."
    )
    return ans_key, pembahasan


# 6. PENALARAN MATRIKS B: Latin Square Bentuk & Jumlah Elemen (1, 2, 3)
def build_matriks_latin(rng: random.Random, out_path: str):
    shapes = ["circle", "triangle", "square"]
    rng.shuffle(shapes)
    counts = [1, 2, 3]
    rng.shuffle(counts)

    full_grid = []
    for r in range(3):
        row = []
        for c in range(3):
            sh = shapes[(r + c) % 3]
            cnt = counts[(r + 2 * c) % 3]
            row.append((sh, cnt))
        full_grid.append(row)

    correct = full_grid[2][2]
    pool = [(sh, cnt) for sh in shapes for cnt in counts if (sh, cnt) != correct]
    rng.shuffle(pool)
    choices = [correct] + pool[:4]
    rng.shuffle(choices)
    ans_key = "ABCDE"[choices.index(correct)]

    fig, ax = setup_canvas("TIU FIGURAL — PENALARAN MATRIKS (Lengkapi sel kosong pada matriks 3×3)")

    def draw_multi(cx, cy, w, shape, count):
        offsets = {
            1: [(0, 0)],
            2: [(-0.20 * w, 0), (0.20 * w, 0)],
            3: [(-0.22 * w, -0.15 * w), (0.22 * w, -0.15 * w), (0, 0.20 * w)],
        }[count]
        r = 0.14 * w
        for ox, oy in offsets:
            if shape == "circle":
                ax.add_patch(patches.Circle((cx + ox, cy + oy), r, facecolor="white", edgecolor="black", lw=1.6))
            elif shape == "triangle":
                draw_poly(ax, cx + ox, cy + oy, r * 1.15, 3, rot_deg=90, fill="#1E293B", lw=1.4)
            elif shape == "square":
                ax.add_patch(patches.Rectangle((cx + ox - r * 0.9, cy + oy - r * 0.9), r * 1.8, r * 1.8, facecolor="white", edgecolor="black", lw=1.6))

    cw, gx0, gy0 = 0.78, 3.65, 4.55
    for r in range(3):
        for c in range(3):
            bx = gx0 + c * (cw + 0.08)
            by = gy0 - r * (cw + 0.08)
            is_q = r == 2 and c == 2
            draw_box(ax, bx, by, cw, cw, is_question_mark=is_q, lw=1.4)
            if not is_q:
                sh, cnt = full_grid[r][c]
                draw_multi(bx + cw / 2, by + cw / 2, cw, sh, cnt)

    ow, ogap, osx = 1.35, 0.45, 0.65
    for i, (sh, cnt) in enumerate(choices):
        bx = osx + i * (ow + ogap)
        draw_box(ax, bx, 0.55, ow, ow, label="ABCDE"[i])
        draw_multi(bx + ow / 2, 0.55 + ow / 2, ow, sh, cnt)

    plt.savefig(out_path, bbox_inches="tight", pad_inches=0.15)
    plt.close(fig)

    nama_bentuk = {"circle": "lingkaran putih", "triangle": "segitiga hitam", "square": "persegi putih"}[correct[0]]
    pembahasan = (
        f"Kemampuan Figural (Penalaran Matriks): Setiap baris dan setiap kolom selalu memuat tepat tiga jenis bangun "
        f"(lingkaran putih, segitiga hitam, persegi putih) dengan jumlah masing-masing 1, 2, dan 3 buah tanpa pengulangan. "
        f"Sel kanan bawah memerlukan {correct[1]} {nama_bentuk}, yaitu pilihan {ans_key}."
    )
    return ans_key, pembahasan


def main():
    parser = argparse.ArgumentParser(description="Generator Soal TIU Figural SKD CPNS 2026")
    parser.add_argument("--paket", type=int, default=1, help="Nomor paket tryout (menentukan seed unik)")
    parser.add_argument("--outdir", type=str, default=None, help="Direktori output kustom")
    args = parser.parse_args()

    out_dir = args.outdir or os.path.join("generated-figural", f"paket-{args.paket}")
    os.makedirs(out_dir, exist_ok=True)

    rng = random.Random(202600 + args.paket * 97)
    specs = [
        ("Perhatikan deret gambar di atas. Tentukan gambar kelima yang paling tepat untuk melengkapi tanda tanya (?) berdasarkan pola perubahan elemennya.", build_serial_arrow),
        ("Perhatikan barisan bangun datar di atas. Bangun manakah yang tepat untuk mengisi kotak kelima (?)", build_serial_polygon),
        ("Perhatikan pasangan Gambar 1 dan Gambar 2. Dengan menerapkan pola transformasi yang sama pada Gambar 3, tentukan Gambar 4 yang paling tepat.", build_analogi_mirror),
        ("Tentukan gambar yang paling tepat untuk menggantikan tanda tanya (?) agar memiliki hubungan analogi yang sama dengan pasangan gambar di sebelah kiri.", build_analogi_quadrant),
        ("Perhatikan susunan matriks 3×3 di atas. Gambar manakah yang paling tepat untuk mengisi kotak bertanda tanya (?) di sudut kanan bawah?", build_matriks_superposisi),
        ("Perhatikan matriks gambar 3×3 di atas. Tentukan gambar yang paling sesuai untuk melengkapi sel kosong bertanda tanya (?).", build_matriks_latin),
    ]

    rows = []
    for idx, (pertanyaan, builder_fn) in enumerate(specs, start=1):
        img_name = f"figural_p{args.paket}_{idx}.png"
        img_path = os.path.join(out_dir, img_name)
        kunci, pembahasan = builder_fn(rng, img_path)
        rows.append({
            "subtes": "TIU",
            "pertanyaan": pertanyaan,
            "opsi_a": "Gambar A",
            "opsi_b": "Gambar B",
            "opsi_c": "Gambar C",
            "opsi_d": "Gambar D",
            "opsi_e": "Gambar E",
            "kunci": kunci,
            "skor_a": "",
            "skor_b": "",
            "skor_c": "",
            "skor_d": "",
            "skor_e": "",
            "pembahasan": pembahasan,
            "image_url": "",
        })

    xlsx_path = os.path.join(out_dir, f"soal-figural-paket-{args.paket}.xlsx")
    df = pd.DataFrame(rows)
    with pd.ExcelWriter(xlsx_path, engine="openpyxl") as writer:
        df.to_excel(writer, sheet_name="Template SKD", index=False)

    print(f"Paket {args.paket} selesai dibuat di: {out_dir}")
    print(f"File Excel siap import: {xlsx_path}")


if __name__ == "__main__":
    main()
