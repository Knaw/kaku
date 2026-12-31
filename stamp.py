#!/usr/bin/env python3
"""Run after changing any file: raises the version in sw.js and records each file's fingerprint.
GitHub Pages can serve a mix of old and new files for about 10 minutes after a push. The fingerprints
let the app refuse such a mix and try again later."""
import glob, hashlib, json, re
files = ['index.html', 'manifest.webmanifest', *sorted(glob.glob('*.js')), *sorted(glob.glob('data/*.json')), *sorted(glob.glob('icons/*.png'))]
files.remove('sw.js')
src = open('sw.js').read()
v = int(re.search(r"kaku-(\d+)", src)[1]) + 1
table = json.dumps({f: hashlib.sha256(open(f, 'rb').read()).hexdigest()[:16] for f in files}, indent=2)
src = re.sub(r"kaku-\d+", f"kaku-{v}", src, count=1)
src = re.sub(r"const FILES = \{.*?\n\};", lambda m: f"const FILES = {table};", src, flags=re.S)
open('sw.js', 'w').write(src)
print(f'version {v}, {len(files)} files')
