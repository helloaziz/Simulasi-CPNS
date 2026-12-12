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
    S = 2  # 2x supersampling untuk garis tajam anti-aliased
    W, H = 1400 * S, 460 * S
    img = Image.new("RGB", (W, H), WHITE)
    draw = ImageDraw.Draw(img)

    # Frame luar & garis pemisah tengah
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
        # Badge huruf opsi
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
    res = []
    for x, y in pts:
        dx, dy = x - cx, y - cy
        rx = cx + dx * cos_a - dy * sin_a
        ry = cy + dx * sin_a + dy * cos_a
        res.append((rx, ry))
    return res


def draw_poly_reg(draw, cx, cy, r, sides, rot_deg=-90, fill=None, outline=SLATE_DARK, width=4):
    pts = []
    for k in range(sides):
        ang = math.radians(rot_deg + k * 360 / sides)
        pts.append((cx + r * math.cos(ang), cy + r * math.sin(ang)))
    draw.polygon(pts, fill=fill, outline=outline, width=width)
    return pts


def draw_dots(draw, S, cx, cy, count, color):
    offsets = {
        1: [(0, 0)],
        2: [(-12, 0), (12, 0)],
        3: [(0, -11), (-12, 10), (12, 10)],
        4: [(-11, -11), (11, -11), (-11, 11), (11, 11)],
        5: [(-13, -13), (13, -13), (0, 0), (-13, 13), (13, 13)],
    }
    for dx, dy in offsets[count]:
        r = 4.5 * S
        draw.ellipse([cx + dx * S - r, cy + dy * S - r, cx + dx * S + r, cy + dy * S + r], fill=color)


