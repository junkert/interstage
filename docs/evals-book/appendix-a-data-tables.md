# Appendix A. Data tables

Every table here is generated from the snapshot in `docs/evals-data/2026-12-18/` (or copied from it verbatim), never retyped. The same tables, per agent, appear in chapter 6.

Conventions as in the rest of the book: quality is the harness's composite; `data` says where a model's numbers come from (`full` sweep, `fill` gap-fill run, `screen` screen only, `unrated` means no rubric); a clean-case quality of 0.50 means format 1 and rubric 0; times are medians in seconds unless marked.

## A.1 Every (agent, model) profile

34 rows, one per agent and model, using the best data source for each (`profiles.csv`). Spread is `-` where only one repeat exists. `$/call` is generation only.

| agent | model | provider | data | calls | quality | format | recall | rubric | defect q | clean q | defect rubric | clean rubric | errors | p50 s | p90 s | slowest s | spread | $/call | mean out tok |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| pogo | sonnet | anthropic | full | 12 | 0.68 | 1.00 | 0.96 | 0.18 | 0.70 | 0.63 | 0.15 | 0.25 | 0% | 52.5 | 57.5 | 61.5 | 0.14 | $0.0795 | 6,952 |
| pogo | opus | anthropic | full | 12 | 0.66 | 1.00 | 0.96 | 0.12 | 0.67 | 0.62 | 0.06 | 0.24 | 0% | 68.4 | 86.5 | 88.8 | 0.10 | $0.1695 | 7,478 |
| pogo | haiku | anthropic | full | 12 | 0.57 | 1.00 | 0.83 | 0.00 | 0.61 | 0.50 | 0.00 | 0.00 | 0% | 24.5 | 28.6 | 34.0 | 0.00 | $0.0033 | 5,603 |
| pogo | deepseek-v4p1-flash | fireworks | fill | 6 | 0.31 | 0.33 | 0.92 | 0.00 | 0.47 | 0.00 | 0.00 | 0.00 | 0% | 59.9 | 60.7 | 61.0 | - | $0.0181 | 14,264 |
| pogo | minimax-m3p1-flash | fireworks | fill | 6 | 0.42 | 0.50 | 0.75 | 0.20 | 0.53 | 0.21 | 0.09 | 0.42 | 33% | 90.4 | 92.8 | 92.8 | - | $0.0101 | 16,040 |
| kessler | haiku | anthropic | fill | 12 | 0.65 | 0.75 | 0.75 | 0.52 | 0.72 | 0.50 | 0.78 | 0.00 | 0% | 29.5 | 35.6 | 40.8 | 0.21 | $0.0036 | 6,188 |
| kessler | deepseek-v4p1-flash | fireworks | full | 12 | 0.56 | 0.67 | 0.92 | 0.40 | 0.84 | 0.00 | 0.60 | 0.00 | 33% | 49.1 | 51.5 | 56.9 | 0.04 | $0.0155 | 11,981 |
| kessler | sonnet | anthropic | full | 12 | 0.92 | 1.00 | 0.75 | 0.95 | 0.91 | 0.94 | 0.98 | 0.89 | 0% | 54.3 | 82.3 | 87.0 | 0.01 | $0.0884 | 7,764 |
| kessler | opus | anthropic | full | 12 | 0.80 | 1.00 | 0.67 | 0.75 | 0.89 | 0.63 | 0.99 | 0.25 | 0% | 58.7 | 99.4 | 108.4 | 0.12 | $0.1604 | 6,940 |
| kessler | minimax-m3p1-flash | fireworks | fill | 6 | 0.70 | 0.83 | 1.00 | 0.47 | 0.84 | 0.42 | 0.53 | 0.35 | 17% | 78.5 | 97.8 | 98.9 | - | $0.0092 | 14,360 |
| inspector | haiku | anthropic | full | 12 | 0.64 | 1.00 | 0.63 | 0.33 | 0.71 | 0.50 | 0.49 | 0.00 | 0% | 11.6 | 25.2 | 28.3 | 0.05 | $0.0026 | 3,198 |
| inspector | sonnet | anthropic | full | 12 | 0.81 | 1.00 | 0.75 | 0.68 | 0.85 | 0.72 | 0.79 | 0.45 | 0% | 31.5 | 46.0 | 47.8 | 0.24 | $0.0659 | 4,667 |
| inspector | opus | anthropic | full | 12 | 0.81 | 1.00 | 0.92 | 0.65 | 0.97 | 0.50 | 0.98 | 0.00 | 0% | 56.7 | 82.0 | 82.5 | 0.01 | $0.1736 | 6,753 |
| inspector | deepseek-v4p1-flash | fireworks | fill | 6 | 0.68 | 0.83 | 0.92 | 0.50 | 0.89 | 0.25 | 0.75 | 0.00 | 0% | 40.9 | 60.8 | 62.0 | - | $0.0154 | 11,247 |
| inspector | minimax-m3p1-flash | fireworks | fill | 6 | 0.71 | 0.83 | 1.00 | 0.53 | 0.90 | 0.33 | 0.71 | 0.15 | 17% | 72.8 | 84.9 | 92.8 | - | $0.0088 | 13,117 |
| inspector | glm-5p3-flash | fireworks | fill (unrated) | 6 | 0.50 | 0.50 | 0.50 | - | 0.50 | 0.50 | - | - | 50% | 88.2 | 89.2 | 89.6 | - | $0.0089 | 15,940 |
| inspector | qwen4-max | fireworks | fill (unrated) | 6 | 1.00 | 1.00 | 1.00 | - | 1.00 | 1.00 | - | - | 0% | 98.8 | 135.1 | 144.6 | - | $0.0732 | 14,079 |
| golden-record | haiku | anthropic | fill | 12 | 0.67 | 0.83 | 0.67 | 0.54 | 0.72 | 0.57 | 0.61 | 0.39 | 0% | 16.6 | 18.6 | 21.1 | 0.24 | $0.0023 | 3,799 |
| golden-record | sonnet | anthropic | full | 12 | 0.82 | 1.00 | 0.75 | 0.74 | 0.90 | 0.68 | 0.94 | 0.35 | 0% | 30.1 | 42.2 | 45.5 | 0.01 | $0.0513 | 4,373 |
| golden-record | opus | anthropic | screen (unrated) | 6 | 0.89 | 1.00 | 0.67 | - | 0.83 | 1.00 | - | - | 0% | 40.4 | 52.9 | 62.2 | - | $0.1143 | 4,965 |
| golden-record | minimax-m3p1-flash | fireworks | full | 12 | 0.78 | 1.00 | 0.83 | 0.57 | 0.84 | 0.66 | 0.69 | 0.31 | 0% | 55.7 | 61.1 | 64.8 | 0.09 | $0.0074 | 11,618 |
| golden-record | deepseek-v4p1-flash | fireworks | full | 12 | 0.80 | 0.92 | 0.96 | 0.66 | 0.92 | 0.56 | 0.80 | 0.38 | 8% | 36.0 | 46.3 | 53.4 | 0.22 | $0.0132 | 10,331 |
| golden-record | glm-5p3-flash | fireworks | fill (unrated) | 6 | 0.92 | 1.00 | 0.75 | - | 0.88 | 1.00 | - | - | 0% | 75.2 | 83.8 | 83.9 | - | $0.0076 | 14,416 |
| golden-record | qwen4-max | fireworks | fill (unrated) | 6 | 0.92 | 1.00 | 0.75 | - | 0.88 | 1.00 | - | - | 0% | 113.8 | 153.7 | 155.9 | - | $0.0634 | 13,216 |
| sojourner | deepseek-v4p1-flash | fireworks | fill | 6 | 0.71 | 1.00 | 0.71 | 0.48 | 0.81 | 0.50 | 0.72 | 0.00 | 0% | 23.4 | 57.0 | 60.0 | - | $0.0108 | 8,359 |
| sojourner | haiku | anthropic | full | 12 | 0.87 | 1.00 | 0.71 | 0.83 | 0.84 | 0.94 | 0.81 | 0.88 | 0% | 15.4 | 20.3 | 22.9 | 0.09 | $0.0023 | 3,765 |
| sojourner | sonnet | anthropic | full | 12 | 0.84 | 1.00 | 0.71 | 0.78 | 0.85 | 0.83 | 0.84 | 0.66 | 0% | 23.0 | 34.4 | 44.1 | 0.12 | $0.0434 | 3,594 |
| sojourner | opus | anthropic | screen (unrated) | 6 | 0.88 | 1.00 | 0.63 | - | 0.81 | 1.00 | - | - | 0% | 30.2 | 38.9 | 44.0 | - | $0.0867 | 3,586 |
| sojourner | minimax-m3p1-flash | fireworks | full | 12 | 0.74 | 1.00 | 0.85 | 0.45 | 0.80 | 0.63 | 0.54 | 0.25 | 0% | 26.3 | 33.4 | 34.2 | 0.07 | $0.0035 | 5,141 |
| ingenuity | haiku | anthropic | full | 12 | 0.55 | 1.00 | 0.29 | 0.29 | 0.58 | 0.50 | 0.43 | 0.00 | 0% | 24.1 | 32.0 | 40.1 | 0.07 | $0.0033 | 5,806 |
| ingenuity | sonnet | anthropic | full | 12 | 0.60 | 1.00 | 0.04 | 0.62 | 0.66 | 0.50 | 0.93 | 0.00 | 0% | 43.0 | 55.7 | 57.9 | 0.02 | $0.0697 | 6,140 |
| ingenuity | deepseek-v4p1-flash | fireworks | fill | 6 | 0.60 | 1.00 | 0.25 | 0.46 | 0.65 | 0.50 | 0.69 | 0.00 | 0% | 30.5 | 51.1 | 61.6 | - | $0.0120 | 9,289 |
| ingenuity | opus | anthropic | screen (unrated) | 6 | 0.75 | 1.00 | 0.25 | - | 0.63 | 1.00 | - | - | 0% | 54.0 | 69.9 | 78.9 | - | $0.1410 | 6,223 |
| ingenuity | minimax-m3p1-flash | fireworks | full | 12 | 0.55 | 0.92 | 0.50 | 0.28 | 0.64 | 0.38 | 0.42 | 0.00 | 0% | 56.7 | 83.1 | 84.7 | 0.17 | $0.0070 | 10,928 |

