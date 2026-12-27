"""Run this before every push: python3 tools/stamp.py
Browsers keep scripts and styles for 10 minutes. This puts a code for each file's contents into the
page's links (game.js?v=1a2b3c4d), so a page never runs with an old copy of a file that changed."""
import hashlib, pathlib, re

root = pathlib.Path(__file__).resolve().parent.parent
for page in [root / 'index.html', *sorted(root.glob('*/index.html'))]:
    def link(m):
        file = page.parent / m[2]
        return f'{m[1]}{m[2]}?v={hashlib.sha256(file.read_bytes()).hexdigest()[:8]}"' if file.is_file() else m[0]
    old = page.read_text()
    new = re.sub(r'((?:src|href)=")([\w./-]+\.(?:js|css))(?:\?v=\w+)?"', link, old)
    if new != old:
        page.write_text(new)
        print('stamped', page.relative_to(root))
