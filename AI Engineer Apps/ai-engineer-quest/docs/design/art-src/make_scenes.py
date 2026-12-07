"""Scene art: town (option B), night camp (option C), floating platform (option A)."""
import math
import os
import random

from PIL import Image

from make_hero import OUT, rgba

INK = "#2a1b14"


class Layer:
    def __init__(self, w, h):
        self.w, self.h = w, h
        self.im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        self.p = self.im.load()

    def px(self, x, y, c):
        if 0 <= x < self.w and 0 <= y < self.h:
            self.p[x, y] = rgba(c) if isinstance(c, str) else c

    def rect(self, x0, y0, x1, y1, c):
        for y in range(max(0, y0), min(self.h, y1 + 1)):
            for x in range(max(0, x0), min(self.w, x1 + 1)):
                self.p[x, y] = rgba(c) if isinstance(c, str) else c

    def circle(self, cx, cy, r, c, bottom=None):
        for y in range(int(cy - r - 1), int(cy + r + 2)):
            if bottom is not None and y > bottom:
                continue
            for x in range(int(cx - r - 1), int(cx + r + 2)):
                if (x - cx) ** 2 + (y - cy) ** 2 <= r * r + r * 0.6:
                    self.px(x, y, c)

    def get(self, x, y):
        if 0 <= x < self.w and 0 <= y < self.h:
            return self.p[x, y]
        return (0, 0, 0, 0)

    def outline(self, color=INK):
        bbox = self.im.getbbox()
        if not bbox:
            return
        x0, y0, x1, y1 = bbox
        add = []
        for y in range(max(0, y0 - 1), min(self.h, y1 + 1)):
            for x in range(max(0, x0 - 1), min(self.w, x1 + 1)):
                if self.p[x, y][3] != 0:
                    continue
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    if self.get(x + dx, y + dy)[3] == 255:
                        add.append((x, y))
                        break
        for x, y in add:
            self.p[x, y] = rgba(color)


def gable(L, cx, top, base, half, col, shade, line=None):
    """Pixel gable roof: widens ~2px per row from top to base."""
    rows = base - top
    for i in range(rows + 1):
        y = top + i
        hw = round(half * i / rows)
        L.rect(cx - hw, y, cx + hw, y, col)
        L.rect(cx + 1, y, cx + hw, y, shade) if hw > 1 else None
        if line and i > 2 and i % 4 == 0:
            L.rect(cx - hw + 1, y, cx + hw - 1, y, line)
    # eave
    L.rect(cx - half - 1, base, cx + half + 1, base + 1, shade)


def bricks(L, x0, y0, x1, y1, base, mortar):
    L.rect(x0, y0, x1, y1, base)
    for y in range(y0 + 3, y1, 4):
        L.rect(x0, y, x1, y, mortar)
    for row, y in enumerate(range(y0, y1, 4)):
        off = 0 if row % 2 == 0 else 4
        for x in range(x0 + off, x1, 8):
            L.rect(x, y, x, min(y + 2, y1), mortar)


