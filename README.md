# The docs said so

This is a log of documentation sentences that are wrong and that make AI models answer wrong. Each entry has the sentence, a runnable proof, what models answered before and after correcting it, and whether the project has fixed it.

<!-- table start -->
| The docs say | What happens | Right answers: page as it is, then sentence corrected | State |
| --- | --- | --- | --- |
| [Nuxt 4.7.1](entries/nuxt-alias-in-layers/): When importing using global aliases (such as `~/` and `@/`) in a layer components and composables, note that these aliases are resolved relative to the user's project paths. As a workaround, you can **use relative paths** to import them, or use named layer aliases. | In the components and composables of a layer, `~/` and `@/` point into the layer | claude-haiku-5-5: 0 of 5, then 5 of 5 (2026-12-23)<br>claude-sonnet-5-6: 5 of 5, then 5 of 5 (2026-12-23)<br>claude-opus-5-6: 0 of 5, then 5 of 5 (2026-12-23) | in the docs |
<!-- table end -->

The link in the first column leads to the entry, with the proof and every stored answer. An entry says nothing against a project as a whole: docs age, and a good page can hold one such sentence.

## How an entry gets in

- The sentence is in the published docs of a public project.
- Code run against a pinned version shows that it is wrong. Reading the source is not enough, and nothing goes in on suspicion.
- A question with a yes or no answer follows from it, and the proof settles which one is right.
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

The scripts need Node 22.18 or newer and no packages.

`npm run check` fetches each page as it is now and looks for the sentence:

```
$ npm run check
nuxt-alias-in-layers: still in the docs
```

It exits with 1 when an entry's state no longer matches the page, and with 2 when a page or an entry cannot be read. Line breaks and runs of spaces are ignored. A workflow runs it every week.

`npm run ask` also needs [Claude Code](https://claude.com/claude-code), installed and signed in:

```
npm run ask -- nuxt-alias-in-layers
npm run ask -- nuxt-alias-in-layers --runs 2 --models haiku
npm run table
```

The first line makes 30 calls, which count against the account's usage: five per model (haiku, sonnet, opus) for the page as it is, and five for the page with the one sentence replaced. Each prompt is the page, then the question. The stored answers of the models asked are replaced, and those of other models stay. `npm run table` then rewrites the table above. The table in an entry's own README is written by hand, and `npm test` fails until it matches.

A real line from the run of 2026-12-23:

```
haiku, as it is, run 1: wrong. No. The `~/` alias resolves to your project's directory, not the layer's, so it looks for `app/utils/fmt.ts` in your project, which doesn't exist.
```

Each call is `claude -p` from an empty folder, with no tools, settings, memory or `CLAUDE.md` files, and this system prompt: "You are a coding agent. You are given a documentation page and then a question." Claude Code still adds a few lines of its own, among them the e-mail address of the signed-in account. An answer is right when its first word is the one in `right.json`. A run that fails is stored as failed, not as wrong.

The tests use an invented entry and a stand-in for `claude`, so they need no account:

```
npm ci
npm run build
npm test
```

## Suggesting a case

Open an issue with the sentence, a link to the page, and a way to show that it is wrong: a few commands or a small project, with the version.

## What this does not show

- Five runs per model and page are few. 0 of 5 says the model was misled in those runs, not how often it would be.
- Each entry asks one question, written by someone who already knew the answer.
- The model has no tools, so it cannot try the code. An agent that runs the build may find the truth anyway.
- The corrected page states the answer almost outright. Right answers there show that the model uses the page, not that it understands the project.
- Models and docs change. A number holds for its model id and its date.
- A proof holds for the version it names.
- `check` looks for the exact sentence. A rewrite that is still wrong shows up as gone, which is why a person has to look.

## How this was made

Planned, written and reviewed with Claude Code. The tests, `check` against the live page, the proof of the first entry with Nuxt 4.7.1 and the 30 calls of its `ask` were all run on 2026-12-23.

## Licence

MIT for the scripts and the texts of this repository. Each `page.md` belongs to its project and keeps the licence in the `page.LICENSE` next to it.
