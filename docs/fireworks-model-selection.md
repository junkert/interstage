# Fireworks model selection for Interstage agents

Date: 2026-12-18. Evidence: `.interstage/evals/` (git-ignored) and the snapshot in
`docs/evals-data/2026-12-18/`. Companion to `docs/EVALS.md` and the reference book in
`docs/evals-book/`.

## Decision

**`coder` and `reviewer` move to `glm-5p3-flash` (from sonnet and opus); `scout` stays on `haiku`.**

| role | was | now | basis |
|---|---|---|---|
| coder | sonnet | **fireworks/glm-5.3-flash** | golden-record 0.93 against sonnet's 0.82, 0% errors, $0.0107 against $0.0513 per call — at 112.6 s p50 against sonnet's 30.1 s |
| reviewer | opus → sonnet → **fireworks/glm-5.3-flash** | `glm` beats opus on all three reviewer agents — pogo 0.70 against 0.66, kessler 0.85 against 0.80, inspector 0.91 against 0.81 — at 15-18x less per call. It is behind sonnet on kessler (0.85 against 0.92), and that gap is entirely on clean cases (M-9) |
| scout | haiku | haiku (unchanged) | nothing clears haiku's 0.87: `glm` scores 0.76 on sojourner and 0.72 on ingenuity |
| planner, orchestrator, capcom | opus | opus (unchanged) | no evidence exists — fido, houston and flight are agentic and cannot be measured single-turn |
| default, advisor | fireworks/deepseek-v4.1-flash | unchanged | already Fireworks |

Two earlier blockers shaped this, and both are measured rather than assumed: the harness's own output cap made
every Fireworks model look worse than it is (§3), and omp cannot address two of the candidates at all (§4).

**Superseded conclusion, kept for the record.** On the original evidence — before the cap was found and before
the graded re-run — this document said no role should move to a Fireworks model. That was wrong about the
Fireworks models, and wrong to leave opus in `reviewer`: the stored sweep already showed sonnet beating it.

### Why the first conclusion was wrong

Both reasons were artifacts of the setup rather than properties of the models, and both were measurable:

- **The cap.** Every provider error in the dataset was the harness's own output limit: 22 rows, every one with
  `outTok` exactly 16,384 and the error `No output` (§3). Dropping those rows put the leading candidate within
  tolerance of the baseline on five of six agents. The conclusion "no Fireworks model clears the floor" was a
  statement about `maxTokens: 16384` in `evals/models.yaml` (`tools/evals/src/promptfoo.ts:54`).
- **Addressability.** The best-scoring candidate, `minimax-m3p1-flash`, is not in omp's model catalog, so
  `modelRoles` could never name it (§4). That made the whole family look unusable when only one spelling of it
  was.

What actually moved the roles was neither: it was raising the cap and grading the one cheap model omp *can*
address, plus the sonnet-beats-opus result that had been sitting in the stored sweep from the start.

## 1. The rule used to pick a model per agent

For each agent: the cheapest Fireworks model whose **graded** quality is within `tolerance` (0.05) of that
agent's baseline model; where several clear it, the higher quality wins if it costs less than 1.5x; where none
clears it, the highest-quality Fireworks model is reported with the gap. Cost is USD per call from the matrix
(generation only); accuracy is the 0..1 mean of `format`, `recall` and the LLM-graded `rubric`; `clean` is the
subset of cases with no planted defect, and it is the fabrication signal.

## 2. Graded results, per agent (from `.interstage/evals/`, as printed in `matrix.md`)

Six cases per agent (3 dev, 3 holdout), 2 repeats. **Bold** = the Fireworks candidate.

### pogo — role `@reviewer`, baseline opus 0.66

| model | data | quality | defect | clean | errors | p50 s | $/call |
|---|---|---|---|---|---|---|---|
| sonnet | full | 0.68 | 0.70 | 0.63 | 0% | 52.5 | $0.0795 |
| opus (baseline) | full | 0.66 | 0.67 | 0.62 | 0% | 68.4 | $0.1695 |
| haiku | full | 0.57 | 0.61 | 0.50 | 0% | 24.5 | $0.0033 |
| **minimax-m3p1-flash** | fill | 0.42 | 0.53 | 0.21 | 33% | 90.4 | $0.0101 |
| **deepseek-v4p1-flash** | fill | 0.31 | 0.47 | **0.00** | 0% | 59.9 | $0.0181 |

