#!/bin/sh
# Runs one test in a real browser with Vitest's browser mode and default settings.
# The test passes when `name` is matched as a whole and with the same case.
# Needs the Chromium of Playwright 1.65.1: npx playwright@1.65.1 install chromium
set -u
cd "$(dirname "$0")" || exit 1
export NO_COLOR=1 FORCE_COLOR=0 CI=1

# Everything happens in a copy, which is removed at the end.
here=$PWD
mkdir work || exit 1
trap 'rm -rf "$here/work"' EXIT
trap 'exit 1' INT TERM
cp -R package.json package-lock.json vitest.config.js test work/
cd work || exit 1

# Printed paths are shortened, so the output is the same wherever this folder is.
short() { sed -e "s#$PWD#.#g" -e "s#$HOME#~#g"; }

echo "== install"
npm ci --no-audit --no-fund > run.log 2>&1 || { short < run.log; exit 1; }
./node_modules/.bin/vitest --version

echo
echo "== test"
./node_modules/.bin/vitest run --reporter=verbose > run.log 2>&1
status=$?
short < run.log
echo "exit status of vitest: $status"

echo
if [ "$status" -ne 0 ]; then
  echo "NOT as described, see above"
  exit 1
fi
echo "as described: a part of the name, or another case, finds nothing"
