# Контуры букв для перетекания: src/features/worlds/shapes.gen.ts. Каждая буква в каждом шрифте это до трёх замкнутых линий по 36 точек.
# Запуск после смены шрифтов или WIDE: pip install fonttools && python3 scripts/shapes.py
import math, re
from fontTools.ttLib import TTFont
from fontTools.pens.basePen import BasePen
N, MOST, LOW, STEP = 36, 3, -1.15, 1.75 / 88
CODE = ''.join(chr(c) for c in range(35, 128) if chr(c) not in "\\`\x7f'")[:88]
text = open('src/features/worlds/letters.ts').read()
faces = re.findall(r"^  \['(\w+)', ([\d.]+), \[", text, re.M)
chars = re.findall(r'^  "(.)":', open('src/features/worlds/wide.gen.ts').read(), re.M)
chars = sorted(set(chars) | set('projectCaivyhnlgusf'))
class Flat(BasePen):
    def __init__(s, g): super().__init__(g); s.all = []
    def _moveTo(s, p): s.all.append([p])
    def _lineTo(s, p): s.all[-1].append(p)
    def _curveToOne(s, a, b, c):
        o = s.all[-1][-1]
        for i in range(1, 9):
            t = i / 8; u = 1 - t; s.all[-1].append(tuple(u**3 * o[k] + 3*u*u*t * a[k] + 3*u*t*t * b[k] + t**3 * c[k] for k in (0, 1)))
def area(p): return sum(a[0]*b[1] - b[0]*a[1] for a, b in zip(p, p[1:] + p[:1])) / 2
def even(p):
    p = p + p[:1]; d = [0]
    for a, b in zip(p, p[1:]): d.append(d[-1] + math.dist(a, b))
    out, j = [], 0
    for i in range(N):
        at = d[-1] * i / N
        while d[j + 1] < at: j += 1
        k = (at - d[j]) / ((d[j + 1] - d[j]) or 1); out.append(tuple(p[j][q] + (p[j + 1][q] - p[j][q]) * k for q in (0, 1)))
    return out
def code(v): return CODE[max(0, min(87, round((v - LOW) / STEP)))]
def one(font, ch, k):
    name = font.getBestCmap().get(ord(ch))
    if not name: return ''
    pen, up = Flat(font.getGlyphSet()), font['head'].unitsPerEm; font.getGlyphSet()[name].draw(pen); mid = font['hmtx'][name][0] / 2
    lines = [[((x - mid) / up * k, -y / up * k) for x, y in c] for c in pen.all if len(c) > 2]
    lines = sorted((c for c in lines if abs(area(c)) > 0.0006), key=lambda c: -abs(area(c)))
    if not lines or len(lines) > 6: return ''
    turn = 1 if area(lines[0]) > 0 else -1
    return ' '.join(''.join(code(v) for p in even(c if turn > 0 else c[::-1]) for v in p) for c in lines[:MOST])
fonts = [(TTFont(f"assets/fonts/{'sign/' + f[5:] if f.startswith('sign_') else f}.ttf"), float(k)) for f, k in faces]
rows = [f"  {ch!r}: [{', '.join(chr(39) + one(f, ch, k) + chr(39) for f, k in fonts)}],".replace(f"{ch!r}:", f'"{ch}":') for ch in chars]
open('src/features/worlds/shapes.gen.ts', 'w').write('// Сделано scripts/shapes.py, руками не править. Для каждой буквы контуры по порядку FACES: до трёх линий через пробел, по 36 точек, две цифры на точку. Пусто: буквы нет или она из мелких кусочков.\nexport const LOW = ' + repr(LOW) + ', STEP = ' + repr(STEP) + ", CODE = '" + CODE + "';\nexport const SHAPES: Record<string, readonly string[]> = {\n" + '\n'.join(rows) + '\n};\n')
import collections; print(len(chars), len(faces), sum(len(r) for r in rows), collections.Counter(f for ch in chars for (f, _), (t, k) in zip(faces, fonts) if not one(t, ch, k)))
