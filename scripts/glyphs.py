#!/usr/bin/env python3
"""Контуры живых букв: src/core/design/glyphs.gen.ts из файлов шрифтов.

    pip install fonttools pillow scipy && python3 scripts/glyphs.py <папка со шрифтами>

Шрифты с открытой лицензией (OFL) из github.com/google/fonts, имена файлов это ключи ниже.
Каждая буква вписана в клетку 200x200, рядом лежит её настоящая пропорция. HEARTS: самое толстое место буквы, через него можно пройти насквозь. Тяжёлые шрифты берут только буквы своего направления.
"""
import json, sys
from pathlib import Path
from fontTools.pens.basePen import BasePen
from fontTools.pens.boundsPen import BoundsPen
from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFont
from scipy.ndimage import distance_transform_edt
import numpy as np

CYR = 'АБВГҐДЕЁЄЖЗИІЇЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ'
ALL = CYR + 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
WAYS = ''.join(sorted(set('СМОТРЕТЬСЛУШАТЬДЕЛАТЬВМЕСТЕДИВИТИСЬСЛУХАТИРОБИТИРАЗОМC')))
SEE, MAKE, TOGETHER = 'СМОТРЕТЬДИВИТИСЬC', 'ДЕЛАТЬРОБИТИC', 'ВМЕСТЕРАЗОМC'
# «Слушать» вместе с разделами: музыка, книги и голос, голосовые комнаты
LISTEN = 'СЛУШАТЬСЛУХАТИМУЗЫКАКНИГИГОЛОСВЫЕЙІМНC'
FULL = ['big', 'dela', 'unbounded', 'yeseva', 'ui_bold', 'mono', 'playi', 'tektur']
PLAIN = ['press', 'iso', 'lobster', 'oi', 'poiret', 'russo', 'stalin', 'ptmono', 'neucha', 'marck']
SOME = {'wet': LISTEN + MAKE, 'beast': LISTEN, 'puddles': LISTEN, 'vinyl': LISTEN, 'hatch': SEE + MAKE, 'gems': SEE, 'scribble': MAKE, 'bubbles': MAKE + TOGETHER, 'kablammo': TOGETHER, 'bad': TOGETHER}
AXES = {'playi': {'wght': 900}, 'tektur': {'wght': 800, 'wdth': 100}}


class Cell(BasePen):
    def __init__(self, glyphs, box):
        super().__init__(glyphs); self.box, self.out = box, []
    def at(self, *points):
        x0, y0, x1, y1 = self.box
        return ' '.join(f'{round((x - x0) / (x1 - x0) * 200)} {round((y1 - y) / (y1 - y0) * 200)}' for x, y in points)
    def _moveTo(self, p): self.out.append('M' + self.at(p))
    def _lineTo(self, p): self.out.append('L' + self.at(p))
    def _qCurveToOne(self, a, p): self.out.append('Q' + self.at(a, p))
    def _curveToOne(self, a, b, p): self.out.append('C' + self.at(a, b, p))
    def _closePath(self): self.out.append('Z')


def heart(path, char):
    image = Image.new('L', (900, 900)); ImageDraw.Draw(image).text((200, 200), char, 255, ImageFont.truetype(str(path), 400)); image = image.crop(image.getbbox()).resize((200, 200))
    far = distance_transform_edt(np.pad(np.array(image) > 128, 1)); y, x = np.unravel_index(far.argmax(), far.shape)
    return [int(x) - 1, int(y) - 1, int(far.max())]


def main(folder):
    out = {}
    for name in FULL + PLAIN + list(SOME):
        font = TTFont(Path(folder) / f'{name}.ttf'); cmap = font.getBestCmap(); glyphs = font.getGlyphSet(location=AXES.get(name)) if 'fvar' in font else font.getGlyphSet()
        face = {}
        for char in ALL if name in FULL else CYR + 'C' if name in PLAIN else sorted(set(SOME[name])):
            if ord(char) not in cmap: continue
            pen = BoundsPen(glyphs); glyphs[cmap[ord(char)]].draw(pen); box = pen.bounds
            if not box: continue
            cell = Cell(glyphs, box); glyphs[cmap[ord(char)]].draw(cell)
            face[char] = [round((box[2] - box[0]) / (box[3] - box[1]), 2), ''.join(cell.out)]
        out[name] = face
    body = ',\n'.join(f"  {n}: {json.dumps(f, ensure_ascii=False, separators=(',', ':'))}" for n, f in out.items())
    Path('src/core/design/glyphs.gen.ts').write_text(
        '// Собрано scripts/glyphs.py. Руками не править.\n/** Буква: ширина к высоте и контур в клетке 200x200. */\nexport type Glyph = [wide: number, d: string];\n'
        f"export type FaceId = {' | '.join(repr(n) for n in out)};\nexport const GLYPHS = {{\n{body},\n}} as unknown as Record<FaceId, Record<string, Glyph>>;\n"
        '/** Середина самого толстого места и сколько от неё до края, у букв шрифта dela. */\n'
        f"export const HEARTS: Record<string, [x: number, y: number, r: number]> = {json.dumps({c: heart(Path(folder) / 'dela.ttf', c) for c in WAYS}, ensure_ascii=False, separators=(',', ':'))};\n")
    print({n: sum(len(g[1]) for g in f.values()) // 1024 for n, f in out.items()})

main(sys.argv[1])