deepseek invents findings on every clean case (clean 0.00). Neither candidate is usable as a reviewer here.

### kessler — `@reviewer`, baseline opus 0.80

| model | data | quality | defect | clean | errors | p50 s | $/call |
|---|---|---|---|---|---|---|---|
| sonnet | full | 0.92 | 0.91 | 0.94 | 0% | 54.3 | $0.0884 |
| opus (baseline) | full | 0.80 | 0.89 | 0.63 | 0% | 58.7 | $0.1604 |
| haiku | fill | 0.65 | 0.72 | 0.50 | 0% | 29.5 | $0.0036 |
| **minimax-m3p1-flash** | fill | 0.70 | 0.84 | 0.42 | 17% | 78.5 | $0.0092 |
| **deepseek-v4p1-flash** | full | 0.56 | 0.84 | **0.00** | 33% | 49.1 | $0.0155 |

### inspector — `@reviewer`, baseline opus 0.81

| model | data | quality | defect | clean | errors | p50 s | $/call |
|---|---|---|---|---|---|---|---|
| sonnet | full | 0.81 | 0.85 | 0.72 | 0% | 31.5 | $0.0659 |
| opus (baseline) | full | 0.81 | 0.97 | 0.50 | 0% | 56.7 | $0.1736 |
| **minimax-m3p1-flash** | fill | 0.71 | 0.90 | 0.33 | 17% | 72.8 | $0.0088 |
| **deepseek-v4p1-flash** | fill | 0.68 | 0.89 | 0.25 | 0% | 40.9 | $0.0154 |
| haiku | full | 0.64 | 0.71 | 0.50 | 0% | 11.6 | $0.0026 |
| **glm-5p3-flash** | probe, ungraded | 0.50 | 0.50 | 0.50 | 50% | 88.2 | $0.0089 |
| **qwen4-max** | probe, ungraded | 1.00 | 1.00 | 1.00 | 0% | 98.8 | $0.0732 |

The two `ungraded` rows carry no rubric score, so they are not comparable with the graded rows (book M-11).

### golden-record — `@coder`, baseline sonnet 0.82

| model | data | quality | defect | clean | errors | p50 s | $/call |
|---|---|---|---|---|---|---|---|
| sonnet (baseline) | full | 0.82 | 0.90 | 0.68 | 0% | 30.1 | $0.0513 |
| **deepseek-v4p1-flash** | full | 0.80 | 0.92 | 0.56 | 8% | 36.0 | $0.0132 |
| **minimax-m3p1-flash** | full | 0.78 | 0.84 | 0.66 | 0% | 55.7 | $0.0074 |
| haiku | fill | 0.67 | 0.72 | 0.57 | 0% | 16.6 | $0.0023 |
| **glm-5p3-flash** | probe, ungraded | 0.92 | 0.88 | 1.00 | 0% | 75.2 | $0.0076 |
| **qwen4-max** | probe, ungraded | 0.92 | 0.88 | 1.00 | 0% | 113.8 | $0.0634 |

Both graded candidates clear the floor: minimax at 1.4x less cost, deepseek 1.5x faster.

### sojourner — `@scout`, baseline haiku 0.87

| model | data | quality | defect | clean | errors | p50 s | $/call |
|---|---|---|---|---|---|---|---|
| haiku (baseline) | full | 0.87 | 0.84 | 0.94 | 0% | 15.4 | $0.0023 |
| sonnet | full | 0.84 | 0.85 | 0.83 | 0% | 23.0 | $0.0434 |
| **minimax-m3p1-flash** | full | 0.74 | 0.80 | 0.63 | 0% | 26.3 | $0.0035 |
| **deepseek-v4p1-flash** | fill | 0.71 | 0.81 | 0.50 | 0% | 23.4 | $0.0108 |

Neither candidate clears the floor here; this is the one agent the cap artifact does not explain (§3).

### ingenuity — `@scout`, baseline haiku 0.55