# ==============================================================================
# GENERATOR GAMBAR PAKET 4 (6 SOAL)
# ==============================================================================
def gen_paket_4(out_dir: str):
    # P4-1: Analogi Figural (Rotasi 90 deg CW + Inversi Warna + Titik +1)
    img, draw, S = create_canvas()
    l_centers = draw_left_boxes(draw, S, 4, labels=["A", "B", "C", "?"], show_arrows=False)
    f_sep = get_font(24 * S, bold=True)
    draw.text((182 * S, 225 * S), ":", fill=NAVY, font=f_sep)
    draw.text((342 * S, 225 * S), "=", fill=NAVY, font=f_sep)
    draw.text((502 * S, 225 * S), ":", fill=NAVY, font=f_sep)
    r_centers = draw_option_boxes(draw, S)

    def draw_L(cx, cy, deg, solid, dots):
        # Bentuk L standar tegak
        raw = [(-22, -32), (-4, -32), (-4, 14), (24, 14), (24, 32), (-22, 32)]
        pts = rotate_pts([(cx + x * S, cy + y * S) for x, y in raw], cx, cy, deg)
        draw.polygon(pts, fill=BLUE if solid else WHITE, outline=BLUE, width=4 * S)
        # Titik di dekat sudut siku L
        dpos = rotate_pts([(cx - 13 * S, cy + 23 * S)], cx, cy, deg)[0]
        for k in range(dots):
            off = (k - (dots - 1) / 2) * 11 * S
            p = rotate_pts([(cx + (-13 + k * 10) * S, cy + 23 * S)], cx, cy, deg)[0]
            r = 3.5 * S
            draw.ellipse([p[0] - r, p[1] - r, p[0] + r, p[1] + r], fill=WHITE if solid else BLUE)

    def draw_T(cx, cy, deg, solid, dots):
        raw = [(-28, -28), (28, -28), (28, -10), (9, -10), (9, 30), (-9, 30), (-9, -10), (-28, -10)]
        pts = rotate_pts([(cx + x * S, cy + y * S) for x, y in raw], cx, cy, deg)
        draw.polygon(pts, fill=BLUE if solid else WHITE, outline=BLUE, width=4 * S)
        for k in range(dots):
            p = rotate_pts([(cx + (-14 + k * 14) * S, cy - 19 * S)], cx, cy, deg)[0]
            r = 3.5 * S
            draw.ellipse([p[0] - r, p[1] - r, p[0] + r, p[1] + r], fill=WHITE if solid else BLUE)

    draw_L(*l_centers[0], deg=0, solid=True, dots=1)
    draw_L(*l_centers[1], deg=90, solid=False, dots=2)
    draw_T(*l_centers[2], deg=0, solid=True, dots=2)
    f_q = get_font(44 * S, bold=True)
    draw.text((l_centers[3][0] - 14 * S, l_centers[3][1] - 26 * S), "?", fill=BLUE, font=f_q)

    # Opsi A..E (Kunci: D -> deg=90 CW, solid=False, dots=3)
    opts_p4_1 = [
        (90, True, 3),    # A: lupa inversi warna
        (270, False, 3),  # B: rotasi CCW
        (90, False, 2),   # C: titik tetap 2
        (90, False, 3),   # D: BENAR (90 CW, outline, 3 titik)
        (180, False, 3),  # E: rotasi 180
    ]
    for (cx, cy), (deg, solid, dots) in zip(r_centers, opts_p4_1):
        draw_T(cx, cy, deg=deg, solid=solid, dots=dots)
    save_canvas(img, os.path.join(out_dir, "figural_p4_1.png"))

    # P4-2: Serial Figural (Sudut jarum +45, +90, +135, +180 & lingkaran kecil +1)
    img, draw, S = create_canvas()
    l_centers = draw_left_boxes(draw, S, 5, labels=["1", "2", "3", "4", "?"], show_arrows=True)
    r_centers = draw_option_boxes(draw, S)

    def draw_clock_item(cx, cy, angle_cw_from_top, dots):
        r = 34 * S
        draw.ellipse([cx - r, cy - r, cx + r, cy + r], fill=WHITE, outline=SLATE_DARK, width=3 * S)
        rad = math.radians(angle_cw_from_top - 90)
        ex, ey = cx + (r - 6 * S) * math.cos(rad), cy + (r - 6 * S) * math.sin(rad)
        draw.line([cx, cy, ex, ey], fill=BLUE, width=4 * S)
        draw.ellipse([cx - 4 * S, cy - 4 * S, cx + 4 * S, cy + 4 * S], fill=NAVY)
        for k in range(dots):
            dx = cx - 28 * S + k * 14 * S
            dy = cy + 52 * S
            draw.ellipse([dx - 4 * S, dy - 4 * S, dx + 4 * S, dy + 4 * S], fill=AMBER)

    seq_p4_2 = [(0, 1), (45, 2), (135, 3), (270, 4)]
    for i, (ang, d) in enumerate(seq_p4_2):
        draw_clock_item(*l_centers[i], ang, d)
    draw.text((l_centers[4][0] - 14 * S, l_centers[4][1] - 26 * S), "?", fill=BLUE, font=f_q)

    # Kunci: B -> 270 + 180 = 450 % 360 = 90 deg (kanan), 5 titik
    opts_p4_2 = [(315, 5), (90, 5), (90, 4), (180, 5), (45, 5)]
    for (cx, cy), (ang, d) in zip(r_centers, opts_p4_2):
        draw_clock_item(cx, cy, ang, d)
    save_canvas(img, os.path.join(out_dir, "figural_p4_2.png"))

    # P4-3: Ketidaksamaan Figural (Poligon N sisi punya N-2 garis dari pusat; E punya 4 sisi & 3 garis)
    img, draw, S = create_canvas()
    f_txt = get_font(17 * S, bold=False)
    f_bold = get_font(18 * S, bold=True)
    draw.rounded_rectangle([32 * S, 90 * S, 660 * S, 395 * S], radius=14 * S, fill=BG_BOX, outline=SLATE_LIGHT, width=2 * S)
    lines = [
        "Perhatikan kelima gambar (A, B, C, D, E) di sebelah kanan.",
        "Empat gambar memiliki hubungan matematis yang sama",
        "antara jumlah sisi poligon luar dengan jumlah garis",
        "di bagian dalamnya.",
        "",
        "Tentukan SATU gambar yang tidak mengikuti pola tersebut!",
    ]
    for idx, line in enumerate(lines):
        draw.text((54 * S, (125 + idx * 38) * S), line, fill=NAVY if idx == 5 else SLATE_DARK, font=f_bold if idx == 5 else f_txt)

    r_centers = draw_option_boxes(draw, S)
    specs_p4_3 = [
        (3, 1, -90),  # A: segitiga (3 sisi) -> 1 garis
        (4, 2, -45),  # B: persegi (4 sisi) -> 2 garis
        (5, 3, -90),  # C: segilima (5 sisi) -> 3 garis
        (6, 4, -90),  # D: segienam (6 sisi) -> 4 garis
        (4, 3, -45),  # E: BENAR (persegi 4 sisi, tapi 3 garis -> salah aturan)
    ]
    for (cx, cy), (sides, inner_lines, rot) in zip(r_centers, specs_p4_3):
        pts = draw_poly_reg(draw, cx, cy, 42 * S, sides, rot_deg=rot, fill=WHITE, outline=NAVY, width=4 * S)
        for k in range(inner_lines):
            px, py = pts[k]
            draw.line([cx, cy, px, py], fill=BLUE, width=3 * S)
        draw.ellipse([cx - 4 * S, cy - 4 * S, cx + 4 * S, cy + 4 * S], fill=NAVY)
    save_canvas(img, os.path.join(out_dir, "figural_p4_3.png"))

    # P4-4: Matriks 3x3 (XOR / Symmetric Difference)
    img, draw, S = create_canvas()
    r_centers = draw_option_boxes(draw, S)

    def draw_xor_cell(cx, cy, elems, is_q=False):
        r = 34 * S
        if is_q:
            draw.text((cx - 12 * S, cy - 22 * S), "?", fill=BLUE, font=get_font(36 * S, bold=True))
            return
        if "box" in elems:
            draw.rectangle([cx - r, cy - r, cx + r, cy + r], outline=SLATE_DARK, width=3 * S)
        if "v" in elems:
            draw.line([cx, cy - r, cx, cy + r], fill=BLUE, width=4 * S)
        if "h" in elems:
            draw.line([cx - r, cy, cx + r, cy], fill=BLUE, width=4 * S)
        if "htop" in elems:
            draw.line([cx - r, cy - r, cx + r, cy - r], fill=BLUE, width=4 * S)
        if "hbot" in elems:
            draw.line([cx - r, cy + r, cx + r, cy + r], fill=BLUE, width=4 * S)
        if "d1" in elems:
            draw.line([cx - r, cy - r, cx + r, cy + r], fill=BLUE, width=4 * S)
        if "d2" in elems:
            draw.line([cx - r, cy + r, cx + r, cy - r], fill=BLUE, width=4 * S)
        if "cdot" in elems:
            draw.ellipse([cx - 7 * S, cy - 7 * S, cx + 7 * S, cy + 7 * S], fill=AMBER)
        if "ldot" in elems:
            draw.ellipse([cx - 24 * S, cy - 6 * S, cx - 12 * S, cy + 6 * S], fill=AMBER)
        if "rdot" in elems:
            draw.ellipse([cx + 12 * S, cy - 6 * S, cx + 24 * S, cy + 6 * S], fill=AMBER)

    grid_x0, grid_y0, cell = 175 * S, 78 * S, 112 * S
    matrix_data = [
        [{"v", "htop"}, {"htop", "hbot"}, {"v", "hbot"}],
        [{"d1", "cdot"}, {"d2", "cdot"}, {"d1", "d2"}],
        [{"box", "v", "ldot"}, {"box", "h", "rdot"}, set()],
    ]
    for row in range(3):
        for col in range(3):
            x0 = grid_x0 + col * cell
            y0 = grid_y0 + row * cell
            is_q = row == 2 and col == 2
            draw.rectangle(
                [x0, y0, x0 + cell, y0 + cell],
                fill=LIGHT_BLUE if is_q else BG_BOX,
                outline=BLUE if is_q else SLATE_LIGHT,
                width=3 * S if is_q else 2 * S,
            )
            draw_xor_cell(x0 + cell / 2, y0 + cell / 2, matrix_data[row][col], is_q=is_q)

    # Kunci: A -> {"v", "h", "ldot", "rdot"} (tanpa box karena box saling menghilangkan)
    opts_p4_4 = [
        {"v", "h", "ldot", "rdot"},          # A: BENAR
        {"box", "v", "h", "ldot", "rdot"},   # B: box masih ada
        {"box"},                             # C: irisan
        {"d1", "d2", "ldot", "rdot"},        # D: diagonal X
        {"v", "h"},                          # E: tanpa titik kiri-kanan
    ]
    for (cx, cy), el in zip(r_centers, opts_p4_4):
        draw_xor_cell(cx, cy, el)
    save_canvas(img, os.path.join(out_dir, "figural_p4_4.png"))

    # P4-5: Pencerminan Vertikal lalu Rotasi 90 deg CCW
    img, draw, S = create_canvas()
    draw.rounded_rectangle([32 * S, 85 * S, 660 * S, 400 * S], radius=14 * S, fill=BG_BOX, outline=SLATE_LIGHT, width=2 * S)
    draw.text((54 * S, 108 * S), "Figur Awal:", fill=NAVY, font=get_font(17 * S, bold=True))
    draw.text((250 * S, 145 * S), "1. Dicerminkan terhadap sumbu vertikal", fill=SLATE_DARK, font=get_font(16 * S))
    draw.text((250 * S, 185 * S), "2. Diputar 90° berlawanan arah jarum jam", fill=SLATE_DARK, font=get_font(16 * S))
    draw.text((250 * S, 245 * S), "Manakah hasil akhir yang tepat?", fill=BLUE, font=get_font(17 * S, bold=True))

    def transform_pt(x, y, mode):
        # mode: "orig", "flipV", "flipV_rot90CCW" (C - BENAR), "rot90CCW", "flipH_rot90CW", "flipV_rot90CW", "rot180"
        if mode == "orig":
            return x, y
        if mode == "flipV":
            return -x, y
        if mode == "flipV_rot90CCW":
            fx, fy = -x, y
            return -fy, fx
        if mode == "rot90CCW":
            return -y, x
        if mode == "flipV_rot90CW":
            fx, fy = -x, y
            return fy, -fx
        if mode == "rot180":
            return -x, -y
        return x, -y

    def draw_flag(cx, cy, mode):
        sc = 46 * S
        p1 = transform_pt(-0.4, -0.65, mode)
        p2 = transform_pt(-0.4, 0.65, mode)
        t1 = transform_pt(-0.4, 0.65, mode)
        t2 = transform_pt(-0.4, 0.05, mode)
        t3 = transform_pt(0.55, 0.35, mode)
        c1 = transform_pt(0.3, -0.35, mode)
        # Note: y matematika ke atas -> di layar y ke bawah (-y)
        to_scr = lambda p: (cx + p[0] * sc, cy - p[1] * sc)
        draw.polygon([to_scr(t1), to_scr(t2), to_scr(t3)], fill=BLUE, outline=NAVY, width=3 * S)
        draw.line([to_scr(p1), to_scr(p2)], fill=NAVY, width=5 * S)
        cc = to_scr(c1)
        r = 7 * S
        draw.ellipse([cc[0] - r, cc[1] - r, cc[0] + r, cc[1] + r], fill=AMBER)

    draw_flag(140 * S, 255 * S, "orig")
    r_centers = draw_option_boxes(draw, S)
    # Kunci: C -> "flipV_rot90CCW"
    modes_p4_5 = ["rot90CCW", "flipV_rot90CW", "flipV_rot90CCW", "rot180", "flipH_only"]
    for (cx, cy), m in zip(r_centers, modes_p4_5):
        draw_flag(cx, cy, m)
    save_canvas(img, os.path.join(out_dir, "figural_p4_5.png"))

    # P4-6: Serial 2 Komponen (Titik sudut CW + Siklus Segitiga -> Persegi -> Segilima)
    img, draw, S = create_canvas()
    l_centers = draw_left_boxes(draw, S, 5, labels=["1", "2", "3", "4", "?"], show_arrows=True)
    r_centers = draw_option_boxes(draw, S)

    def draw_corner_shape(cx, cy, sides, corner_idx):
        # Frame dalam
        r = 42 * S
        draw.rectangle([cx - r, cy - r, cx + r, cy + r], fill=WHITE, outline=SLATE_LIGHT, width=2 * S)
        rot = -90 if sides in (3, 5) else -45
        draw_poly_reg(draw, cx, cy, 24 * S, sides, rot_deg=rot, fill=LIGHT_BLUE, outline=BLUE, width=3 * S)
        corners = [(-29, -29), (29, -29), (29, 29), (-29, 29)]  # 0:TL, 1:TR, 2:BR, 3:BL
        dx, dy = corners[corner_idx]
        dr = 6 * S
        draw.ellipse([cx + dx * S - dr, cy + dy * S - dr, cx + dx * S + dr, cy + dy * S + dr], fill=NAVY)

    seq_p4_6 = [(3, 0), (4, 1), (5, 2), (3, 3)]
    for i, (sd, cr) in enumerate(seq_p4_6):
        draw_corner_shape(*l_centers[i], sd, cr)
    draw.text((l_centers[4][0] - 14 * S, l_centers[4][1] - 26 * S), "?", fill=BLUE, font=f_q)

    # Kunci: E -> sides=4 (Persegi), corner_idx=0 (Kiri-Atas)
    opts_p4_6 = [(3, 0), (5, 1), (4, 2), (5, 0), (4, 0)]
    for (cx, cy), (sd, cr) in zip(r_centers, opts_p4_6):
        draw_corner_shape(cx, cy, sd, cr)
    save_canvas(img, os.path.join(out_dir, "figural_p4_6.png"))


