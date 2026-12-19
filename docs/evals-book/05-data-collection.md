# 5. Data collection

This chapter says exactly how every number in the book was produced: what was run, with which settings, where the results are, what each file contains, which data is canonical and which is history, and how to query it.

## 5.1 The collection events

There were five. Only the last four contribute to the results; the first produced the fixtures.

### E1. Fixture generation (12-12, 21:36 to 21:41)

`evals fixtures` with the meta model opus. Six cases per agent, for the seven agents then in scope (pogo, fido, kessler, inspector, golden-record, sojourner, ingenuity), written to `evals/cases/<agent>.json` with `reviewed: false`. Cost not recorded. Fido's set is unused and still on disk.

### E2. Early sweeps (12-12 21:53 to 12-13 09:00): superseded except pogo

The first attempts at pogo, fido and kessler, run while the harness was still being fixed. They produced the bugs listed in chapter 8 and most of the answers in the archive that are *not* canonical. The one result that survives from this period is **pogo** (saved 12-12 22:36), which the main sweep reused with `--resume`.

### E3. The main sweep (12-13, 09:04 to 10:05)

```
evals auto --optimize --max-cost 60 \
  --models opus,sonnet,haiku,deepseek-v4p1-flash,minimax-m3p1-flash \
  --keep 2 --repeat 2 --resume --max-wait-hours 12
```

| Setting | Value |
|---|---|
| Agents | the six single-turn agents (fixtures existing; pogo reused, kessler resumed from a partial checkpoint) |
| Candidates | opus, sonnet, haiku, deepseek-v4p1-flash, minimax-m3p1-flash (plus the baseline, already among them) |
| Screen | 5 models x 6 cases x 1 repeat = 30 calls per agent, no grader |
| Full | baseline plus `--keep 2` best = 3 models x 6 cases x 2 repeats = 36 calls per agent, opus rubric |
| Grader, meta | opus, opus |
| Tolerance | 0.05; error cap 10% |
| Concurrency | 4; response cache off; templating off |
| Cap | $60, and a 12-hour wait budget for rate limits (neither was reached) |

Per agent that is 66 generation calls and 36 grading calls; across the five freshly swept agents, 330 and 180. Pogo's own screen and full were run under the earlier process.

The terminal transcript's "usage so far" lines are the ledger: kessler $4.34, inspector $9.97, golden-record $14.36, sojourner $17.38, ingenuity $21.62, final $35.71 after tuning.

### E4. Prompt tuning (12-13, 10:05 to 10:37)

Inside the same command (`--optimize`): pogo for haiku (10:05 to 10:22) and inspector for haiku (10:22 to 10:37). Each evaluated the original and each candidate on the dev split (3 cases x 2 repeats x 2 models = 12 calls per evaluation), then the holdout. Archive stages: `dev-original`, `dev-round-N`, `holdout-original`, `holdout-best`.

### E5. The gap-fill run (12-18, 18:47 to 19:43)

`evals fill` against `evals/fill-plan.yaml`: 13 (agent, model) pairs, written to `.interstage/evals/extra/`. Order and settings:

| Pairs | Repeat | Graded | When |
|---|---|---|---|
| glm on inspector (smoke test) | 1 | no | 18:47 to 18:50 |
| qwen on inspector; glm and qwen on golden-record | 1 | no | 18:58 to 19:08 |
| haiku on golden-record, kessler | 2 | yes | 19:22; 19:26 |
| deepseek on ingenuity, inspector, pogo, sojourner | 1 | yes | 19:28 to 19:33 |
| minimax on inspector, kessler, pogo | 1 | yes | 19:36 to 19:43 |

Commands: `evals fill --models glm-5p3-flash,qwen4-max --total-cap 10`, then for each of haiku, deepseek-v4p1-flash, minimax-m3p1-flash: `evals fill --models "$m" --total-cap 10`.

## 5.2 Canonical data versus history

This is the most important provenance fact. **The archive of answers contains more than the results use.**

