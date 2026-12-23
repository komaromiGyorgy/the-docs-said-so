#!/bin/sh
# Runs one snapshot test twice with Vitest. The first time the snapshot environment imports from
# `vitest/snapshot`, as the page says, the second time from `vitest/runtime`.
set -u
cd "$(dirname "$0")" || exit 1
export NO_COLOR=1 FORCE_COLOR=0 CI=1

# Everything happens in a copy, which is removed at the end.
here=$PWD
mkdir work || exit 1
trap 'rm -rf "$here/work"' EXIT
trap 'exit 1' INT TERM
cp -R package.json package-lock.json vitest.config.js snapshot-env.js snapshot-env-fixed.js test work/
cd work || exit 1

failed=0

# Printed paths are shortened, so the output is the same wherever this folder is.
short() { sed -e "s#$PWD#.#g" -e "s#$HOME#~#g"; }

run() {
  SNAPSHOT_ENV=$1 ./node_modules/.bin/vitest run --update > run.log 2>&1
  status=$?
  short < run.log
  echo "exit status of vitest: $status"
}

not_as_described() {
  echo "NOT as described"
  failed=1
}

echo "== install"
npm ci --no-audit --no-fund > run.log 2>&1 || { short < run.log; exit 1; }
./node_modules/.bin/vitest --version

echo
echo "== 1. the environment imports from vitest/snapshot"
run ./snapshot-env.js
{ [ "$status" -ne 0 ] && grep -q '"./snapshot" is not exported' run.log; } || not_as_described

echo
echo "== 2. the environment imports from vitest/runtime"
run ./snapshot-env-fixed.js
echo "first line of the snapshot file: $(head -n 1 test/__snapshots__/value.test.js.snap)"
{ [ "$status" -eq 0 ] && grep -q '^// custom header' test/__snapshots__/value.test.js.snap; } || not_as_described

echo
if [ "$failed" -ne 0 ]; then
  echo "NOT as described, see above"
  exit 1
fi
echo "as described: vitest/snapshot does not resolve, vitest/runtime has the class"