# ==============================================================================
# GENERATOR GAMBAR PAKET 5 (6 SOAL)
# ==============================================================================
def gen_paket_5(out_dir: str):
    f_q = get_font(44 * S if False else 88, bold=True)

    # P5-1: Analogi Figural (Pembelahan Simetris & Inversi Warna)
    img, draw, S = create_canvas()
    l_centers = draw_left_boxes(draw, S, 4, labels=["A", "B", "C", "?"], show_arrows=False)
    f_sep = get_font(24 * S, bold=True)
    draw.text((182 * S, 225 * S), ":", fill=NAVY, font=f_sep)
    draw.text((342 * S, 225 * S), "=", fill=NAVY, font=f_sep)
    draw.text((502 * S, 225 * S), ":", fill=NAVY, font=f_sep)
    r_centers = draw_option_boxes(draw, S)

    # A: Lingkaran solid biru
    cx, cy = l_centers[0]
    r = 34 * S
    draw.ellipse([cx - r, cy - r, cx + r, cy + r], fill=BLUE, outline=NAVY, width=3 * S)

    # B: Dua setengah lingkaran saling membelakangi (putih outline biru)
    cx, cy = l_centers[1]
    draw.pieslice([cx - 42 * S, cy - r, cx + 26 * S, cy + r], start=90, end=270, fill=WHITE, outline=BLUE, width=4 * S)
    draw.pieslice([cx - 26 * S, cy - r, cx + 42 * S, cy + r], start=270, end=90, fill=WHITE, outline=BLUE, width=4 * S)

    # C: Persegi solid biru
    cx, cy = l_centers[2]
    draw.rectangle([cx - r, cy - r, cx + r, cy + r], fill=BLUE, outline=NAVY, width=3 * S)
    draw.text((l_centers[3][0] - 14 * S, l_centers[3][1] - 26 * S), "?", fill=BLUE, font=get_font(44 * S, bold=True))

    # Opsi A..E (Kunci: B -> dua setengah persegi vertikal terpisah, putih outline biru)
    # A: masih solid biru terpisah
    cx, cy = r_centers[0]
    draw.rectangle([cx - 38 * S, cy - r, cx - 6 * S, cy + r], fill=BLUE, outline=NAVY, width=3 * S)
    draw.rectangle([cx + 6 * S, cy - r, cx + 38 * S, cy + r], fill=BLUE, outline=NAVY, width=3 * S)

    # B: BENAR (putih outline biru, 2 bagian vertikal terpisah)
    cx, cy = r_centers[1]
    draw.rectangle([cx - 38 * S, cy - r, cx - 6 * S, cy + r], fill=WHITE, outline=BLUE, width=4 * S)
    draw.rectangle([cx + 6 * S, cy - r, cx + 38 * S, cy + r], fill=WHITE, outline=BLUE, width=4 * S)

    # C: terbelah horizontal
    cx, cy = r_centers[2]
    draw.rectangle([cx - r, cy - 38 * S, cx + r, cy - 6 * S], fill=WHITE, outline=BLUE, width=4 * S)
    draw.rectangle([cx - r, cy + 6 * S, cx + r, cy + 38 * S], fill=WHITE, outline=BLUE, width=4 * S)

    # D: 2 segitiga terpisah
    cx, cy = r_centers[3]
    draw.polygon([(cx - 8 * S, cy - r), (cx - 38 * S, cy), (cx - 8 * S, cy + r)], fill=WHITE, outline=BLUE, width=4 * S)
    draw.polygon([(cx + 8 * S, cy - r), (cx + 38 * S, cy), (cx + 8 * S, cy + r)], fill=WHITE, outline=BLUE, width=4 * S)

    # E: masih utuh 1 kotak outline
    cx, cy = r_centers[4]
    draw.rectangle([cx - r, cy - r, cx + r, cy + r], fill=WHITE, outline=BLUE, width=4 * S)

    save_canvas(img, os.path.join(out_dir, "figural_p5_1.png"))

    # P5-2: Serial Figural (Rotasi 45 deg CCW + Penambahan palang 0 -> 1 -> 2 -> 3 -> 4)
    img, draw, S = create_canvas()
    l_centers = draw_left_boxes(draw, S, 5, labels=["1", "2", "3", "4", "?"], show_arrows=True)
    r_centers = draw_option_boxes(draw, S)

    def draw_staff(cx, cy, ccw_deg, bars):
        # Batang utama dari pusat ke ujung berlingkaran
        p_end = rotate_pts([(cx, cy - 42 * S)], cx, cy, -ccw_deg)[0]
        p_base = rotate_pts([(cx, cy + 36 * S)], cx, cy, -ccw_deg)[0]
        draw.line([p_base, p_end], fill=NAVY, width=4 * S)
        r = 7 * S
        draw.ellipse([p_end[0] - r, p_end[1] - r, p_end[0] + r, p_end[1] + r], fill=BLUE)
        for b in range(bars):
            offset = (24 - b * 12) * S
            b1 = rotate_pts([(cx - 12 * S, cy + offset)], cx, cy, -ccw_deg)[0]
            b2 = rotate_pts([(cx + 12 * S, cy + offset)], cx, cy, -ccw_deg)[0]
            draw.line([b1, b2], fill=AMBER, width=3 * S)

    for i, (deg, b) in enumerate([(0, 0), (45, 1), (90, 2), (135, 3)]):
        draw_staff(*l_centers[i], deg, b)
    draw.text((l_centers[4][0] - 14 * S, l_centers[4][1] - 26 * S), "?", fill=BLUE, font=get_font(44 * S, bold=True))

    # Kunci: D -> 180 deg CCW (vertikal ke bawah), 4 palang
    opts_p5_2 = [(180, 3), (225, 4), (135, 4), (180, 4), (0, 4)]
    for (cx, cy), (deg, b) in zip(r_centers, opts_p5_2):
        draw_staff(cx, cy, deg, b)
    save_canvas(img, os.path.join(out_dir, "figural_p5_2.png"))

    # P5-3: Ketidaksamaan Rotasi Panah Bertitik (A-D rotasi, E pencerminan)
    img, draw, S = create_canvas()
    draw.rounded_rectangle([32 * S, 90 * S, 660 * S, 395 * S], radius=14 * S, fill=BG_BOX, outline=SLATE_LIGHT, width=2 * S)
    lines = [
        "Empat dari lima gambar (A, B, C, D, E) di sebelah kanan",
        "merupakan objek yang IDENTIK dan hanya mengalami",
        "perputaran (rotasi) pada bidang datar.",
        "",
        "Tentukan SATU gambar yang merupakan hasil pencerminan",
        "(berbeda orientasi dari keempat lainnya)!",
    ]
    for idx, line in enumerate(lines):
        draw.text((54 * S, (125 + idx * 38) * S), line, fill=NAVY if idx >= 4 else SLATE_DARK, font=get_font(17 * S, bold=(idx >= 4)))

    r_centers = draw_option_boxes(draw, S)

    def draw_arrow_dots(cx, cy, deg, mirrored=False):
        # Dasar: panah menunjuk ke atas, 2 titik di sisi KIRI batang
        shaft = [(0, 36), (0, -34)]
        head = [(-14, -18), (0, -38), (14, -18)]
        dots = [(-16, -2), (-16, 18)]
        if mirrored:
            dots = [(16, -2), (16, 18)]
        s_pts = rotate_pts([(cx + x * S, cy + y * S) for x, y in shaft], cx, cy, deg)
        h_pts = rotate_pts([(cx + x * S, cy + y * S) for x, y in head], cx, cy, deg)
        d_pts = rotate_pts([(cx + x * S, cy + y * S) for x, y in dots], cx, cy, deg)
        draw.line(s_pts, fill=NAVY, width=5 * S)
        draw.polygon(h_pts, fill=BLUE)
        for dx, dy in d_pts:
            r = 5 * S
            draw.ellipse([dx - r, dy - r, dx + r, dy + r], fill=AMBER)

    # Kunci: E -> mirrored=True
    specs_p5_3 = [(0, False), (90, False), (180, False), (270, False), (0, True)]
    for (cx, cy), (deg, mir) in zip(r_centers, specs_p5_3):
        draw_arrow_dots(cx, cy, deg, mirrored=mir)
    save_canvas(img, os.path.join(out_dir, "figural_p5_3.png"))

    # P5-4: Matriks 3x3 (Penjumlahan Jumlah Elemen: Baris 1: 1+2=3, Baris 2: 2+3=5, Baris 3: 1+3=4)
    img, draw, S = create_canvas()
    r_centers = draw_option_boxes(draw, S)

    def draw_count_cell(cx, cy, shape, count, is_q=False):
        if is_q:
            draw.text((cx - 12 * S, cy - 22 * S), "?", fill=BLUE, font=get_font(36 * S, bold=True))
            return
        pos_map = {
            1: [(0, 0)],
            2: [(-18, 0), (18, 0)],
            3: [(0, -18), (-18, 16), (18, 16)],
            4: [(-18, -18), (18, -18), (-18, 18), (18, 18)],
            5: [(-20, -20), (20, -20), (0, 0), (-20, 20), (20, 20)],
        }
        for dx, dy in pos_map[count]:
            px, py = cx + dx * S, cy + dy * S
            r = 10 * S
            if shape == "circle":
                draw.ellipse([px - r, py - r, px + r, py + r], fill=BLUE)
            elif shape == "tri":
                draw_poly_reg(draw, px, py, r + 2 * S, 3, rot_deg=-90, fill=AMBER, outline=NAVY, width=2 * S)
            elif shape == "sq":
                draw.rectangle([px - r, py - r, px + r, py + r], fill=NAVY)

    grid_x0, grid_y0, cell = 175 * S, 78 * S, 112 * S
    mat_p5_4 = [
        [("circle", 1), ("circle", 2), ("circle", 3)],
        [("tri", 2), ("tri", 3), ("tri", 5)],
        [("sq", 1), ("sq", 3), ("sq", 0)],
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
            sh, cnt = mat_p5_4[r_idx][c_idx]
            draw_count_cell(x0 + cell / 2, y0 + cell / 2, sh, cnt, is_q=is_q)

    # Kunci: A -> ("sq", 4)
    opts_p5_4 = [("sq", 4), ("sq", 2), ("sq", 5), ("circle", 4), ("sq", 3)]
    for (cx, cy), (sh, cnt) in zip(r_centers, opts_p5_4):
        draw_count_cell(cx, cy, sh, cnt)
    save_canvas(img, os.path.join(out_dir, "figural_p5_4.png"))

    # P5-5: Pencerminan Horizontal lalu Rotasi 180 deg pada Figur F Bertitik
    img, draw, S = create_canvas()
    draw.rounded_rectangle([32 * S, 85 * S, 660 * S, 400 * S], radius=14 * S, fill=BG_BOX, outline=SLATE_LIGHT, width=2 * S)
    draw.text((54 * S, 108 * S), "Figur Awal:", fill=NAVY, font=get_font(17 * S, bold=True))
    draw.text((250 * S, 145 * S), "1. Dicerminkan terhadap sumbu horizontal", fill=SLATE_DARK, font=get_font(16 * S))
    draw.text((250 * S, 185 * S), "2. Diputar 180°", fill=SLATE_DARK, font=get_font(16 * S))
    draw.text((250 * S, 245 * S), "Manakah hasil transformasi yang tepat?", fill=BLUE, font=get_font(17 * S, bold=True))

    def tr_f(x, y, mode):
        # flipH: (x, -y), rot180: (-x, -y) -> gabungan flipH_rot180 = (-x, y)
        if mode == "orig":
            return x, y
        if mode == "flipH_rot180":
            return -x, y
        if mode == "rot180":
            return -x, -y
        if mode == "flipH":
            return x, -y
        if mode == "rot90CW":
            return y, -x
        return -y, x

    def draw_F_fig(cx, cy, mode):
        sc = 46 * S
        to_scr = lambda p: (cx + p[0] * sc, cy - p[1] * sc)
        # Batang vertikal F, palang atas, palang tengah, titik kanan bawah
        v1, v2 = tr_f(-0.35, -0.65, mode), tr_f(-0.35, 0.65, mode)
        t1, t2 = tr_f(-0.35, 0.65, mode), tr_f(0.45, 0.65, mode)
        m1, m2 = tr_f(-0.35, 0.05, mode), tr_f(0.25, 0.05, mode)
        dot = tr_f(0.3, -0.45, mode)
        draw.line([to_scr(v1), to_scr(v2)], fill=NAVY, width=6 * S)
        draw.line([to_scr(t1), to_scr(t2)], fill=BLUE, width=6 * S)
        draw.line([to_scr(m1), to_scr(m2)], fill=BLUE, width=6 * S)
        dc = to_scr(dot)
        r = 7 * S
        draw.ellipse([dc[0] - r, dc[1] - r, dc[0] + r, dc[1] + r], fill=AMBER)

    draw_F_fig(140 * S, 255 * S, "orig")
    r_centers = draw_option_boxes(draw, S)
    # Kunci: C -> "flipH_rot180"
    modes_p5_5 = ["rot180", "flipH", "flipH_rot180", "rot90CW", "rot90CCW"]
    for (cx, cy), m in zip(r_centers, modes_p5_5):
        draw_F_fig(cx, cy, m)
    save_canvas(img, os.path.join(out_dir, "figural_p5_5.png"))

    # P5-6: Serial Grid 2x2 (Sel hitam bergerak CCW, tanda + di sel diagonal berlawanan)
    img, draw, S = create_canvas()
    l_centers = draw_left_boxes(draw, S, 5, labels=["1", "2", "3", "4", "?"], show_arrows=True)
    r_centers = draw_option_boxes(draw, S)

    def draw_grid2x2(cx, cy, black_idx, plus_idx):
        # 0: TR, 1: TL, 2: BL, 3: BR (urutan CCW)
        coords = [(0, -1), (-1, -1), (-1, 0), (0, 0)]
        sz = 36 * S
        for idx, (gx, gy) in enumerate(coords):
            x0 = cx + gx * sz
            y0 = cy + gy * sz
            fill = NAVY if idx == black_idx else WHITE
            draw.rectangle([x0, y0, x0 + sz, y0 + sz], fill=fill, outline=SLATE_DARK, width=2 * S)
            if idx == plus_idx:
                mx, my = x0 + sz / 2, y0 + sz / 2
                draw.line([mx - 9 * S, my, mx + 9 * S, my], fill=BLUE, width=3 * S)
                draw.line([mx, my - 9 * S, mx, my + 9 * S], fill=BLUE, width=3 * S)

    seq_p5_6 = [(0, 2), (1, 3), (2, 0), (3, 1)]
    for i, (b_i, p_i) in enumerate(seq_p5_6):
        draw_grid2x2(*l_centers[i], b_i, p_i)
    draw.text((l_centers[4][0] - 14 * S, l_centers[4][1] - 26 * S), "?", fill=BLUE, font=get_font(44 * S, bold=True))

    # Kunci: E -> (0, 2)
    opts_p5_6 = [(1, 3), (2, 0), (0, 1), (3, 1), (0, 2)]
    for (cx, cy), (b_i, p_i) in zip(r_centers, opts_p5_6):
        draw_grid2x2(cx, cy, b_i, p_i)
    save_canvas(img, os.path.join(out_dir, "figural_p5_6.png"))


FIGURAL_META = {
    4: [
        {
            "pertanyaan": "[FIGURAL - ANALOGI] Perhatikan pasangan gambar A : B di sebelah kiri, lalu tentukan gambar yang tepat untuk menggantikan tanda tanya (?) pada C : ? agar memiliki hubungan pola yang sama!",
            "opsi_a": "Gambar A",
            "opsi_b": "Gambar B",
            "opsi_c": "Gambar C",
            "opsi_d": "Gambar D",
            "opsi_e": "Gambar E",
            "kunci": "D",
            "pembahasan": "Pola transformasi dari A ke B: (1) objek diputar 90° searah jarum jam, (2) warna berubah dari biru solid menjadi putih bergaris tepi biru (inversi), dan (3) jumlah titik bertambah 1. Menerapkan pola yang sama pada huruf T di C (2 titik): diputar 90° searah jarum jam, menjadi outline biru, dengan 3 titik — sesuai dengan Gambar D.",
        },
        {
            "pertanyaan": "[FIGURAL - SERIAL] Perhatikan perubahan posisi jarum dan jumlah lingkaran kecil pada kotak 1 sampai 4. Gambar manakah yang paling tepat untuk mengisi kotak tanda tanya (?)?",
            "opsi_a": "Gambar A",
            "opsi_b": "Gambar B",
            "opsi_c": "Gambar C",
            "opsi_d": "Gambar D",
            "opsi_e": "Gambar E",
            "kunci": "B",
            "pembahasan": "Sudut perputaran jarum searah jarum jam bertambah secara bertingkat: +45° (0° → 45°), +90° (45° → 135°), +135° (135° → 270°), sehingga langkah berikutnya adalah +180° (270° + 180° = 450° atau 90° menghadap ke kanan). Sementara jumlah lingkaran kecil bertambah 1 tiap langkah menjadi 5 buah — sesuai dengan Gambar B.",
        },
        {
            "pertanyaan": "[FIGURAL - KETIDAKSAMAAN] Perhatikan kelima gambar (A, B, C, D, E). Empat gambar memiliki kesamaan pola antara jumlah sisi segi banyak dengan jumlah garis di dalamnya. Manakah satu gambar yang berbeda?",
            "opsi_a": "Gambar A",
            "opsi_b": "Gambar B",
            "opsi_c": "Gambar C",
            "opsi_d": "Gambar D",
            "opsi_e": "Gambar E",
            "kunci": "E",
            "pembahasan": "Aturan pada gambar A–D adalah jumlah garis dari titik pusat sama dengan (N − 2), dengan N adalah jumlah sisi poligon luar: A (3 sisi, 1 garis), B (4 sisi, 2 garis), C (5 sisi, 3 garis), D (6 sisi, 4 garis). Gambar E memiliki 4 sisi tetapi berisi 3 garis (seharusnya 2 garis), sehingga Gambar E tidak mengikuti pola.",
        },
        {
            "pertanyaan": "[FIGURAL - MATRIKS 3×3] Perhatikan pola hubungan antar-sel pada setiap baris dan kolom matriks 3×3 berikut. Gambar manakah yang tepat untuk mengisi sel kosong bertanda tanya (?) di kanan bawah?",
            "opsi_a": "Gambar A",
            "opsi_b": "Gambar B",
            "opsi_c": "Gambar C",
            "opsi_d": "Gambar D",
            "opsi_e": "Gambar E",
            "kunci": "A",
            "pembahasan": "Matriks menerapkan operasi gabungan tanpa irisan (XOR): elemen yang muncul pada kolom 1 maupun kolom 2 akan saling menghilangkan pada kolom 3. Pada baris ketiga, bingkai persegi luar muncul di sel pertama dan kedua sehingga hilang pada sel ketiga, menyisakan tanda tambah (+) dengan titik di sisi kiri dan kanan — sesuai dengan Gambar A.",
        },
        {
            "pertanyaan": "[FIGURAL - TRANSFORMASI] Figur bendera pada panel kiri dicerminkan terhadap sumbu vertikal, kemudian hasilnya diputar 90° berlawanan arah jarum jam. Manakah gambar hasil akhir yang tepat?",
            "opsi_a": "Gambar A",
            "opsi_b": "Gambar B",
            "opsi_c": "Gambar C",
            "opsi_d": "Gambar D",
            "opsi_e": "Gambar E",
            "kunci": "C",
            "pembahasan": "Langkah 1: Pencerminan terhadap sumbu vertikal memindahkan tiang dari kiri ke kanan, bendera ke kiri atas, dan titik oranye ke kiri bawah. Langkah 2: Rotasi 90° berlawanan arah jarum jam membuat tiang berada horizontal di bagian atas, bendera mengarah ke bawah di sisi kiri, dan titik berada di kanan bawah — sesuai dengan Gambar C.",
        },
        {
            "pertanyaan": "[FIGURAL - SERIAL] Perhatikan pergerakan titik hitam pada keempat sudut dan pergantian bangun di tengah pada urutan 1 sampai 4. Gambar manakah yang melengkapi urutan ke-5 (?)?",
            "opsi_a": "Gambar A",
            "opsi_b": "Gambar B",
            "opsi_c": "Gambar C",
            "opsi_d": "Gambar D",
            "opsi_e": "Gambar E",
            "kunci": "E",
            "pembahasan": "Ada dua pola berjalan bersamaan: (1) titik hitam berpindah searah jarum jam dari sudut kiri-atas → kanan-atas → kanan-bawah → kiri-bawah → kembali ke kiri-atas; (2) bangun di tengah berulang dalam siklus 3 bentuk: Segitiga → Persegi → Segilima → Segitiga → Persegi. Kombinasi persegi dengan titik di kiri-atas ditunjukkan oleh Gambar E.",
        },
    ],
    5: [
        {
            "pertanyaan": "[FIGURAL - ANALOGI] Perhatikan hubungan perubahan bentuk dan warna dari gambar A ke gambar B, lalu terapkan hubungan yang sama pada gambar C untuk menemukan gambar (?)!",
            "opsi_a": "Gambar A",
            "opsi_b": "Gambar B",
            "opsi_c": "Gambar C",
            "opsi_d": "Gambar D",
            "opsi_e": "Gambar E",
            "kunci": "B",
            "pembahasan": "Dari A ke B, bangun utuh berwarna biru solid dibelah secara vertikal menjadi dua bagian simetris yang terpisah dan berubah menjadi putih bergaris tepi biru. Menerapkan aturan yang sama pada persegi biru solid di C menghasilkan dua setengah persegi vertikal terpisah dengan garis tepi biru — sesuai dengan Gambar B.",
        },
        {
            "pertanyaan": "[FIGURAL - SERIAL] Perhatikan arah perputaran tongkat dan perubahan jumlah palang kecil pada urutan kotak 1 hingga 4. Gambar manakah yang tepat untuk kotak ke-5 (?)?",
            "opsi_a": "Gambar A",
            "opsi_b": "Gambar B",
            "opsi_c": "Gambar C",
            "opsi_d": "Gambar D",
            "opsi_e": "Gambar E",
            "kunci": "D",
            "pembahasan": "Tongkat berputar sebesar 45° berlawanan arah jarum jam pada setiap langkah (0° → 45° → 90° → 135° → 180° mengarah vertikal ke bawah), sementara jumlah palang melintang bertambah 1 pada setiap langkah (0 → 1 → 2 → 3 → 4 palang) — sesuai dengan Gambar D.",
        },
        {
            "pertanyaan": "[FIGURAL - KETIDAKSAMAAN] Empat dari lima gambar (A, B, C, D, E) merupakan bangun yang identik dan hanya diputar posisinya. Manakah satu gambar yang berbeda karena merupakan hasil pencerminan?",
            "opsi_a": "Gambar A",
            "opsi_b": "Gambar B",
            "opsi_c": "Gambar C",
            "opsi_d": "Gambar D",
            "opsi_e": "Gambar E",
            "kunci": "E",
            "pembahasan": "Jika seluruh panah diputar hingga menghadap tegak ke atas (seperti posisi A), maka pada gambar A, B, C, dan D kedua titik selalu berada di sisi kiri batang panah. Sebaliknya, pada Gambar E kedua titik berada di sisi kanan batang panah sehingga merupakan hasil pencerminan.",
        },
        {
            "pertanyaan": "[FIGURAL - MATRIKS 3×3] Amati pola jumlah bangun pada setiap baris matriks 3×3 berikut. Gambar manakah yang paling tepat untuk mengisi sel kosong bertanda tanya (?) di kanan bawah?",
            "opsi_a": "Gambar A",
            "opsi_b": "Gambar B",
            "opsi_c": "Gambar C",
            "opsi_d": "Gambar D",
            "opsi_e": "Gambar E",
            "kunci": "A",
            "pembahasan": "Pada setiap baris, jumlah elemen pada kolom ketiga merupakan hasil penjumlahan kolom pertama dan kolom kedua: Baris 1 (1 + 2 = 3 lingkaran), Baris 2 (2 + 3 = 5 segitiga), dan Baris 3 (1 + 3 = 4 persegi kecil) — sesuai dengan Gambar A.",
        },
        {
            "pertanyaan": "[FIGURAL - TRANSFORMASI] Figur pada panel kiri dicerminkan terhadap sumbu horizontal, kemudian hasilnya diputar 180°. Manakah gambar hasil akhir yang benar?",
            "opsi_a": "Gambar A",
            "opsi_b": "Gambar B",
            "opsi_c": "Gambar C",
            "opsi_d": "Gambar D",
            "opsi_e": "Gambar E",
            "kunci": "C",
            "pembahasan": "Pencerminan terhadap sumbu horizontal membalik posisi atas-bawah (lengan F menjadi di bawah, titik menjadi di kanan atas). Selanjutnya rotasi 180° membalik posisi kiri-kanan sekaligus atas-bawah sehingga lengan F kembali menghadap ke kiri di bagian atas dan titik berada di kiri bawah — sesuai dengan Gambar C.",
        },
        {
            "pertanyaan": "[FIGURAL - SERIAL] Perhatikan perpindahan petak hitam dan tanda tambah (+) di dalam kisi 2×2 pada urutan 1 sampai 4. Gambar manakah yang tepat untuk mengisi kotak ke-5 (?)?",
            "opsi_a": "Gambar A",
            "opsi_b": "Gambar B",
            "opsi_c": "Gambar C",
            "opsi_d": "Gambar D",
            "opsi_e": "Gambar E",
            "kunci": "E",
            "pembahasan": "Petak hitam berpindah berlawanan arah jarum jam satu langkah setiap tahap (kanan-atas → kiri-atas → kiri-bawah → kanan-bawah → kembali ke kanan-atas), sedangkan tanda tambah (+) selalu menempati petak diagonal yang berseberangan (kiri-bawah) — sesuai dengan Gambar E.",
        },
    ],
}


def merge_package(pkg_num: int):
    pkg_dir = os.path.join(BASE_DIR, f"paket-{pkg_num}")
    os.makedirs(pkg_dir, exist_ok=True)

    raw_name = f"paket-{pkg_num}-skd-teks-104soal.xlsx"
    root_raw = os.path.join(BASE_DIR, raw_name)
    dst_raw = os.path.join(pkg_dir, raw_name)
    if os.path.exists(root_raw):
        shutil.move(root_raw, dst_raw)

    if not os.path.exists(dst_raw):
        raise FileNotFoundError(f"File teks tidak ditemukan: {dst_raw}")

    # Generate 6 gambar figural
    if pkg_num == 4:
        gen_paket_4(pkg_dir)
    else:
        gen_paket_5(pkg_dir)

    # Baca nama sheet & struktur kolom dari Paket 1 lengkap agar 100% kompatibel dengan importer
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
            f"Komposisi Paket {pkg_num} tidak sesuai (TWK={len(twk_df)}, TIU={len(tiu_df)}, TKP={len(tkp_df)})"
        )

    fig_rows = []
    for item in FIGURAL_META[pkg_num]:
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

    # Susun ulang kolom sesuai template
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

    out_xlsx = os.path.join(pkg_dir, f"paket-{pkg_num}-skd-lengkap-110soal.xlsx")
    with pd.ExcelWriter(out_xlsx, engine="openpyxl") as writer:
        df_final.to_excel(writer, sheet_name=sheet_name, index=False)

    # Audit hasil
    tkp_part = df_final[df_final["subtes"] == "TKP"]
    bad_tkp = [
        i + 1
        for i, r in tkp_part.iterrows()
        if sorted([int(r[c]) for c in ["skor_a", "skor_b", "skor_c", "skor_d", "skor_e"]]) != [1, 2, 3, 4, 5]
    ]
    print(f"=== AUDIT PAKET {pkg_num} ===")
    print("Output Excel :", out_xlsx)
    print("Gambar PNG   :", sorted([f for f in os.listdir(pkg_dir) if f.endswith(".png")]))
    print("Total baris  :", len(df_final), "| Subtes:", df_final["subtes"].value_counts().to_dict())
    print("Duplikat soal:", int(df_final["pertanyaan"].duplicated().sum()), "| Baris TKP invalid:", bad_tkp)
    print()


if __name__ == "__main__":
    for p in (4, 5):
        merge_package(p)
