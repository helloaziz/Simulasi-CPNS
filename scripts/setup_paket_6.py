import math
import os
import shutil
import pandas as pd
from PIL import Image, ImageDraw, ImageFont

BASE_DIR = "generated-figural"
TEMPLATE_XLSX = os.path.join(BASE_DIR, "paket-1-skd-lengkap-110soal.xlsx")

NAVY = "#0A2558"
BLUE = "#1D63EC"
LIGHT_BLUE = "#DBEAFE"
SLATE_DARK = "#0F172A"
SLATE_MID = "#475569"
SLATE_LIGHT = "#CBD5E1"
BG_BOX = "#F8FAFC"
WHITE = "#FFFFFF"
AMBER = "#D97706"


def get_font(size: int, bold: bool = False):
    candidates = [
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
    ]
    for path in candidates:
        if os.path.exists(path):
            return ImageFont.truetype(path, size)
    return ImageFont.load_default()


def create_canvas():
    S = 2
    W, H = 1400 * S, 460 * S
    img = Image.new("RGB", (W, H), WHITE)
    draw = ImageDraw.Draw(img)

    draw.rounded_rectangle([12 * S, 12 * S, W - 12 * S, H - 12 * S], radius=16 * S, outline=SLATE_LIGHT, width=3 * S)
    draw.line([695 * S, 28 * S, 695 * S, H - 28 * S], fill=SLATE_LIGHT, width=3 * S)

    f_head = get_font(18 * S, bold=True)
    draw.text((32 * S, 26 * S), "POLA / INSTRUKSI SOAL", fill=NAVY, font=f_head)
    draw.text((720 * S, 26 * S), "PILIHAN JAWABAN", fill=NAVY, font=f_head)
    return img, draw, S


def save_canvas(img: Image.Image, path: str):
    final = img.resize((1400, 460), Image.Resampling.LANCZOS)
    final.save(path, format="PNG", optimize=True)


def draw_option_boxes(draw, S, labels=("A", "B", "C", "D", "E")):
    f_lbl = get_font(18 * S, bold=True)
    centers = []
    for i, lbl in enumerate(labels):
        x0 = (718 + i * 132) * S
        y0 = 72 * S
        x1 = x0 + 120 * S
        y1 = 415 * S
        draw.rounded_rectangle([x0, y0, x1, y1], radius=12 * S, fill=BG_BOX, outline=SLATE_LIGHT, width=2 * S)
        bx0, by0, bx1, by1 = x0 + 42 * S, y0 + 12 * S, x0 + 78 * S, y0 + 46 * S
        draw.rounded_rectangle([bx0, by0, bx1, by1], radius=8 * S, fill=NAVY)
        bbox = draw.textbbox((0, 0), lbl, font=f_lbl)
        tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
        draw.text(((bx0 + bx1 - tw) / 2, (by0 + by1 - th) / 2 - 2 * S), lbl, fill=WHITE, font=f_lbl)
        centers.append(((x0 + x1) / 2, (by1 + y1) / 2))
    return centers


def draw_left_boxes(draw, S, count: int, labels=None, show_arrows=False):
    f_lbl = get_font(16 * S, bold=True)
    f_arr = get_font(22 * S, bold=True)
    total_w = 640
    gap = 14 if count == 5 else 24
    box_w = (total_w - gap * (count - 1)) // count
    start_x = 30
    centers = []
    for i in range(count):
        x0 = (start_x + i * (box_w + gap)) * S
        y0 = 85 * S
        x1 = x0 + box_w * S
        y1 = 400 * S
        is_q = labels and labels[i] == "?"
        draw.rounded_rectangle(
            [x0, y0, x1, y1],
            radius=12 * S,
            fill=LIGHT_BLUE if is_q else BG_BOX,
            outline=BLUE if is_q else SLATE_LIGHT,
            width=3 * S if is_q else 2 * S,
        )
        if labels:
            lbl = labels[i]
            bbox = draw.textbbox((0, 0), lbl, font=f_lbl)
            tw = bbox[2] - bbox[0]
            draw.text(((x0 + x1 - tw) / 2, y0 + 12 * S), lbl, fill=BLUE if is_q else SLATE_MID, font=f_lbl)
        if show_arrows and i < count - 1:
            ax = x1 + (gap * S) / 2
            ay = (y0 + y1) / 2
            draw.text((ax - 7 * S, ay - 14 * S), "→", fill=SLATE_MID, font=f_arr)
        centers.append(((x0 + x1) / 2, (y0 + 36 * S + y1) / 2))
    return centers