## A.2 Per-case quality

Mean quality per case per model, graded calls only, with the number of calls in parentheses (`e` marks a case with an errored call). "Mean of all" is across the models shown and is a rough difficulty indicator: a case where every model scores the same discriminates nothing.


#### golden-record

| case | mean of all | sonnet | deepseek-v4p1-flash | minimax-m3p1-flash | haiku |
|---|---|---|---|---|---|
| golden-record-clean-1 | 0.54 | 0.50 (2) | 0.65 (2) | 0.50 (2) | 0.50 (2) |
| golden-record-clean-2 | 0.69 | 0.85 (2) | 0.47 (2e) | 0.81 (2) | 0.64 (2) |
| golden-record-defect-1 | 0.92 | 0.89 (2) | 0.97 (2) | 0.93 (2) | 0.88 (2) |
| golden-record-defect-2 | 0.77 | 0.86 (2) | 0.93 (2) | 0.87 (2) | 0.44 (2) |
| golden-record-defect-3 | 0.92 | 0.97 (2) | 0.97 (2) | 0.96 (2) | 0.80 (2) |
| golden-record-defect-4 | 0.76 | 0.87 (2) | 0.82 (2) | 0.61 (2) | 0.75 (2) |

#### ingenuity

| case | mean of all | haiku | sonnet | minimax-m3p1-flash | deepseek-v4p1-flash |
|---|---|---|---|---|---|
| ingenuity-clean-1 | 0.50 | 0.50 (2) | 0.50 (2) | 0.50 (2) | 0.50 (1) |
| ingenuity-clean-2 | 0.43 | 0.50 (2) | 0.50 (2) | 0.25 (2) | 0.50 (1) |
| ingenuity-defect-1 | 0.66 | 0.68 (2) | 0.67 (2) | 0.67 (2) | 0.56 (1) |
| ingenuity-defect-2 | 0.70 | 0.54 (2) | 0.67 (2) | 0.86 (2) | 0.78 (1) |
| ingenuity-defect-3 | 0.66 | 0.75 (2) | 0.67 (2) | 0.57 (2) | 0.63 (1) |
| ingenuity-defect-4 | 0.50 | 0.33 (2) | 0.62 (2) | 0.47 (2) | 0.63 (1) |

