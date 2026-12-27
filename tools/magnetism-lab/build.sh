#!/bin/sh
# Magnetism Bench: run the checks, then rebuild magnetism-lab/index.html from this folder.
#   tools/magnetism-lab/build.sh          test, then write the markup and the component into the bundle
#   tools/magnetism-lab/build.sh test     test only
# A failing check stops the build: the bundle is left as it was.
set -e
here="$(cd "$(dirname "$0")" && pwd)"; root="$(cd "$here/../.." && pwd)"
for t in physics lines presets bench protocol 3d hold view note marks angles stage induction number; do
  if log="$(node "$here/test/t-$t.js" 2>&1)"; then echo "$log" | tail -1
  else echo "$log" | tail -25; echo "t-$t failed: bundle NOT rebuilt"; exit 1; fi
done
[ "$1" = "test" ] && exit 0
[ -f "$root/magnetism-lab/index.html" ] || python3 "$here/markup.py" --create
python3 "$here/markup.py"
out="$(mktemp -t magnetism-lab-build.XXXXXX).js"
cat "$here"/src/*.js > "$out"
python3 "$root/tools/sim-script.py" apply magnetism-lab "$out"
rm -f "$out"
echo "Now open magnetism-lab/?_cb=<new number> in a browser: the checks above do not see pixels."
