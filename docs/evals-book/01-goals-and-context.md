# 1. Goals, context and what was in scope

## 1.1 The request

The operator asked for an automated harness, built on promptfoo, that "finds for each Interstage agent the best model and prompt across Claude (Anthropic) and Fireworks models." The operator then ran it. Two statements about priorities shaped everything that followed:

1. **"Prices I don't care as much as speed and accuracy."** Speed and accuracy outrank cost. Cost stayed in the data as a tiebreaker and as an optional ranking (`--prefer cost`), and the operator later asked for a view on cost-for-accuracy.
2. Later, in discussion of the results, the operator proposed treating **accuracy, value (cost) and speed** as levers to optimize, asked whether there was a fourth variable (there is: reliability, chapter 7), asked how many combinations a user-selected primary and secondary priority would give (12 ordered pairs of 4 levers), and proposed a provider filter (`--model-api claude|fireworks`) as a further dimension (36 combinations with three provider choices).

A second, standing constraint was money. The operator watched spend closely, set caps (an `--max-cost 60` on the sweep, a $10 total cap on the gap-filling run), and at one point the Anthropic Console's own monthly spend limit stopped the work (chapter 8, incident I-5). Chapter 7 gives the spend.

## 1.2 What Interstage is

Interstage is a plugin for the OMP coding agent. It defines sixteen agents as markdown files with front matter (`plugins/interstage/agents/<name>.md`) and a set of skills (`plugins/interstage/skills/<name>/SKILL.md`). Each agent names the model it wants as a role alias, for example `model: "@reviewer, @default"`. The role is resolved to a concrete model by `modelRoles` in the user's OMP config (`~/.omp/agent/config.yml`). At the time of the work that mapping was:

| Role | Model |
|---|---|
| default | anthropic/claude-sonnet-5-5 |
| capcom | anthropic/claude-opus-5-5 |
| orchestrator | anthropic/claude-opus-5-5 |
| planner | anthropic/claude-opus-5-5 |
| reviewer | anthropic/claude-opus-5-5 |
| coder | anthropic/claude-sonnet-5-5 |
| scout | anthropic/claude-haiku-5-5 |
| advisor | fireworks/deepseek-v4.1-flash-1017:max |

The harness treats the model each role resolves to today as that role's **baseline**: the answer to "what do we use now?" Every result is relative to it.

## 1.3 The sixteen agents

| Agent | Role | Covered? | Why or why not |
|---|---|---|---|
| pogo | reviewer | **yes** | Reviews a SPEC or TODO. Inputs fit in one message. |
| kessler | reviewer | **yes** | Static security review of a few inlined files. |
| inspector | reviewer | **yes** | Verifies a builder's report against a diff. |
| golden-record | coder | **yes** | Writes documentation from a spec plus the code it describes. |
| sojourner | scout | **yes** | Reconnaissance over a directory listing and a few files. |
| ingenuity | scout | **yes** | A repository survey from a file tree and key files. |
| fido | planner | no | Its output is a full SPEC and TODO written to files (over 16k tokens inlined), and its two modes (spec writing, stuck-item planning) need different report headings. A single-turn proxy scored every model 0 on format. |
| hubble | scout | no | Needs live web search and cited sources. |
| curiosity | coder | no | Edits code in an isolated checkout and commits. |
| perseverance | coder | no | Long-running migration in a worktree. |
| orbiter | coder | no | Writes and runs integration and end-to-end tests. |
| tiger-team | coder | no | Reproduces failures and fixes code. |
| booster | coder | no | Edits pipelines and release configuration. |
| go-no-go | reviewer | no | Runs the project's tests and build. |
| houston | orchestrator | no | Spawns agents and uses the mission tool. |
| flight | orchestrator | no | Same. |

**Consequence:** every planner and orchestrator agent is uncovered, so the two roles where the most expensive model (opus) is in use have no evidence. The `reviewer` role is shared with `go-no-go`, which was not measured, so changing the whole role changes an unmeasured agent too.

The six covered agents differ in size and structure:

| Agent | Skills autoloaded | System prompt (chars, ~tokens) | Required output headings |
|---|---|---|---|
| pogo | 1 | 6,256, ~1,564 | `## Result`, `## Evidence`, `## Open questions` |
| kessler | 1 | 7,781, ~1,946 | same |
| inspector | 3 | 19,829, ~4,958 | same |
| golden-record | 1 | 5,569, ~1,393 | `## Result`, `## Evidence`, `## Files changed`, `## Open questions` |
| sojourner | 0 | 2,648, ~662 | `## Scope`, `## Findings`, `## Not checked`, `## Open questions` |
| ingenuity | 0 | 2,902, ~726 | same |

