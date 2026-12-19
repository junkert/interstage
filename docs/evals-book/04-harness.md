# 4. The harness

The harness lives in `tools/evals/` (TypeScript, run with bun). It is about 2,600 lines of source and 770 lines of tests (80 tests). promptfoo 0.127.0 is run through `bunx` and is **not** added to the workspace dependencies. The harness is not run by CI because it calls paid models.

```
tools/evals/
  package.json            scripts: typecheck, test; nx implicitDependencies on interstage and @interstage/validate
  tsconfig.json
  src/
    cli.ts                the command line (427 lines)
    ...                   one module per concern, below
evals/
  models.yaml             candidate models, prices, grader, meta, tolerance, role baselines
  agents.yaml             which agents are single-turn or agentic, and each fixture brief
  fill-plan.yaml          the gap-fill plan
  cases/<agent>.json      fixtures
docs/EVALS.md             short usage guide
```

## 4.1 Data flow

```mermaid
flowchart TD
  subgraph config
    M[models.yaml] --- AG[agents.yaml]
    CS[cases/*.json]
  end
  AG --> GEN[generate.ts: fixtures]
  GEN --> CS
  CS --> SW[sweep.ts]
  M --> SW
  SW --> ST[stage.ts: retry, checkpoint]
  ST --> PF[promptfoo.ts: run one eval]
  PF -->|bunx promptfoo| NET((providers))
  PF --> ROWS[Row objects]
  ST --> CP[(checkpoints)]
  SW --> LAT[(latest/agent.json)]
  FILL[fill.ts] --> ST
  FILL --> EX[(extra/agent/model.json)]
  LAT --> MX[matrix.ts]
  CP --> MX
  EX --> MX
  LAT --> REP[report.ts]
  LAT --> OPT[optimize.ts]
  CP --> EXP[export.ts]
  EX --> EXP
  MX --> EXP
```

## 4.2 Modules

