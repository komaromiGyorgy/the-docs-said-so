#!/bin/sh
# Builds a Nuxt project with one layer. `nuxt generate` builds the app and renders the page,
# so the text of the layer's card ends up in an HTML file.
#
# Steps 1 and 2 use the project in this folder: `~/utils/fmt` in the layer's Card.vue
# names a file that only the layer has. Steps 3 to 7 change a copy, to see how far that goes.
set -u
cd "$(dirname "$0")" || exit 1
export NUXT_TELEMETRY_DISABLED=1 NO_COLOR=1 FORCE_COLOR=0 CI=1

# Everything happens in a copy, which is removed at the end.
here=$PWD
mkdir work || exit 1
trap 'rm -rf "$here/work"' EXIT
trap 'exit 1' INT TERM
cp package.json package-lock.json work/
cd work || exit 1

layer=layers/a-base
failed=0

# Printed paths are shortened, so the output is the same wherever this folder is.
short() { sed -e "s#$PWD#.#g" -e "s#$HOME#~#g"; }

# A clean copy of the project's own files.
fresh() {
  rm -rf app layers nuxt.config.ts .nuxt .output .data node_modules/.cache
  cp -R ../app ../layers ../nuxt.config.ts .
}

build() {
  ./node_modules/.bin/nuxt generate > build.log 2>&1
  status=$?
  card=$(grep -o '<p>[^<]*</p>' .output/public/index.html 2>/dev/null)
}

# The build must end well, and the page must hold this text.
renders() {
  echo "exit status of nuxt generate: $status"
  echo "in .output/public/index.html: $card"
  if [ "$status" -ne 0 ] || [ "$card" != "<p>$1</p>" ]; then
    echo "NOT as described"
    failed=1
  fi
}

# The build must fail because this file of the project, which does not exist, was looked for.
looks_in_project() {
  echo "exit status of nuxt generate: $status"
  if [ "$status" -eq 0 ] || ! short < build.log | grep -qE "$1"; then
    echo "NOT as described"
    failed=1
  fi
}

echo "== install"
npm ci --no-audit --no-fund > build.log 2>&1 || { short < build.log; exit 1; }
node -p "'node ' + process.version + ', nuxt ' + require('./node_modules/nuxt/package.json').version"

echo
echo "== 1. default settings"
fresh
build
short < build.log
renders "card: formatted by the fmt.ts of the layer"

echo
echo "== 2. experimental.localLayerAliases: false"
fresh
cat > nuxt.config.ts <<'FILE'
export default defineNuxtConfig({
  compatibilityDate: '2026-11-30',
  experimental: { localLayerAliases: false },
})
FILE
build
short < build.log
looks_in_project "Could not load app/utils/fmt"

echo
echo "== 3. default settings, imports with ~/ @/ ~~/ @@/ in a component and a composable of the layer"
fresh
mkdir -p $layer/app/composables $layer/lib
echo "export const one = '~/ found the layer'" > $layer/app/utils/one.ts
echo "export const two = '@/ found the layer'" > $layer/app/utils/two.ts
echo "export const three = '~~/ found the layer'" > $layer/lib/three.ts
echo "export const four = '@@/ found the layer'" > $layer/lib/four.ts
cat > $layer/app/composables/useAll.ts <<'FILE'
import { one } from '~/utils/one'
import { two } from '@/utils/two'
import { three } from '~~/lib/three'
import { four } from '@@/lib/four'
export const useAll = () => [one, two, three, four].join(', ')
FILE
cat > $layer/app/components/Card.vue <<'FILE'
<script setup lang="ts">
import { one } from '~/utils/one'
import { two } from '@/utils/two'
import { three } from '~~/lib/three'
import { four } from '@@/lib/four'
const own = [one, two, three, four].join(', ')
</script>

<template>
  <p>component: {{ own }}; composable: {{ useAll() }}</p>
</template>
FILE
build
all="~/ found the layer, @/ found the layer, ~~/ found the layer, @@/ found the layer"
renders "component: $all; composable: $all"

echo
echo "== 4. default settings, ~~/ in a server file of the layer"
fresh
mkdir -p $layer/server/utils $layer/server/api
echo "export const greeting = 'from the layer'" > $layer/server/utils/greeting.ts
cat > $layer/server/api/hello.ts <<'FILE'
import { greeting } from '~~/server/utils/greeting'
export default defineEventHandler(() => greeting)
FILE
build
short < build.log | grep -m1 'Could not load'
looks_in_project "Could not load \./+server/utils/greeting"

echo
echo "== 5. default settings, ~/ in the layer's nuxt.config.ts"
fresh
mkdir -p $layer/app/assets
echo "p { color: teal }" > $layer/app/assets/main.css
echo "export default defineNuxtConfig({ css: ['~/assets/main.css'] })" > $layer/nuxt.config.ts
build
short < build.log | grep -m1 'Could not load'
looks_in_project "Could not load app/assets/main\.css"

# A picture that only the layer has. Its content does not matter, the build only copies it.
picture() {
  mkdir -p $layer/app/assets
  echo "not a real picture" > $layer/app/assets/pic.png
}

echo
echo "== 6. default settings, <img src=\"~/...\"> in the template of a component of the layer"
fresh
picture
cat > $layer/app/components/Card.vue <<'FILE'
<template>
  <img src="~/assets/pic.png">
</template>
FILE
build
short < build.log | grep -m1 'ENOENT'
looks_in_project "ENOENT.*'\./app/assets/pic\.png'"

echo
echo "== 7. default settings, url(~/...) without quotes in the style of a component of the layer"
fresh
picture
cat > $layer/app/components/Card.vue <<'FILE'
<template>
  <p>card</p>
</template>

<style>
p { background: url(~/assets/pic.png) }
</style>
FILE
build
short < build.log | grep -m1 'ENOENT'
looks_in_project "ENOENT.*'\./app/assets/pic\.png'"

echo
if [ "$failed" -ne 0 ]; then
  echo "NOT as described, see above"
  exit 1
fi
echo "as described: in components and composables of a layer, imports with these aliases find the layer"