def window(L, x0, y0, w, h, glass="#9fd3ea", frame="#6b4a33", arch=True, lit=False):
    g = "#ffd977" if lit else glass
    L.rect(x0, y0, x0 + w - 1, y0 + h - 1, frame)
    L.rect(x0 + 1, y0 + 1, x0 + w - 2, y0 + h - 2, g)
    mid = x0 + w // 2
    L.rect(mid, y0 + 1, mid, y0 + h - 2, frame)
    L.rect(x0 + 1, y0 + h // 2, x0 + w - 2, y0 + h // 2, frame)
    if not lit:
        L.px(x0 + 1, y0 + 1, "#e8f7ff")
        L.px(x0 + 2, y0 + 1, "#e8f7ff")
    if arch:
        L.px(x0, y0, (0, 0, 0, 0))
        L.px(x0 + w - 1, y0, (0, 0, 0, 0))


def door(L, x0, y0, w, h, col="#5a3826", dark="#3d2519", knob="#f2c14e"):
    L.rect(x0, y0, x0 + w - 1, y0 + h - 1, col)
    for x in range(x0 + 2, x0 + w - 1, 3):
        L.rect(x, y0 + 2, x, y0 + h - 1, dark)
    L.px(x0, y0, (0, 0, 0, 0))
    L.px(x0 + w - 1, y0, (0, 0, 0, 0))
    L.px(x0 + 1, y0, (0, 0, 0, 0))
    L.px(x0 + w - 2, y0, (0, 0, 0, 0))
    L.px(x0 + w - 3, y0 + h // 2 + 1, knob)


def icon(L, x0, y0, rows, pal):
    for j, r in enumerate(rows):
        for i, ch in enumerate(r):
            if ch != ".":
                L.px(x0 + i, y0 + j, pal[ch])


BOOK = ["..b...b..", ".bwb.bwb.", "bwwwbwwwb", "bwwwbwwwb", "bbbbbbbbb"]
HAMMER = ["wwwwwwwwwwww", "w.ggggg....w", "w.gggggg...w", "w.ggggg....w", "w...bb.....w", "w...bb.....w", "w...bb.....w", "wwwwwwwwwwww"]
SCROLL = [".pppp.", "pwwwwp", ".wllw.", ".wllw.", "pwwwwp", ".pppp."]
STAR = ["..y..", ".yyy.", "yyyyy", ".y.y."]
QUILL = ["....w", "...ww", "..ww.", ".ww..", "b...."]


def tree(scene, cx, base, r=9):
    L = Layer(scene.w, scene.h)
    L.rect(cx - 1, base - 10, cx + 1, base, "#6b4528")
    L.circle(cx, base - 16, r, "#4f9a49")
    L.circle(cx - 2, base - 18, r - 3, "#6db85a")
    L.circle(cx - 3, base - 20, r - 6, "#8ccf6a")
    L.outline()
    scene.im.alpha_composite(L.im)


def lamp(scene, cx, base):
    L = Layer(scene.w, scene.h)
    L.rect(cx, base - 26, cx + 1, base, "#3b3f5c")
    L.rect(cx - 2, base - 32, cx + 3, base - 27, "#ffd977")
    L.rect(cx - 3, base - 33, cx + 4, base - 33, "#3b3f5c")
    L.rect(cx - 1, base - 1, cx + 2, base, "#3b3f5c")
    L.outline()
    scene.im.alpha_composite(L.im)


def cloud(L, x, y):
    for cx, cy, r in ((x, y, 6), (x + 8, y - 4, 8), (x + 17, y - 1, 6), (x + 24, y + 1, 4)):
        L.circle(cx, cy, r, "#ffffff", bottom=y + 4)
    for xx in range(x - 6, x + 29):
        for yy in (y + 3, y + 4):
            if L.get(xx, yy)[3]:
                L.px(xx, yy, "#e2f4fb")


def sky(L, bands, dither=2):
    for i, (y0, col) in enumerate(bands):
        y1 = bands[i + 1][0] - 1 if i + 1 < len(bands) else L.h - 1
        L.rect(0, y0, L.w - 1, y1, col)
        if i > 0:
            prev = bands[i - 1][1]
            for d in range(dither):
                yy = y0 + d
                for x in range(L.w):
                    if (x + d) % 2 == 0 and d == 0:
                        L.px(x, yy, prev)
                    elif d == 1 and x % 4 == 0:
                        L.px(x, yy, prev)


# ------------------------------------------------------------------ town
def town():
    W, H = 480, 130
    S = Layer(W, H)
    sky(S, [(0, "#78c3ea"), (34, "#93d0ef"), (58, "#b0def3"), (78, "#cbeaf6")])
    C = Layer(W, H)
    for x, y in ((30, 20), (150, 12), (262, 24), (400, 14), (455, 34)):
        cloud(C, x, y)
    S.im.alpha_composite(C.im)
    for x in range(W):
        h1 = int(80 + 5 * math.sin(x / 37.0) + 3 * math.sin(x / 13.0 + 1))
        S.rect(x, h1, x, 100, "#a3d4b6")
        h2 = int(88 + 4 * math.sin(x / 29.0 + 2) + 2 * math.sin(x / 9.0))
        S.rect(x, h2, x, 100, "#84c095")
    # grass band, path, front grass
    S.rect(0, 97, W - 1, 105, "#6aa84f")
    S.rect(0, 97, W - 1, 97, "#8cc663")
    S.rect(0, 106, W - 1, 121, "#dcc394")
    S.rect(0, 106, W - 1, 106, "#b89a68")
    rnd = random.Random(3)
    for row, y in enumerate(range(108, 121, 4)):
        off = (row % 2) * 5
        for x in range(off, W, 10):
            w = rnd.choice((6, 7, 8))
            S.rect(x, y, x + w - 1, y + 2, "#d0b584")
            S.rect(x, y + 3, x + w - 1, y + 3, "#bfa070")
            S.px(x + 1, y, "#ead6ae")
    S.rect(0, 122, W - 1, H - 1, "#6aa84f")
    S.rect(0, 122, W - 1, 122, "#5a9443")
    for _ in range(70):
        x, y = rnd.randrange(W), rnd.randrange(124, H)
        S.px(x, y, rnd.choice(("#8cc663", "#8cc663", "#f4ead2", "#f2c14e", "#e5735a")))
    for _ in range(60):
        x = rnd.randrange(W)
        S.px(x, 96, "#8cc663")
        S.px(x, 95, "#6aa84f") if rnd.random() < 0.4 else None

    # --- notice board (daily quests)
    B = Layer(W, H)
    B.rect(20, 66, 22, 104, "#6b4528")
    B.rect(56, 66, 58, 104, "#6b4528")
    B.rect(16, 64, 62, 92, "#9b6a3f")
    for y in range(68, 92, 5):
        B.rect(16, y, 62, y, "#86592f")
    gable(B, 39, 54, 62, 26, "#c4553b", "#9c3f2c")
    for (x0, y0, x1, y1) in ((20, 68, 29, 80), (33, 66, 43, 78), (47, 69, 58, 82), (26, 82, 37, 90)):
        B.rect(x0, y0, x1, y1, "#f4ead2")
        for yy in range(y0 + 3, y1 - 1, 2):
            B.rect(x0 + 2, yy, x1 - 2, yy, "#c9b48a")
        B.px((x0 + x1) // 2, y0 + 1, "#d9472b")
    B.outline()
    S.im.alpha_composite(B.im)
    tree(S, 74, 104, 9)

    # --- library (learn)
    Lb = Layer(W, H)
    bricks(Lb, 92, 50, 176, 104, "#e3d6bb", "#cdbd9b")
    gable(Lb, 134, 18, 49, 48, "#4a6fa5", "#36547f", line="#5d84bb")
    icon(Lb, 130, 36, BOOK, {"b": "#f2c14e", "w": "#ffffff"})
    window(Lb, 100, 62, 12, 22)
    window(Lb, 156, 62, 12, 22)
    Lb.rect(112, 98, 156, 104, "#cfc3a8")
    Lb.rect(116, 98, 152, 98, "#b8aa8a")
    Lb.rect(118, 58, 121, 98, "#f4ead2")
    Lb.rect(147, 58, 150, 98, "#f4ead2")
    door(Lb, 126, 76, 17, 22)
    Lb.outline()
    S.im.alpha_composite(Lb.im)
    lamp(S, 189, 104)

    # --- workshop (build)
    Wk = Layer(W, H)
    Wk.rect(270, 22, 279, 44, "#8c8577")
    Wk.rect(270, 22, 279, 23, "#6b6559")
    Wk.rect(200, 58, 290, 104, "#f1e4c6")
    for x in (200, 245, 290):
        Wk.rect(x, 58, x + 2, 104, "#7a5232")
    Wk.rect(200, 74, 290, 75, "#7a5232")
    gable(Wk, 245, 28, 57, 52, "#c4553b", "#9c3f2c", line="#d66a4f")
    Wk.rect(208, 80, 238, 104, "#3a2418")
    Wk.rect(210, 96, 236, 104, "#7a3b1e")
    Wk.rect(214, 99, 222, 104, "#f28a3a")
    Wk.rect(216, 101, 220, 104, "#ffd166")
    Wk.rect(226, 94, 234, 97, "#5c5f73")
    Wk.rect(228, 98, 232, 104, "#4a4d5e")
    window(Wk, 258, 80, 14, 12, arch=False)
    Wk.rect(252, 61, 263, 68, "#9b6a3f")
    icon(Wk, 252, 61, HAMMER, {"g": "#d7dbe0", "b": "#f2c14e", "w": "#6b4528"})
    Wk.outline()
    S.im.alpha_composite(Wk.im)
    Sm = Layer(W, H)
    for cx, cy, r in ((276, 16, 3), (279, 10, 4), (284, 4, 4)):
        Sm.circle(cx, cy, r, (240, 240, 240, 200))
    S.im.alpha_composite(Sm.im)
    tree(S, 306, 104, 8)

    # --- archive tower (chronicle)
    Tw = Layer(W, H)
    bricks(Tw, 324, 26, 360, 104, "#d4c7aa", "#bcae8f")
    Tw.rect(322, 26, 362, 28, "#b8aa8a")
    gable(Tw, 342, 8, 25, 22, "#6a4c93", "#4f3870", line="#7e60a8")
    Tw.rect(342, 2, 342, 8, "#3b3f5c")
    Tw.rect(343, 2, 349, 5, "#e86a3a")
    Tw.rect(343, 5, 349, 5, "#b8461f")
    window(Tw, 337, 36, 10, 14)
    window(Tw, 337, 58, 10, 14, lit=True)
    icon(Tw, 339, 76, SCROLL, {"p": "#a8573f", "w": "#f4ead2", "l": "#c9b48a"})
    door(Tw, 334, 86, 16, 18)
    Tw.outline()
    S.im.alpha_composite(Tw.im)
    lamp(S, 373, 104)

    # --- guild hall (profile / portfolio)
    Gh = Layer(W, H)
    Gh.rect(388, 56, 470, 104, "#b07a4a")
    for y in range(60, 104, 4):
        Gh.rect(388, y, 470, y, "#986538")
    gable(Gh, 429, 26, 55, 46, "#4f8a5b", "#3b6b45", line="#63a06f")
    Gh.rect(386, 56, 472, 57, "#f2c14e")
    for bx in (396, 452):
        Gh.rect(bx, 60, bx + 11, 82, "#2f7d8a")
        Gh.rect(bx, 60, bx + 11, 61, "#1f5862")
        icon(Gh, bx + 3, 66, STAR, {"y": "#f2c14e"})
        Gh.px(bx, 82, (0, 0, 0, 0))
        Gh.px(bx + 11, 82, (0, 0, 0, 0))
        Gh.px(bx + 5, 82, (0, 0, 0, 0))
        Gh.px(bx + 6, 82, (0, 0, 0, 0))
    door(Gh, 420, 78, 19, 26)
    Gh.rect(429, 78, 429, 104, "#3d2519")
    Gh.outline()
    S.im.alpha_composite(Gh.im)
    return S.im


# ------------------------------------------------------------------ night camp
def camp():
    W, H = 400, 100
    S = Layer(W, H)
    sky(S, [(0, "#141a30"), (26, "#19213d"), (50, "#20294b"), (68, "#28335a")])
    rnd = random.Random(7)
    for _ in range(90):
        x, y = rnd.randrange(W), rnd.randrange(0, 66)
        S.px(x, y, rnd.choice(("#cfd8ff", "#8e9bd1", "#ffffff", "#6f7bb0")))
    for x, y in ((40, 12), (118, 22), (210, 8), (262, 30), (372, 40)):
        for dx, dy in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)):
            S.px(x + dx, y + dy, "#ffffff" if (dx, dy) == (0, 0) else "#aab6ee")
    # crescent moon
    for y in range(4, 34):
        for x in range(300, 336):
            if (x - 318) ** 2 + (y - 18) ** 2 <= 110 and (x - 323) ** 2 + (y - 14) ** 2 > 90:
                S.px(x, y, "#f4ead2")
    # mountains
    for x in range(W):
        h = int(62 + 9 * abs(math.sin(x / 41.0)) + 4 * math.sin(x / 13.0))
        S.rect(x, h, x, 90, "#2b3660")
        h2 = int(72 + 5 * math.sin(x / 23.0 + 1.3) + 2 * math.sin(x / 7.0))
        S.rect(x, h2, x, 90, "#222b4d")

    def pine(cx, base, h, col):
        for i in range(h):
            y = base - i
            hw = int((h - i) * 0.35) + (1 if (i % 6) < 2 else 0)
            S.rect(cx - hw, y, cx + hw, y, col)
        S.rect(cx, base - h - 1, cx, base - h, col)

    for cx, h in ((8, 40), (24, 30), (378, 44), (394, 34), (352, 26)):
        pine(cx, 86, h, "#161d36")
    S.rect(0, 84, W - 1, H - 1, "#26331f")
    S.rect(0, 84, W - 1, 84, "#33452a")
    for _ in range(80):
        x = rnd.randrange(W)
        S.px(x, 83, "#33452a")
        S.px(x, rnd.randrange(88, H), "#1f2a19")
    # firelight glow on the ground around (186, 92)
    for y in range(84, H):
        for x in range(120, 252):
            d = ((x - 186) / 64.0) ** 2 + ((y - 93) / 9.0) ** 2
            if d < 1 and (x + y) % 2 == 0:
                S.px(x, y, "#4d4026" if d > 0.45 else "#6a4f2b")
            elif d < 0.45:
                S.px(x, y, "#5a4628")
    # tent
    T = Layer(W, H)
    for i in range(34):
        y = 58 + i
        hw = int(i * 0.85)
        T.rect(70 - hw, y, 70, y, "#c9b48a")
        T.rect(71, y, 70 + hw, y, "#a8936a")
    for i in range(14):
        y = 78 + i
        hw = int(i * 0.5)
        T.rect(71 - hw, y, 71 + hw, y, "#2a1b14")
    T.rect(70, 54, 70, 58, "#6b4528")
    T.outline()
    S.im.alpha_composite(T.im)
    # log seat
    Lg = Layer(W, H)
    Lg.rect(214, 87, 238, 92, "#7a4a2c")
    Lg.rect(214, 87, 238, 87, "#9b6a3f")
    Lg.rect(237, 88, 238, 91, "#c9a37a")
    Lg.outline()
    S.im.alpha_composite(Lg.im)
    return S.im


# ------------------------------------------------------------------ platform
def platform():
    W, H = 60, 18
    L = Layer(W, H)
    for y in range(3, 16):
        t = (y - 3) / 12.0
        hw = int(28 - max(0, (t - 0.25)) * 26)
        col = "#9b6a3f" if y < 10 else "#7a5232"
        L.rect(30 - hw, y, 29 + hw, y, col)
    L.rect(2, 3, 57, 6, "#6db85a")
    L.rect(2, 3, 57, 3, "#8ccf6a")
    for x in (4, 9, 16, 22, 35, 41, 49, 54):
        L.px(x, 2, "#6db85a")
        L.px(x + 1, 1, "#8ccf6a")
    for x, y in ((12, 9), (40, 11), (26, 12)):
        L.rect(x, y, x + 2, y + 1, "#8c8577")
    L.px(46, 1, "#e5735a")
    L.px(47, 2, "#6db85a")
    L.px(13, 1, "#f2c14e")
    L.outline()
    return L.im


if __name__ == "__main__":
    t, c, p = town(), camp(), platform()
    t.save(os.path.join(OUT, "town.png"))
    c.save(os.path.join(OUT, "camp.png"))
    p.save(os.path.join(OUT, "platform.png"))
    t.resize((t.size[0] * 3, t.size[1] * 3), Image.NEAREST).save(os.path.join(OUT, "_preview_town.png"))
    c.resize((c.size[0] * 3, c.size[1] * 3), Image.NEAREST).save(os.path.join(OUT, "_preview_camp.png"))
    p.resize((p.size[0] * 8, p.size[1] * 8), Image.NEAREST).save(os.path.join(OUT, "_preview_platform.png"))
    print("ok", t.size, c.size, p.size)
