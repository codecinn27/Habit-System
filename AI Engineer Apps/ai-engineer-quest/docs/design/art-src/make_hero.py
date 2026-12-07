"""Original pixel art for the AI Engineer Quest mockups: hero sprite sheets + small FX.
Run: python make_hero.py  -> writes PNGs into ./out
"""
import os
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "out")
os.makedirs(OUT, exist_ok=True)


def rgba(h, a=255):
    h = h.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)


HERO_PAL = {
    "h": "#352536", "H": "#5b4160",               # hair
    "s": "#f2bf96", "S": "#d38f68", "m": "#a8573f",  # skin
    "e": "#2a1b14",                               # eyes
    "T": "#2f7d8a", "t": "#1f5862", "L": "#57a9b3",  # teal hoodie
    "w": "#f4ead2", "c": "#5fe0ef", "g": "#b8c4cc",  # tee, cyan, grey
    "b": "#5a3a28", "Y": "#f2c14e",               # belt, gold
    "P": "#464a6b", "p": "#33364f",               # pants
    "o": "#8a5a3a", "O": "#5e3b26",               # boots
    "k": "#2a1b14",
}
OUTLINE = "#2a1b14"
SHADOW = (42, 27, 20, 60)


class Grid:
    def __init__(self, w, h):
        self.w, self.h = w, h
        self.px = [[None] * w for _ in range(h)]

    def stamp(self, rows, x0, y0):
        for j, row in enumerate(rows):
            for i, ch in enumerate(row):
                if ch == ".":
                    continue
                x, y = x0 + i, y0 + j
                if 0 <= x < self.w and 0 <= y < self.h:
                    self.px[y][x] = ch

    def outline(self, skip=("z",)):
        add = []
        for y in range(self.h):
            for x in range(self.w):
                if self.px[y][x] not in (None,) + tuple(skip):
                    continue
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    xx, yy = x + dx, y + dy
                    if 0 <= xx < self.w and 0 <= yy < self.h:
                        v = self.px[yy][xx]
                        if v is not None and v not in skip and v != "#":
                            add.append((x, y))
                            break
        for x, y in add:
            self.px[y][x] = "#"

    def image(self, pal, outline=OUTLINE):
        im = Image.new("RGBA", (self.w, self.h), (0, 0, 0, 0))
        for y in range(self.h):
            for x in range(self.w):
                ch = self.px[y][x]
                if ch is None:
                    continue
                if ch == "#":
                    im.putpixel((x, y), rgba(outline))
                elif ch == "z":
                    im.putpixel((x, y), SHADOW)
                else:
                    im.putpixel((x, y), rgba(pal[ch]))
        return im


HEAD = [
    "......hH....",
    "...hhhhhhh..",
    "..hhhhhhhhhh",
    ".hhhHHHHhhhh",
    ".hhHHhhhhhhh",
    "hhhhhhhhhhhh",
    "hhhhhsshsssh",
    "hhhSssssssss",
    "hhhSssessess",
    ".hhSssessess",
    "..hSssssmss.",
    "...SSsssssS.",
    "....SSSSSS..",
]

TORSO = [
    "...ttcSSSSctt.",
    "..TTTcwwwwcTT.",
    ".LTTTTLwwLTTt.",
    ".LTtTTLcwLtTt.",
    ".LTtTTTwwTtTt.",
    ".LTtTTTwwTtTt.",
    ".LTtTTTTTTtTt.",
    ".sStTTTTTTtsS.",
    ".SSbbbbYbbbSS.",
]


def blink_head():
    rows = list(HEAD)
    rows[8] = rows[8].replace("e", "s")
    return rows


def legs(lift_l=0, lift_r=0):
    rows = [list("." * 14) for _ in range(9)]

    def put(r, c, s):
        if 0 <= r < 9:
            for i, ch in enumerate(s):
                if ch != ".":
                    rows[r][c + i] = ch

    put(0, 3, "PPPPPPPP")
    put(1, 3, "PPPppPPP")
    for col, lift, boot_w in ((3, lift_l, "oooo"), (8, lift_r, "oooo")):
        for r in range(2, 5 - lift):
            put(r, col, "PPp")
        b = 5 - lift
        put(b, col, "ooo")
        put(b + 1, col, "ooo")
        put(b + 2, col, boot_w)
        put(b + 3, col, "OOOO")
    return ["".join(r) for r in rows]


def hero_frame(bob=0, lift_l=0, lift_r=0, blink=False):
    g = Grid(32, 36)
    g.stamp(["..zzzzzzzzzz..", "...zzzzzzzz..."], 9, 34)
    g.stamp(legs(lift_l, lift_r), 9, 25)
    g.stamp(TORSO, 9, 16 + bob)
    g.stamp(blink_head() if blink else HEAD, 10, 3 + bob)
    g.outline()
    return g.image(HERO_PAL)


