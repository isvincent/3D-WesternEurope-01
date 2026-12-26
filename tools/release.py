"""重新產生字型子集、圖示、sw.js 與 dist 上傳壓縮檔。用法：python tools/release.py（需 fonttools、brotli、pillow）"""
import hashlib, json, os, re, subprocess, sys, zipfile
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
os.chdir(ROOT)
SKIP = {'dist', '.claude', '.git', '__pycache__'}
TEXT = [p for d in ('js', 'css') for p in Path(d).rglob('*') if p.suffix in ('.js', '.css')] + [Path('index.html')]

def fonts():
    src = Path('C:/Windows/Fonts/NotoSansTC-VF.ttf')
    if not src.exists():
        return print('找不到 NotoSansTC-VF.ttf，沿用現有字型子集')
    ch = set(''.join(p.read_text('utf8') for p in TEXT)) | set(map(chr, range(32, 127))) | set('，。、；：？！「」『』（）《》〈〉・—…％～°€£✓　')
    ch = ''.join(sorted(c for c in ch if ord(c) >= 32 and not 0x13000 <= ord(c) < 0x13430))
    t = Path('fonts/_chars.txt'); t.write_text(ch, 'utf8')
    subprocess.run([sys.executable, '-m', 'fontTools.subset', str(src), f'--text-file={t}', '--flavor=woff2', '--layout-features=kern,palt,vert', '--output-file=fonts/NotoSansTC-subset.woff2'], check=True)
    t.unlink(); print('字元', len(ch), '字型', os.path.getsize('fonts/NotoSansTC-subset.woff2') // 1024, 'KB')

SVG = '''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="96" fill="#1f3f8f"/><rect x="26" y="26" width="460" height="460" rx="74" fill="none" stroke="#fff" stroke-width="14"/><path d="M249 84h14l10 96c6 78 34 152 92 224h-62c-12-40-24-58-47-58s-35 18-47 58h-62c58-72 86-146 92-224z" fill="#ffc917"/><path d="M212 196h88v16h-88zM184 296h144v18H184z" fill="#1f3f8f"/><path d="M96 428h320" stroke="#fff" stroke-width="16" stroke-linecap="round"/></svg>'''

def icons():
    from PIL import Image, ImageDraw
    Path('icons/icon.svg').write_text(SVG, 'utf8')
    def draw(size, mask=False):
        S = 1024; k = S / 512; im = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
        if mask: d.rectangle([0, 0, S, S], fill='#1f3f8f')
        else:
            d.rounded_rectangle([0, 0, S - 1, S - 1], 96 * k, fill='#1f3f8f'); d.rounded_rectangle([20 * k, 20 * k, 492 * k, 492 * k], 78 * k, outline='#fff', width=int(14 * k))
        f = .74 if mask else 1; q = lambda x, y: ((256 + (x - 256) * f) * k, (256 + (y - 256) * f) * k)
        def cur(a, b, c, e): return [tuple((1-t)**3*a[i] + 3*(1-t)**2*t*b[i] + 3*(1-t)*t*t*c[i] + t**3*e[i] for i in (0, 1)) for t in [j / 24 for j in range(25)]]
        R = [(263, 84), (273, 180)] + cur((273, 180), (279, 258), (307, 332), (365, 404)) + [(303, 404)] + cur((303, 404), (291, 364), (279, 346), (256, 346)); L = [(512 - x, y) for x, y in reversed(R)]
        d.polygon([q(*p) for p in R + L], fill='#ffc917')
        for a in [(212, 196, 300, 212), (184, 296, 328, 314)]: d.rectangle([*q(a[0], a[1]), *q(a[2], a[3])], fill='#1f3f8f')
        d.line([q(96, 428), q(416, 428)], fill='#fff', width=int(16 * k * f)); return im.resize((size, size), Image.LANCZOS)
    for n in (180, 192, 512): draw(n, n == 180).convert('RGB' if n == 180 else 'RGBA').save(f'icons/icon-{n}.png', optimize=True)
    draw(512, True).convert('RGB').save('icons/maskable-512.png', optimize=True)

def manifest():
    json.dump({'name': '四人西歐 26 天 3D 立體導覽', 'short_name': '西歐 26 天', 'description': '荷比盧法英 27 個 3D 景點、語音導覽、行程與預算', 'lang': 'zh-Hant-TW', 'id': './', 'start_url': './', 'scope': './', 'display': 'standalone', 'orientation': 'any', 'background_color': '#dfe9f4', 'theme_color': '#1f3f8f', 'categories': ['travel', 'education'],
      'icons': [{'src': 'icons/icon-192.png', 'sizes': '192x192', 'type': 'image/png'}, {'src': 'icons/icon-512.png', 'sizes': '512x512', 'type': 'image/png'}, {'src': 'icons/maskable-512.png', 'sizes': '512x512', 'type': 'image/png', 'purpose': 'maskable'}],
      'shortcuts': [{'name': '巴黎鐵塔', 'url': './#eiffel', 'icons': [{'src': 'icons/icon-192.png', 'sizes': '192x192'}]}]}, open('manifest.webmanifest', 'w', encoding='utf8'), ensure_ascii=False, indent=1)

def files():
    out = []
    for p in sorted(Path('.').rglob('*')):
        if p.is_dir() or set(p.parts) & SKIP or p.suffix in ('.pdf', '.zip') or p.as_posix() == 'tools/dev.html': continue
        out.append(p.as_posix())
    return out

def sw():
    L = [f for f in files() if f.split('/')[0] in ('css', 'data', 'fonts', 'icons', 'js', 'vendor') and not re.search(r'LICENSE|\.txt$|maplibre', f)] + ['index.html', 'manifest.webmanifest']
    v = hashlib.sha256(b''.join(Path(f).read_bytes() for f in L)).hexdigest()[:10]
    Path('sw.js').write_text('''// 由 tools/release.py 產生，請勿手動修改
const V = 'eu26-%s', FILES = %s;
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(['./', ...FILES].map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('eu26-') && x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(caches.open(V).then(async c => {
    const hit = await c.match(e.request, { ignoreSearch: true }); if (hit) return hit;
    try { const r = await fetch(e.request); if (r.ok) c.put(e.request, r.clone()); return r; } catch (err) { if (e.request.mode === 'navigate') return c.match('./'); throw err; }
  }));
});
''' % (v, json.dumps(L, ensure_ascii=False)), 'utf8'); print('sw', v, len(L), '個檔案', sum(os.path.getsize(f) for f in L) // 1024, 'KB')

def pack():
    Path('dist').mkdir(exist_ok=True); out = Path('dist/europe-26days-3d.zip')
    with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        for f in files(): z.write(f, f)
    print(out, out.stat().st_size // 1024, 'KB', len(files()), '個檔案')

if __name__ == '__main__':
    Path('.nojekyll').touch()
    if '--quick' not in sys.argv: fonts(); icons()
    manifest(); sw(); pack()
