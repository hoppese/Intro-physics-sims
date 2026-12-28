#!/bin/sh
# sh tools/microstates/build.sh        tests, then write microstates/index.html (one self-contained page, no libraries)
# sh tools/microstates/build.sh test   tests only
set -e
cd "$(dirname "$0")"
node test/t-count.js
[ "$1" = test ] && exit 0
python3 - <<'P'
import glob, pathlib
r = lambda f: pathlib.Path(f).read_text(encoding='utf-8')
js = '\n'.join([r('../step-hold.js')] + [r(f) for f in sorted(glob.glob('src/*.js'))])
assert '</script' not in js
out = ('<!doctype html>\n<html lang="en">\n<!-- Built by tools/microstates/build.sh. Edit the files there, never this one. -->\n<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
       '<title>Microstates</title><link rel="icon" href="data:,">\n<style>\n' + r('style.css') + '</style></head>\n<body>\n' + r('markup.html') + '<script>\n' + js + '</script>\n</body></html>\n')
p = pathlib.Path('../../microstates'); p.mkdir(exist_ok=True); (p / 'index.html').write_text(out, encoding='utf-8'); print('microstates/index.html', len(out), 'characters')
P