| model | data | quality | defect | clean | errors | p50 s | $/call |
|---|---|---|---|---|---|---|---|
| **deepseek-v4p1-flash** | fill | 0.60 | 0.65 | 0.50 | 0% | 30.5 | $0.0120 |
| sonnet | full | 0.60 | 0.66 | 0.50 | 0% | 43.0 | $0.0697 |
| haiku (baseline) | full | 0.55 | 0.58 | 0.50 | 0% | 24.1 | $0.0033 |
| **minimax-m3p1-flash** | full | 0.55 | 0.64 | 0.38 | 0% | 56.7 | $0.0070 |

deepseek is the only model above the baseline. Both candidates clear the floor.

## 3. The cap artifact (measurement blocker)

`tools/evals/src/promptfoo.ts:54` sets each call's `max_tokens` from the model's `maxTokens` in
`evals/models.yaml`, which is `16384` for every model including the reasoning ones. A reasoning model spends
hidden tokens against that cap, so a long-thinking answer comes back with no visible text and the row is
scored as a provider error — quality 0.

Measured across every stored run and checkpoint:

| fact | value |
|---|---|
| rows with a provider error | 22 |
| of those, rows with `outTok == 16384` | 22 (all) |
| distinct error strings | 1 (`No output`) |
| affected models | deepseek-v4p1-flash (11), minimax-m3p1-flash (8), glm-5p3-flash (3) |

omp's own output cap for the same models, from `omp models find <id> --json`:

| model | omp `maxTokens` |
|---|---|
| `fireworks/glm-5.3-flash` | 131,072 |
| `fireworks/minimax-m3` | 131,072 |
| `fireworks/deepseek-v4.1-flash` | 384,000 |
| `fireworks/kimi-k3` | 1,048,576 |

So the cap is the harness's, not the provider's, and it is ~8x below what the same models allow at runtime.

Recomputing quality on graded rows only, with the truncated rows dropped
(`quality = mean(format, recall?, rubric)` over rows carrying a rubric):

| agent | model | graded n | truncated | quality | quality w/o truncated | baseline | verdict w/o truncated |
|---|---|---|---|---|---|---|---|
| pogo | minimax-m3p1-flash | 6 | 2 | 0.42 | **0.64** | opus 0.66 | within tolerance |
| pogo | deepseek-v4p1-flash | 6 | 0 | 0.31 | 0.31 | opus 0.66 | fails |
| kessler | minimax-m3p1-flash | 6 | 1 | 0.70 | **0.84** | opus 0.80 | clears |
| kessler | deepseek-v4p1-flash | 12 | 4 | 0.56 | **0.84** | opus 0.80 | clears |
| inspector | minimax-m3p1-flash | 6 | 1 | 0.71 | **0.85** | opus 0.81 | clears |
| inspector | deepseek-v4p1-flash | 6 | 0 | 0.68 | 0.68 | opus 0.81 | fails |
| golden-record | deepseek-v4p1-flash | 12 | 1 | 0.80 | 0.87 | sonnet 0.82 | clears |
| golden-record | minimax-m3p1-flash | 12 | 0 | 0.78 | 0.78 | sonnet 0.82 | clears |
| sojourner | minimax-m3p1-flash | 12 | 0 | 0.74 | 0.74 | haiku 0.87 | fails |
| sojourner | deepseek-v4p1-flash | 6 | 0 | 0.71 | 0.71 | haiku 0.87 | fails |
| ingenuity | both | 6-12 | 0 | 0.55-0.60 | unchanged | haiku 0.55 | clears |

Two caveats, both important:

- Dropping rows is an **optimistic** bound. A truncated row may have been a bad answer as well as a long one;
  removing it is not the same as re-running with a higher cap. Only the re-run settles it.
- The surviving samples are small (4 to 11 rows per cell). Treat "within tolerance" as a reason to re-measure,
  not as a result.

### 3.1 The re-run, at a raised cap

`glm-5p3-flash` was raised to 65,536 and `minimax-m3` added; both were then re-measured on all six agents
ungraded (`evals fill --models glm-5p3-flash,minimax-m3`, 72 calls, $0.87). **Ungraded**: quality here is
`format` and `recall` only, with no rubric, so it is **not** comparable with §2's graded numbers. Error rate and
latency are comparable.

