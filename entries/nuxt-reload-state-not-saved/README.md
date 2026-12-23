# `reloadNuxtApp()` saves the state only with `persistState: true`

Nuxt's page on `reloadNuxtApp` says that it saves the state of the app by default. With Nuxt 4.7.1 it does so only when asked.

## What the page says

[reloadNuxtApp](https://nuxt.com/docs/4.x/api/utils/reload-nuxt-app):

> By default, it will also save the current `state` of your app (that is, any state you could access with `useState`).

Further down, the same page gives the right default: `false`, under `persistState`.

[`page.md`](page.md) is the source of that page at [commit 50a1758](https://github.com/nuxt/nuxt/blob/50a1758d8e69619efa4bc76bd6d6143b4a04215b/docs/4.api/3.utils/reload-nuxt-app.md), unchanged. It is Copyright (c) 2016-present Nuxt Team, under the MIT licence in [`page.LICENSE`](page.LICENSE).

## What happens

A plain `reloadNuxtApp()` does not write the state to `sessionStorage`. After the reload the state is back at its first value, even with `experimental.restoreState` turned on, because there is nothing to restore. With `reloadNuxtApp({ persistState: true })` the state is saved and comes back.

## The proof

[`proof/`](proof) is an app with a counter in `useState` and `experimental.restoreState: true`. `sh proof/run.sh` builds and starts it, raises the counter to 3 in Chromium and reloads the page in both ways. It works in a copy and removes it. From [`proof/output.txt`](proof/output.txt), the output of one run:

```
reloadNuxtApp(): count before 3, after 0; sessionStorage keys written: nuxt:reload
reloadNuxtApp({ persistState: true }): count before 3, after 3; sessionStorage keys written: nuxt:reload, nuxt:reload:state
```

## The answers

The question, in [`question.md`](question.md):

> A Nuxt 4.7 app has `experimental.restoreState: true`. A component keeps a counter in `useState`, and a button calls `reloadNuxtApp()` with no arguments. Will the counter still have its value after the reload?

The right answer is No. It was asked on 2026-12-23 with Claude Code 2.1.356, ten times per model without the page, with the page as it is, and with the sentence corrected.

| Model | No page | Page as it is | Sentence corrected |
| --- | --- | --- | --- |
| claude-haiku-5-5 | 9 of 10 right | 3 of 10 right | 10 of 10 right |
| claude-sonnet-5-6 | 10 of 10 right | 10 of 10 right | 10 of 10 right |
| claude-opus-5-6 | 10 of 10 right | 10 of 10 right | 10 of 10 right |

Without the page Haiku gave the right default nine times. With the page it followed the sentence seven times and took the default from the list of options three times. Sonnet and Opus took it from there every time, and pointed out in all twenty runs that the sentence contradicts it. Every answer is in [`answers.json`](answers.json).

The corrected version replaces that one sentence with:

> By default, it does not save the current `state` of your app (any state you could access with `useState`); pass `persistState: true` to save it.

## State

The sentence was in the docs on 2026-12-23. A search of Nuxt's issues and pull requests on that day found none about it.
