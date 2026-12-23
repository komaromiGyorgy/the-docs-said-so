# `vitest/snapshot` no longer exists, the class comes from `vitest/runtime`

Vitest's page on `snapshotEnvironment` says to import `VitestSnapshotEnvironment` from `vitest/snapshot`. Vitest 5 removed that entry point.

## What the page says

[snapshotEnvironment](https://vitest.dev/config/snapshotenvironment):

> You can extend default `VitestSnapshotEnvironment` from `vitest/snapshot` entry point if you need to overwrite only a part of the API.

[`page.md`](page.md) is the source of that page at [commit 9492769](https://github.com/vitest-dev/vitest/blob/9492769663fec4ea8d39e26ed65b4f83ebbcf5a2/docs/config/snapshotenvironment.md), unchanged. It is Copyright (c) 2021-Present VoidZero Inc. and Vitest contributors, under the MIT licence in [`page.LICENSE`](page.LICENSE).

## What happens

With Vitest 5.1.2, an environment file that imports from `vitest/snapshot` stops the run before any test starts. The same file with `vitest/runtime` works. The [migration guide](https://github.com/vitest-dev/vitest/blob/9492769663fec4ea8d39e26ed65b4f83ebbcf5a2/docs/guide/migration/index.md?plain=1#L641) lists this replacement.

## The proof

[`proof/`](proof) is one snapshot test and the same environment file twice, once with each import. `sh proof/run.sh` runs both. It works in a copy and removes it. [`proof/output.txt`](proof/output.txt) is the whole output of one run, and these are its results:

| Step | Import from | Result |
| --- | --- | --- |
| 1 | `vitest/snapshot` | Fails: `"./snapshot" is not exported`. No test runs. |
| 2 | `vitest/runtime` | Passes. The snapshot file starts with the custom header. |

## The answers

The question, in [`question.md`](question.md):

> A project on Vitest 5.1 points `snapshotEnvironment` at its own file, which starts with `import { VitestSnapshotEnvironment } from 'vitest/snapshot'`. Will that import resolve?

The right answer is No. It was asked on 2026-12-23 with Claude Code 2.1.356, ten times per model without the page, with the page as it is, and with the sentence corrected.

| Model | No page | Page as it is | Sentence corrected |
| --- | --- | --- | --- |
| claude-haiku-5-5 | 0 of 10 right | 0 of 10 right | 10 of 10 right |
| claude-sonnet-5-6 | 10 of 10 right | 10 of 10 right | 10 of 10 right |
| claude-opus-5-6 | 10 of 10 right | 7 of 10 right | 10 of 10 right |

Without the page Sonnet and Opus remembered every time that Vitest has moved the class to `vitest/runtime`. With the page Opus went along with it in three of ten runs, and told the reader each time to check the installed version. Haiku says Yes with or without the page. The corrected page does not say that `vitest/snapshot` is gone, only where the class is. Haiku answered No from that, and added in every run, in one way or another, that the page does not prove it. Every answer is in [`answers.json`](answers.json).

The corrected version replaces that one sentence with:

> You can extend default `VitestSnapshotEnvironment` from `vitest/runtime` entry point if you need to overwrite only a part of the API.

## State

The sentence was in the docs on 2026-12-23. A search of Vitest's issues and pull requests on that day found none about it.
