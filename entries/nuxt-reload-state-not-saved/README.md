# Nuxt: `reloadNuxtApp()` doesn't save your state unless you ask

`useState` is where a Nuxt app keeps values that its components share, and `reloadNuxtApp()` reloads the page. The Nuxt docs say that your values are saved by default when you do that. With Nuxt 4.7.1 they aren't. They're gone after the reload, unless you call `reloadNuxtApp({ persistState: true })`.

## What the docs say

This is from the page about [reloadNuxtApp](https://nuxt.com/docs/4.x/api/utils/reload-nuxt-app):

> By default, it will also save the current `state` of your app (that is, any state you could access with `useState`).

Further down, the same page lists the option `persistState` with its default, `false`. That part is right, so the page contradicts itself.

## What really happens

A plain `reloadNuxtApp()` never writes your state to `sessionStorage`. After the reload everything is back at its first value. Turning on `experimental.restoreState` doesn't help, because there's nothing saved that it could restore.

With `persistState: true` the state is saved, and it comes back.

## See it yourself

```sh
sh entries/nuxt-reload-state-not-saved/proof/run.sh
```

It takes about 20 seconds here, download included. The script starts a small app with a counter, clicks it up to 3 in a real browser and then reloads the page in both ways:

```
reloadNuxtApp(): count before 3, after 0; sessionStorage keys written: nuxt:reload
reloadNuxtApp({ persistState: true }): count before 3, after 3; sessionStorage keys written: nuxt:reload, nuxt:reload:state
```

Look at the first line: the counter goes from 3 to 0. Everything the script printed is in [output.txt](proof/output.txt).

## What the models said

This was the question:

> A Nuxt 4.7 app has `experimental.restoreState: true`. A component keeps a counter in `useState`, and a button calls `reloadNuxtApp()` with no arguments. Will the counter still have its value after the reload?

The right answer is no.

<!-- answers -->
| Right answers out of 10 | Haiku 5.5 | Sonnet 5.6 | Opus 5.6 |
| --- | :-: | :-: | :-: |
| Without the page | 9 | 10 | 10 |
| With the page | **3** | 10 | 10 |
| With the sentence fixed | 10 | 10 | 10 |

Asked on 23 December 2026. The sentence is still in the docs.
<!-- /answers -->

**Haiku** knew the right default nine times out of ten. With the page in front of it, it believed the wrong sentence seven times. The other three times it used the list of options further down.

**Sonnet and Opus** used that list every time. In all twenty answers they also pointed out that the page contradicts itself.

All the answers are in [answers.json](answers.json).

## The sentence I would write

> By default, it does not save the current `state` of your app (any state you could access with `useState`); pass `persistState: true` to save it.

## Has anyone reported it?

I searched Nuxt's issues and pull requests on 23 December 2026 and found nobody who mentioned this sentence.

[page.md](page.md) is a copy of the docs page [from that day](https://github.com/nuxt/nuxt/blob/50a1758d8e69619efa4bc76bd6d6143b4a04215b/docs/4.api/3.utils/reload-nuxt-app.md). It belongs to the Nuxt team (Copyright (c) 2016-present, MIT licence, see [page.LICENSE](page.LICENSE)).
