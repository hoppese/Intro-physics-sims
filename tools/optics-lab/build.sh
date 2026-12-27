#!/bin/sh
# Optics Bench: run the checks, then rebuild optics-lab/index.html from this folder.
#   tools/optics-lab/build.sh          test, then write the markup and the component into the bundle
#   tools/optics-lab/build.sh test     test only
# A failing check stops the build: the bundle is left as it was.
# The first four suites are the ray bench's own; t-baseline proves Rays is unchanged; the rest are Waves, Polarization,
# the task protocol and the canvas labels of the new modes; t-film is the Thin films mode.
set -e
here="$(cd "$(dirname "$0")" && pwd)"; root="$(cd "$here/../.." && pwd)"
for t in tracer scene presets bench baseline waves pol protocol render film view note cover stage words number; do
  if log="$(node "$here/test/t-$t.js" 2>&1)"; then echo "$log" | tail -1
  else echo "$log" | tail -25; echo "t-$t failed: bundle NOT rebuilt"; exit 1; fi
done
[ "$1" = "test" ] && exit 0
python3 "$here/markup.py"
out="$(mktemp -t optics-lab-build.XXXXXX).js"
cat "$here"/src/*.js > "$out"
python3 "$root/tools/sim-script.py" apply optics-lab "$out"
rm -f "$out"
echo "Now open optics-lab/?v=<new number> in a browser: the checks above do not see pixels."