def rotate_pts(pts, cx, cy, deg):
    rad = math.radians(deg)
    cos_a, sin_a = math.cos(rad), math.sin(rad)
    return [
        (
            cx + (x - cx) * cos_a - (y - cy) * sin_a,
            cy + (x - cx) * sin_a + (y - cy) * cos_a,
        )
        for x, y in pts
    ]


def draw_poly_reg(draw, cx, cy, r, sides, rot_deg=-90, fill=None, outline=SLATE_DARK, width=4):
    pts = [
        (
            cx + r * math.cos(math.radians(rot_deg + k * 360 / sides)),
            cy + r * math.sin(math.radians(rot_deg + k * 360 / sides)),
        )
        for k in range(sides)
    ]
    draw.polygon(pts, fill=fill, outline=outline, width=width)
    return pts


def gen_paket_6(out_dir: str):
    # ==========================================================================
    # P6-1: Analogi Figural (Inversi Ukuran, Warna Solid/Outline, & Ruang Dalam-Luar)
    # ==========================================================================
    img, draw, S = create_canvas()
    f_q = get_font(44 * S, bold=True)
    lc = draw_left_boxes(draw, S, 4, labels=["A", "B", "C", "?"], show_arrows=False)
    f_sep = get_font(24 * S, bold=True)
    draw.text((182 * S, 225 * S), ":", fill=NAVY, font=f_sep)
    draw.text((342 * S, 225 * S), "=", fill=NAVY, font=f_sep)
    draw.text((502 * S, 225 * S), ":", fill=NAVY, font=f_sep)
    rc = draw_option_boxes(draw, S)

    def draw_p6_1_item(cx, cy, main_shape, big_main, solid_main, sub_shape, sub_count, sub_outside):
        r_main = (38 if big_main else 23) * S
        y_main = cy - (15 * S if sub_outside else 0)
        if main_shape == "tri":
            draw_poly_reg(draw, cx, y_main, r_main, 3, rot_deg=-90, fill=BLUE if solid_main else WHITE, outline=BLUE, width=4 * S)
        else:
            draw.rectangle([cx - r_main, y_main - r_main, cx + r_main, y_main + r_main], fill=BLUE if solid_main else WHITE, outline=BLUE, width=4 * S)

        r_sub = 8 * S
        y_sub = (cy + 30 * S) if sub_outside else (y_main + (6 * S if main_shape == "tri" else 0))
        xs = [cx] if sub_count == 1 else [cx - 16 * S, cx + 16 * S]
        for sx in xs:
            if sub_shape == "circle":
                draw.ellipse([sx - r_sub, y_sub - r_sub, sx + r_sub, y_sub + r_sub], fill=AMBER if not sub_outside else WHITE, outline=AMBER, width=3 * S)
            else:
                draw_poly_reg(draw, sx, y_sub, r_sub + 2 * S, 3, rot_deg=-90, fill=AMBER if not sub_outside else WHITE, outline=AMBER, width=3 * S)

    draw_p6_1_item(*lc[0], "tri", True, False, "circle", 1, False)
    draw_p6_1_item(*lc[1], "tri", False, True, "circle", 2, True)
    draw_p6_1_item(*lc[2], "sq", True, False, "tri", 1, False)
    draw.text((lc[3][0] - 14 * S, lc[3][1] - 26 * S), "?", fill=BLUE, font=f_q)

    # Kunci: C -> Persegi kecil solid + 2 segitiga kecil outline di luar bawah
    opts_p6_1 = [
        ("sq", True, True, "tri", 2, True),     # A: persegi tetap besar
        ("sq", False, False, "tri", 2, True),   # B: persegi tetap outline
        ("sq", False, True, "tri", 2, True),    # C: BENAR
        ("sq", False, True, "tri", 1, True),    # D: sub hanya 1
        ("sq", False, True, "circle", 2, True), # E: sub berubah jadi lingkaran
    ]
    for (cx, cy), args in zip(rc, opts_p6_1):
        draw_p6_1_item(cx, cy, *args)
    save_canvas(img, os.path.join(out_dir, "figural_p6_1.png"))

    # ==========================================================================
    # P6-2: Serial Figural (Rotasi Bertingkat +30, +60, +90, +120 & Garis Ekor +1)
    # ==========================================================================
    img, draw, S = create_canvas()
    lc = draw_left_boxes(draw, S, 5, labels=["1", "2", "3", "4", "?"], show_arrows=True)
    rc = draw_option_boxes(draw, S)

    def draw_pointer_tail(cx, cy, cw_deg, tails):
        shaft = [(0, 34), (0, -34)]
        head = [(-12, -20), (0, -38), (12, -20)]
        s_pts = rotate_pts([(cx + x * S, cy + y * S) for x, y in shaft], cx, cy, cw_deg)
        h_pts = rotate_pts([(cx + x * S, cy + y * S) for x, y in head], cx, cy, cw_deg)
        draw.line(s_pts, fill=NAVY, width=4 * S)
        draw.polygon(h_pts, fill=BLUE)
        for t in range(tails):
            ty = 28 - t * 9
            t_pts = rotate_pts([(cx - 11 * S, cy + ty * S), (cx + 11 * S, cy + ty * S)], cx, cy, cw_deg)
            draw.line(t_pts, fill=AMBER, width=3 * S)

    seq_p6_2 = [(0, 1), (30, 2), (90, 3), (180, 4)]
    for i, (deg, t) in enumerate(seq_p6_2):
        draw_pointer_tail(*lc[i], deg, t)
    draw.text((lc[4][0] - 14 * S, lc[4][1] - 26 * S), "?", fill=BLUE, font=f_q)

    # Kunci: A -> 180 + 120 = 300 deg CW (arah jam 10) dengan 5 garis ekor
    opts_p6_2 = [(300, 5), (270, 5), (300, 4), (330, 5), (240, 5)]
    for (cx, cy), (deg, t) in zip(rc, opts_p6_2):
        draw_pointer_tail(cx, cy, deg, t)
    save_canvas(img, os.path.join(out_dir, "figural_p6_2.png"))

    # ==========================================================================
    # P6-3: Ketidaksamaan Figural (Titik Dalam = Jumlah Sisi Poligon - 2)
    # ==========================================================================
    img, draw, S = create_canvas()
    draw.rounded_rectangle([32 * S, 90 * S, 660 * S, 395 * S], radius=14 * S, fill=BG_BOX, outline=SLATE_LIGHT, width=2 * S)
    lines = [
        "Perhatikan kelima gambar (A, B, C, D, E) di sebelah kanan.",
        "Empat gambar mengikuti aturan hubungan yang sama antara",
        "jumlah sisi bangun segi banyak dengan jumlah titik di",
        "bagian dalamnya.",
        "",
        "Tentukan SATU gambar yang tidak mengikuti aturan tersebut!",
    ]
    for idx, line in enumerate(lines):
        draw.text((54 * S, (125 + idx * 38) * S), line, fill=NAVY if idx == 5 else SLATE_DARK, font=get_font(17 * S, bold=(idx == 5)))

    rc = draw_option_boxes(draw, S)
    dot_offsets = {
        1: [(0, 0)],
        2: [(-11, 0), (11, 0)],
        3: [(0, -10), (-11, 9), (11, 9)],
        4: [(-11, -10), (11, -10), (-11, 10), (11, 10)],
    }
    specs_p6_3 = [
        (3, 1, -90),  # A: segitiga (3 sisi) -> 1 titik
        (4, 2, -45),  # B: persegi (4 sisi) -> 2 titik
        (5, 3, -90),  # C: segilima (5 sisi) -> 3 titik
        (6, 3, -90),  # D: BENAR (segienam 6 sisi, tapi hanya 3 titik -> seharusnya 4)
        (6, 4, -90),  # E: segienam (6 sisi) -> 4 titik
    ]
    for (cx, cy), (sides, dots, rot) in zip(rc, specs_p6_3):
        draw_poly_reg(draw, cx, cy, 42 * S, sides, rot_deg=rot, fill=WHITE, outline=NAVY, width=4 * S)
        y_adj = 6 * S if sides == 3 else 0
        for dx, dy in dot_offsets[dots]:
            r = 5 * S
            draw.ellipse([cx + dx * S - r, cy + y_adj + dy * S - r, cx + dx * S + r, cy + y_adj + dy * S + r], fill=BLUE)
    save_canvas(img, os.path.join(out_dir, "figural_p6_3.png"))

    # ==========================================================================
    # P6-4: Matriks 3x3 (Rotasi 90° CW + Penambahan 1 Titik Tiap Kolom ke Kanan)
    # ==========================================================================
    img, draw, S = create_canvas()
    rc = draw_option_boxes(draw, S)

    def draw_mat_cell(cx, cy, kind, deg, dots, is_q=False):
        if is_q:
            draw.text((cx - 12 * S, cy - 22 * S), "?", fill=BLUE, font=get_font(36 * S, bold=True))
            return
        if kind == "needle":
            r = 28 * S
            draw.ellipse([cx - r, cy - r, cx + r, cy + r], fill=WHITE, outline=SLATE_DARK, width=3 * S)
            p2 = rotate_pts([(cx, cy - 23 * S)], cx, cy, deg)[0]
            draw.line([cx, cy, p2[0], p2[1]], fill=BLUE, width=4 * S)
        elif kind == "L":
            raw = [(-14, -22), (-2, -22), (-2, 10), (16, 10), (16, 22), (-14, 22)]
            pts = rotate_pts([(cx + x * S, cy + y * S) for x, y in raw], cx, cy, deg)
            draw.polygon(pts, fill=BLUE, outline=NAVY, width=2 * S)
        elif kind == "arrow":
            shaft = rotate_pts([(cx, cy + 22 * S), (cx, cy - 18 * S)], cx, cy, deg)
            head = rotate_pts([(cx - 11 * S, cy - 8 * S), (cx, cy - 24 * S), (cx + 11 * S, cy - 8 * S)], cx, cy, deg)
            draw.line(shaft, fill=NAVY, width=4 * S)
            draw.polygon(head, fill=BLUE)

        for k in range(dots):
            dx = cx - (dots - 1) * 7 * S + k * 14 * S
            dy = cy + 38 * S
            r = 4 * S
            draw.ellipse([dx - r, dy - r, dx + r, dy + r], fill=AMBER)

    grid_x0, grid_y0, cell = 175 * S, 78 * S, 112 * S
    mat_p6_4 = [
        [("needle", 0, 1), ("needle", 90, 2), ("needle", 180, 3)],
        [("L", 0, 1), ("L", 90, 2), ("L", 180, 3)],
        [("arrow", 0, 1), ("arrow", 90, 2), ("arrow", 180, 3)],
    ]
    for r_idx in range(3):
        for c_idx in range(3):
            x0 = grid_x0 + c_idx * cell
            y0 = grid_y0 + r_idx * cell
            is_q = r_idx == 2 and c_idx == 2
            draw.rectangle(
                [x0, y0, x0 + cell, y0 + cell],
                fill=LIGHT_BLUE if is_q else BG_BOX,
                outline=BLUE if is_q else SLATE_LIGHT,
                width=3 * S if is_q else 2 * S,
            )
            knd, dg, dt = mat_p6_4[r_idx][c_idx]
            draw_mat_cell(x0 + cell / 2, y0 + cell / 2, knd, dg, dt, is_q=is_q)

    # Kunci: B -> panah menghadap bawah (180 deg) dengan 3 titik
    opts_p6_4 = [
        ("arrow", 180, 2), # A: titik kurang
        ("arrow", 180, 3), # B: BENAR
        ("arrow", 270, 3), # C: menghadap kiri
        ("arrow", 0, 3),   # D: menghadap atas
        ("L", 180, 3),     # E: bentuk salah
    ]
    for (cx, cy), (knd, dg, dt) in zip(rc, opts_p6_4):
        draw_mat_cell(cx, cy, knd, dg, dt)
    save_canvas(img, os.path.join(out_dir, "figural_p6_4.png"))

    # ==========================================================================
    # P6-5: Pencerminan Horizontal lalu Rotasi 90° Searah Jarum Jam pada Figur P
    # ==========================================================================
    img, draw, S = create_canvas()
    draw.rounded_rectangle([32 * S, 85 * S, 660 * S, 400 * S], radius=14 * S, fill=BG_BOX, outline=SLATE_LIGHT, width=2 * S)
    draw.text((54 * S, 108 * S), "Figur Awal:", fill=NAVY, font=get_font(17 * S, bold=True))
    draw.text((250 * S, 145 * S), "1. Dicerminkan terhadap sumbu horizontal", fill=SLATE_DARK, font=get_font(16 * S))
    draw.text((250 * S, 185 * S), "2. Diputar 90° searah jarum jam", fill=SLATE_DARK, font=get_font(16 * S))
    draw.text((250 * S, 245 * S), "Manakah hasil transformasi yang tepat?", fill=BLUE, font=get_font(17 * S, bold=True))

    def tr_p(x, y, mode):
        if mode == "orig":
            return x, y
        if mode == "flipH_rot90CW":
            fx, fy = x, -y
            return fy, -fx
        if mode == "flipH":
            return x, -y
        if mode == "rot90CW":
            return y, -x
        if mode == "flipV_rot90CW":
            fx, fy = -x, y
            return fy, -fx
        return -x, -y  # rot180

    def draw_P_fig(cx, cy, mode):
        sc = 46 * S
        to_scr = lambda p: (cx + p[0] * sc, cy - p[1] * sc)
        s1, s2 = tr_p(-0.30, -0.65, mode), tr_p(-0.30, 0.65, mode)
        b_pts = [
            tr_p(-0.30, 0.65, mode),
            tr_p(0.35, 0.65, mode),
            tr_p(0.35, 0.10, mode),
            tr_p(-0.30, 0.10, mode),
        ]
        dot = tr_p(-0.55, -0.45, mode)
        draw.polygon([to_scr(p) for p in b_pts], fill=LIGHT_BLUE, outline=BLUE, width=4 * S)
        draw.line([to_scr(s1), to_scr(s2)], fill=NAVY, width=6 * S)
        dc = to_scr(dot)
        r = 7 * S
        draw.ellipse([dc[0] - r, dc[1] - r, dc[0] + r, dc[1] + r], fill=AMBER)

    draw_P_fig(140 * S, 255 * S, "orig")
    rc = draw_option_boxes(draw, S)
    # Kunci: D -> "flipH_rot90CW"
    modes_p6_5 = ["rot90CW", "flipH", "flipV_rot90CW", "flipH_rot90CW", "rot180"]
    for (cx, cy), m in zip(rc, modes_p6_5):
        draw_P_fig(cx, cy, m)
    save_canvas(img, os.path.join(out_dir, "figural_p6_5.png"))

    # ==========================================================================
    # P6-6: Serial Multi-Komponen (Penunjuk Sudut CCW + Lingkaran 1..5 Selang-seling Warna)
    # ==========================================================================
    img, draw, S = create_canvas()
    lc = draw_left_boxes(draw, S, 5, labels=["1", "2", "3", "4", "?"], show_arrows=True)
    rc = draw_option_boxes(draw, S)

    def draw_multi_box(cx, cy, corner_ccw, count, is_blue):
        r = 44 * S
        draw.rectangle([cx - r, cy - r, cx + r, cy + r], fill=WHITE, outline=SLATE_DARK, width=2 * S)
        # 0: TR, 1: TL, 2: BL, 3: BR
        tri_corners = [
            [(cx + r, cy - r), (cx + r - 18 * S, cy - r), (cx + r, cy - r + 18 * S)],
            [(cx - r, cy - r), (cx - r + 18 * S, cy - r), (cx - r, cy - r + 18 * S)],
            [(cx - r, cy + r), (cx - r + 18 * S, cy + r), (cx - r, cy + r - 18 * S)],
            [(cx + r, cy + r), (cx + r - 18 * S, cy + r), (cx + r, cy + r - 18 * S)],
        ]
        draw.polygon(tri_corners[corner_ccw], fill=NAVY)

        pos_map = {
            1: [(0, 0)],
            2: [(-12, 0), (12, 0)],
            3: [(0, -12), (-12, 10), (12, 10)],
            4: [(-12, -12), (12, -12), (-12, 12), (12, 12)],
            5: [(-14, -14), (14, -14), (0, 0), (-14, 14), (14, 14)],
        }
        col = BLUE if is_blue else AMBER
        for dx, dy in pos_map[count]:
            dr = 5.5 * S
            draw.ellipse([cx + dx * S - dr, cy + dy * S - dr, cx + dx * S + dr, cy + dy * S + dr], fill=col)

    seq_p6_6 = [(0, 1, True), (1, 2, False), (2, 3, True), (3, 4, False)]
    for i, (cr, cnt, bl) in enumerate(seq_p6_6):
        draw_multi_box(*lc[i], cr, cnt, bl)
    draw.text((lc[4][0] - 14 * S, lc[4][1] - 26 * S), "?", fill=BLUE, font=f_q)

    # Kunci: E -> corner=0 (Kanan-Atas), 5 lingkaran biru
    opts_p6_6 = [
        (1, 5, True),  # A: sudut kiri-atas
        (0, 5, False), # B: warna oranye
        (0, 4, True),  # C: jumlah tetap 4
        (2, 5, True),  # D: sudut kiri-bawah
        (0, 5, True),  # E: BENAR
    ]
    for (cx, cy), (cr, cnt, bl) in zip(rc, opts_p6_6):
        draw_multi_box(cx, cy, cr, cnt, bl)
    save_canvas(img, os.path.join(out_dir, "figural_p6_6.png"))


