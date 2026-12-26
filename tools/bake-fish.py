# Second half of tools/bake-fish.mjs: packs raw RGBA maps into two WebP pictures per skin and prints where everything went.
import glob, io, json, os, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image

src, dst = sys.argv[1:3]
COL, DAT = 95, 94  # WebP quality of the colours and of the data
FINE = {'cardinal', 'rummynose'}  # stripes of strong colour one scale wide, followed from very near: colours without loss
HALF = {'body0.3', 'body1.2', 'body2.3'}  # soft maps that lose nothing at half size: flesh, roughness, night
ROOT = {'body2.2', 'eye1.2', 'fins1.1'}  # strength of the reflecting layer: faint traces in dark bars matter, so these are stored as square roots

def shelves(parts, width):  # [(w, h)] -> [(x, y)], height
    order, at, x, y, row = sorted(range(len(parts)), key=lambda i: (-parts[i][1], -parts[i][0])), [None] * len(parts), 0, 0, 0
    for i in order:
        w, h = parts[i]
        if x + w > width: x, y, row = 0, y + row, 0
        at[i] = (x, y); x += w; row = max(row, h)
    return at, y + row

def sheet(parts, quality, name, fine=False):
    big = max(p.shape[1] for p in parts); width = min((shelves([p.shape[1::-1] for p in parts], w)[1] + w, w) for w in (big, big * 2, big * 4) if w <= 4096)[1]
    at, height = shelves([p.shape[1::-1] for p in parts], width); img = np.full((height, width, 3), 128, np.uint8)
    for (x, y), p in zip(at, parts): img[y:y + p.shape[0], x:x + p.shape[1]] = p if p.ndim == 3 else p[..., None]
    b = io.BytesIO(); Image.fromarray(img).save(b, 'WEBP', quality=100 if fine else quality, lossless=fine, method=6); open(os.path.join(dst, name), 'wb').write(b.getvalue())
    return [[int(x), int(y), int(p.shape[1]), int(p.shape[0])] for (x, y), p in zip(at, parts)]

def skin(name):
    maps, cols, dats = {}, [], []
    for f in sorted(glob.glob(os.path.join(glob.escape(src), name + '.*'))):
        _, m, _, size = os.path.basename(f).split('.'); w, h = map(int, size.split('x')); a = np.fromfile(f, np.uint8).reshape(h, w, 4); e = {'ch': [0, 0, 0, 0]}
        maps.setdefault(m, []).append(e); first = 0
        if m in ('body0', 'eye0', 'fins0'): e['rgb'] = len(cols); cols.append(a[..., :3]); first = 3
        for c in range(first, 4):
            p = a[..., c]
            if int(p.max()) - int(p.min()) <= 1: e['ch'][c] = int(np.median(p)); continue
            if f'{m}.{c}' in HALF: p = (p.reshape(h // 2, 2, w // 2, 2).astype(float).mean((1, 3)) + .5).astype(np.uint8)
            root = f'{m}.{c}' in ROOT
            if root: p = (np.sqrt(p / 255.) * 255 + .5).astype(np.uint8)
            e['ch'][c] = ('d', len(dats), root); dats.append(p)
    files = [name + '.webp', name + '-data.webp']; C = sheet(cols, COL, files[0], name in FINE); D = sheet(dats, 98 if name in FINE else DAT, files[1])
    for l in maps.values():
        for e in l:
            if 'rgb' in e: e['rgb'] = C[e['rgb']]
            e['ch'] = [D[c[1]] + [1] * c[2] if isinstance(c, tuple) else c for c in e['ch']]
    return name, {'files': files, 'maps': maps}

with ThreadPoolExecutor() as ex: print(json.dumps(dict(ex.map(skin, sorted({os.path.basename(f).split('.')[0] for f in glob.glob(src + '/*')})))))