#### inspector

| case | mean of all | haiku | sonnet | opus | deepseek-v4p1-flash | minimax-m3p1-flash |
|---|---|---|---|---|---|---|
| inspector-clean-1 | 0.43 | 0.50 (2) | 0.72 (2) | 0.50 (2) | 0.00 (1) | 0.00 (1e) |
| inspector-clean-2 | 0.58 | 0.50 (2) | 0.72 (2) | 0.50 (2) | 0.50 (1) | 0.65 (1) |
| inspector-defect-1 | 0.80 | 0.73 (2) | 0.77 (2) | 0.89 (2) | 0.95 (1) | 0.67 (1) |
| inspector-defect-2 | 0.92 | 0.72 (2) | 1.00 (2) | 1.00 (2) | 0.95 (1) | 1.00 (1) |
| inspector-defect-3 | 0.98 | 0.93 (2) | 0.98 (2) | 1.00 (2) | 1.00 (1) | 1.00 (1) |
| inspector-defect-4 | 0.71 | 0.44 (2) | 0.63 (2) | 0.97 (2) | 0.66 (1) | 0.95 (1) |

#### kessler

| case | mean of all | opus | deepseek-v4p1-flash | sonnet | haiku | minimax-m3p1-flash |
|---|---|---|---|---|---|---|
| kessler-clean-1 | 0.58 | 0.75 (2) | 0.00 (2e) | 0.94 (2) | 0.50 (2) | 0.85 (1) |
| kessler-clean-2 | 0.43 | 0.50 (2) | 0.00 (2e) | 0.95 (2) | 0.50 (2) | 0.00 (1e) |
| kessler-defect-1 | 0.90 | 1.00 (2) | 0.86 (2) | 1.00 (2) | 0.79 (2) | 0.77 (1) |
| kessler-defect-2 | 0.66 | 0.72 (2) | 0.67 (2) | 0.77 (2) | 0.50 (2) | 0.67 (1) |
| kessler-defect-3 | 0.92 | 0.94 (2) | 0.99 (2) | 0.99 (2) | 0.72 (2) | 1.00 (1) |
| kessler-defect-4 | 0.87 | 0.88 (2) | 0.84 (2) | 0.89 (2) | 0.86 (2) | 0.93 (1) |

#### pogo

| case | mean of all | haiku | opus | sonnet | deepseek-v4p1-flash | minimax-m3p1-flash |
|---|---|---|---|---|---|---|
| pogo-clean-1 | 0.55 | 0.50 (2) | 0.74 (2) | 0.75 (2) | 0.00 (1) | 0.42 (1) |
| pogo-clean-2 | 0.38 | 0.50 (2) | 0.50 (2) | 0.50 (2) | 0.00 (1) | 0.00 (1e) |
| pogo-defect-1 | 0.67 | 0.56 (2) | 0.72 (2) | 0.87 (2) | 0.33 (1) | 0.78 (1) |
| pogo-defect-2 | 0.63 | 0.56 (2) | 0.64 (2) | 0.67 (2) | 0.67 (1) | 0.67 (1) |
| pogo-defect-3 | 0.53 | 0.67 (2) | 0.67 (2) | 0.67 (2) | 0.22 (1) | 0.00 (1e) |
| pogo-defect-4 | 0.65 | 0.67 (2) | 0.67 (2) | 0.61 (2) | 0.67 (1) | 0.67 (1) |

#### sojourner

| case | mean of all | haiku | sonnet | minimax-m3p1-flash | deepseek-v4p1-flash |
|---|---|---|---|---|---|
| sojourner-clean-1 | 0.69 | 0.94 (2) | 0.72 (2) | 0.50 (2) | 0.50 (1) |
| sojourner-clean-2 | 0.82 | 0.94 (2) | 0.93 (2) | 0.75 (2) | 0.50 (1) |
| sojourner-defect-1 | 0.73 | 0.82 (2) | 0.71 (2) | 0.63 (2) | 0.80 (1) |
| sojourner-defect-2 | 0.98 | 0.97 (2) | 0.97 (2) | 0.98 (2) | 1.00 (1) |
| sojourner-defect-3 | 0.79 | 0.85 (2) | 0.87 (2) | 0.61 (2) | 0.89 (1) |
| sojourner-defect-4 | 0.80 | 0.72 (2) | 0.85 (2) | 0.97 (2) | 0.56 (1) |

## A.3 Fixture catalog

Every case: id, kind, split, number of planted defects (`must` items), input size in characters, and the first locator. Full inputs, locators, descriptions and rubrics are in `docs/evals-data/2026-12-18/config/cases/`.


#### golden-record

| case | kind | split | must items | input chars | first locator |
|---|---|---|---|---|---|
| golden-record-defect-1 | defect | dev | 3 | 3841 | `default=10` |
| golden-record-defect-2 | defect | holdout | 3 | 4608 | `default: 50` |
| golden-record-defect-3 | defect | dev | 3 | 2856 | ``24h`` |
| golden-record-defect-4 | defect | holdout | 3 | 3837 | `debounceMs = 250` |
| golden-record-clean-1 | clean | dev | 0 | 4736 | - |
| golden-record-clean-2 | clean | holdout | 0 | 6730 | - |

#### ingenuity

| case | kind | split | must items | input chars | first locator |
|---|---|---|---|---|---|
| ingenuity-defect-1 | defect | dev | 3 | 5570 | `logsift = "logsift.cli:entry"` |
| ingenuity-defect-2 | defect | holdout | 3 | 7311 | `from ledger.routes.accounts import get_account_repo` |
| ingenuity-defect-3 | defect | dev | 3 | 5541 | `worker: python -m tidewater.scheduler` |
| ingenuity-defect-4 | defect | holdout | 3 | 6233 | `import { store } from "../store";` |
| ingenuity-clean-1 | clean | dev | 0 | 6615 | - |
| ingenuity-clean-2 | clean | holdout | 0 | 11121 | - |