FIGURAL_META_6 = [
    {
        "pertanyaan": "[FIGURAL - ANALOGI] Perhatikan hubungan perubahan bentuk, ukuran, dan posisi elemen dari gambar A ke gambar B, lalu tentukan gambar (?) yang memiliki hubungan serupa dengan gambar C!",
        "opsi_a": "Gambar A",
        "opsi_b": "Gambar B",
        "opsi_c": "Gambar C",
        "opsi_d": "Gambar D",
        "opsi_e": "Gambar E",
        "kunci": "C",
        "pembahasan": "Dari A ke B terjadi tiga perubahan serentak: (1) bangun luar mengecil dan berubah dari putih bergaris tepi biru menjadi biru solid; (2) bangun kecil di dalam keluar ke bagian bawah bangun utama dan berubah menjadi putih bergaris tepi oranye; (3) jumlah bangun kecil bertambah dari 1 menjadi 2. Menerapkan aturan yang sama pada persegi di C menghasilkan persegi kecil biru solid dengan 2 segitiga kecil outline oranye di bawahnya — sesuai dengan Gambar C.",
    },
    {
        "pertanyaan": "[FIGURAL - SERIAL] Perhatikan arah perputaran panah dan penambahan garis melintang pada ekornya dari kotak 1 sampai 4. Gambar manakah yang tepat untuk mengisi kotak tanda tanya (?)?",
        "opsi_a": "Gambar A",
        "opsi_b": "Gambar B",
        "opsi_c": "Gambar C",
        "opsi_d": "Gambar D",
        "opsi_e": "Gambar E",
        "kunci": "A",
        "pembahasan": "Panah berputar searah jarum jam dengan sudut pertambahan bertingkat: +30° (0° → 30°), +60° (30° → 90°), +90° (90° → 180°), sehingga langkah berikutnya adalah +120° (180° + 120° = 300°, mengarah ke kiri atas / arah pukul 10). Bersamaan dengan itu, jumlah garis ekor bertambah 1 setiap langkah dari 1 menjadi 5 garis — sesuai dengan Gambar A.",
    },
    {
        "pertanyaan": "[FIGURAL - KETIDAKSAMAAN] Perhatikan kelima gambar (A, B, C, D, E). Empat gambar memiliki hubungan matematis yang sama antara jumlah sisi poligon luar dengan jumlah titik di dalamnya. Manakah satu gambar yang berbeda?",
        "opsi_a": "Gambar A",
        "opsi_b": "Gambar B",
        "opsi_c": "Gambar C",
        "opsi_d": "Gambar D",
        "opsi_e": "Gambar E",
        "kunci": "D",
        "pembahasan": "Aturan pada empat gambar yang konsisten adalah jumlah titik di dalam sama dengan (jumlah sisi poligon − 2): A (3 sisi → 1 titik), B (4 sisi → 2 titik), C (5 sisi → 3 titik), dan E (6 sisi → 4 titik). Gambar D berbentuk segienam (6 sisi) tetapi hanya berisi 3 titik (seharusnya 4 titik), sehingga Gambar D berbeda.",
    },
    {
        "pertanyaan": "[FIGURAL - MATRIKS 3×3] Amati pola pergerakan objek dan perubahan jumlah titik pada setiap baris matriks 3×3 berikut. Gambar manakah yang tepat untuk mengisi sel kosong bertanda tanya (?) di kanan bawah?",
        "opsi_a": "Gambar A",
        "opsi_b": "Gambar B",
        "opsi_c": "Gambar C",
        "opsi_d": "Gambar D",
        "opsi_e": "Gambar E",
        "kunci": "B",
        "pembahasan": "Pada setiap baris dari kiri ke kanan, objek utama selalu berputar 90° searah jarum jam dan jumlah titik oranye di bawahnya bertambah 1 (1 → 2 → 3). Pada baris ketiga, panah menghadap ke atas (1 titik) → menghadap ke kanan (2 titik) → menghadap vertikal ke bawah dengan 3 titik — sesuai dengan Gambar B.",
    },
    {
        "pertanyaan": "[FIGURAL - TRANSFORMASI] Figur pada panel kiri dicerminkan terhadap sumbu horizontal, kemudian hasilnya diputar 90° searah jarum jam. Manakah gambar hasil akhir yang benar?",
        "opsi_a": "Gambar A",
        "opsi_b": "Gambar B",
        "opsi_c": "Gambar C",
        "opsi_d": "Gambar D",
        "opsi_e": "Gambar E",
        "kunci": "D",
        "pembahasan": "Langkah 1: Pencerminan terhadap sumbu horizontal membalik posisi atas-bawah sehingga kotak kepala berada di kanan bawah dan titik oranye berada di kiri atas. Langkah 2: Rotasi 90° searah jarum jam memposisikan batang utama mendatar di bagian atas, kotak kepala menggantung di sisi kiri bawah, dan titik oranye berada di kanan atas — sesuai dengan Gambar D.",
    },
    {
        "pertanyaan": "[FIGURAL - SERIAL] Perhatikan perpindahan segitiga penunjuk di sudut kotak serta perubahan jumlah dan warna lingkaran di tengah pada urutan 1 sampai 4. Gambar manakah yang melengkapi kotak ke-5 (?)?",
        "opsi_a": "Gambar A",
        "opsi_b": "Gambar B",
        "opsi_c": "Gambar C",
        "opsi_d": "Gambar D",
        "opsi_e": "Gambar E",
        "kunci": "E",
        "pembahasan": "Ada dua pola yang berjalan serentak: (1) segitiga hitam di sudut berpindah berlawanan arah jarum jam satu sudut setiap langkah (kanan-atas → kiri-atas → kiri-bawah → kanan-bawah → kembali ke kanan-atas); (2) jumlah lingkaran bertambah 1 setiap langkah (1 → 2 → 3 → 4 → 5) dengan warna bergantian biru dan oranye (langkah ke-5 berwarna biru) — sesuai dengan Gambar E.",
    },
]