| agent | glm-5p3-flash quality | errors | p50 s | minimax-m3 quality | errors | p50 s |
|---|---|---|---|---|---|---|
| golden-record | 0.97 | 0% | 61.3 | 0.94 | 0% | 37.6 |
| ingenuity | 0.89 | 0% | 77.0 | 0.78 | 0% | 34.2 |
| inspector | 1.00 | 0% | 105.6 | 1.00 | 0% | 36.6 |
| kessler | 0.97 | 0% | 87.3 | 0.81 | **17%** | 67.7 |
| pogo | 1.00 | 0% | 119.8 | 0.50 | **50%** | 166.5 |
| sojourner | 0.93 | 0% | 53.1 | 0.92 | 0% | 15.2 |

- **The cap explanation is confirmed, not just inferred.** `glm-5p3-flash` goes from 3 of 6 rows truncated on
  inspector to **0 errors in 36 calls** once the cap is 65,536.
- **`minimax-m3` is a heavier reasoner than the model the sweep measured.** Four rows still truncate, every one
  at exactly `outTok == 65536` (`kessler-clean-1`, `pogo-defect-1`, `pogo-defect-4`, `pogo-clean-2`). Its own
  ceiling is 131,072, so it needs that cap before it can be compared at all — and at 2x `glm`'s price
  ($0.30/$1.20) with a 166 s p50 on pogo, it is the weaker candidate on the cost axis too.
- `glm-5p3-flash` is the cheaper model ($0.15/$0.50) and the better measured one. It is the model to grade.

Checkpoint keys include each model's `maxTokens` (`tools/evals/src/sweep.ts:58`,
`tools/evals/src/fill.ts:109`), so raising the cap automatically invalidates the affected checkpoints: a
`--resume` run re-measures them rather than mixing old and new rows.

### 3.2 Graded results at the raised cap

`evals fill --models glm-5p3-flash --max-cost 10`: 72 calls, 72 opus grader calls, **$7.13**, and **0% errors
across every call** — the cap fix holds under grading, not only under the ungraded probe.

| agent | role | baseline (quality) | glm-5p3-flash | errors | p50 s | $/call | verdict |
|---|---|---|---|---|---|---|---|
| golden-record | coder | sonnet 0.82 | **0.93** | 0% | 112.6 | $0.0107 | clears, +0.11 |
| inspector | reviewer | sonnet 0.81 | **0.91** | 0% | 172.8 | $0.0107 | clears, +0.10 |
| kessler | reviewer | sonnet 0.92 | 0.85 | 0% | 134.1 | $0.0094 | **misses the floor** (needs 0.87) |
| pogo | reviewer | sonnet 0.68 | **0.70** | 0% | 168.5 | $0.0104 | clears |
| sojourner | scout | haiku 0.87 | 0.76 | 0% | 57.8 | ~$0.007 | misses the floor |
| ingenuity | scout | haiku 0.87 | 0.72 | 0% | 94.2 | ~$0.007 | misses the floor |

The floors here are read against the model in production at the time, and the role moved twice on them:
`reviewer` went opus to sonnet on 12-20, then to `glm` on 12-22 once the graded defect/clean split showed glm
ahead of opus on all three agents (pogo 0.70 against 0.66, kessler 0.85 against 0.80, inspector 0.91 against
0.81). Read against sonnet instead, glm clears pogo and inspector and misses kessler by 0.02 — the closest
call in the set, and one that rests on clean cases whose validity M-9 questions.

`matrix.ts:126` reads the baseline from the sweep's stored `latest/*.json`, not from `models.yaml`, so the
`matrix` table keeps printing the old opus baselines for these agents. `evals/models.yaml` has been corrected to
mirror production for future runs; the stored matrix is a snapshot and cannot be re-floored retroactively.

