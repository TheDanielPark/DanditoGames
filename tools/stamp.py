"""Run this before every push: python3 tools/stamp.py
Browsers keep scripts and styles for 10 minutes. This puts a code for each file's contents into the
page's links (game.js?v=1a2b3c4d), so a page never runs with an old copy of a file that changed.
Pages with script modules get the same for every file their modules import or load."""
import hashlib, pathlib, re

root = pathlib.Path(__file__).resolve().parent.parent
code = lambda file: hashlib.sha256(file.read_bytes()).hexdigest()[:8]

def save(file, old, new):
    if new != old:
        file.write_text(new)
        print('stamped', file.relative_to(root))

def module(file, done):
    """Stamps the files a module uses, deepest first, so a change far down changes every code above it."""
    if file in done:
        return
    done.add(file)
    def link(m):
        used = file.parent / m[2]
        if not used.is_file():
            return m[0]
        if used.suffix == '.js':
            module(used, done)
        return f"{m[1]}{m[2]}?v={code(used)}'"
    old = file.read_text()
    save(file, old, re.sub(r"(from '\./|')([\w-]+\.(?:js|bin|webp|mp3))(?:\?v=\w+)?'", link, old))

for page in [root / 'index.html', *sorted(root.glob('*/index.html'))]:
    old = page.read_text()
    for m in re.finditer(r'type="module" src="([\w./-]+\.js)', old):
        module(page.parent / m[1], set())
    def link(m):
        file = page.parent / m[2]
        return f'{m[1]}{m[2]}?v={code(file)}"' if file.is_file() else m[0]
    save(page, old, re.sub(r'((?:src|href)=")([\w./-]+\.(?:js|css))(?:\?v=\w+)?"', link, old))
