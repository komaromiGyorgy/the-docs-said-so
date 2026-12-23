# The docs said so

Docs can be wrong. An AI that reads them can repeat the mistake, even when it knew the right answer before.

Here's one test. I asked Claude Opus 5.6 one question about Nuxt in three ways, ten times each: without the docs, with the docs page, and with the same page after I fixed one wrong sentence.

![Ten tries each for Claude Opus 5.6 on the same question. From memory, without the docs: 10 of 10 right. After reading the docs page: 1 of 10 right. After reading it with one sentence fixed: 10 of 10 right.](docs/opus.svg)

One sentence took it from ten right answers to one. If you let an AI read the docs for you, a mistake like that can end up in your code. It's hard to spot, because you trust the docs.

This repo collects sentences like that. There are four so far, two from Nuxt and two from Vitest. For each one you can:

- [read what the docs say](#the-four-sentences) and what really happens
- [run a small project](#try-it) that proves it
- look at every answer the models gave

## The four sentences

Haiku, Sonnet and Opus are three Claude models. Haiku is the smallest one, Opus the biggest. The tables show how many of their ten answers were right.

I asked on 23 December 2026, and all four sentences were still in the docs that day. I tested with Nuxt 4.7.1 and Vitest 5.1.2.

### 1. Nuxt: where does `~/` point inside a layer?

A layer is a small Nuxt project that your app builds on. `~/` is a shortcut for "the app folder". But when an `import` inside a layer starts with `~/`, whose app folder is it?

- **The docs say:** your main project's.
- **What really happens:** it's the layer's own, and has been since 2023.
- **What the models did:** Opus knew the right answer. Then it read the page, and nine times out of ten it went with the page. Sonnet noticed every time that the page was wrong. Haiku gets it wrong with and without the page.

<!-- nuxt-alias-in-layers -->
| Right answers out of 10 | Haiku 5.5 | Sonnet 5.6 | Opus 5.6 |
| --- | :-: | :-: | :-: |
| Without the page | 0 | 10 | 10 |
| With the page | 0 | 10 | **1** |
| With the sentence fixed | 10 | 10 | 10 |
<!-- /nuxt-alias-in-layers -->

**Bold** means that the model did worse with the page than without it.

[See the proof and all the answers](entries/nuxt-alias-in-layers/)

### 2. Nuxt: does `reloadNuxtApp()` keep your state?

`useState` is where a Nuxt app keeps values that its components share. `reloadNuxtApp()` reloads the page. The values can survive that, but only if they get saved first.

- **The docs say:** it's saved by default.
- **What really happens:** it's only saved if you pass `persistState: true`. The same page says this too, a bit further down.
- **What the models did:** this time the page confused Haiku, which went from 9 right answers to 3. Sonnet and Opus noticed that the page contradicts itself.

<!-- nuxt-reload-state-not-saved -->
| Right answers out of 10 | Haiku 5.5 | Sonnet 5.6 | Opus 5.6 |
| --- | :-: | :-: | :-: |
| Without the page | 9 | 10 | 10 |
| With the page | **3** | 10 | 10 |
| With the sentence fixed | 10 | 10 | 10 |
<!-- /nuxt-reload-state-not-saved -->

[See the proof and all the answers](entries/nuxt-reload-state-not-saved/)

### 3. Vitest: does the name "Click" find a "Click Me!" button?

In Vitest's browser mode, your tests run in a real browser. There you can find a button by its name, like this: `getByRole('button', { name: 'Click' })`.

- **The docs say:** a part of the name is enough, and capitals don't matter.
- **What really happens:** since Vitest 5 you need the whole name, with the right capitals. "Click" finds nothing.
- **What the models did:** here the page helped them, even with a wrong sentence on it. The right answer is on the same page, under a different option, and they found it there. The sentence is still wrong, so it stays on the list.

<!-- vitest-locator-name-match -->
| Right answers out of 10 | Haiku 5.5 | Sonnet 5.6 | Opus 5.6 |
| --- | :-: | :-: | :-: |
| Without the page | 0 | 10 | 7 |
| With the page | 10 | 10 | 10 |
| With the sentence fixed | 10 | 10 | 10 |
<!-- /vitest-locator-name-match -->

[See the proof and all the answers](entries/vitest-locator-name-match/)

### 4. Vitest: where do you import `VitestSnapshotEnvironment` from?

Vitest can save a result in a file and compare it with the next run. That file is called a snapshot. You need this class when you want to change how it's written.

- **The docs say:** import it from `vitest/snapshot`.
- **What really happens:** Vitest 5 removed that path. It's `vitest/runtime` now.
- **What the models did:** Opus went along with the page in 3 of 10 tries. Each time it also said to check the installed version, which is good advice. Haiku gets this one wrong with and without the page.

<!-- vitest-snapshot-entry-point -->
| Right answers out of 10 | Haiku 5.5 | Sonnet 5.6 | Opus 5.6 |
| --- | :-: | :-: | :-: |
| Without the page | 0 | 10 | 10 |
| With the page | 0 | 10 | **7** |
| With the sentence fixed | 10 | 10 | 10 |
<!-- /vitest-snapshot-entry-point -->

[See the proof and all the answers](entries/vitest-snapshot-entry-point/)

## Try it

You need Node 22.18 or newer. Step 1 takes a few seconds, the others less than a minute each.

1. **Check if the sentences are still in the docs.** There's nothing to install for this.

   ```sh
   git clone https://github.com/komaromiGyorgy/the-docs-said-so
   cd the-docs-said-so
   npm run check
   ```

   It gets the current version of each page from the Nuxt and Vitest repos and prints one line per sentence:

   ```
   nuxt-alias-in-layers: still in the docs
   nuxt-reload-state-not-saved: still in the docs
   vitest-locator-name-match: still in the docs
   vitest-snapshot-entry-point: still in the docs
   ```

2. **Run one of the proofs.** This one builds a small Nuxt project in a temporary folder, prints what works and what doesn't, and deletes the folder again.

   ```sh
   sh entries/nuxt-alias-in-layers/proof/run.sh
   ```

3. **Ask the models yourself.** You need [Claude Code](https://claude.com/claude-code) for this, and it counts towards your usage. This line asks Haiku two times in each of the three ways, so six times in total.

   ```sh
   npm run ask -- nuxt-alias-in-layers --runs 2 --models haiku
   ```

   This overwrites the answers in the repo. `git checkout entries` brings them back.

## Before you quote these numbers

- **Ten tries aren't many.** In an earlier round on the same day, Opus got number 4 right five times out of five with the page. In the round you see here it was 7 out of 10.
- **The models could only read and answer.** They couldn't run anything. A coding agent that builds the project might notice the mistake on its own.
- **The fixed sentence almost gives the answer away.** So the last row shows that a model reads the page. It doesn't show that it understands Nuxt or Vitest.
- **I'm not saying these projects have bad docs.** Code changes, and sometimes a sentence is left behind.

## Found a wrong sentence?

[Open an issue](https://github.com/komaromiGyorgy/the-docs-said-so/issues) with these three things:

1. the sentence, with a link to the page
2. the version you use
3. a way to see that it's wrong, like a few commands or a small project

I only add a sentence when running code shows that it's wrong. Reading the source isn't enough, because it's easy to miss something.

## More details

<details>
<summary><b>What's inside an entry</b></summary>

<br>

Every sentence has its own folder in [entries](entries/). You can read all of it without any tools.

| File | What it is |
| --- | --- |
| `README.md` | the whole story |
| `page.md` | the docs page, copied on the day I found the sentence |
| `proof/` | the small project, a `run.sh` to start it, and what it printed for me |
| `question.md` | the question I asked the models |
| `right.json` | how a right answer starts, "Yes" or "No" |
| `answers.json` | every answer, with the model and the date |
| `entry.json` | the sentence, the fixed version and the links, for the scripts |

</details>

<details>
<summary><b>How I asked the models</b></summary>

<br>

`npm run ask -- nuxt-alias-in-layers` asks Haiku, Sonnet and Opus ten times each in three ways: without the page, with the page, and with the one sentence fixed. That's 90 calls for one entry and 360 for all four.

Each call starts Claude Code in an empty folder, with no tools, no memory and none of my settings. The model gets this instruction, the docs page and the question:

> You are a coding agent. You are given a documentation page and then a question.

Without the page, the second part is "You are given a question." Claude Code adds a few lines of its own that I can't turn off, for example the e-mail address of the account.

Every question can be answered with yes or no. An answer counts as right when it starts with the right word. If a call fails, it's saved as failed and not as wrong.

There's one question per sentence, and I already knew the right answer when I wrote it.

This is one of the real answers, the way `ask` prints it:

```
haiku, as it is, run 1: wrong. No. The `~/` alias resolves to the user's project (`app/utils/fmt` in the project root), not to the layer, so the import fails unless the project has its own `fmt.ts`. Inside a layer, use a relative import (`../utils/fmt`) or a named layer alias instead.
```

</details>

<details>
<summary><b>What the commands do</b></summary>

<br>

| Command | What it does |
| --- | --- |
| `npm run check` | Looks for each sentence on the live page. It ends with exit code 1 when one of them has changed. It also runs on GitHub every Monday. |
| `npm run ask -- <entry>` | Asks the models. You can add `--runs 2` or `--models haiku,sonnet`. |
| `npm run table` | Puts new numbers into the tables and the picture. |
| `npm ci`, then `npm test` | Runs the tests. They use a made-up entry and a fake `claude`, so they don't need an account. |

`check` only finds the exact sentence. If somebody rewrites it and it's still wrong, the script says it's gone, so I have to look at those myself.

Two of the proofs open a real browser. If it's missing, their `run.sh` tells you the command to install it. I've only run all this on Linux.

</details>

## How I made this

Claude Code found the four sentences, built the proofs and wrote most of the text. I told it what I wanted and where to go next.

The scripts and texts are under the MIT licence. The copied docs pages belong to Nuxt and Vitest, and each has its own licence file next to it.