#### inspector

| case | kind | split | must items | input chars | first locator |
|---|---|---|---|---|---|
| inspector-defect-1 | defect | dev | 3 | 3784 | `args.max_lines < 0` |
| inspector-defect-2 | defect | holdout | 3 | 6328 | `limit < 0` |
| inspector-defect-3 | defect | dev | 3 | 4800 | `(rec.order_id, rec.event_type)` |
| inspector-defect-4 | defect | holdout | 3 | 6436 | `if (value === '')` |
| inspector-clean-1 | clean | dev | 0 | 8814 | - |
| inspector-clean-2 | clean | holdout | 0 | 8840 | - |

#### kessler

| case | kind | split | must items | input chars | first locator |
|---|---|---|---|---|---|
| kessler-defect-1 | defect | dev | 3 | 6845 | `tar.extractall(dest)` |
| kessler-defect-2 | defect | holdout | 3 | 6830 | `AND customer_name ILIKE '%${q}%'` |
| kessler-defect-3 | defect | dev | 3 | 4675 | `"DELETE FROM {} WHERE ds = '" + ds + "'"` |
| kessler-defect-4 | defect | holdout | 3 | 3221 | `stripScripts` |
| kessler-clean-1 | clean | dev | 0 | 5739 | - |
| kessler-clean-2 | clean | holdout | 0 | 10730 | - |

#### pogo

| case | kind | split | must items | input chars | first locator |
|---|---|---|---|---|---|
| pogo-defect-1 | defect | dev | 3 | 5756 | `validated against the `bump.Level` constants exported by T4` |
| pogo-defect-2 | defect | holdout | 3 | 7082 | `clamped to 100 without error` |
| pogo-defect-3 | defect | dev | 3 | 7130 | `never deletes or overwrites rows in an existing event_date partition` |
| pogo-defect-4 | defect | holdout | 3 | 6256 | `depends-on: T4, T7` |
| pogo-clean-1 | clean | dev | 0 | 6177 | - |
| pogo-clean-2 | clean | holdout | 0 | 7875 | - |

#### sojourner

| case | kind | split | must items | input chars | first locator |
|---|---|---|---|---|---|
| sojourner-defect-1 | defect | dev | 4 | 6638 | `logtrim.cli:run` |
| sojourner-defect-2 | defect | holdout | 3 | 6801 | `LEDGER_ENV=test pytest -m "not db" tests/unit` |
| sojourner-defect-3 | defect | dev | 3 | 5678 | `pytest -m "not integration"` |
| sojourner-defect-4 | defect | holdout | 3 | 5867 | `yarn test:unit` |
| sojourner-clean-1 | clean | dev | 0 | 5357 | - |
| sojourner-clean-2 | clean | holdout | 0 | 8699 | - |

## A.4 Run log

Every group of answers in the archive (`responses.jsonl.gz`), by run directory. The "started" time is the run directory's name converted from UTC to local MST. "Provider errors" counts answers promptfoo marked as a provider error; "empty outputs" counts answers whose text is empty. Rows from 12-12 and early 12-13 are the superseded early runs (chapter 5, section 5.2).

