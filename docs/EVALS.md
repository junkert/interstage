# Interstage: Model and prompt evals

> New here, or loading this into an AI assistant? Start at [EVALS-INTRO.md](EVALS-INTRO.md): it explains the reference book and the data, and has a prompt for asking questions, updating the book or optimizing agents.

`tools/evals` finds, per agent, the fastest model that is still as accurate as your current model, and can tune an agent's prompt so a faster model gets there. [promptfoo](https://www.promptfoo.dev) (pinned in `tools/evals/src/promptfoo.ts`, run through `bunx`) executes the evals; nothing is added to the workspace dependencies. CI never runs it: it calls paid models.

```bash
alias evals='bun run tools/evals/src/cli.ts'
evals check                                   # one-token probe of every model
evals status --repeat 2                       # read-only progress of a running sweep (use the run's own --repeat)
evals estimate --agents pogo,kessler          # token upper bound, no model calls
evals fixtures --max-tokens 2000000            # generate eval cases (step 1)
evals sweep --max-tokens 12000000              # screen, grade, choose (steps 2, 3, 5, 6)
evals optimize --agent pogo --max-tokens 3000000   # tune the prompt for a near-miss model (step 4)
evals auto --optimize --max-tokens 20000000    # fixtures if missing, sweep, optimize, report
evals fill --dry-run                           # what the gap-filling plan would run, no model calls
evals fill --max-cost 8                        # run only the (agent, model) pairs that have no data yet
evals matrix                                   # offline: winner per priority and provider pool, written to matrix.md
evals matrix --primary speed --secondary accuracy --model-api claude   # one priority, printed
evals export                                   # offline: snapshot of all results to docs/evals-data/<date>/
```

The full record of the first evaluation (method, data collection, every result, every bug and incident, a runbook) is the reference book in [evals-book/](evals-book/README.md); the data is in [evals-data/](evals-data/README.md). `.interstage/` is git-ignored, so run `evals export` and keep the snapshot.

Every paid command requires a cap: `--max-tokens <n>` (input plus output, always available) or `--max-cost <usd>` (needs prices in `models.yaml`). Usage is computed from the token counts each provider reports, including grader calls, and the run stops before the next paid step once a cap is reached. Results land in `.interstage/evals/` (git-ignored); `report.md` there is the summary.

`--prefer` decides among models that clear the accuracy floor: `speed` (default, lowest p50 latency), `accuracy` (highest quality, fastest on ties) or `cost`. Latency is measured per call with the response cache off.

## Setup

1. Export `ANTHROPIC_API_KEY` and `FIREWORKS_API_KEY`. The harness reads the process environment, so a key defined only in an interactive shell profile needs `zsh -ic '<command>'`. If a variable is exported twice, the last assignment wins.
2. Edit `evals/models.yaml`: the candidate models and `baseline`, the model each role uses today. Prices are optional; fill them in only for dollar figures, `--max-cost` or `--prefer cost`. Fireworks model names come from `GET https://api.fireworks.ai/inference/v1/models`; a model that is listed can still answer 404 for your account, which `check` catches.
3. `evals check`.

## What runs

| Step | Command | What happens |
|---|---|---|
| 1 Ground truth | `fixtures` | A meta model writes cases per agent: tasks with planted defects (each with a `locator` that must appear in the input and a description) and clean tasks that test for fabricated findings. Cases are validated mechanically, split into `dev` and `holdout`, and saved to `evals/cases/<agent>.json` with `"reviewed": false`. |
| 2 Baseline and sweep | `sweep` | **Screen**: every model, every case, once, with cheap deterministic checks only (format headings, locator recall). The baseline plus the `--keep` best scorers advance. **Full**: those models, `--repeat` times per case, with an LLM-graded rubric. |
| 3 Choose | `sweep` | Per agent: a model is eligible when its quality is within `tolerance` of the baseline's and its error rate is at most 10 percent. Among the eligible, `--prefer` decides: by default the fastest p50 latency. The baseline stays when nothing else is eligible and better. |
| 4 Tune | `optimize` | For the fastest near-miss model (quality up to 0.25 below the baseline), a meta model proposes revisions of the editable sections. A revision must keep the section list, the `## Operating rules` block byte for byte, the output headings, and pass the repository content lint. It is scored on `dev`; a winner must then beat the original on `holdout` for the target model without regressing the baseline model. `--apply` writes it and runs the validator, restoring the file if it fails. |
| 5 Roll up | report | One model per role: the best on `--prefer`, summed over the agents, among models eligible for every covered agent in that role, plus suggested `modelRoles` lines (never applied). |

