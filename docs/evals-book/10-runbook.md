# 10. Runbook

How to rerun, extend and troubleshoot the evaluation. Every command here was used during the work unless marked otherwise.

## 10.1 Prerequisites

- bun 1.4.3 (or compatible), network access, and `bunx` able to fetch `promptfoo@0.127.0` (it downloads on first use).
- `ANTHROPIC_API_KEY` and `FIREWORKS_API_KEY` in the **process environment**. A key defined only in an interactive shell profile needs `zsh -ic '<command>'`, or open a fresh shell (`exec zsh`). A stale terminal keeps old keys (I-1).
- Prices in `evals/models.yaml` if you want `--max-cost` or dollar figures; otherwise use `--max-tokens`.
- Anthropic Console: prepaid credit **and** a monthly spend limit above what you intend to spend (I-5, I-7). Both are needed; they are separate settings.
- `alias evals='bun run tools/evals/src/cli.ts'`, run from the repository root.

## 10.2 Pre-flight checklist before spending

1. `ps aux | grep -E "cli.ts|promptfoo"`: nothing already running (I-8).
2. `evals check`: every model answers.
3. Fixtures reviewed, or you accept the warning (M-5).
4. `evals estimate ...` or `evals fill --dry-run`: the worst case is below what you will pay.
5. A cap on the command (`--max-cost`, `--max-tokens` or `--total-cap`), and a Console limit above it.
6. For a loop: use `--total-cap` so the cap is shared (B-11).
7. After any batch: look at the state on disk, not just the last line (I-6).

## 10.3 Scenarios

### A. Rerun the whole sweep when a new model ships

```bash
# 1. add the model to evals/models.yaml (provider, name, omp id, prices, maxTokens)
evals check --models <new-id>
# 2. screen and grade it against the existing baselines on every agent (fixtures already exist)
evals sweep --models opus,sonnet,haiku,<new-id> --keep 2 --repeat 2 --max-cost 40 --resume
```

`--resume` skips agents that already have a result in `latest/`; delete `.interstage/evals/latest/<agent>.json` to redo one. Expect about $20 to $25 for five agents with three Claude models and one or two others (the sweep of this book cost $21.62). Always snapshot before overwriting: `evals export --out docs/evals-data/<date>-before`.

### B. Compare one new model on existing agents without rerunning the rest (the cheap route)

Add the pairs to `evals/fill-plan.yaml` (one `runs:` entry per group of agents and models; each pair may appear only once), then:

```bash
evals fill --dry-run                              # list pairs, calls, worst-case spend
evals fill --models <new-id> --total-cap 10       # graded pairs need the grader (opus) and its key
evals matrix                                      # rebuild the matrix with the new data
```

`grade: false` gives a speed and error probe without the grader (and needs no Anthropic access). A graded pair is comparable with the sweep only if it uses the same fixtures, rubric and grader.

### C. Add a new agent

1. In `evals/agents.yaml`: `mode: single-turn` and a `fixture:` brief describing one test input, what planted defects look like, and what a clean input looks like. (A model for what a brief says: the briefs in chapter 6.)
2. Make sure its role has a baseline in `evals/models.yaml`.
3. `evals fixtures --agents <name> --max-cost 3`.
4. **Review** `evals/cases/<name>.json` (10.4) and set `"reviewed": true`.
5. `evals sweep --agents <name> --max-cost 10`.

### D. Tune a prompt

```bash
evals optimize --agent <name> --model <faster-model-id> --rounds 3 --max-cost 12
```

Read `.interstage/evals/optimize/<name>/best.md` and the result's reason. An accepted variant is **never** applied without `--apply`; read it first (the tuner optimizes the metric: section 7.7). Budget about $7 per agent.

### E. Look at a priority

```bash
evals matrix                                              # writes .interstage/evals/matrix.md
evals matrix --primary speed --secondary accuracy         # one priority, all pools
evals matrix --primary cost --model-api fireworks         # one priority, one pool
```

### F. Save the data

```bash
evals export                                              # docs/evals-data/<local date>/
shasum -a 256 -c <(jq -r '.files[] | "\(.sha256)  \(.path)"' docs/evals-data/<date>/MANIFEST.json)   # verify (run inside the folder)
```

Commit the snapshot, or copy it somewhere durable: `.interstage/` is git-ignored.

### G. Restore or inspect an old snapshot

Everything is plain files. `rows.csv` and `profiles.csv` load into any tool; `responses.jsonl.gz` is `gzip -dc | jq`; the `state/` folder has the harness's own JSON, so copying it back to `.interstage/evals/` reproduces `evals matrix` offline (the matrix needs `latest/`, `checkpoints/`, `extra/` and the fixtures in `evals/cases/`).

### H. Before publishing the data or the book

The fixtures and the archived answers contain realistic fake secrets, and the notes contain account details. Scan every file that will be committed (and `gzip -dc` the answers archive) before pushing, and expect a hit on the fixtures (incident I-10).