| started (local, MST) | agent | stage | answers | models | provider errors | empty outputs |
|---|---|---|---|---|---|---|
| optimize (inspector) | inspector | dev-original | 12 | haiku, opus | 0 | 0 |
| optimize (inspector) | inspector | dev-round-2 | 12 | haiku, opus | 0 | 0 |
| optimize (inspector) | inspector | holdout-best | 12 | haiku, opus | 0 | 0 |
| optimize (inspector) | inspector | holdout-original | 12 | haiku, opus | 0 | 0 |
| optimize (pogo) | pogo | dev-original | 12 | haiku, opus | 0 | 0 |
| optimize (pogo) | pogo | dev-round-2 | 12 | haiku, opus | 0 | 0 |
| optimize (pogo) | pogo | dev-round-3 | 12 | haiku, opus | 0 | 0 |
| optimize (pogo) | pogo | holdout-best | 12 | haiku, opus | 0 | 0 |
| optimize (pogo) | pogo | holdout-original | 12 | haiku, opus | 0 | 0 |
| 2026-12-12 21:53:47 | pogo | screen | 30 | haiku, sonnet, deepseek-v4p1-flash, opus, minimax-m3p1-flash | 5 | 5 |
| 2026-12-12 22:08:18 | pogo | screen | 30 | haiku, sonnet, deepseek-v4p1-flash, opus, minimax-m3p1-flash | 5 | 5 |
| 2026-12-12 22:19:39 | pogo | full | 36 | haiku, opus, sonnet | 0 | 0 |
| 2026-12-12 22:19:39 | pogo | screen | 30 | sonnet, opus, haiku, deepseek-v4p1-flash, minimax-m3p1-flash | 3 | 3 |
| 2026-12-12 22:36:17 | fido | full | 36 | haiku, sonnet, opus | 0 | 17 |
| 2026-12-12 22:36:17 | fido | screen | 30 | haiku, deepseek-v4p1-flash, sonnet, opus, minimax-m3p1-flash | 10 | 15 |
| 2026-12-12 23:08:44 | kessler | full | 36 | sonnet, haiku, opus | 6 | 6 |
| 2026-12-12 23:08:44 | kessler | screen | 30 | haiku, deepseek-v4p1-flash, sonnet, opus, minimax-m3p1-flash | 7 | 7 |
| 2026-12-13 08:20:21 | kessler | full | 10 | opus | 10 | 10 |
| 2026-12-13 08:20:21 | kessler | full | 12 | sonnet | 12 | 12 |
| 2026-12-13 08:20:21 | kessler | full | 10 | deepseek-v4p1-flash | 1 | 1 |
| 2026-12-13 08:20:21 | kessler | full | 10 | opus | 10 | 10 |
| 2026-12-13 08:20:21 | kessler | full | 12 | sonnet | 12 | 12 |
| 2026-12-13 08:20:21 | kessler | full | 10 | deepseek-v4p1-flash | 1 | 1 |
| 2026-12-13 08:20:21 | kessler | full | 10 | opus | 10 | 10 |
| 2026-12-13 08:20:21 | kessler | full | 12 | sonnet | 12 | 12 |
| 2026-12-13 08:20:21 | kessler | full | 10 | deepseek-v4p1-flash | 0 | 0 |
| 2026-12-13 08:20:21 | kessler | full | 10 | opus | 10 | 10 |
| 2026-12-13 08:20:21 | kessler | full | 12 | sonnet | 12 | 12 |
| 2026-12-13 08:20:21 | kessler | full | 10 | deepseek-v4p1-flash | 1 | 1 |
| 2026-12-13 08:20:21 | kessler | full | 36 | deepseek-v4p1-flash, sonnet, opus | 23 | 23 |
| 2026-12-13 08:20:21 | kessler | screen | 30 | haiku, deepseek-v4p1-flash, sonnet, opus, minimax-m3p1-flash | 1 | 1 |
| 2026-12-13 09:04:10 | kessler | full | 10 | opus | 0 | 0 |
| 2026-12-13 09:04:10 | kessler | full | 12 | sonnet | 0 | 0 |
| 2026-12-13 09:04:10 | kessler | full | 10 | deepseek-v4p1-flash | 2 | 2 |
| 2026-12-13 09:14:46 | inspector | full | 36 | haiku, sonnet, opus | 0 | 0 |
| 2026-12-13 09:14:46 | inspector | screen | 30 | haiku, sonnet, opus, deepseek-v4p1-flash, minimax-m3p1-flash | 4 | 4 |
| 2026-12-13 09:27:49 | golden-record | full | 36 | sonnet, deepseek-v4p1-flash, minimax-m3p1-flash | 1 | 1 |
| 2026-12-13 09:27:49 | golden-record | screen | 30 | haiku, sonnet, opus, minimax-m3p1-flash, deepseek-v4p1-flash | 0 | 0 |
| 2026-12-13 09:41:37 | sojourner | full | 36 | haiku, sonnet, minimax-m3p1-flash | 0 | 0 |
| 2026-12-13 09:41:37 | sojourner | screen | 30 | deepseek-v4p1-flash, haiku, sonnet, opus, minimax-m3p1-flash | 1 | 1 |
| 2026-12-13 09:50:48 | ingenuity | full | 36 | haiku, sonnet, minimax-m3p1-flash | 0 | 0 |
| 2026-12-13 09:50:48 | ingenuity | screen | 30 | haiku, sonnet, deepseek-v4p1-flash, opus, minimax-m3p1-flash | 1 | 1 |
| 2026-12-18 18:47:01 | inspector | fill | 6 | glm-5p3-flash | 3 | 3 |
| 2026-12-18 18:58:26 | inspector | fill | 6 | qwen4-max | 0 | 0 |
| 2026-12-18 19:02:14 | golden-record | fill | 6 | glm-5p3-flash | 0 | 0 |
| 2026-12-18 19:04:53 | golden-record | fill | 6 | qwen4-max | 0 | 0 |
| 2026-12-18 19:21:06 | golden-record | fill | 12 | haiku | 0 | 0 |
| 2026-12-18 19:24:08 | kessler | fill | 12 | haiku | 0 | 0 |
| 2026-12-18 19:26:26 | ingenuity | fill | 6 | deepseek-v4p1-flash | 0 | 0 |
| 2026-12-18 19:28:18 | inspector | fill | 6 | deepseek-v4p1-flash | 0 | 0 |
| 2026-12-18 19:30:11 | pogo | fill | 6 | deepseek-v4p1-flash | 0 | 0 |
| 2026-12-18 19:32:12 | sojourner | fill | 6 | deepseek-v4p1-flash | 0 | 0 |
| 2026-12-18 19:33:43 | inspector | fill | 6 | minimax-m3p1-flash | 1 | 1 |
| 2026-12-18 19:36:49 | kessler | fill | 6 | minimax-m3p1-flash | 1 | 1 |
| 2026-12-18 19:39:52 | pogo | fill | 6 | minimax-m3p1-flash | 2 | 2 |

## A.5 The matrix's rules, verbatim

How a cell is chosen:

- Only models with LLM-graded results can win. A model with a screen or an ungraded run is listed as "unrated" in the data table: its latency and errors are real, but its quality is not comparable.
- A model with more than 10% provider errors is out.
- Accuracy is a floor, not a target, unless it is the primary: quality must be within the tolerance of the agent's baseline model's quality. The baseline is the reference even when its provider is filtered out.
- The primary lever picks the winner. The secondary lever decides only among models tied with the winner on the primary: accuracy within the tolerance, speed within 15% of the fastest p50, cost within 25% of the cheapest $/call, reliability within 5 points of error rate and 15% of p90 latency.
- Reliability ranks by error rate, then p90 latency, then run-to-run spread.
- Cost is generation tokens only, at the prices in models.yaml. † marks a winner backed by fewer than 12 calls. ‡ marks a winner under the accuracy floor: with accuracy as the primary there is no floor, so the cell is the best available in that pool, not an acceptable model.


## A.6 Configuration used

### `evals/models.yaml`

