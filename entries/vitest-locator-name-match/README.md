# Vitest: `getByRole` needs the whole name now

In Vitest's browser mode, your tests run in a real browser. `getByRole` finds an element there by what it is, such as a button, and by its name.

Say you have a button "Click Me!" and you look for it with `getByRole('button', { name: 'Click' })`. The Vitest docs say that this finds it. That was true before Vitest 5. With Vitest 5.1.2 it finds nothing, because the whole name has to match, capitals included.

## What the docs say

This is from the page about [locators](https://vitest.dev/api/browser/locators), under the `name` option of `getByRole`:

> By default, matching is case-insensitive and searches for a substring.

The same page also has the right answer. Under the option `exact` it says that the default is `true`.

## What really happens

The setting `browser.locators.exact` is `true` by default. So for a "Click Me!" button:

- `Click` finds nothing
- `click me!` finds nothing either
- both of them find it when you add `exact: false`

The [migration guide](https://vitest.dev/guide/migration/) mentions this change. [Pull request #11338](https://github.com/vitest-dev/vitest/pull/11338) updated other lines of the docs page in September 2026, but this one was left behind.

## See it yourself

```sh
sh entries/vitest-locator-name-match/proof/run.sh
```

It takes about 6 seconds here, download included. It's a single test in Vitest's browser mode, and this is what it prints:

```
getByRole('button', {"name":"Click Me!"}) found 1
getByRole('button', {"name":"Click"}) found 0
getByRole('button', {"name":"click me!"}) found 0
getByRole('button', {"name":"Click","exact":false}) found 1
getByRole('button', {"name":"click me!","exact":false}) found 1
click() on { name: 'Click' }: locator.click: Timeout 1000ms exceeded.
```

The last line is what you'd run into in a real test: it waits for a button it can't find, and then gives up. The full output is in [output.txt](proof/output.txt).

## What the models said

This was the question:

> A project runs Vitest 5.1 in browser mode and sets nothing under `browser.locators`. The page under test contains `<button>Click Me!</button>`. Will `page.getByRole('button', { name: 'Click' })` find that button?

The right answer is no.

<!-- answers -->
| Right answers out of 10 | Haiku 5.5 | Sonnet 5.6 | Opus 5.6 |
| --- | :-: | :-: | :-: |
| Without the page | 0 | 10 | 7 |
| With the page | 10 | 10 | 10 |
| With the sentence fixed | 10 | 10 | 10 |

Asked on 23 December 2026. The sentence is still in the docs.
<!-- /answers -->

This is the one case where the page helped, even with the wrong sentence on it.

**Haiku** gave the old default ten times without the page, and **Opus** did it three times. With the page, all three models got it right every time, because they used the line about `exact`. This is one of the answers by Opus:

> No: the page says `exact` defaults to `browser.locators.exact`, which is `true` when unset, so the name must match the whole string, and `'Click'` doesn't equal `'Click Me!'` (the `name` option's text about default substring matching contradicts this and appears to be left over from the older default).

My question mentions `browser.locators`, so it does help them find that line.

All the answers are in [answers.json](answers.json).

## The sentence I would write

```md
By default, matching is case-sensitive and requires the whole string, as set by [`browser.locators.exact`](/config/browser/locators#browser-locators-exact).
```

Two examples on the page need a fix as well. My version leaves them as they are. They look for `{ name: 'click me!' }` and `{ name: 'hello world' }`, but the texts are `Click Me!` and `Hello World`.

## Has anyone reported it?

I searched Vitest's issues and pull requests on 23 December 2026 and found nobody who mentioned this sentence.

[page.md](page.md) is a copy of the docs page [from that day](https://github.com/vitest-dev/vitest/blob/9492769663fec4ea8d39e26ed65b4f83ebbcf5a2/docs/api/browser/locators.md). It belongs to VoidZero Inc. and the Vitest contributors (Copyright (c) 2021-Present, MIT licence, see [page.LICENSE](page.LICENSE)).