```bash
# credential shapes: Anthropic, Fireworks, OpenAI-style, AWS, GitHub, Slack, Stripe, Google, private keys, JWTs
rg -n -I -e 'sk-ant-[A-Za-z0-9_-]{6,}' -e 'fw_[A-Za-z0-9]{10,}' -e 'sk-[A-Za-z0-9]{20,}' -e 'AKIA[0-9A-Z]{12,}' \
   -e 'gh[pousr]_[A-Za-z0-9]{20,}' -e 'xox[baprs]-[A-Za-z0-9-]{10,}' -e '(sk|rk|pk)_(live|test)_[A-Za-z0-9]{8,}' \
   -e 'whsec_[A-Za-z0-9]{8,}' -e 'AIza[0-9A-Za-z_-]{30,}' -e '-----BEGIN [A-Z ]*PRIVATE KEY' \
   -e 'eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}' docs evals tools
# contact details and local identity: emails, local paths, the machine's hostname and user name
rg -n -I -e '[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+\.[A-Za-z]{2,}' -e '/Users/[A-Za-z0-9._-]+' docs evals tools
# account-level money: balances, limits, top-ups, plan tiers, key labels
rg -n -I -i -e 'console showed' -e 'top[- ]?up' -e 'balance' -e 'spend limit' -e 'pro plan' docs
```

Review every hit by hand: most are fixtures (`jane@example.com`) and quoted error messages. GitHub's push protection is a second check, not the first.

## 10.4 Reviewing fixtures (the checklist)

For each case in `evals/cases/<agent>.json`:

1. **Locators.** Does each `must[].locator` appear in the input at the place the description says? (The loader checks that it appears at all.) Is it unique to that place?
2. **Defects are real.** Is each planted defect actually a defect a competent reviewer would flag, and is it independent of the others?
3. **No hints.** The input must not say "bug", "TODO: fix", or point at the defect.
4. **Clean cases are clean.** Would a careful expert find a *gating* problem in it? If a strong model keeps flagging the same item, suspect the fixture (the pogo question).
5. **The rubric** says what a correct answer must do and must not do, and does not demand more than the input supports.
6. **Discrimination.** After a run, look at the per-case table (appendix A.2): a case where every model scores the same (0.50 on a clean case; 0.97 or more on a defect case) tells you nothing. Replace it.
7. Set `"reviewed": true` and commit.

## 10.5 Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| `FAIL <model> ... 401` in the probe | Stale or wrong key in this shell | `exec zsh`; check `echo ${#ANTHROPIC_API_KEY}`; never print the key |
| `FAIL <model> ... 404` | The account cannot use that model name | Check the name via `GET https://api.fireworks.ai/inference/v1/models`, or remove the model |
| `400 ... specified API usage limits ... regain access on <date>` | Console monthly spend limit | Raise it at `platform.claude.com/settings/spend-limits`; adding credit does not clear it |
| `Your credit balance is too low` | Prepaid credit empty | Add credit in the Console billing page |
| `429` or `529` | Rate limit or overload | The harness waits and retries only the failed calls; set `--max-wait-hours` |
| `stopped: ... checkpointed` | Waiting budget spent | Rerun the same command with `--resume` once the limit clears |
| `every call in this stage failed (...)` | An account problem killed every call | Fix the cause (key, limit); the stage was not saved; rerun |
| `No output` on a reasoning model | The whole output cap was spent on hidden reasoning | Expected for deepseek, minimax, glm, qwen at 16,384; a lower reasoning effort may help (Q1) |
| `Template render error` / `expected variable end` | Old promptfoo run with templating on | `PROMPTFOO_DISABLE_TEMPLATING` is set by the harness now; check you are on current code |
| `baseline ... had N% provider errors` | The baseline model failed too often to compare against | Fix the cause; the stage is checkpointed; rerun with `--resume` |
| A pair is rerun though already done | Different repeat count, grader, fixtures, prompt or model config (the checkpoint key changed) | Expected; the key is in section 4.4 |
| `promptfoo exited N` | promptfoo failed; exit code 100 is "assertions failed" and is not an error | Read `.interstage/evals/runs/<run>/promptfoo.log` |
| `evals status` shows a stage "running" for hours | It shows the newest unfinished stage, which can be old (B-15) | Ignore a stale one; check `ps` |
| `evals matrix` shows `none` | No model in the pool clears the floor or the error gate | Read the "none" line under the table for the closest model |
| The export has fewer answers than expected | Runs deleted from `.interstage/evals/runs/` | Export before cleaning up |
| `sqlite3 ... unable to open database file` on the promptfoo db | A shell quirk seen once in a nested directory | Run from the repository root or `/tmp` with a quoted `$HOME` path |

## 10.6 Cleaning up

`.interstage/evals/runs/` is about 57 MB, `.interstage/evals/optimize/` about 8 MB and `~/.promptfoo/promptfoo.db` about 97 MB. After an export, the bulk of all three can be deleted:

- `matrix` reads only `latest/`, `checkpoints/`, `extra/` and the fixtures in `evals/cases/`.
- `report` reads `latest/` and each agent's `optimize/<agent>/result.json`.
- `status` reads `runs/` and promptfoo's database, but only to show the progress of a running sweep.
- `resume` needs `checkpoints/` and `latest/`; `fill` needs `extra/`.

So keep `latest/`, `checkpoints/`, `extra/` and `optimize/<agent>/{result.json,best.md}` (together well under 1 MB): they are the canonical data. The per-run directories (`runs/*`, `optimize/<agent>/dev-*` and `holdout-*`) hold the model answers; they are in `responses.jsonl.gz`.