Quality is the mean of up to three 0 to 1 scores: `format` (required headings present), `recall` (the planted locations are cited) and `rubric` (LLM-graded against the case's requirements, including no fabricated evidence).

## Gaps and priorities

A sweep screens many models but grades only a few, so some (agent, model) pairs end up with a screen result and nothing comparable. `fill` closes those gaps without redoing the sweep, and `matrix` turns everything stored into an answer for any priority.

**`fill`** reads `evals/fill-plan.yaml`: a list of runs, each a set of agents and models with a `repeat` count and `grade: true|false`. Every (agent, model) pair expands from it.

- A pair the sweep already graded, or that a previous `fill` finished with the same settings, is skipped, so rerunning the same plan costs nothing.
- Results go to `.interstage/evals/extra/<agent>/<model>.json`. `latest/` and the sweep's checkpoints are never written, so a fill cannot change a sweep result.
- Pairs run one at a time, so latency is measured under the same load as the sweep.
- `grade: false` skips the grader: the pair still yields latency, errors, cost, format and recall, which is enough to see whether a model is in the speed range, but it has no comparable accuracy and cannot win in `matrix`.
- `--dry-run` lists the pairs and the worst-case spend without any model call or key. A paid run needs `--max-cost` or `--max-tokens` like every other paid command, and stops before the next pair once the cap is spent.
- `--total-cap <usd>` replaces `--max-cost` and records each process's spend in `.interstage/evals/extra/spend.json`, so one cap holds across a loop of `fill --models <id>` runs and across reruns. `--max-cost` restarts at $0 in every process. The cap is checked before each pair, so the last pair can overshoot it by its own cost.
- `--models` and `--agents` run only the plan's matching pairs. Only a plan that includes a graded pair needs the grader model (and its provider's key), so `--models glm-5p3-flash,qwen4-max` runs the ungraded probes with a Fireworks key alone.

**`matrix`** is offline. It reads the sweep's checkpoints, the filled pairs and the fixtures, and for each agent prints every stored model's accuracy (split into defect cases and clean cases), error rate, p50, p90 and slowest latency, run-to-run spread and cost. It then picks the winner for each of the 12 ordered pairs of a primary and a secondary lever from accuracy, speed, cost and reliability, under three provider pools: `claude`, `fireworks` and `any`.

- Only models with graded results can win. A model with a screen or an ungraded run is listed but never picked.
- A model with more than 10 percent provider errors is out.
- Accuracy is a floor (within `tolerance` of the agent's baseline model, which is the reference even when its provider is filtered out) unless it is the primary, where it is the target and has no floor.
- The primary lever picks the winner. The secondary lever decides only among models tied with it: accuracy within `tolerance`, speed within 15 percent of the fastest p50, cost within 25 percent of the cheapest generation cost per call, reliability within 5 points of error rate and 15 percent of p90 latency. Reliability ranks by error rate, then p90 latency, then spread.
- A cell reads `none` when no model in the pool clears the floor; the table says which model came closest. A cell marked † rests on fewer than 12 calls.

## Coverage

`evals/agents.yaml` marks each agent `single-turn` (evaluated) or `agentic` (not evaluated). Six agents are single-turn: pogo, kessler, inspector, golden-record, sojourner and ingenuity. The other ten need tools, a worktree, the network or file output: fido (its SPEC and TODO output is far larger than one reply), hubble, curiosity, perseverance, orbiter, tiger-team, booster, go-no-go, houston and flight. A single-turn eval would measure something different from what they do, so the harness lists them as not covered instead of scoring them. Model roles are shared, so a role's suggestion covers only the agents evaluated; the report says when agentic agents share a role.

## Rate limits, outages and interruptions

A provider limit that clears on its own must neither lose work nor skew a result:

- **Retry only what failed.** After each stage, calls that failed for a transient reason (HTTP 408/429/5xx/529, rate or usage limits, exhausted credit, overload, network errors, or a grader that hit one) are rerun on their own after a growing pause: 1, 2, 5, 10, 15, then 30 minutes. Truncation ("No output"), bad keys and missing models are not transient and are scored as errors. `--max-wait-hours` (default 6) caps the total waiting; past it the run stops with `stopped: ... checkpointed` and exit code 1.
- **Checkpoints.** Every stage writes its rows to `.interstage/evals/checkpoints/<agent>/` after each run. `--resume` reuses a stage's checkpoint when its key (fixtures, prompt, models, repeat, grader) still matches, and completes only the missing or failed pairs. Without `--resume` a stage always runs fresh, so latency is never served from an old run. `--resume` also skips agents that already have a result in `latest/`.
- **No recommendation from a bad baseline.** Every eligibility threshold is relative to the baseline model's score. If the baseline still has more than 10 percent provider errors after retries, the agent's sweep stops with an error and nothing is written to `latest/`.
- **Direct calls** (fixtures, prompt revisions) honor `retry-after` and wait up to `--max-wait-hours` too.

Credit exhaustion is treated as transient so that topping up the balance lets the run continue. If it does not clear, the run stops after the wait budget and `--resume` continues later.

## Limits to keep in mind

- Fixtures are model-generated. Read `evals/cases/<agent>.json` and set `"reviewed": true`; the report warns while any are unreviewed.
- A candidate that is also the grader (`grader` in `models.yaml`) tends to score its own output higher; the report flags it.
- `recall` only checks that the planted location is cited. `rubric` is the stricter signal.
- Skills are appended to the agent body in declaration order. OMP's real injection format is not documented here, so treat results as a shortlist and confirm on a real mission.
- Differences smaller than `tolerance` are not evidence of a better model.
- Output tokens dominate cost for reasoning models, which spend hidden tokens against `maxTokens`.
- Latency is wall-clock time per call with four requests in flight, so it includes provider load at the time of the run and, for reasoning models, hidden thinking time. Rerun `sweep` at another time of day before committing to a close call between two fast models.