(Token counts are characters divided by four, the harness's heuristic. "System prompt" is the agent body plus each autoloaded skill body, as the harness assembles it; see [section 3.4](03-method.md#34-the-prompt-the-model-receives).)

## 1.4 Candidate models

| id | Provider | API name | $/Mtok in | $/Mtok out | Max output tokens | Notes |
|---|---|---|---|---|---|---|
| opus | Anthropic | claude-opus-5-5 | 4.00 | 20.00 | 16,384 | Baseline for orchestrator, planner, reviewer. Also the **grader** and the **meta model** (fixture and prompt-revision author). |
| sonnet | Anthropic | claude-sonnet-5-5 | 2.00 | 10.00 | 16,384 | Baseline for coder. |
| haiku | Anthropic | claude-haiku-5-5 | 0.10 | 0.50 | 16,384 | Baseline for scout. |
| deepseek-v4p1-flash | Fireworks | accounts/fireworks/models/deepseek-v4p1-flash-1017 | 0.30 | 1.20 | 16,384 | Reasoning model. omp id `fireworks/deepseek-v4.1-flash-1017`. |
| minimax-m3p1-flash | Fireworks | accounts/fireworks/models/minimax-m3p1-flash | 0.15 | 0.60 | 16,384 | Reasoning model. |
| glm-5p3-flash | Fireworks | accounts/fireworks/models/glm-5p3-flash | 0.15 | 0.50 | 16,384 | Probed only. |
| qwen4-max | Fireworks | accounts/fireworks/models/qwen4-max | 1.50 | 4.50 | 16,384 | Probed only. |
| kimi-k3 | Fireworks | accounts/fireworks/models/kimi-k3 | 3.00 | 15.00 | 16,384 | **Never run.** A pre-run probe measured 107 to 184 s per call. |

Prices are hand-entered in `evals/models.yaml` and were not verified against a price list. `gpt-oss-120b` was in an early candidate list and removed: the account received a 404 for it.

The snapshot copy of the exact file used is `docs/evals-data/2026-12-18/config/models.yaml`.

## 1.5 Scope decisions

**In scope.** Per-agent model choice among the models above; per-agent prompt tuning for a faster model; a priority-based view (the matrix); reliability and accuracy decomposition; a reusable, resumable, cap-protected harness.

**Out of scope, deliberately.**

- Agentic agents (ten of sixteen). Measuring them needs a real mission harness or replayed transcripts; neither exists.
- Changing any agent file, skill, or `modelRoles`. The harness only *suggests* `modelRoles` lines. The one write path, `optimize --apply`, was never used (no tuned prompt was accepted).
- Human review of the fixtures. They are flagged `reviewed: false` and the report warns about it; [chapter 9](09-recommendations.md) puts review first among the next steps.
- Embedding, long-context, vision, tool-calling and structured-output ability of any model.

## 1.6 People and tools

- **Operator.** Built and ran the commands in their own terminal (zsh on macOS, local time zone MST), controlled the API keys and the Anthropic Console, and made every spending decision.
- **Assistant.** An AI coding assistant working in the same repository, writing the harness, running read-only analysis and (with the operator's authorization and a cap) some paid runs.
- **Software.** macOS (Darwin, arm64), bun 1.4.3, promptfoo 0.127.0 run through `bunx` (not a workspace dependency), TypeScript. The repository is `interstage`, branch `main`.
- **Repository state.** Nothing from this work was committed. At the last snapshot (`MANIFEST.json`) HEAD was `71485a8395` with a dirty tree.

## 1.7 Conventions used in this book

- Times are **local MST (UTC-7)** unless marked UTC. Run directory names are UTC timestamps; `2026-12-13T16-04-10-965Z` is 2026-12-13 09:04 local.
- "Quality" always means the harness's composite score ([section 3.3](03-method.md#33-the-metrics)), not a general notion of quality.
- "Floor" is the baseline model's quality minus 0.05.
- A dagger (†) marks a figure backed by fewer than 12 calls. A double dagger (‡) marks a matrix cell whose winner is under the accuracy floor.
- `[INFERENCE]` marks a claim I could not verify from data.