def sheet(frames):
    w, h = frames[0].size
    im = Image.new("RGBA", (w * len(frames), h), (0, 0, 0, 0))
    for i, f in enumerate(frames):
        im.paste(f, (i * w, 0))
    return im


# ---------- orb (12x12, 4 frames) ----------
ORB_PAL = {"c": "#2aa7bd", "C": "#7fe9f7", "W": "#ffffff", "d": "#47c4d6", "Y": "#ffe08a"}
ORB = [
    "............",
    "............",
    "....cccc....",
    "...cCCCCc...",
    "..cCWWCCCc..",
    "..cCWCCCCc..",
    "..cCCCCCdc..",
    "..cCCCCddc..",
    "...cCCddc...",
    "....cccc....",
    "............",
    "............",
]
SPARKS = [(1, 1), (10, 2), (10, 10), (1, 9)]


def orb_frame(i):
    g = Grid(12, 12)
    g.stamp(ORB, 0, 0)
    g.outline()
    im = g.image(ORB_PAL, outline="#1f5862")
    sx, sy = SPARKS[i]
    for dx, dy in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)):
        x, y = sx + dx, sy + dy
        if 0 <= x < 12 and 0 <= y < 12 and im.getpixel((x, y))[3] == 0:
            im.putpixel((x, y), rgba("#ffffff" if (dx, dy) == (0, 0) else "#ffd166"))
    return im


# ---------- campfire (16x16, 4 frames) ----------
FIRE_PAL = {"R": "#d9472b", "F": "#f28a3a", "Y": "#ffd166", "W": "#fff3c4",
            "o": "#7a4a2c", "O": "#55331f", "r": "#8c8577", "q": "#6b6559"}
FIRE_BASE = [
    "................",
    "................",
    "................",
    "................",
    "................",
    "................",
    "................",
    "................",
    "................",
    "................",
    "................",
    "................",
    "..oo........oo..",
    "...oooo..oooo...",
    ".rq..oooooo..qr.",
    "rrq..........qrr",
]
FLAMES = [
    [
        "......R.........",
        ".....RR....R....",
        ".....RFR..RR....",
        "....RFFR.RFR....",
        "....RFYFRFFR....",
        "...RFYYFFYFR....",
        "...RFYWYYFFR....",
        "...RFYWWYFR.....",
        "....RFYYFR......",
    ],
    [
        ".........R......",
        "....R...RR......",
        "....RR..RFR.....",
        "....RFR.RFR.....",
        "...RFFRRFYFR....",
        "...RFYFFYYFR....",
        "...RFYYWYFFR....",
        "....RFWWYFR.....",
        "....RFYYFFR.....",
    ],
    [
        "................",
        ".......R........",
        "......RR...R....",
        ".....RFR..RFR...",
        "....RFFRRRFFR...",
        "....RFYFFYYFR...",
        "...RFYYWWYFR....",
        "...RFYWWYFFR....",
        "....RFYYFFR.....",
    ],
    [
        "..........R.....",
        "......R..RR.....",
        ".....RR..RFR....",
        ".....RFR.RFR....",
        "....RFFRRFYR....",
        "....RFYFFYFR....",
        "...RFYYWYYFR....",
        "...RFYWWYFR.....",
        "....RFYYFR......",
    ],
]


def fire_frame(i):
    g = Grid(16, 16)
    g.stamp(FIRE_BASE, 0, 0)
    g.stamp(FLAMES[i], 0, 4)
    im = g.image(FIRE_PAL)
    return im


if __name__ == "__main__":
    idle = [hero_frame(), hero_frame(), hero_frame(bob=1), hero_frame(bob=1),
            hero_frame(), hero_frame(blink=True), hero_frame(bob=1), hero_frame(bob=1)]
    walk = [hero_frame(lift_l=1), hero_frame(bob=1), hero_frame(lift_r=1), hero_frame(bob=1)]
    sheet(idle).save(os.path.join(OUT, "hero-idle.png"))
    sheet(walk).save(os.path.join(OUT, "hero-walk.png"))
    sheet([orb_frame(i) for i in range(4)]).save(os.path.join(OUT, "orb.png"))
    sheet([fire_frame(i) for i in range(4)]).save(os.path.join(OUT, "campfire.png"))

    # preview: everything at 8x on cream
    parts = [sheet(idle), sheet(walk), sheet([orb_frame(i) for i in range(4)]),
             sheet([fire_frame(i) for i in range(4)])]
    pw = max(p.size[0] for p in parts) * 8 + 32
    ph = sum(p.size[1] * 8 + 16 for p in parts) + 16
    prev = Image.new("RGBA", (pw, ph), rgba("#f4e9d4"))
    y = 16
    for p in parts:
        big = p.resize((p.size[0] * 8, p.size[1] * 8), Image.NEAREST)
        prev.alpha_composite(big, (16, y))
        y += big.size[1] + 16
    prev.save(os.path.join(OUT, "_preview_hero.png"))
    print("ok", [p.size for p in parts])