| Data | Where | Counts |
|---|---|---|
| **Canonical rows** (what every statistic is computed from) | `state/checkpoints/<agent>/{screen,full}.json` and `state/extra/<agent>/<model>.json` | 486 rows: 180 screen, 216 full, 90 fill |
| **All archived answers** (including superseded runs) | `responses.jsonl.gz` | 946 answers: 448 full, 300 screen, 90 fill, 108 tuning |

The extra answers come from earlier runs that were abandoned, buggy or repeated: the first pogo attempts, fido, two kessler runs (the first with template errors, the second with many retries, 164 full-stage answers against 36 expected), and the stages reran after transient errors. They are kept because they hold the evidence for the bugs and incidents of chapter 8 (for example 11 answers whose only content is a templating stack trace), not because they are results.

To find the answers behind a canonical row, match agent, model, case, stage family and the run directory closest in time to the checkpoint; the `run` field holds the directory name.

## 5.3 Artifact schemas

### Row (the unit of data; `select.ts`)

| Field | Type | Meaning |
|---|---|---|
| `model` | string | model id |
| `caseId` | string | fixture id |
| `format` | 0..1 | required headings present |
| `recall` | 0..1 or absent | planted locators cited; absent on clean cases |
| `rubric` | 0..1 or absent | grader score; absent when the stage had no grader |
| `latencyMs` | number | promptfoo's wall-clock for the provider call |
| `inTok`, `outTok` | number | tokens the provider reported (output includes hidden reasoning for reasoning models) |
| `graderInTok`, `graderOutTok` | number | grader tokens for this answer; 0 when ungraded |
| `error` | string or absent | provider error text (promptfoo `failureReason` 2, or a response-level error), truncated to 300 chars |
| `failures` | string[] | one entry per failed assertion: `<metric>: <reason, up to 300 chars>` |

An errored row has `format`, `recall` and `rubric` set to 0 where they apply.

### Stats (per model per stage; `select.ts`)

`model, n, quality, format, recall, rubric, errorRate, p50LatencyMs, costPerCall, meanOutTok`. `recall` and `rubric` are `undefined` when absent.

### `latest/<agent>.json` (`AgentResult`; `sweep.ts`)

`agent, role, baseline, fixturesReviewed, caseCount, repeat, screen[Stats], full[Stats], choice{model, eligible[], reason}, prefer, graderIsCandidate[], spendUsd`. `latest/` holds only models that reached the full stage; fill data is **not** in it.

### Checkpoints and extra files

