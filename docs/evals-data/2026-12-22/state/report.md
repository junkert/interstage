# Interstage model sweep

## Suggested roles

- @coder: **sonnet** (baseline sonnet): best on speed among models eligible for all of golden-record. Agentic agents in this role were not evaluated; see Not covered.
- @reviewer: **sonnet** (baseline opus): best on speed among models eligible for all of inspector, kessler, pogo. Agentic agents in this role were not evaluated; see Not covered.
- @scout: **haiku** (baseline haiku): best on speed among models eligible for all of ingenuity, sojourner. Agentic agents in this role were not evaluated; see Not covered.

Suggested `modelRoles` entries for `~/.omp/agent/config.yml` (not applied):

```yaml
  coder: anthropic/claude-sonnet-5-5
  reviewer: anthropic/claude-sonnet-5-5
  scout: anthropic/claude-haiku-5-5
```

## Per agent

### golden-record (role @coder)

6 cases x 2 repeats per model, ranked by speed. Choice: **sonnet**, no other model was eligible and better on speed; baseline quality 0.82, p50 30.1s.

| model | quality | format | recall | rubric | errors | p50 s | $/call | cost vs baseline |
|---|---|---|---|---|---|---|---|---|
| sonnet (baseline, chosen) | 0.82 | 1.00 | 0.75 | 0.74 | 0% | 30.1 | $0.0513 | 1.00x |
| deepseek-v4p1-flash | 0.80 | 0.92 | 0.96 | 0.66 | 8% | 36.0 | $0.0132 | 0.26x |
| minimax-m3p1-flash | 0.78 | 1.00 | 0.83 | 0.57 | 0% | 55.7 | $0.0074 | 0.14x |

Dropped at screen (screen quality): opus (0.89), haiku (0.50).

### ingenuity (role @scout)

6 cases x 2 repeats per model, ranked by speed. Choice: **haiku**, no other model was eligible and better on speed; baseline quality 0.55, p50 24.1s.

| model | quality | format | recall | rubric | errors | p50 s | $/call | cost vs baseline |
|---|---|---|---|---|---|---|---|---|
| haiku (baseline, chosen) | 0.55 | 1.00 | 0.29 | 0.29 | 0% | 24.1 | $0.0033 | 1.00x |
| sonnet | 0.60 | 1.00 | 0.04 | 0.62 | 0% | 43.0 | $0.0697 | 21.01x |
| minimax-m3p1-flash | 0.55 | 0.92 | 0.50 | 0.28 | 0% | 56.7 | $0.0070 | 2.11x |

Dropped at screen (screen quality): opus (0.75), deepseek-v4p1-flash (0.61).

### inspector (role @reviewer)

6 cases x 2 repeats per model, ranked by speed. Choice: **sonnet**, quality 0.81 vs baseline 0.81, p50 latency 31.5s vs 56.7s.

| model | quality | format | recall | rubric | errors | p50 s | $/call | cost vs baseline |
|---|---|---|---|---|---|---|---|---|
| haiku | 0.64 | 1.00 | 0.62 | 0.33 | 0% | 11.6 | $0.0026 | 0.01x |
| sonnet (chosen) | 0.81 | 1.00 | 0.75 | 0.68 | 0% | 31.5 | $0.0659 | 0.38x |
| opus (baseline, grader) | 0.81 | 1.00 | 0.92 | 0.65 | 0% | 56.7 | $0.1736 | 1.00x |

Dropped at screen (screen quality): deepseek-v4p1-flash (0.67), minimax-m3p1-flash (0.67).

### kessler (role @reviewer)

6 cases x 2 repeats per model, ranked by speed. Choice: **sonnet**, quality 0.92 vs baseline 0.80, p50 latency 54.3s vs 58.7s.

| model | quality | format | recall | rubric | errors | p50 s | $/call | cost vs baseline |
|---|---|---|---|---|---|---|---|---|
| deepseek-v4p1-flash | 0.56 | 0.67 | 0.92 | 0.40 | 33% | 49.1 | $0.0155 | 0.10x |
| sonnet (chosen) | 0.92 | 1.00 | 0.75 | 0.95 | 0% | 54.3 | $0.0884 | 0.55x |
| opus (baseline, grader) | 0.80 | 1.00 | 0.67 | 0.75 | 0% | 58.7 | $0.1604 | 1.00x |

Dropped at screen (screen quality): haiku (0.58), minimax-m3p1-flash (0.83).

### pogo (role @reviewer)

6 cases x 2 repeats per model, ranked by speed. Choice: **sonnet**, quality 0.68 vs baseline 0.66, p50 latency 52.5s vs 68.4s.

| model | quality | format | recall | rubric | errors | p50 s | $/call | cost vs baseline |
|---|---|---|---|---|---|---|---|---|
| haiku | 0.57 | 1.00 | 0.83 | 0.00 | 0% | 24.5 | $0.0033 | 0.02x |
| sonnet (chosen) | 0.68 | 1.00 | 0.96 | 0.18 | 0% | 52.5 | $0.0795 | 0.47x |
| opus (baseline, grader) | 0.66 | 1.00 | 0.96 | 0.12 | 0% | 68.4 | $0.1695 | 1.00x |

Dropped at screen (screen quality): deepseek-v4p1-flash (0.64), minimax-m3p1-flash (0.83).

### sojourner (role @scout)

6 cases x 2 repeats per model, ranked by speed. Choice: **haiku**, no other model was eligible and better on speed; baseline quality 0.87, p50 15.4s.

| model | quality | format | recall | rubric | errors | p50 s | $/call | cost vs baseline |
|---|---|---|---|---|---|---|---|---|
| haiku (baseline, chosen) | 0.87 | 1.00 | 0.71 | 0.83 | 0% | 15.4 | $0.0023 | 1.00x |
| sonnet | 0.84 | 1.00 | 0.71 | 0.78 | 0% | 23.0 | $0.0434 | 19.24x |
| minimax-m3p1-flash | 0.74 | 1.00 | 0.85 | 0.45 | 0% | 26.3 | $0.0035 | 1.54x |

Dropped at screen (screen quality): opus (0.88), deepseek-v4p1-flash (0.73).

## Prompt variants

- pogo tuned for haiku: **rejected**, the dev gain did not hold on the holdout split. Holdout quality for haiku: 0.59 to 0.59; opus: 0.59 to 0.78. Variant: .interstage/evals/optimize/pogo/best.md
- inspector tuned for haiku: **rejected**, the dev gain did not hold on the holdout split. Holdout quality for haiku: 0.62 to 0.61; opus: 0.77 to 0.81. Variant: .interstage/evals/optimize/inspector/best.md

## Not covered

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

## Read this before trusting the numbers

- Fixtures for golden-record, ingenuity, inspector, kessler, pogo, sojourner are model-generated and not marked `reviewed`. A wrong locator or rubric skews every score; read evals/cases/<agent>.json and set "reviewed": true.
- The grader (opus) is also a candidate for inspector, kessler, pogo; models tend to score their own output higher.
- `recall` only checks that the response cites the planted location, so a response that mentions a place without finding the defect still scores; `rubric` is the stricter signal.
- A single-turn eval approximates agents that normally read the repository with tools. Treat a win as a shortlist, then confirm on real missions.
- Skills are appended to the agent body in declaration order; OMP's real injection format may differ [INFERENCE].
- Quality differences under 0.05 are within the tolerance and are not evidence of a better model; repeats are small.
