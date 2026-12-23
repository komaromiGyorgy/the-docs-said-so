#!/bin/sh
# Builds a Nuxt app, starts it, and reloads it in Chromium with `reloadNuxtApp()`,
# once without arguments and once with `persistState: true`.
# Needs the Chromium of Playwright 1.65.1: npx playwright-core@1.65.1 install chromium
set -u
cd "$(dirname "$0")" || exit 1
export NUXT_TELEMETRY_DISABLED=1 NO_COLOR=1 FORCE_COLOR=0 CI=1

# Everything happens in a copy, which is removed at the end.
here=$PWD
mkdir work || exit 1
trap 'rm -rf "$here/work"' EXIT
trap 'exit 1' INT TERM
cp -R package.json package-lock.json nuxt.config.ts app test.mjs work/
cd work || exit 1

# Printed paths are shortened, so the output is the same wherever this folder is.
short() { sed -e "s#$PWD#.#g" -e "s#$HOME#~#g"; }

echo "== install"
npm ci --no-audit --no-fund > run.log 2>&1 || { short < run.log; exit 1; }
node -p "'node ' + process.version + ', nuxt ' + require('./node_modules/nuxt/package.json').version"

echo
echo "== build"
./node_modules/.bin/nuxt build > run.log 2>&1
status=$?
[ "$status" -eq 0 ] || short < run.log
echo "exit status of nuxt build: $status"
[ "$status" -eq 0 ] || exit 1

echo
echo "== reload, with experimental.restoreState: true"
node test.mjs > run.log 2>&1
status=$?
short < run.log

echo
if [ "$status" -ne 0 ]; then
  echo "NOT as described, see above"
  exit 1
fi
echo "as described: the state is saved only with persistState: true"