def build_paket_6():
    pkg_dir = os.path.join(BASE_DIR, "paket-6")
    os.makedirs(pkg_dir, exist_ok=True)

    raw_name = "paket-6-skd-teks-104soal.xlsx"
    root_raw = os.path.join(BASE_DIR, raw_name)
    dst_raw = os.path.join(pkg_dir, raw_name)
    if os.path.exists(root_raw):
        shutil.move(root_raw, dst_raw)

    if not os.path.exists(dst_raw):
        raise FileNotFoundError(f"File teks tidak ditemukan: {dst_raw}")

    gen_paket_6(pkg_dir)

    xl_tmpl = pd.ExcelFile(TEMPLATE_XLSX)
    sheet_name = xl_tmpl.sheet_names[0]
    df_tmpl = pd.read_excel(TEMPLATE_XLSX, sheet_name=sheet_name)
    cols = list(df_tmpl.columns)

    xl_raw = pd.ExcelFile(dst_raw)
    raw_sheet = sheet_name if sheet_name in xl_raw.sheet_names else xl_raw.sheet_names[0]
    df_raw = pd.read_excel(dst_raw, sheet_name=raw_sheet)
    df_raw["subtes"] = df_raw["subtes"].astype(str).str.strip().str.upper()

    twk_df = df_raw[df_raw["subtes"] == "TWK"].copy()
    tiu_df = df_raw[df_raw["subtes"] == "TIU"].copy()
    tkp_df = df_raw[df_raw["subtes"] == "TKP"].copy()

    if len(twk_df) != 30 or len(tiu_df) != 29 or len(tkp_df) != 45:
        raise ValueError(
            f"Komposisi Paket 6 tidak sesuai (TWK={len(twk_df)}, TIU={len(tiu_df)}, TKP={len(tkp_df)})"
        )

    fig_rows = []
    for item in FIGURAL_META_6:
        row = {c: None for c in cols}
        row["subtes"] = "TIU"
        row["pertanyaan"] = item["pertanyaan"]
        row["opsi_a"] = item["opsi_a"]
        row["opsi_b"] = item["opsi_b"]
        row["opsi_c"] = item["opsi_c"]
        row["opsi_d"] = item["opsi_d"]
        row["opsi_e"] = item["opsi_e"]
        if "kunci_jawaban" in row:
            row["kunci_jawaban"] = item["kunci"]
        if "kunci" in row:
            row["kunci"] = item["kunci"]
        if "pembahasan" in row:
            row["pembahasan"] = item["pembahasan"]
        for sc in ["skor_a", "skor_b", "skor_c", "skor_d", "skor_e"]:
            if sc in row:
                opt_letter = sc.split("_")[1].upper()
                row[sc] = 5 if opt_letter == item["kunci"] else 0
        fig_rows.append(row)

    df_fig = pd.DataFrame(fig_rows, columns=cols)

    for part in (twk_df, tiu_df, tkp_df):
        for c in cols:
            if c not in part.columns:
                part[c] = None

    df_final = pd.concat(
        [twk_df[cols], tiu_df[cols], df_fig[cols], tkp_df[cols]],
        ignore_index=True,
    )

    if "no" in df_final.columns:
        df_final["no"] = range(1, len(df_final) + 1)
    if "nomor" in df_final.columns:
        df_final["nomor"] = range(1, len(df_final) + 1)

    out_xlsx = os.path.join(pkg_dir, "paket-6-skd-lengkap-110soal.xlsx")
    with pd.ExcelWriter(out_xlsx, engine="openpyxl") as writer:
        df_final.to_excel(writer, sheet_name=sheet_name, index=False)

    tkp_part = df_final[df_final["subtes"] == "TKP"]
    bad_tkp = [
        i + 1
        for i, r in tkp_part.iterrows()
        if sorted([int(r[c]) for c in ["skor_a", "skor_b", "skor_c", "skor_d", "skor_e"]]) != [1, 2, 3, 4, 5]
    ]
    print("=== AUDIT PAKET 6 ===")
    print("Output Excel :", out_xlsx)
    print("Gambar PNG   :", sorted([f for f in os.listdir(pkg_dir) if f.endswith(".png")]))
    print("Total baris  :", len(df_final), "| Subtes:", df_final["subtes"].value_counts().to_dict())
    print("Duplikat soal:", int(df_final["pertanyaan"].duplicated().sum()), "| Baris TKP invalid:", bad_tkp)


if __name__ == "__main__":
    build_paket_6()