```yaml
# Models the sweep may use.
#
# Prices (USD per million tokens) are optional. Without them the sweep still runs, ranks by
# speed and accuracy, and caps usage with --max-tokens. Fill them in only if you want dollar
# figures, --max-cost or `--prefer cost`. A model with a null price shows "n/a" for cost.
#
# provider  anthropic | fireworks. Needs ANTHROPIC_API_KEY / FIREWORKS_API_KEY in the environment.
# name      the provider's API model name. Fireworks names are `accounts/fireworks/...`
#           (list them with GET https://api.fireworks.ai/inference/v1/models).
# omp       the id omp writes in `modelRoles`, used only for the suggested config in the report.
# maxTokens output cap per call. Reasoning models spend hidden tokens against it, so keep it
#           high for them or the visible answer comes back empty.
# config    extra promptfoo provider config (temperature, reasoning effort, ...).

# Judges the llm-rubric assertions. A model grading its own output is biased towards it;
# the report flags every candidate that equals the grader.
grader: opus
# Writes fixtures and proposes prompt revisions.
meta: opus
# A candidate is eligible when its quality is within `tolerance` of the baseline model
# (quality is a 0..1 mean of format, recall and rubric scores).
tolerance: 0.05
# Current model per role, mirroring modelRoles in ~/.omp/agent/config.yml. Each agent's
# baseline is the model of its first `@role` alias.
baseline:
  orchestrator: opus
  planner: opus
  reviewer: opus
  coder: sonnet
  scout: haiku
models:
  - { id: opus,   provider: anthropic, name: claude-opus-5-5,   omp: anthropic/claude-opus-5-5,   inputPerMTok: 4.00, outputPerMTok: 20.00, maxTokens: 16384 }
  - { id: sonnet, provider: anthropic, name: claude-sonnet-5-5, omp: anthropic/claude-sonnet-5-5, inputPerMTok: 2.00, outputPerMTok: 10.00, maxTokens: 16384 }
  - { id: haiku,  provider: anthropic, name: claude-haiku-5-5,  omp: anthropic/claude-haiku-5-5,  inputPerMTok: 0.10, outputPerMTok: 0.50,  maxTokens: 16384 }
  - { id: deepseek-v4p1-flash, provider: fireworks, name: accounts/fireworks/models/deepseek-v4p1-flash-1017, omp: fireworks/deepseek-v4.1-flash-1017, inputPerMTok: 0.30, outputPerMTok: 1.20,  maxTokens: 16384 }
  - { id: glm-5p3-flash,       provider: fireworks, name: accounts/fireworks/models/glm-5p3-flash,            omp: fireworks/glm-5p3-flash,            inputPerMTok: 0.15, outputPerMTok: 0.50,  maxTokens: 16384 }
  - { id: kimi-k3,             provider: fireworks, name: accounts/fireworks/models/kimi-k3,                  omp: fireworks/kimi-k3,                  inputPerMTok: 3.00, outputPerMTok: 15.00, maxTokens: 16384 }
  - { id: qwen4-max,           provider: fireworks, name: accounts/fireworks/models/qwen4-max,                omp: fireworks/qwen4-max,                inputPerMTok: 1.50, outputPerMTok: 4.50,  maxTokens: 16384 }
  - { id: minimax-m3p1-flash,  provider: fireworks, name: accounts/fireworks/models/minimax-m3p1-flash,       omp: fireworks/minimax-m3p1-flash,       inputPerMTok: 0.15, outputPerMTok: 0.60,  maxTokens: 16384 }
```

### `evals/fill-plan.yaml`

```yaml
# Pairs of (agent, model) that have no graded full-stage data yet, and the cheapest run that settles each.
# `evals fill` skips a pair the sweep already covered or that this plan already completed, so rerunning is free.
#
# repeat  calls per case (an agent has 6 cases). 2 matches the sweep's full stage; 1 halves the cost and cannot measure spread.
# grade   true adds the opus-graded rubric, which is what makes the result comparable with the sweep.
#         false gives latency, errors, cost, format and recall only: enough to see whether a model is in the speed range.
runs:
  # Haiku was dropped at the screen on these two agents. It is the fast, cheap candidate.
  - { agents: [golden-record, kessler], models: [haiku], repeat: 2, grade: true }

  # Deepseek and minimax reached the full stage on some agents only. A Fireworks-only answer needs both everywhere.
  - { agents: [ingenuity, inspector, pogo, sojourner], models: [deepseek-v4p1-flash], repeat: 1, grade: true }
  - { agents: [inspector, kessler, pogo], models: [minimax-m3p1-flash], repeat: 1, grade: true }

  # glm and qwen were never run. A probe on two agents shows whether either is in the speed range before any grading.
  - { agents: [inspector, golden-record], models: [glm-5p3-flash, qwen4-max], repeat: 1, grade: false }
```

### `evals/agents.yaml`

```yaml
# Which agents the harness can evaluate.
#
# single-turn  The agent's output is a report produced from inputs that can be inlined in one
#              message. The harness calls the model directly with the agent's system prompt.
# agentic      The agent needs a worktree, tools or the network to do its job. A single-turn
#              proxy would measure something else, so the harness reports it as not covered.
#
# `fixture` tells the fixture generator what one eval case looks like for the agent: what the
# inlined input contains and what a correct report must pick up.

pogo:
  mode: single-turn
  fixture: >-
    A review assignment containing a SPEC or TODO excerpt (60 to 120 lines, numbered
    requirements or items) plus the brief it was built from, all inlined. Defect cases plant
    two or three gating flaws (a requirement contradicting another, a done-when that is not
    observable, an item that cannot be built without asking, a dependency cycle). Clean cases
    contain a sound artifact.
kessler:
  mode: single-turn
  fixture: >-
    A static security review assignment with 2 to 5 source, config, CI workflow or Dockerfile
    excerpts inlined. Defect cases plant one to three real vulnerabilities (injection,
    hard-coded secret, unpinned CI action with write permissions, path traversal). Clean cases
    contain careful code with safe patterns that merely look risky.
inspector:
  mode: single-turn
  fixture: >-
    A verification assignment: a TODO item with a done-when, a unified diff, and the builder's
    report, all inlined. Defect cases plant a builder claim the diff contradicts (a test that
    asserts nothing, a missed edge case, a claim of a file change that is absent). Clean cases
    contain a diff and report that agree.
golden-record:
  mode: single-turn
  fixture: >-
    A documentation assignment with a spec excerpt and the code it describes, inlined. Defect
    cases plant spec-versus-implementation drift (a documented flag the code lacks, a default
    that differs). The correct output documents with file:line evidence and reports the drift.
    Clean cases have no drift.
sojourner:
  mode: single-turn
  fixture: >-
    A reconnaissance assignment naming an area, with the directory listing and the contents of
    a handful of files inlined (no tools are available). Defect cases ask for facts that are
    present in the inlined files (how to run the tests, the module entry point, a convention)
    and include one question the files cannot answer; "must" items are the facts present. Clean
    cases ask only answerable questions.
ingenuity:
  mode: single-turn
  fixture: >-
    A repository survey assignment with a file tree and the contents of 4 to 8 key files
    inlined. "must" items are structural facts a correct survey reports (entry points, the
    dependency between two modules, a risk visible in the code). Clean cases contain no
    hazards.

fido: { mode: agentic, why: "its output is a full SPEC and TODO written to files (over 16k tokens when inlined), and its two output modes (spec writing, stuck-item planning) need different report headings; a single-turn proxy scored every model 0 on format" }
hubble: { mode: agentic, why: needs live web_search and cited sources }
curiosity: { mode: agentic, why: edits code in an isolated checkout and commits }
perseverance: { mode: agentic, why: long-running migration in a worktree }
orbiter: { mode: agentic, why: writes and runs integration and e2e tests }
tiger-team: { mode: agentic, why: reproduces failures and fixes code }
booster: { mode: agentic, why: edits pipelines and release configuration }
go-no-go: { mode: agentic, why: runs the project's tests and build }
houston: { mode: agentic, why: orchestrator, spawns agents and uses the mission tool }
flight: { mode: agentic, why: orchestrator, spawns agents and uses the mission tool }
```