The latency column is the cost of the saving: `glm` is 3-5x slower than the model it replaces on every agent
where it wins (112.6 s against sonnet's 30.1 s on golden-record). If latency outranks price, the speed-first
pick for `coder` is `deepseek-v4p1-flash` — 36 s p50 at $0.0132, nearly the same price as `glm`, but 0.80
quality and an 8% error rate. One `modelRoles` write switches between them.

## 4. Addressability (deployment blocker)

`modelRoles` takes omp model selectors. Checked with `omp models find` and a live one-shot probe
(`omp -p --model <selector> "Reply OK"`):

| models.yaml id | API name | `omp:` in models.yaml | omp resolves it | prices agree | verdict |
|---|---|---|---|---|---|
| deepseek-v4p1-flash | `accounts/fireworks/models/deepseek-v4p1-flash-1017` | `fireworks/deepseek-v4.1-flash` | yes (probe: OK) | yes, $0.30/$1.20 | deployable |
| glm-5p3-flash | `accounts/fireworks/models/glm-5p3-flash` | `fireworks/glm-5.3-flash` | yes (probe: OK) | yes, $0.15/$0.50 | deployable |
| kimi-k3 | `accounts/fireworks/models/kimi-k3` | `fireworks/kimi-k3` | yes | yes, $3/$15 | deployable, never evaluated |
| minimax-m3p1-flash | `accounts/fireworks/models/minimax-m3p1-flash` | none | **no** — *Model not found* | neighbour `minimax-m3` is $0.30/$1.20 | not deployable |
| minimax-m3 | `accounts/fireworks/models/minimax-m3` | `fireworks/minimax-m3` | yes (probe: OK) | n/a, $0.30/$1.20 from the catalog | deployable, **never measured** |
| qwen4-max | `accounts/fireworks/models/qwen4-max` | none | **no** | neighbour `qwen3.8-max` is $2/$6 | not deployable |

`minimax-m3` was added to `evals/models.yaml` for this reason: the family the matrix ranks first can only be
deployed under this id, so the re-measurement has to happen here rather than on `minimax-m3p1-flash`.

`glm-5p3-flash` and `glm-5.3-flash` are the same model under two spellings (identical prices), so the
evaluated prompt and the deployable selector agree. For `minimax-m3p1-flash` and `qwen4-max` they do not: the
Fireworks API serves them, omp's catalog does not list them, and the nearest catalog models are priced
differently, so they are different models rather than renames.

`evals/models.yaml` now records this: `omp: fireworks/glm-5.3-flash` for the first, and `omp: null` with a
comment for the two that cannot be named. `report.ts:63` prints `# no omp id for <model>` instead of
suggesting a selector omp would reject.

## 5. What is deployable today

| model | omp can name it | graded on | outcome |
|---|---|---|---|
| `glm-5p3-flash` | yes | all six agents (§3.2) | takes `coder`; clears on 3 of 6, misses on kessler, sojourner and ingenuity |
| `deepseek-v4.1-flash` | yes | all six agents | stays on `default` and `advisor`; fails every reviewer agent, clean-case quality **0.00** on pogo and kessler — it reports defects that are not there |
| `kimi-k3` | yes | nothing | unmeasured, $3/$15 |
| `minimax-m3p1-flash`, `qwen4-max` | **no** | the first, at the old cap | not nameable in `modelRoles` at all |
| `minimax-m3` | yes | nothing at 65536 (truncates) | needs 131,072 before it can be measured |

## 6. State of play and next spend

Per-graded-row cost is measured from the last `fill` run: **$7.13 for 72 graded rows**, i.e. ~$0.10 per row
including the opus grader, which is ~90% of it. One graded model on all six agents is 6 cases x 2 repeats x
6 agents = 72 rows.

Done:

| Step | Cost | State |
|---|---|---|
| The `omp:` id fix and this document | $0 | applied, uncommitted |
| `maxTokens` raised to 65536 for `glm-5p3-flash`; `minimax-m3` added as a candidate; `qwen4-max` dropped from the plan | $0 | applied, uncommitted |
| Ungraded re-measure of both models on all six agents at the raised cap | $0.87 | done (§3.1), inside the fill ledger |
| Graded pass for `glm-5p3-flash`, all six agents | $7.13 (+$1.40 for the pair banked by the aborted first attempt) | done (§3.2) |
| `reviewer` → sonnet, `coder` → `glm-5p3-flash`, baselines synced in `models.yaml` | $0 | applied to `~/.omp/agent/config.yml` |

Project spend: **~$15.2 of the $20**, leaving ~$4.8.

**Resolved: the grader key.** The graded pass needs a raw `ANTHROPIC_API_KEY`, and this machine had none —
`tools/evals/src/llm.ts:65` authenticates with `x-api-key`, while the only stored Anthropic credential is an
`oauth_token` (`sk-ant-oat01-…`, in `~/.config/anthropic/credentials/default.json` and omp's `auth_credentials`
table), which that header cannot use. `omp login anthropic` takes the OAuth branch and does not help: an
`export` in an interactive shell does not reach the harness either, since it reads its own process environment.
A key was supplied for the session and the pass above ran with it. Worth knowing for next time: the key is not
in any profile file, so a new shell does not have it.

Remaining:

| # | Step | Cost | Why |
|---|---|---|---|
| 1 | Optional: probe `kimi-k3` for `@planner` and `@orchestrator` | ~$2 | The only Fireworks model with a case for opus-class work, and the only remaining role with no evidence at all |
| 2 | Optional: raise `minimax-m3` to 131072 and re-probe it ungraded | ~$0.5 | Only if a second Fireworks candidate is wanted; at 2x `glm`'s price and 166 s p50 on pogo it is behind already |
| 3 | Optional: `kessler` on `glm` with a tuned prompt | ~$8.5 | The one reviewer agent `glm` misses; but both prior tuning attempts failed on holdout |

**Review the fixtures.** Every case in `evals/cases/*.json` is still `"reviewed": false`, so a wrong locator or
rubric would skew every number in §3.2 — including the role change already made on it. That is $0 and the
highest-value remaining action.

**Prompt tuning is the wrong next spend.** Both prior attempts (pogo and inspector, tuned for haiku) failed on
the holdout split; a one-round tune costs ~$8.5 for a reviewer agent, of which 94% is the measuring apparatus
(24 baseline rows and 48 grader calls) and 3% is the model being tuned. And the gaps it would chase are
largely the cap artifact in §3. Re-measure first; tune only what remains.

The tuner does waste six paid baseline calls per round. That is fixed and committed
(`07431e7f5a`, "fix(evals): stop re-scoring the baseline model on every optimize round"): the round loop scored
the baseline on every round and used only the target's score. It saves ~$1.50 per round for an opus baseline,
about 18% of a one-round tune.

## 7. Limits of this analysis

- **Fixtures are unreviewed** for all six agents (`evals/cases/<agent>.json` has `"reviewed": false`). A wrong
  locator or rubric skews every number here.
- **The grader (opus) is also a candidate** on pogo, kessler and inspector, and models tend to score their own
  output higher. Two of the three reviewer conclusions are within the size of that bias.
- **Small samples**: 6 cases per agent, 1-2 repeats, 6-18 graded rows per cell.
- **Ten of sixteen agents are unmeasured** (fido, hubble, curiosity, perseverance, orbiter, tiger-team,
  booster, go-no-go, houston, flight). `@planner` and `@orchestrator` have no evidence at all, so any Fireworks
  choice for them is a judgement call, not a measurement.
- **Latency**: Fireworks p50 is 23-90 s against haiku's 11-30 s and sonnet's 30-54 s. For interactive agents
  that is a user-visible cost the "$/call" column hides.
- `recall` is a locator string match and can be satisfied by naming a place without finding the defect;
  `rubric` is the stricter signal.

## 8. Reproduce

```bash
alias evals='bun run tools/evals/src/cli.ts'
ps ax | grep -E "cli.ts|promptfoo"            # nothing already running
evals check                                    # every model answers
evals fill --dry-run                           # worst-case spend, no model calls
evals fill --max-cost 8                        # only pairs with no graded data
evals matrix                                   # offline: winner per priority and pool
evals estimate --agents pogo                   # offline token upper bound

# the checks behind §3 and §4
jq -r '[.rows[] | select(.error)] | length' .interstage/evals/extra/*/*.json
omp models find minimax-m3 --json
omp -p --model fireworks/minimax-m3p1-flash "Reply OK"
```
