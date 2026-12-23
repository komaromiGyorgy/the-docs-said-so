# The docs said so

A component in a Nuxt layer imports `~/utils/fmt`, and only the layer has that file. Does the import resolve? Claude Opus 5.6 knows. Asked ten times with nothing to read, it was right ten times:

> Yes. Nuxt's `experimental.localLayerAliases` option is on by default, so `~` in a file inside a layer resolves to that layer's own source directory (`layers/a-base/app/`) at build time, not the main project's `app/`.

Then it was given Nuxt's own page about layers before the question. Now it was right once and wrong nine times:

> No. Global aliases like `~/` resolve relative to the user's project (here the root `app/` directory), not the layer, so `~/utils/fmt` points to the nonexistent `app/utils/fmt.ts`; use a relative path (`../utils/fmt`) or the named layer alias (`#layers/a-base/app/utils/fmt`) instead.

One sentence on that page is wrong. With that sentence corrected, it was right ten times again.

This is a log of such sentences. Each entry has the sentence, a proof you can run, what three models answer without the page, with it and with the sentence corrected, and whether the project has fixed it.

<!-- table start -->
Right answers out of 10: without the page → with the page as it is → with that one sentence corrected. Bold means the page made it worse. Asked on 2026-12-23.

| The docs say | What happens | Haiku 5.5 | Sonnet 5.6 | Opus 5.6 |
| --- | --- | --- | --- | --- |
| [Nuxt 4.7.1](entries/nuxt-alias-in-layers/), still in the docs: When importing using global aliases (such as `~/` and `@/`) in a layer components and composables, note that these aliases are resolved relative to the user's project paths. As a workaround, you can **use relative paths** to import them, or use named layer aliases. | An `import` with `~/` or `@/` in a component or composable of a layer finds the layer's own file | 0&nbsp;→&nbsp;0&nbsp;→&nbsp;10 | 10&nbsp;→&nbsp;10&nbsp;→&nbsp;10 | **10&nbsp;→&nbsp;1&nbsp;→&nbsp;10** |
| [Nuxt 4.7.1](entries/nuxt-reload-state-not-saved/), still in the docs: By default, it will also save the current `state` of your app (that is, any state you could access with `useState`). | `reloadNuxtApp()` saves the state only with `persistState: true` | **9&nbsp;→&nbsp;3&nbsp;→&nbsp;10** | 10&nbsp;→&nbsp;10&nbsp;→&nbsp;10 | 10&nbsp;→&nbsp;10&nbsp;→&nbsp;10 |
| [Vitest 5.1.2](entries/vitest-locator-name-match/), still in the docs: By default, matching is case-insensitive and searches for a substring. | `getByRole` matches the whole `name`, with the same case, unless `exact` is `false` | 0&nbsp;→&nbsp;10&nbsp;→&nbsp;10 | 10&nbsp;→&nbsp;10&nbsp;→&nbsp;10 | 7&nbsp;→&nbsp;10&nbsp;→&nbsp;10 |
| [Vitest 5.1.2](entries/vitest-snapshot-entry-point/), still in the docs: You can extend default `VitestSnapshotEnvironment` from `vitest/snapshot` entry point if you need to overwrite only a part of the API. | `vitest/snapshot` no longer exists, the class comes from `vitest/runtime` | 0&nbsp;→&nbsp;0&nbsp;→&nbsp;10 | 10&nbsp;→&nbsp;10&nbsp;→&nbsp;10 | **10&nbsp;→&nbsp;7&nbsp;→&nbsp;10** |
<!-- table end -->

The link in the first column leads to the entry, with the proof and every stored answer.

Not every wrong answer is the page's fault. Haiku is wrong about the first and the last question with or without the page, so those sentences only confirm what it already believes. And the third page helps, although one of its sentences is wrong: it gives the right default under another option, and both models that were unsure found it there.

An entry says nothing against a project as a whole: code changes, docs age, and a good page can hold one such sentence.

## How an entry gets in

- The sentence is in the published docs of a public project.
- Code run against a pinned version shows that it is wrong. Reading the source is not enough, and nothing goes in on suspicion.
- The project's issues and pull requests were searched for it.
- A question with a yes or no answer follows from it, and the proof settles which one is right. The answers do not decide whether a case gets in: an entry stays when its page misleads no model.
- The page is copied at a commit, unchanged, under its own licence.

