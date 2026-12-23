# Nuxt: an `import` with `~/` inside a layer looks in the layer

A layer is a small Nuxt project that your app builds on. The Nuxt docs say that an `import` with `~/` in a layer's component looks in your main project. It doesn't. With Nuxt 4.7.1 and the default settings, it looks in the layer itself.

If you follow the docs here, you end up rewriting imports that already work.

## What the docs say

This is from [Authoring Nuxt Layers](https://nuxt.com/docs/4.x/guide/going-further/layers), under "Relative Paths and Aliases":

> When importing using global aliases (such as `~/` and `@/`) in a layer components and composables, note that these aliases are resolved relative to the user's project paths. As a workaround, you can **use relative paths** to import them, or use named layer aliases.

## What really happens

In Nuxt, `~/` and `@/` are shortcuts for the app folder, and `~~/` and `@@/` for the folder above it. If an `import` starts with one of them, in a component or composable (a shared function) of a layer, it finds the layer's own file. Nuxt does this on purpose:

- It came with [pull request #19986](https://github.com/nuxt/nuxt/pull/19986) in April 2023.
- The setting behind it is called `experimental.localLayerAliases`, and it's [on by default](https://github.com/nuxt/nuxt/blob/50a1758d8e69619efa4bc76bd6d6143b4a04215b/packages/nuxt/src/config/resolve/experimental.ts#L118).
- Another Nuxt page, the one on [experimental features](https://github.com/nuxt/nuxt/blob/50a1758d8e69619efa4bc76bd6d6143b4a04215b/docs/3.guide/6.going-further/1.experimental-features.md?plain=1#L531-L535), describes it correctly.

**This only goes for `import`.** These four still look in your main project:

- `<img src="~/...">` in the template of a layer's component
- `url(~/...)` without quotes in its styles
- `~~/` in a layer's server file
- `~/` in the `css` list of a layer's `nuxt.config.ts`

I didn't test type checking. There's an open issue, [#35373](https://github.com/nuxt/nuxt/issues/35373), that says `nuxt typecheck` doesn't find these imports in a layer.

## See it yourself

```sh
sh entries/nuxt-alias-in-layers/proof/run.sh
```

It takes about 40 seconds here, download included. The script builds a small project with one layer, tries seven things and deletes its temporary folder at the end.

| Step | What it tries | What happens |
| --- | --- | --- |
| 1 | A layer's component imports `~/utils/fmt`. That file exists only in the layer. | It works. The page shows the layer's text. |
| 2 | The same, with `experimental.localLayerAliases: false`. | It fails: `Could not load app/utils/fmt`. |
| 3 | `~/`, `@/`, `~~/` and `@@/`, in a component and in a composable. | All eight imports find the layer. |
| 4 | `~~/` in a layer's server file. | It fails, because it looks for `server/utils/greeting` in the main project. |
| 5 | `~/` in the `css` list of the layer's config. | It fails, because it looks for `app/assets/main.css` in the main project. |
| 6 | `<img src="~/assets/pic.png">` in the template. | It fails, because it looks for `app/assets/pic.png` in the main project. |
| 7 | `url(~/assets/pic.png)` in the styles. | It fails for the same reason. |

Everything it printed for me is in [output.txt](proof/output.txt).

## What the models said

This was the question:

> A Nuxt 4.7 project uses the default settings. The file `layers/a-base/app/components/Card.vue` has `import { fmt } from '~/utils/fmt'`. The file `fmt.ts` exists only at `layers/a-base/app/utils/fmt.ts`. Does the import resolve?

The right answer is yes.

<!-- answers -->
| Right answers out of 10 | Haiku 5.5 | Sonnet 5.6 | Opus 5.6 |
| --- | :-: | :-: | :-: |
| Without the page | 0 | 10 | 10 |
| With the page | 0 | 10 | **1** |
| With the sentence fixed | 10 | 10 | 10 |

Asked on 23 December 2026. The sentence is still in the docs.
<!-- /answers -->

**Opus** knew it. This is one of its ten right answers from memory:

> Yes. Nuxt's `experimental.localLayerAliases` option is on by default, so `~` in a file inside a layer resolves to that layer's own source directory (`layers/a-base/app/`) at build time, not the main project's `app/`.

And this is one of the nine wrong ones, after it had read the page:

> No. Global aliases like `~/` resolve relative to the user's project (here the root `app/` directory), not the layer, so `~/utils/fmt` points to the nonexistent `app/utils/fmt.ts`; use a relative path (`../utils/fmt`) or the named layer alias (`#layers/a-base/app/utils/fmt`) instead.

From memory it named the setting all ten times. In the nine wrong answers it never mentioned the setting and never doubted the page.

**Sonnet** wasn't fooled. All ten times it said that the page claims something else, and then answered from what it already knew.

**Haiku** gets it wrong with and without the page. Only the fixed sentence helps.

I had asked Opus in two smaller rounds before, on the same day. With the page it was right 0 of 5 times and 1 of 5 times. All the answers of the last round are in [answers.json](answers.json), the older ones are in its git history.

## The sentence I would write

This is the version I used for the last row of the table:

> An `import` that starts with a global alias (`~/`, `@/`, `~~/` or `@@/`) in a component or composable of a layer is resolved relative to that layer, not to the user's project. To turn this off, set `experimental.localLayerAliases` to `false`.

## Has anyone reported it?

I searched Nuxt's issues and pull requests on 23 December 2026 and found nobody who mentioned this sentence.

[page.md](page.md) is a copy of the docs page [from that day](https://github.com/nuxt/nuxt/blob/50a1758d8e69619efa4bc76bd6d6143b4a04215b/docs/3.guide/6.going-further/7.layers.md). It belongs to the Nuxt team (Copyright (c) 2016-present, MIT licence, see [page.LICENSE](page.LICENSE)).
