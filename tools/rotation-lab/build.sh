#!/bin/sh
# Rotation Bench: run the checks, then rebuild rotation-lab/index.html from this folder.
#   tools/rotation-lab/build.sh          test, then write the markup and the component into the bundle
#   tools/rotation-lab/build.sh test     test only
# A failing check stops the build: the bundle is left as it was.
set -e
here="$(cd "$(dirname "$0")" && pwd)"; root="$(cd "$here/../.." && pwd)"
for t in physics scenes bench 3d hold view stage note knob number touch; do
  if log="$(node "$here/test/t-$t.js" 2>&1)"; then echo "$log" | tail -1
  else echo "$log" | tail -25; echo "t-$t failed: bundle NOT rebuilt"; exit 1; fi
done
[ "$1" = "test" ] && exit 0
[ -f "$root/rotation-lab/index.html" ] || python3 "$here/markup.py" --create
python3 "$here/markup.py"
out="$(mktemp -t rotation-lab-build.XXXXXX).js"
cat "$here"/src/*.js > "$out"
python3 "$root/tools/sim-script.py" apply rotation-lab "$out"
rm -f "$out"
echo "Now open rotation-lab/?v=<new number> in a browser: the checks above do not see pixels."