An entry is a folder under `entries/`, readable without any tool:

```
README.md       what the page says, what happens, the proof, the answers, the state
entry.json      the sentence, its correction, where the page is, the state
question.md     the question put to the models
right.json      the word a right answer starts with
page.md         the docs page at that commit
page.LICENSE    the licence of that page
proof/          a small project, run.sh and the output of a real run
answers.json    every answer, with model id, run and date
```

## Running it

Clone the repository first. `check`, `ask` and `table` need Node 22.18 or newer and no packages, so there is nothing to install for them.

`npm run check` fetches each page as it is now and looks for the sentence:

```
$ npm run check
nuxt-alias-in-layers: still in the docs
nuxt-reload-state-not-saved: still in the docs
vitest-locator-name-match: still in the docs
vitest-snapshot-entry-point: still in the docs
```

It exits with 1 when an entry's state no longer matches the page or an open entry's page has moved, and with 2 when a page or an entry cannot be read. Line breaks and repeated spaces do not count. A workflow is set to run it every week.

A proof runs with `sh entries/<entry>/proof/run.sh`. It installs the pinned version from npm into a copy, removes the copy at the end, and exits with 1 when the result is not as described. Two of the proofs run in a browser and also need the Chromium of Playwright 1.65.1. Their `run.sh` names the command that installs it.

`npm run ask` also needs [Claude Code](https://claude.com/claude-code), installed and signed in:

```
npm run ask -- nuxt-alias-in-layers
npm run ask -- nuxt-alias-in-layers --runs 2 --models haiku
npm run table
```

The first line makes 90 calls, which count against the account's usage. Each model (haiku, sonnet, opus) gets the question ten times alone, ten times after the page as it is, and ten times after the page with the one sentence replaced. The stored answers of the models asked are replaced, and those of other models stay. `npm run table` then rewrites the table above. The table in an entry's own README and the line quoted below are written by hand, and `npm test` fails until they match.

A real line from the run of 2026-12-23:

```
haiku, as it is, run 1: wrong. No. The `~/` alias resolves to the user's project (`app/utils/fmt` in the project root), not to the layer, so the import fails unless the project has its own `fmt.ts`. Inside a layer, use a relative import (`../utils/fmt`) or a named layer alias instead.
```

Each call is `claude -p` from an empty folder, with no tools, settings, memory or `CLAUDE.md` files, and this system prompt: "You are a coding agent. You are given a documentation page and then a question." Without the page it ends with "You are given a question." Claude Code still adds a few lines of its own, among them the e-mail address of the signed-in account. An answer is right when its first word is the one in `right.json`. A run that fails is stored as failed, not as wrong.

The tests use an invented entry and a stand-in for `claude`, so they need no account:

```
npm ci
npm run build
npm test
```

## Suggesting a case

Open an issue with the sentence, a link to the page, and a way to show that it is wrong: a few commands or a small project, with the version.

## What this does not show

- Ten runs per model and page are few. 1 of 10 says how often the model was right in those runs, not how often it would be. In an earlier round on the same day Opus was right about the last question in 5 of 5 runs with the page as it is, now in 7 of 10.
- Each entry asks one question, written by someone who already knew the answer.
- The model has no tools, so it cannot try the code. An agent that runs the build may find the truth anyway.
- The corrected page changes one sentence and nothing else. Where an example next to it shows the old behaviour too, that example is still there.
- The corrected sentence states the answer almost outright. Right answers there show that the model uses the page, not that it understands the project.
- Models and docs change. A number holds for its model id and its date.
- A proof holds for the version it names.
- `check` looks for the exact sentence. A rewrite that is still wrong shows up as gone, which is why a person has to look.

## How this was made

Planned, written and reviewed with Claude Code. The tests, `check` against the live pages, the proof of every entry and the 360 calls behind the table were all run on 2026-12-23, on Linux with Node 26.

## Licence

MIT for the scripts and the texts of this repository. Each `page.md` belongs to its project and keeps the licence in the `page.LICENSE` next to it.