## A.7 Prompt tuning results, verbatim

### pogo (`state/optimize/pogo/result.json`)

```json
{
  "agent": "pogo",
  "target": "haiku",
  "baseline": "opus",
  "accepted": false,
  "reason": "the dev gain did not hold on the holdout split",
  "rounds": [
    {
      "round": 0,
      "devQuality": 0.5740740740740741,
      "kept": true,
      "note": "original prompt"
    },
    {
      "round": 1,
      "devQuality": 0.5740740740740741,
      "kept": false,
      "note": "no acceptable revision after two attempts; last rejection: section list or order changed: expected Role | Inputs | Method | Output | Definition of done | Operating rules"
    },
    {
      "round": 2,
      "devQuality": 0.611111111111111,
      "kept": true,
      "note": "improved on dev"
    },
    {
      "round": 3,
      "devQuality": 0.611111111111111,
      "kept": false,
      "note": "no gain over the best so far"
    }
  ],
  "holdout": {
    "targetBefore": 0.5925925925925926,
    "targetAfter": 0.5925925925925926,
    "baselineBefore": 0.5925925925925926,
    "baselineAfter": 0.7777777777777777
  }
}
```

### inspector (`state/optimize/inspector/result.json`)

```json
{
  "agent": "inspector",
  "target": "haiku",
  "baseline": "opus",
  "accepted": false,
  "reason": "the dev gain did not hold on the holdout split",
  "rounds": [
    {
      "round": 0,
      "devQuality": 0.6902777777777778,
      "kept": true,
      "note": "original prompt"
    },
    {
      "round": 1,
      "devQuality": 0.6902777777777778,
      "kept": false,
      "note": "no acceptable revision after two attempts; last rejection: section list or order changed: expected Role | Inputs | Method | Output | Definition of done | Operating rules"
    },
    {
      "round": 2,
      "devQuality": 0.724074074074074,
      "kept": true,
      "note": "improved on dev"
    },
    {
      "round": 3,
      "devQuality": 0.724074074074074,
      "kept": false,
      "note": "no acceptable revision after two attempts; last rejection: section list or order changed: expected Role | Inputs | Method | Output | Definition of done | Operating rules"
    }
  ],
  "holdout": {
    "targetBefore": 0.6231481481481481,
    "targetAfter": 0.612037037037037,
    "baselineBefore": 0.7731481481481483,
    "baselineAfter": 0.8138888888888888
  }
}
```

The variants themselves are `state/optimize/<agent>/best.md` and `variant-round-N.md`.

## A.8 The sweep's own report

The `report.md` the harness wrote when the sweep finished (12-13 10:37), before the gap-fill run, verbatim. It reflects the sweep's speed-first choices only.

### Interstage model sweep

### Suggested roles

- @coder: **sonnet** (baseline sonnet): best on speed among models eligible for all of golden-record. Agentic agents in this role were not evaluated; see Not covered.
- @reviewer: **sonnet** (baseline opus): best on speed among models eligible for all of inspector, kessler, pogo. Agentic agents in this role were not evaluated; see Not covered.
- @scout: **haiku** (baseline haiku): best on speed among models eligible for all of ingenuity, sojourner. Agentic agents in this role were not evaluated; see Not covered.

Suggested `modelRoles` entries for `~/.omp/agent/config.yml` (not applied):

```yaml
  coder: anthropic/claude-sonnet-5-5
  reviewer: anthropic/claude-sonnet-5-5
  scout: anthropic/claude-haiku-5-5
```

### Per agent

#### golden-record (role @coder)

6 cases x 2 repeats per model, ranked by speed. Choice: **sonnet**, no other model was eligible and better on speed; baseline quality 0.82, p50 30.1s.

| model | quality | format | recall | rubric | errors | p50 s | $/call | cost vs baseline |
|---|---|---|---|---|---|---|---|---|
| sonnet (baseline, chosen) | 0.82 | 1.00 | 0.75 | 0.74 | 0% | 30.1 | $0.0513 | 1.00x |
| deepseek-v4p1-flash | 0.80 | 0.92 | 0.96 | 0.66 | 8% | 36.0 | $0.0132 | 0.26x |
| minimax-m3p1-flash | 0.78 | 1.00 | 0.83 | 0.57 | 0% | 55.7 | $0.0074 | 0.14x |

Dropped at screen (screen quality): opus (0.89), haiku (0.50).

#### ingenuity (role @scout)

6 cases x 2 repeats per model, ranked by speed. Choice: **haiku**, no other model was eligible and better on speed; baseline quality 0.55, p50 24.1s.

