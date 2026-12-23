# Vitest: `vitest/snapshot` is gone, use `vitest/runtime`

Vitest can save a result in a file and compare it with the next run. That file is called a snapshot. If you want to change how it's written, you extend a class called `VitestSnapshotEnvironment`. The docs tell you to import it from `vitest/snapshot`. Vitest 5 removed that path, so your tests don't even start.

## What the docs say

This is from the page about [snapshotEnvironment](https://vitest.dev/config/snapshotenvironment):

> You can extend default `VitestSnapshotEnvironment` from `vitest/snapshot` entry point if you need to overwrite only a part of the API.

## What really happens

With Vitest 5.1.2 the import from `vitest/snapshot` stops everything before the first test runs. Change it to `vitest/runtime`, and the same file works.

The [migration guide](https://github.com/vitest-dev/vitest/blob/9492769663fec4ea8d39e26ed65b4f83ebbcf5a2/docs/guide/migration/index.md?plain=1#L641) lists this change. The page above still has the old path.

## See it yourself

```sh
sh entries/vitest-snapshot-entry-point/proof/run.sh
```

It takes about 5 seconds here, download included. It's one snapshot test with the same file twice, once with each import:

| Import from | What happens |
| --- | --- |
| `vitest/snapshot` | It fails with `"./snapshot" is not exported`. No test runs. |
| `vitest/runtime` | It passes, and the snapshot file starts with the custom header. |

The full output is in [output.txt](proof/output.txt).

## What the models said

This was the question:

> A project on Vitest 5.1 points `snapshotEnvironment` at its own file, which starts with `import { VitestSnapshotEnvironment } from 'vitest/snapshot'`. Will that import resolve?

The right answer is no.

<!-- answers -->
| Right answers out of 10 | Haiku 5.5 | Sonnet 5.6 | Opus 5.6 |
| --- | :-: | :-: | :-: |
| Without the page | 0 | 10 | 10 |
| With the page | 0 | 10 | **7** |
| With the sentence fixed | 10 | 10 | 10 |

Asked on 23 December 2026. The sentence is still in the docs.
<!-- /answers -->

**Opus** remembered from memory every time that the class had moved. With the page it went along with the old path three times out of ten. Each of those answers also said to check the installed version.

**Sonnet** got it right every time, with and without the page.

**Haiku** says yes either way. With the fixed sentence it says no, but it isn't sure: every time it added that the page doesn't really prove it. That's fair, because the fixed sentence only says where the class is now.

All the answers are in [answers.json](answers.json).

## The sentence I would write

> You can extend default `VitestSnapshotEnvironment` from `vitest/runtime` entry point if you need to overwrite only a part of the API.

## Has anyone reported it?

I searched Vitest's issues and pull requests on 23 December 2026 and found nobody who mentioned this sentence.

[page.md](page.md) is a copy of the docs page [from that day](https://github.com/vitest-dev/vitest/blob/9492769663fec4ea8d39e26ed65b4f83ebbcf5a2/docs/config/snapshotenvironment.md). It belongs to VoidZero Inc. and the Vitest contributors (Copyright (c) 2021-Present, MIT licence, see [page.LICENSE](page.LICENSE)).
