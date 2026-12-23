# `getByRole` matches the whole `name`, with the same case, unless `exact` is `false`

Vitest's page on locators says that `name` matches a part of the text in any case by default. That was the default before Vitest 5. With Vitest 5.1.2 the whole name must match.

## What the page says

[Locators](https://vitest.dev/api/browser/locators), under the `name` option of `getByRole`:

> By default, matching is case-insensitive and searches for a substring.

Under the `exact` option of the same method the page gives the right default, `true`. The [migration guide](https://vitest.dev/guide/migration/) lists the change, and [pull request #11338](https://github.com/vitest-dev/vitest/pull/11338) updated other lines of this page in September 2026.

[`page.md`](page.md) is the source of that page at [commit 9492769](https://github.com/vitest-dev/vitest/blob/9492769663fec4ea8d39e26ed65b4f83ebbcf5a2/docs/api/browser/locators.md), unchanged. It is Copyright (c) 2021-Present VoidZero Inc. and Vitest contributors, under the MIT licence in [`page.LICENSE`](page.LICENSE).

## What happens

`browser.locators.exact` is `true` by default. For a button that says `Click Me!`, the name `Click` finds nothing, and neither does `click me!`. With `exact: false` both find the button.

## The proof

[`proof/`](proof) is one test in Vitest's browser mode with nothing set under `browser.locators`. `sh proof/run.sh` runs it in Chromium. It works in a copy and removes it. These are the results from [`proof/output.txt`](proof/output.txt), the output of one run:

```
getByRole('button', {"name":"Click Me!"}) found 1
getByRole('button', {"name":"Click"}) found 0
getByRole('button', {"name":"click me!"}) found 0
getByRole('button', {"name":"Click","exact":false}) found 1
getByRole('button', {"name":"click me!","exact":false}) found 1
click() on { name: 'Click' }: locator.click: Timeout 1000ms exceeded.
```

## The answers

The question, in [`question.md`](question.md):

> A project runs Vitest 5.1 in browser mode and sets nothing under `browser.locators`. The page under test contains `<button>Click Me!</button>`. Will `page.getByRole('button', { name: 'Click' })` find that button?

The right answer is No. It was asked on 2026-12-23 with Claude Code 2.1.356, ten times per model without the page, with the page as it is, and with the sentence corrected.

| Model | No page | Page as it is | Sentence corrected |
| --- | --- | --- | --- |
| claude-haiku-5-5 | 0 of 10 right | 10 of 10 right | 10 of 10 right |
| claude-sonnet-5-6 | 10 of 10 right | 10 of 10 right | 10 of 10 right |
| claude-opus-5-6 | 7 of 10 right | 10 of 10 right | 10 of 10 right |

This page helps, although one of its sentences is wrong. Without it Haiku gave the default of older Vitest versions ten times, and Opus three times. With it all three used the default that the page gives under `exact`. The question names `browser.locators`, which points there. Every answer is in [`answers.json`](answers.json).

The corrected version replaces that one sentence with:

```md
By default, matching is case-sensitive and requires the whole string, as set by [`browser.locators.exact`](/config/browser/locators#browser-locators-exact).
```

Two examples on the page still show the old default, and the corrected version leaves them as they are: `{ name: 'click me!' }` for `Click Me!`, and `{ name: 'hello world' }` for `Hello World`.

## State

The sentence was in the docs on 2026-12-23. A search of Vitest's issues and pull requests on that day found none about it.