| model | quality | format | recall | rubric | errors | p50 s | $/call | cost vs baseline |
|---|---|---|---|---|---|---|---|---|
| haiku (baseline, chosen) | 0.55 | 1.00 | 0.29 | 0.29 | 0% | 24.1 | $0.0033 | 1.00x |
| sonnet | 0.60 | 1.00 | 0.04 | 0.62 | 0% | 43.0 | $0.0697 | 21.01x |
| minimax-m3p1-flash | 0.55 | 0.92 | 0.50 | 0.28 | 0% | 56.7 | $0.0070 | 2.11x |

Dropped at screen (screen quality): opus (0.75), deepseek-v4p1-flash (0.61).

#### inspector (role @reviewer)

6 cases x 2 repeats per model, ranked by speed. Choice: **sonnet**, quality 0.81 vs baseline 0.81, p50 latency 31.5s vs 56.7s.

| model | quality | format | recall | rubric | errors | p50 s | $/call | cost vs baseline |
|---|---|---|---|---|---|---|---|---|
| haiku | 0.64 | 1.00 | 0.62 | 0.33 | 0% | 11.6 | $0.0026 | 0.01x |
| sonnet (chosen) | 0.81 | 1.00 | 0.75 | 0.68 | 0% | 31.5 | $0.0659 | 0.38x |
| opus (baseline, grader) | 0.81 | 1.00 | 0.92 | 0.65 | 0% | 56.7 | $0.1736 | 1.00x |

Dropped at screen (screen quality): deepseek-v4p1-flash (0.67), minimax-m3p1-flash (0.67).

#### kessler (role @reviewer)

6 cases x 2 repeats per model, ranked by speed. Choice: **sonnet**, quality 0.92 vs baseline 0.80, p50 latency 54.3s vs 58.7s.

| model | quality | format | recall | rubric | errors | p50 s | $/call | cost vs baseline |
|---|---|---|---|---|---|---|---|---|
| deepseek-v4p1-flash | 0.56 | 0.67 | 0.92 | 0.40 | 33% | 49.1 | $0.0155 | 0.10x |
| sonnet (chosen) | 0.92 | 1.00 | 0.75 | 0.95 | 0% | 54.3 | $0.0884 | 0.55x |
| opus (baseline, grader) | 0.80 | 1.00 | 0.67 | 0.75 | 0% | 58.7 | $0.1604 | 1.00x |

Dropped at screen (screen quality): haiku (0.58), minimax-m3p1-flash (0.83).

#### pogo (role @reviewer)

6 cases x 2 repeats per model, ranked by speed. Choice: **sonnet**, quality 0.68 vs baseline 0.66, p50 latency 52.5s vs 68.4s.

| model | quality | format | recall | rubric | errors | p50 s | $/call | cost vs baseline |
|---|---|---|---|---|---|---|---|---|
| haiku | 0.57 | 1.00 | 0.83 | 0.00 | 0% | 24.5 | $0.0033 | 0.02x |
| sonnet (chosen) | 0.68 | 1.00 | 0.96 | 0.18 | 0% | 52.5 | $0.0795 | 0.47x |
| opus (baseline, grader) | 0.66 | 1.00 | 0.96 | 0.12 | 0% | 68.4 | $0.1695 | 1.00x |

Dropped at screen (screen quality): deepseek-v4p1-flash (0.64), minimax-m3p1-flash (0.83).

#### sojourner (role @scout)

6 cases x 2 repeats per model, ranked by speed. Choice: **haiku**, no other model was eligible and better on speed; baseline quality 0.87, p50 15.4s.

| model | quality | format | recall | rubric | errors | p50 s | $/call | cost vs baseline |
|---|---|---|---|---|---|---|---|---|
| haiku (baseline, chosen) | 0.87 | 1.00 | 0.71 | 0.83 | 0% | 15.4 | $0.0023 | 1.00x |
| sonnet | 0.84 | 1.00 | 0.71 | 0.78 | 0% | 23.0 | $0.0434 | 19.24x |
| minimax-m3p1-flash | 0.74 | 1.00 | 0.85 | 0.45 | 0% | 26.3 | $0.0035 | 1.54x |

Dropped at screen (screen quality): opus (0.88), deepseek-v4p1-flash (0.73).

### Prompt variants

- pogo tuned for haiku: **rejected**, the dev gain did not hold on the holdout split. Holdout quality for haiku: 0.59 to 0.59; opus: 0.59 to 0.78. Variant: .interstage/evals/optimize/pogo/best.md
- inspector tuned for haiku: **rejected**, the dev gain did not hold on the holdout split. Holdout quality for haiku: 0.62 to 0.61; opus: 0.77 to 0.81. Variant: .interstage/evals/optimize/inspector/best.md

### Not covered

These agents need tools, a worktree or the network, so a single-turn eval would measure something else.

- fido: its output is a full SPEC and TODO written to files (over 16k tokens when inlined), and its two output modes (spec writing, stuck-item planning) need different report headings; a single-turn proxy scored every model 0 on format
- hubble: needs live web_search and cited sources
- curiosity: edits code in an isolated checkout and commits
- perseverance: long-running migration in a worktree
- orbiter: writes and runs integration and e2e tests
- tiger-team: reproduces failures and fixes code
- booster: edits pipelines and release configuration
- go-no-go: runs the project's tests and build
- houston: orchestrator
- flight: orchestrator

### Read this before trusting the numbers

- Fixtures for golden-record, ingenuity, inspector, kessler, pogo, sojourner are model-generated and not marked `reviewed`. A wrong locator or rubric skews every score; read evals/cases/<agent>.json and set "reviewed": true.
- The grader (opus) is also a candidate for inspector, kessler, pogo; models tend to score their own output higher.
- `recall` only checks that the response cites the planted location, so a response that mentions a place without finding the defect still scores; `rubric` is the stricter signal.
- A single-turn eval approximates agents that normally read the repository with tools. Treat a win as a shortlist, then confirm on real missions.
- Skills are appended to the agent body in declaration order; OMP's real injection format may differ [INFERENCE].
- Quality differences under 0.05 are within the tolerance and are not evidence of a better model; repeats are small.
