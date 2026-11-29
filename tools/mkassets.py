# Çevrimdışı indirme listesi: oyunun kullandığı görsel ve ses dosyalarını assets.json'a yazar.
# Yeni görsel/ses eklenince çalıştır:  python3 tools/mkassets.py
import os, json
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SKIP = {'img/s3'}   # kaynak resimler, oyunda kullanılmıyor
out = []
for top in ('img', 'snd'):
    for d, _, fs in os.walk(os.path.join(ROOT, top)):
        rel = os.path.relpath(d, ROOT).replace(os.sep, '/')
        if any(rel == s or rel.startswith(s + '/') for s in SKIP): continue
        for f in sorted(fs):
            if f.startswith('.'): continue
            p = f'{rel}/{f}'; out.append([p, os.path.getsize(os.path.join(ROOT, p))])
out.sort()
json.dump({'n': len(out), 'bytes': sum(s for _, s in out), 'files': out}, open(os.path.join(ROOT, 'assets.json'), 'w'), separators=(',', ':'))
print(len(out), 'dosya,', sum(s for _, s in out) // 1048576, 'MB')
