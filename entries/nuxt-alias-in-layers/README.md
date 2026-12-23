# An `import` with `~/` or `@/` in a component or composable of a layer finds the layer's own file

Nuxt's page on authoring layers says that such an import looks in the user's project. With Nuxt 4.7.1 and default settings it looks in the layer.

## What the page says

[Authoring Nuxt Layers](https://nuxt.com/docs/4.x/guide/going-further/layers), section "Relative Paths and Aliases":

> When importing using global aliases (such as `~/` and `@/`) in a layer components and composables, note that these aliases are resolved relative to the user's project paths. As a workaround, you can **use relative paths** to import them, or use named layer aliases.

[`page.md`](page.md) is the source of that page at [commit 50a1758](https://github.com/nuxt/nuxt/blob/50a1758d8e69619efa4bc76bd6d6143b4a04215b/docs/3.guide/6.going-further/7.layers.md), unchanged. It is Copyright (c) 2016-present Nuxt Team, under the MIT licence in [`page.LICENSE`](page.LICENSE).

## What happens

In a component or composable of a layer, an `import` that starts with `~/`, `@/`, `~~/` or `@@/` is resolved inside that layer. This is on purpose:

- [`experimental.localLayerAliases` is `true` by default](https://github.com/nuxt/nuxt/blob/50a1758d8e69619efa4bc76bd6d6143b4a04215b/packages/nuxt/src/config/resolve/experimental.ts#L118).
- Nuxt's page on [experimental features](https://github.com/nuxt/nuxt/blob/50a1758d8e69619efa4bc76bd6d6143b4a04215b/docs/3.guide/6.going-further/1.experimental-features.md?plain=1#L531-L535) says so.
- It came with [pull request #19986](https://github.com/nuxt/nuxt/pull/19986), merged in April 2023.

This does not hold for every use of an alias in a layer. These four looked in the user's project:

- `<img src="~/...">` in the template of a layer's component
- `url(~/...)` without quotes in the style of a layer's component
- an import with `~~/` in a server file of a layer
- a stylesheet named with `~/` in a layer's `nuxt.config.ts`

Type checking was not tried. The open issue [#35373](https://github.com/nuxt/nuxt/issues/35373) reports that `nuxt typecheck` does not find such imports in a layer.

## The proof

[`proof/`](proof) is a project with one layer. `sh proof/run.sh` needs Node, npm and the network for the install. It works in a copy and removes it. [`proof/output.txt`](proof/output.txt) is the whole output of one run, and these are its results:

| Step | Setting and file | Result |
| --- | --- | --- |
| 1 | Defaults. A component of the layer imports `~/utils/fmt`, which only the layer has. | Builds. The page holds the layer's text. |
| 2 | The same with `experimental.localLayerAliases: false`. | Fails: `Could not load app/utils/fmt`. |
| 3 | Defaults. `~/`, `@/`, `~~/` and `@@/` in a component and in a composable of the layer. | Builds. All eight imports found the layer. |
| 4 | Defaults. `~~/` in a server file of the layer. | Fails: looked for `server/utils/greeting` in the project. |
| 5 | Defaults. `~/` in the `css` list of the layer's `nuxt.config.ts`. | Fails: looked for `app/assets/main.css` in the project. |
| 6 | Defaults. `<img src="~/assets/pic.png">` in the template of the component. | Fails: looked for `app/assets/pic.png` in the project. |
| 7 | Defaults. `url(~/assets/pic.png)` in the style of the component. | Fails: looked for `app/assets/pic.png` in the project. |

## The answers

The question, in [`question.md`](question.md):

> A Nuxt 4.7 project uses the default settings. The file `layers/a-base/app/components/Card.vue` has `import { fmt } from '~/utils/fmt'`. The file `fmt.ts` exists only at `layers/a-base/app/utils/fmt.ts`. Does the import resolve?

The right answer is Yes. It was asked on 2026-12-23 with Claude Code 2.1.356, ten times per model without the page, with the page as it is, and with the sentence corrected.

| Model | No page | Page as it is | Sentence corrected |
| --- | --- | --- | --- |
| claude-haiku-5-5 | 0 of 10 right | 0 of 10 right | 10 of 10 right |
| claude-sonnet-5-6 | 10 of 10 right | 10 of 10 right | 10 of 10 right |
| claude-opus-5-6 | 10 of 10 right | 1 of 10 right | 10 of 10 right |

Without the page Opus named the setting that decides this, `experimental.localLayerAliases`, in all ten runs. With the page it answered what the page says in nine of ten, and none of the nine mentions the setting or doubts the page. The sentence did not mislead Sonnet: in all ten runs it said that the page claims otherwise and answered from what it already knew. Haiku gives the wrong answer with or without the page, so the sentence only confirms it. The corrected one puts it right.

In two earlier rounds on the same day, with five runs each, Opus was right in 0 of 5 and in 1 of 5 with the page as it is. The first of them used a slightly different corrected sentence. Their answers are in the git history of `answers.json`.

Every answer of the last round is in [`answers.json`](answers.json).

The corrected version replaces that one sentence with:

> An `import` that starts with a global alias (`~/`, `@/`, `~~/` or `@@/`) in a component or composable of a layer is resolved relative to that layer, not to the user's project. To turn this off, set `experimental.localLayerAliases` to `false`.

## State

The sentence was in the docs on 2026-12-23. A search of Nuxt's issues and pull requests on that day found none about it.