| Module | Lines | Purpose and key exports |
|---|---|---|
| `cli.ts` | 427 | Argument parsing (`node:util` `parseArgs`), the command switch, the paid-command preflight (`preparePaid`: keys, prices, one-token probe of every model) and the cap logic (`ledgerFromFlags`). |
| `models.ts` | 75 | `loadModels` (validates `models.yaml`), `byId`, `promptfooId` (`anthropic:messages:<name>` or `fireworks:<name>`), `preflight` (missing key or price), `costUsd`. |
| `agents.ts` | 130 | Parses an agent markdown file into front matter and `## ` sections (ignoring headings inside code fences), `systemPrompt` (body plus autoloaded skills), `requiredHeadings`, and `checkInvariants` (what a prompt rewrite may not change). |
| `cases.ts` | 73 | The `Case` and `CaseFile` types, `loadCases`/`saveCases`, mechanical validation, the harness note. |
| `generate.ts` | 97 | Fixture generation by the meta model, in parallel (`pool`), with repair loop. |
| `promptfoo.ts` | 181 | `RunSpec`, building promptfoo's config (providers, assertions, grader), running `bunx promptfoo@0.127.0 eval`, and turning `results.json` into `Row` objects (`readResults`, `toRows`). The only place that knows promptfoo's output shape. |
| `select.ts` | 152 | `Row`, `Stats`, `summarize`, the quality formula (`rowQuality`), the screen survivor rule, `choose` (the selection rule) and `rollup` (per-role choice). |
| `stage.ts` | 140 | `runStage`: runs one eval stage with checkpointing and targeted retries of transient failures. |
| `transient.ts` | 35 | The transient-error regex, `worthWaiting` (does the error's stated reset time fit the wait budget?), `isTransient`, `ACCOUNT_FAILURE`, the backoff schedule. |
| `llm.ts` | 88 | Direct (non-promptfoo) chat calls for fixtures, prompt revision and the one-token probe, with `retry-after` support and the same wait budget. |
| `ledger.ts` | 50 | Token and dollar accounting and the cap (`BudgetExceeded`). One ledger per process. |
| `sweep.ts` | 121 | `sweepAgent`: screen, survivors, full, baseline guard, choice; writes `latest/<agent>.json`. |
| `optimize.ts` | 167 | The prompt tuner (section 3.11). |
| `report.ts` | 95 | `buildReport` (the sweep's `report.md`) and `loadAgentsConfig`. |
| `estimate.ts` | 69 | The upper-bound spend estimator. |
| `status.ts` | 88 | Read-only progress of a running sweep: finds the newest stage with a config but no results, then counts finished calls in promptfoo's database (`~/.promptfoo/promptfoo.db`). |
| `fill.ts` | 190 | Gap-fill plan parsing, expansion into pairs, running one pair at a time, the persistent spend record. |
| `matrix.ts` | 253 | `profileOf` (the per-model statistics), `loadAgentData` (stitches screen, full and fill data), `pickWinner` (the matrix rule), rendering. |
| `export.ts` | 203 | The snapshot writer (CSV, JSONL, copies, manifest). |

Style conventions followed (the repository's): extensionless relative imports, no `any`, `isDict` from `tools/validate/src/types` for narrowing parsed JSON, no one-line wrapper functions, return types named at the module that owns them (never `ReturnType<typeof f>`), validated parsing in place of casts at boundaries.

## 4.3 Commands

Run as `bun run tools/evals/src/cli.ts <command>`; the operator used `alias evals='bun run tools/evals/src/cli.ts'`.

| Command | Paid? | What it does |
|---|---|---|
| `check` | tiny | One-token probe of each model: proves the key, the model name and that the model answers. |
| `estimate` | no | Upper-bound tokens and dollars for a sweep. |
| `fixtures` | yes | Generate cases for agents that lack them (`--force` regenerates). |
| `sweep` | yes | Screen then full for each agent; write `latest/<agent>.json` and `report.md`. |
| `optimize --agent X` | yes | Tune the prompt for the fastest near-miss model (or `--model`). `--apply` writes an accepted prompt and runs the validator. |
| `auto` | yes | `fixtures` if missing, `sweep`, `report`; `--optimize` also tunes near-misses. |
| `report` | no | Rebuild `report.md` from `latest/`. |
| `status` | no | Progress of a running sweep. Use the same `--repeat` as the run. |
| `fill` | yes | Run the pairs of `evals/fill-plan.yaml` that have no data; `--dry-run`, `--models`, `--agents`, `--total-cap`. |
| `matrix` | no | Winner per priority and provider pool, written to `matrix.md`; `--primary`, `--secondary`, `--model-api` print one priority. |
| `export` | no | Write the data snapshot (chapter 5). |

**Every paid command** probes its models first and refuses to start without a cap: `--max-tokens N` (input plus output, always available) or `--max-cost USD` (requires prices in `models.yaml`). The cap is checked before each paid step, so one step can overshoot it by its own cost.

### Flags

| Flag | Default | Meaning |
|---|---|---|
| `--agents a,b` | every single-turn agent | limit to these agents (`--agent` for `optimize`) |
| `--models a,b` | every model in `models.yaml` | limit the candidates (the baseline, grader and meta are added automatically); for `fill`, restrict the plan |
| `--model id\|auto` | auto | `optimize`: which model to tune for |
| `--repeat N` | 3 | calls per case in the full stage |
| `--keep N` | 3 | models besides the baseline that reach the full stage |
| `--per-agent N` | 6 | fixtures per agent |
| `--prefer speed\|accuracy\|cost` | speed | which eligible model wins |
| `--max-cost USD` / `--max-tokens N` | none (one required) | caps; per process |
| `--total-cap USD` | none | `fill`: one cap shared across processes through `extra/spend.json`; replaces the two above |
| `--max-wait-hours N` | 6 | longest total wait for rate or usage limits |
| `--resume` | off | skip agents that already have a result; reuse stage checkpoints whose key matches |
| `--force` | off | regenerate fixtures |
| `--rounds N` | 3 | `optimize`: revision rounds |
| `--apply` | off | `optimize`: write an accepted prompt |
| `--optimize` | off | `auto`: also tune near-misses |
| `--config path` | `evals/models.yaml` | the models file |
| `--plan path` | `evals/fill-plan.yaml` | `fill`: the plan |
| `--dry-run` | off | `fill`: list the pairs and worst-case spend, no model calls |
| `--primary`, `--secondary`, `--model-api` | | `matrix`: one priority and provider pool |
| `--out dir` | `docs/evals-data/<local date>` | `export` |

## 4.4 State on disk

Everything the harness writes is under `.interstage/evals/`, which is **git-ignored**.

```
.interstage/evals/
  latest/<agent>.json                  one AgentResult per agent: screen and full stats, choice, reason, spend
  checkpoints/<agent>/screen.json      {key, complete, rows}   rows are Row objects
  checkpoints/<agent>/full.json
  extra/<agent>/<model>.json           {key, complete, rows}   one filled pair
  extra/spend.json                     {"usd": cumulative}     total of fill --total-cap runs
  runs/<UTC timestamp>/<agent>/<stage>/
       config.json  prompt.cjs  system.txt  results.json  promptfoo.log
  runs/<UTC timestamp>/fill/<agent>/<model>/   same files
  optimize/<agent>/{dev-original, dev-round-N, holdout-original, holdout-best}/   same files
  optimize/<agent>/{variant-round-N.md, best.md, result.json}
  report.md                            the sweep's summary
  matrix.md                            the matrix and per-agent data tables
```

A **checkpoint key** is a SHA-256 of everything that determines a stage's rows: the system prompt, the required headings, the cases, each model's id, name, token cap and config, the repeat count, whether a rubric is used, and the grader. A checkpoint is reused only when its key matches and `--resume` is given. A completed `fill` pair is always reused when its key matches, which is what makes rerunning a plan free.

promptfoo also keeps every eval in its own SQLite database, `~/.promptfoo/promptfoo.db` (97 MB at the end), outside the repository.

## 4.5 Resilience

The principle: a provider limit that clears on its own must neither lose work nor bias a result.

- **Retry only what failed.** After each stage run, `runStage` finds the (model, case) pairs whose result was a **transient** failure and reruns only those, after a pause of 1, 2, 5, 10, 15 and then 30 minutes each, until none remain or `--max-wait-hours` is spent. A grader that hit a limit is detected too (its failure text appears as a rubric failure).
- **Transient** means: HTTP 408, 429, 500, 502, 503, 504, 529; rate limit; overloaded; too many requests; usage limit; quota; credit balance; capacity; timeout; common network errors. **Not transient:** a bad key (401), a missing model (404), truncation ("No output"). Retrying those gives the same answer.
- **A limit whose stated reset is beyond the wait budget is not transient.** Added on 12-18: the Console's monthly spend limit message says "You will regain access on 2027-01-01 at 00:00 UTC"; waiting for that is pointless, so the call fails at once with the date (`worthWaiting`).
- **A stage in which every call died of an account problem is not saved** (a bad key, a spent limit that outlasts the wait). Keeping those rows would let `--resume` serve the failures back after the cause was fixed. Truncation and other model-level failures are results and are kept.
- **Checkpoints** are written after every promptfoo run inside a stage, so an interrupted run loses at most one batch.
- **Direct calls** (fixtures, prompt revisions, probes) honor `retry-after` and share the wait budget.
- **The baseline guard** (section 3.8).

What is *not* protected: two processes working on the same state at once (they race on the same checkpoint files and both spend), and spend recorded by a process that is killed before it finishes (the ledger entry is written when the run ends). Chapter 8 records the incident where both happened.

## 4.6 The ledger and the caps

`Ledger` adds, for each answer, the generation tokens at the model's price and the grader tokens at the grader's price, using the token counts the providers report. It throws `BudgetExceeded` before the next paid step once a cap is reached. It is **per process**, starts at zero each run, and counts only calls made through the harness: the one-token probes and the first smoke test are not in it. `--total-cap` adds a persistent file on top of it for `fill`.

## 4.7 Tests

80 tests in 8 files, run with `bun test` in `tools/evals`:

| File | What it covers |
|---|---|
| `select.test.ts` | the quality formula, the selection rule under each preference, screen survivors, role roll-up |
| `stage.test.ts` | targeted retry, backoff, wait-budget exhaustion and resume, checkpoint reuse rules, truncation as a result, grader limits, a distant reset failing at once, an all-account-failure stage not being kept |
| `promptfoo.test.ts` | reading `results.json`, assertion failures not counted as provider errors, rows from results |
| `agents.test.ts` | section parsing, invariants a rewrite must keep |
| `ledger.test.ts` | caps in tokens and dollars |
| `fill.test.ts` | plan parsing and expansion, a fake provider run (calls per pair, grading flag, charged ledger), reuse and skipping, a cap stopping before the next pair, spend adding up across processes |
| `matrix.test.ts` | floor, provider pools, ungraded models never winning, error gate, secondary tie bands, reliability order, flagged below-floor winners, profile statistics, percentile |
| `export.test.ts` | CSV quoting, the three run-directory layouts, extracting answers and grader reasons |

Verification run on 12-18 at the end: typecheck clean, 80 tests passing, `nx run-many -t validate typecheck test` 15 tasks passing.

**Not tested against real failures:** the grader-failure path, the retry logic against a real provider outage (only simulated), and the accept-and-apply path of the tuner (no variant was ever accepted).

## 4.8 Extending the harness

- **A new model:** add it to `models.yaml` (provider, API name, omp id, prices, `maxTokens`), run `evals check`, then add it to `--models` or to the fill plan.
- **A new provider:** `promptfoo.ts` maps `provider` to a promptfoo id (`promptfooId`) and `llm.ts` has one direct-call branch per provider. Both need a branch, plus a key variable in `preflight`.
- **A new agent:** add it to `evals/agents.yaml` as `single-turn` with a fixture brief, run `fixtures --agents <name>`, review the cases, then sweep. If its role has no baseline in `models.yaml`, add one.
- **A new metric:** add the assertion in `buildConfig` (`promptfoo.ts`), a field to `Row`, and a line to `summarize`/`rowQuality`; then `profileOf` for the matrix and `export.ts` for the CSV.
- **A new lever for the matrix:** add a `LeverRule` to `RULES` in `matrix.ts` with `compare` and `tied`.
