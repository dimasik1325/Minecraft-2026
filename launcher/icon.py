# Создаёт icon.ico и rsrc_windows_amd64.syso (иконка и манифест exe). Нужен Pillow.
import struct, io
from PIL import Image, ImageDraw
im = Image.new('RGBA', (1024, 1024)); d = ImageDraw.Draw(im)
P = lambda c, *p: d.polygon([(x * 16, y * 16) for x, y in p], fill=c)
P('#1a1733', (32, 0), (60, 16), (60, 48), (32, 64), (4, 48), (4, 16)); P('#453d78', (32, 4), (56, 18), (32, 32), (8, 18))
P('#2ec4b0', (18, 50), (14, 30), (21, 22), (28, 34), (28, 54)); P('#6ff5e0', (28, 56), (24, 22), (33, 7), (42, 22), (40, 54)); P('#d8fffa', (33, 56), (33, 7), (42, 22), (40, 54)); P('#ff9d86', (40, 53), (43, 34), (50, 27), (52, 44))
sizes = [16, 32, 48, 256]; blobs = []
for s in sizes:
    b = io.BytesIO(); im.resize((s, s), Image.LANCZOS).save(b, 'PNG'); blobs.append(b.getvalue())
grp = struct.pack('<HHH', 0, 1, len(sizes)) + b''.join(struct.pack('<BBBBHHIH', s % 256, s % 256, 0, 0, 1, 32, len(b), i + 1) for i, (s, b) in enumerate(zip(sizes, blobs)))
man = b'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><assembly xmlns="urn:schemas-microsoft-com:asm.v1" manifestVersion="1.0"><application xmlns="urn:schemas-microsoft-com:asm.v3"><windowsSettings><dpiAwareness xmlns="http://schemas.microsoft.com/SMI/2016/WindowsSettings">PerMonitorV2</dpiAwareness></windowsSettings></application></assembly>'
tree = {3: {i + 1: b for i, b in enumerate(blobs)}, 14: {1: grp}, 24: {1: man}}
# каталоги: тип -> id -> язык
n_ids = sum(len(v) for v in tree.values()); L1 = 16 + 8 * len(tree); L2 = sum(16 + 8 * len(v) for v in tree.values()); L3 = 24 * n_ids; ent = L1 + L2 + L3; data = ent + 16 * n_ids
D = lambda n: struct.pack('<IIHHHH', 0, 0, 0, 0, 0, n)
a, b, c, e, raw, rel = D(len(tree)), b'', b'', b'', b'', []; o2 = L1; k = 0
for t, v in tree.items():
    a += struct.pack('<II', t, o2 | 0x80000000); b += D(len(v)); o2 += 16 + 8 * len(v)
    for i, x in v.items():
        b += struct.pack('<II', i, (L1 + L2 + 24 * k) | 0x80000000); c += D(1) + struct.pack('<II', 1033, ent + 16 * k)
        rel.append(ent + 16 * k); e += struct.pack('<IIII', data + len(raw), len(x), 0, 0); raw += x + b'\0' * (-len(x) % 8); k += 1
sec = a + b + c + e + raw; ro = 60 + len(sec)
out = struct.pack('<HHIIIHH', 0x8664, 1, 0, ro + 10 * len(rel), 1, 0, 0) + struct.pack('<8sIIIIIIHHI', b'.rsrc', 0, 0, len(sec), 60, ro, 0, len(rel), 0, 0x40000040) + sec
out += b''.join(struct.pack('<IIH', r, 0, 3) for r in rel) + struct.pack('<8sIhHBB', b'.rsrc', 0, 1, 0, 3, 0) + struct.pack('<I', 4)
open('rsrc_windows_amd64.syso', 'wb').write(out); im.resize((256, 256), Image.LANCZOS).save('icon.png')