`{ "key": <sha256>, "complete": <bool>, "rows": [Row] }`. A file with `complete: false` is an unfinished or discarded stage. The key is described in [section 4.4](04-harness.md#44-state-on-disk).

### `extra/spend.json`

`{"usd": <number>}`: the cumulative spend of `fill --total-cap` processes. A process that is killed before it finishes does **not** write its spend, and the current value includes $0.42 added by hand for a pair seen to finish in a killed process.

### promptfoo `results.json` (inputs to the answers archive)

`{ config, evalId, results: { results: [ ... ] }, ... }`. Each element has `provider{id,label}`, `testCase{description}`, `repeatIndex`, `latencyMs`, `success`, `failureReason` (0 none, 1 assertion failed, 2 provider error), `error`, `response{output, tokenUsage, ...}`, `gradingResult{componentResults[{pass, score, reason, assertion{metric,type}, tokensUsed}]}`, `namedScores`, `prompt`, `vars`. The harness reads only the fields it uses (`readResults`).

### The snapshot files

Documented in `docs/evals-data/README.md`: `rows.csv` (18 columns), `profiles.csv` (24 columns), `responses.jsonl.gz` (one object per answer; fields `run, agent, stage, model, caseId, repeat, output, latencyMs, inTok, outTok, success, failureReason, error, graded[{metric, pass, reason}]`), and `MANIFEST.json`.

## 5.4 Counts that reconcile

These cross-checks hold and are a quick test that a snapshot is intact.

| Check | Value |
|---|---|
| screen rows | 180 = 6 agents x 5 models x 6 cases |
| full rows | 216 = 18 (agent, model) pairs x 12 calls (6 cases x 2 repeats) |
| fill rows | 90 = haiku 24 + deepseek 24 + minimax 18 + probes 24 |
| profiles | 34 = 6 agents x 5 screened models (30) + 4 probe pairs (glm and qwen on inspector and golden-record). `profiles.csv` has one row per (agent, model), using the best data source for each |
| fixtures | 42 = 7 agents x 6 cases (6 agents in use) |
| archived answers | 946 = 448 + 300 + 90 + 108 |
| spend ledger | $5.82 after the fill run |

After the fill run most pairs that had only a screen result were upgraded to graded data, so "18 full plus 16 screen-only" is no longer the split. The data source of each profile is in the `source` column of `profiles.csv`.

## 5.5 Time zones and clocks

Run directories are named in **UTC**. The terminal prompts and file times are **local MST (UTC-7)**. `2026-12-19T01-47-01-207Z` is 2026-12-18 18:47 local. The export's default folder uses the local date (an earlier version used the UTC date and produced a folder one day ahead; this was fixed during the work).

Latency is `promptfoo`'s own measurement around the provider call. It includes network time and any queueing at the provider.

## 5.6 How to query

All of these were run and checked.

**CSV with sqlite (no setup):**

```bash
cd docs/evals-data/2026-12-18
sqlite3 :memory: ".mode csv" ".import rows.csv rows" \
  "select source, count(*) from rows group by 1 order by 1;"        # fill 90, full 216, screen 180
sqlite3 :memory: ".mode csv" ".import rows.csv rows" \
  "select model, kind, round(avg(quality),2) q, count(*) n from rows where rubric<>'' group by 1,2;"
sqlite3 -header -column :memory: ".mode csv" ".import profiles.csv p" \
  "select model, source, calls, quality, round(p50_ms/1000.0,1) p50_s from p where agent='kessler' order by p50_ms;"
```

Do not split `rows.csv` with `cut`: the `failures` column contains commas and line breaks inside quotes.

**Read a model's answer, and the grader's reason for scoring it:**

```bash
gzip -dc responses.jsonl.gz | jq -r 'select(.agent=="pogo" and .model=="opus" and .caseId=="pogo-defect-1" and .stage=="full") | .graded[] | select(.metric=="rubric") | .reason'
```

On macOS use `gzip -dc`; `zcat` looks for a `.Z` file.

**Answers per stage family:**

```bash
gzip -dc responses.jsonl.gz | jq -r '.stage|split("/")[0]' | sort | uniq -c | sort -rn
```

**promptfoo's database** (outside the repository; tested from `/tmp` and the repository root):

```bash
DB="$HOME/.promptfoo/promptfoo.db"
sqlite3 -readonly "$DB" "select count(*) from eval_results"
sqlite3 -readonly "$DB" "select json_extract(provider,'\$.label'), count(*) from eval_results group by 1 order by 2 desc"
# evals.created_at is epoch milliseconds; eval_results.created_at is a datetime string. Join on eval_id to window by time.
sqlite3 -readonly "$DB" "select count(*) from eval_results r where r.eval_id in (select id from evals where created_at >= 1797177847000)"
```

Useful columns of `eval_results`: `latency_ms, cost, response (json), error, success, score, grading_result (json), named_scores, test_case (json), provider (json), failure_reason`.

**Verify the snapshot:** `jq -r '.files[] | select(.path=="rows.csv") | .sha256' MANIFEST.json` against `shasum -a 256 rows.csv`.

## 5.7 What the dataset can and cannot support

It supports: per-agent, per-model comparisons of quality, its three components, latency and tokens; defect versus clean breakdowns; per-case difficulty; run-to-run spread for graded pairs with two repeats; reading what each model wrote and why the grader scored it as it did.

It does not support: any statement about tool-using behavior; confidence intervals (samples are too small for the standard ones); comparisons at a different time of day or load; and any claim about models that never reached the full stage beyond their screen-level scores.
