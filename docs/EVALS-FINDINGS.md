# Model and prompt sweep: findings (2026-12-13, updated 2026-12-18)

> Start at [EVALS-INTRO.md](EVALS-INTRO.md). This is the findings report written during the work. The complete reference (method, how the data was collected, every table, bugs, incidents, runbook) is the book in [evals-book/](evals-book/README.md); the data is in [evals-data/](evals-data/README.md). Where the two differ, the book is later and corrects this report.

First full run of the `tools/evals` harness against the Interstage agents. It compared Claude models (opus, sonnet, haiku) and Fireworks models (deepseek-v4p1-flash, minimax-m3p1-flash) on the six agents whose work fits a single prompt. It then tried prompt tuning on the two agents where the cheap model came closest.

This file is a snapshot of one run. The raw artifacts live in `.interstage/evals/`, which is git-ignored, so the numbers are copied here. For how to use the harness, see [EVALS.md](EVALS.md).

Priority set by the user: **speed and accuracy over price.**

## Contents

1. [Summary](#1-summary)
2. [What was run and how](#2-what-was-run-and-how)
3. [Cost and time](#3-cost-and-time)
4. [Results per agent](#4-results-per-agent)
5. [Cross-model comparison](#5-cross-model-comparison)
6. [Role recommendations](#6-role-recommendations)
7. [Prompt tuning](#7-prompt-tuning)
8. [Measurement problems found](#8-measurement-problems-found)
9. [Fireworks models](#9-fireworks-models)
10. [Harness bugs found and fixed during the work](#10-harness-bugs-found-and-fixed-during-the-work)
11. [Operational incidents](#11-operational-incidents)
12. [Agents not covered](#12-agents-not-covered)
13. [What I would do next](#13-what-i-would-do-next)
14. [Caveats](#14-caveats)
15. [Appendix: reproduce, files, configuration](#15-appendix-reproduce-files-configuration)

---

## 1. Summary

| Question | Answer | Confidence |
|---|---|---|
| Can `reviewer` move from opus to sonnet? | Mostly. Sonnet matched or beat opus overall on all three reviewer agents and was faster on each. But on inspector, opus found more of the planted defects (defect-case quality 0.97 vs 0.85) while sonnet raised fewer false alarms (section 5.7). | Good for kessler, moderate for inspector, weak for pogo |
| Should scouts stay on haiku? | Yes. Haiku is the fastest and scored as well as sonnet on sojourner. Ingenuity is ambiguous (see below). | Moderate |
| Should `coder` change? | No evidence to. Only golden-record was measured, and sonnet stayed best. | Low (1 of 6 coder agents measured) |
| Does any Fireworks model beat Claude on speed? | No. None was both accurate enough and faster than the Claude model chosen. Deepseek was faster than sonnet on kessler (49.1 s vs 54.3 s) but had 33% errors, and matched sonnet on ingenuity (0.60, 6 calls) at 30.5 s vs 43.0 s, but haiku, the baseline, is faster still at 24.1 s. The glm and qwen probes were 2.5x to 3.8x slower than sonnet (section 5.10). | Moderate |
| Does prompt tuning help haiku? | Not on this evidence. Both tuning attempts were rejected on the holdout. | Moderate |
| Is there a cheap model that is accurate enough? | Only once: minimax on golden-record, 7x cheaper than sonnet at quality 0.78 vs 0.82, but 85% slower. Haiku is 50x to 67x cheaper than opus on the reviewer agents but misses the accuracy floor, and the later graded runs show it misses on golden-record (0.67) and kessler (0.65) too. See sections 5.5 and 5.10. | Moderate |
| Is there a fourth lever besides accuracy, speed and cost? | Yes: reliability (errors, tail latency, run-to-run consistency). Claude models had 0 errors in 156 full-stage calls (180 graded calls after the later haiku fill); deepseek failed 5 of 24 (5 of 48 after the fill). Opus has the worst tail among the Claude models (p90 99 s against a 59 s median on kessler). Sonnet is highly consistent on three agents and least consistent on inspector. See section 5.6. | Moderate |
| Does accuracy hide a trade-off? | Yes. Accuracy is two things: finding real defects and not raising false ones. Opus finds more on inspector; sonnet raises far fewer false alarms on kessler and inspector. Most models fail the clean cases most of the time. See sections 5.7 and 8.9. | Low to moderate (4 clean calls per model) |
| Does the choice of priority change the answer? | Rarely. With Claude models only ingenuity depends on the priority (sonnet if accuracy comes first, otherwise haiku). Allowing Fireworks adds golden-record (minimax when cost comes first) and changes ingenuity's accuracy-first cell to deepseek (6 calls). The other four agents give one answer for all 12 orderings. See section 5.9. | Moderate |
| Is a Fireworks-only setup viable? | Not for most agents. Of 72 Fireworks-only cells, 39 have no qualifying model and 9 show a model under the accuracy floor (marked ‡, best available). Acceptable Fireworks-only answers exist only for golden-record and ingenuity, and on both they are slower than the Claude choice. On the reviewer agents (pogo, kessler, inspector) no Fireworks model comes close: deepseek 0.31 and 0.68, minimax 0.42 and 0.70 against floors of 0.61 to 0.76, with errors up to 33%. See section 5.10. | Moderate |
| Was the gap-filling plan completed? | **Yes**, 13 of 13 pairs, after a first attempt was blocked by the Anthropic spend limit until it was raised on 2026-12-18. Recorded spend $5.82 against a $10 cap, plus small unrecorded amounts (section 3.1a). | N/A |
| Are the scores trustworthy? | Partly. Fixtures are model-written and unreviewed, the pogo rubric does not discriminate, and sample sizes are small. | N/A |

The one change I would act on: **`reviewer: anthropic/claude-sonnet-5-5`** for kessler and pogo. It is faster in every measured case and costs 0.38x to 0.55x of opus per call. **Inspector is a closer call than the aggregate suggests**: opus found more of the planted defects and sonnet raised fewer false alarms (section 5.7), so consider leaving inspector on opus, since it is the gate that stops bad work. Verify on real missions first, because the `go-no-go` agent also uses `@reviewer` and could not be measured.

Total spend for the run was **$35.71** (6.97M tokens) per the harness ledger: $21.62 for the model sweep and about $14.09 for the two tuning attempts. The Anthropic Console figure is authoritative.

---

## 2. What was run and how

### 2.1 The command

```bash
evals auto --optimize --max-cost 60 \
  --models opus,sonnet,haiku,deepseek-v4p1-flash,minimax-m3p1-flash \
  --keep 2 --repeat 2 --resume --max-wait-hours 12
```

Started 09:04, finished 10:37 local on 2026-12-13 (about 93 minutes of wall time for the process). Pogo's sweep result was reused from an earlier run (file time 2026-12-12 22:36) because of `--resume`; see [section 14](#14-caveats).

### 2.2 Pipeline

Each agent goes through the same stages:

1. **Probe.** One tiny call to each model to confirm the key, the model name and a reply.
2. **Fixtures.** Six cases per agent (4 defect, 2 clean), generated once by the `meta` model (opus) and stored in `evals/cases/<agent>.json`. Defect cases carry planted flaws with an exact `locator` string and a description. Clean cases contain look-alike patterns that are not defects. All six agents' fixtures are marked `reviewed: false`.
3. **Screen stage.** Every candidate model runs each case once. Scored on **format** (does the answer carry the agent's required headings) and **recall** (does it cite the planted locator). No LLM grader. This is cheap and is used only to choose challengers.
4. **Full stage.** The baseline model plus the two best challengers by screen quality (`--keep 2`) run all 6 cases twice (12 calls per model). Adds the **rubric** score: an LLM grader (opus) judges the answer against a per-case rubric.
5. **Choice.** Applied by `select.ts`.
6. **Tuning (`--optimize`).** For an agent where a faster model missed the accuracy floor by a small margin, a meta model rewrites the system prompt, and the result is tested on a dev split and then a holdout split.

### 2.3 Metrics

| Metric | Definition |
|---|---|
| format | 1 if the answer has the headings the agent's own prompt requires, else 0 |
| recall | share of planted defects whose locator string appears in the answer (defect cases only) |
| rubric | LLM-judged pass/fail against the case's rubric (full stage only) |
| quality | per call, the mean of the components available in that stage; then the mean over calls. A call that errors scores 0 on every component |
| error rate | share of calls that failed at the provider (rate limit, empty output after truncation, and so on) |
| p50 latency | median wall-clock time of one generation call, with 4 concurrent requests, response cache off |
| cost per call | generation tokens only, at the prices in `evals/models.yaml` |

### 2.4 Selection rule (`--prefer speed`, the default)

- Accuracy is a **floor**, not a target. A model is **eligible** when its quality is within `tolerance` (0.05) of the baseline's and its error rate is at most 10%.
- Among eligible models the **lowest p50 latency wins**.
- If nothing eligible beats the baseline, the baseline stays.
- The harness only suggests `modelRoles`; it never writes your config.

### 2.5 Models

| id | provider | $/Mtok in | $/Mtok out | max output tokens | Notes |
|---|---|---|---|---|---|
| opus | Anthropic | 4.00 | 20.00 | 16384 | Baseline for planner, orchestrator, reviewer. Also the grader and meta model. |
| sonnet | Anthropic | 2.00 | 10.00 | 16384 | Baseline for coder |
| haiku | Anthropic | 0.10 | 0.50 | 16384 | Baseline for scout |
| deepseek-v4p1-flash | Fireworks | 0.30 | 1.20 | 16384 | Reasoning model |
| minimax-m3p1-flash | Fireworks | 0.15 | 0.60 | 16384 | Reasoning model |

Left out of this run (in `models.yaml`, available with `--models`): `kimi-k3`, `qwen4-max`, `glm-5p3-flash`. A pre-run probe measured them at about 107 to 184 seconds per call against the opus baseline's 50 to 70, so they could not win a speed ranking. `gpt-oss-120b` was removed because the account gets a 404 for it.

### 2.6 Agents in scope

| Agent | Role | Baseline | Why it is in scope |
|---|---|---|---|
| pogo | reviewer | opus | Reviews a SPEC or TODO; all inputs inline |
| kessler | reviewer | opus | Static security review of inlined files |
| inspector | reviewer | opus | Verifies a builder report against a diff |
| golden-record | coder | sonnet | Documentation from spec plus code |
| sojourner | scout | haiku | Reconnaissance from inlined files |
| ingenuity | scout | haiku | Repository survey from inlined files |

---

## 3. Cost and time

### 3.1 Spend (harness ledger, this process)

| Phase | Tokens | Cost |
|---|---|---|
| Sweep (kessler, inspector, golden-record, sojourner, ingenuity; pogo reused) | 4.86M | $21.62 |
| Tuning (pogo, inspector) | about 2.11M | about $14.09 |
| **Total** | **6.97M** | **$35.71** |

The tuning figure is the difference between the ledger line printed after ingenuity ($21.62) and the final line ($35.71). The ledger starts at $0 for each process, so it excludes the earlier sessions.

The Anthropic Console's monthly total is not reproduced here. It also includes fixture generation, earlier aborted sweeps, the probe calls, and any other use of the same API key, and I cannot split those apart from here.

### 3.1a Follow-up spend (2026-12-18)

Gap-filling after the sweep recorded **$5.82** in the shared `--total-cap` ledger (`.interstage/evals/extra/spend.json`, against a $10 cap):

| Part | Cost |
|---|---|
| glm and qwen probes (3 pairs, Fireworks only) | $0.86 |
| haiku on golden-record and kessler (graded) | $0.92 |
| deepseek on 4 agents (graded, 1 repeat) | $2.31 |
| minimax on 3 agents (graded, 1 repeat) | $1.72 |
| **Recorded total** | **$5.82** |

Not in the ledger: the first glm smoke test ($0.05, run before the ledger existed), and spend from two loops that ran at the same time and were killed (section 11, item 8). A killed process does not write its spend, so I added the one pair I could see finish, haiku on golden-record ($0.42), by hand. Spend from the other killed run is unknown and could be up to roughly a dollar. Treat the real total as about **$5.9 to $6.9**. The Anthropic Console figure is authoritative.

**Estimate against actual.** I estimated $4.10 for the nine graded pairs (worst case $6.31). They cost $4.95, 21% over the estimate and within the worst case. The probes were estimated at $0.79 and cost $0.86.

### 3.2 Where sweep money went (promptfoo's records, priced from `models.yaml`)

Measured at 10:05, when the sweep was complete and tuning had just begun. Excludes the meta model calls.

| Item | Cost |
|---|---|
| Generation, opus | $6.72 |
| Generation, sonnet | $5.20 |
| Generation, haiku, deepseek, minimax | $1.13 |
| Grading (opus) | $8.58 |
| **Total** | **about $21.62** |

- Opus grading was the largest single line item.
- About $4.40 of that grading covered deepseek and minimax answers. Neither model won an agent, so the grading was wasted.
- Opus generation plus opus grading was roughly 70% of the sweep.

### 3.3 Time

| Stage | Wall time |
|---|---|
| Kessler complete | 09:14 (part checkpointed earlier) |
| Inspector complete | 09:27 (13 min) |
| Golden-record complete | 09:41 (14 min) |
| Sojourner complete | 09:50 (9 min) |
| Ingenuity complete | about 10:05 (15 min) |
| Pogo tuning | about 10:05 to 10:22 (17 min) |
| Inspector tuning | 10:22 to 10:37 (15 min) |

Tuning ran faster than my earlier estimate of 25 to 30 minutes per agent.

---

## 4. Results per agent

How to read these tables:

- **Screen** columns use format and recall only, 6 calls per model.
- **Full** columns use format, recall and rubric, 12 calls per model.
- `$/call` counts generation tokens only.
- `p50 s` is median seconds per call.

### 4.1 inspector (reviewer, baseline opus): chose sonnet

Decision: sonnet quality 0.81 vs 0.81, p50 31.5 s vs 56.7 s.

Full stage:

| model | quality | format | recall | rubric | errors | p50 s | $/call | cost vs baseline |
|---|---|---|---|---|---|---|---|---|
| haiku | 0.64 | 1.00 | 0.62 | 0.33 | 0% | 11.6 | $0.0026 | 0.01x |
| **sonnet (chosen)** | 0.81 | 1.00 | 0.75 | 0.68 | 0% | 31.5 | $0.0659 | 0.38x |
| opus (baseline, grader) | 0.81 | 1.00 | 0.92 | 0.65 | 0% | 56.7 | $0.1736 | 1.00x |

Screen stage:

| model | quality | format | recall | errors | p50 s | mean out tokens |
|---|---|---|---|---|---|---|
| opus | 0.94 | 1.00 | 0.83 | 0% | 58.6 | 6284 |
| sonnet | 0.92 | 1.00 | 0.75 | 0% | 32.6 | 4470 |
| haiku | 0.89 | 1.00 | 0.67 | 0% | 12.1 | 3092 |
| deepseek-v4p1-flash | 0.67 | 0.67 | 1.00 | 33% | 39.0 | 10614 |
| minimax-m3p1-flash | 0.67 | 0.67 | 1.00 | 33% | 61.4 | 12661 |

Reading:
- Sonnet ties opus on the aggregate: composite quality (0.81 vs 0.81), rubric (0.68 vs 0.65) and format, at 1.8x the speed. **The aggregate hides a split** (section 5.7). On the defect cases alone, opus scored 0.97 against sonnet's 0.85 (rubric 0.98 vs 0.79). On the clean cases, sonnet scored 0.72 against opus's 0.50 (opus failed the rubric on every clean call). Opus finds more and also raises more false alarms; the two cancel in the average.
- Opus has the higher recall (0.92 vs 0.75). Recall is a string match and weak evidence alone, but the defect-only rubric gap points the same way.
- Sonnet was also the least consistent run here: its two repeats of the same case differed by 0.24 on average, and 3 of 6 case pairs differed by 0.25 or more (section 5.6).
- Haiku fell below the floor: 0.64 against a 0.76 minimum. At 11.6 s it was the fastest, which is why tuning targeted it (section 7).
- Both Fireworks models errored on 2 of 6 screen calls, which is why they were dropped.

### 4.2 kessler (reviewer, baseline opus): chose sonnet

Decision: sonnet quality 0.92 vs 0.80, p50 54.3 s vs 58.7 s.

Full stage:

| model | quality | format | recall | rubric | errors | p50 s | $/call | cost vs baseline |
|---|---|---|---|---|---|---|---|---|
| deepseek-v4p1-flash | 0.56 | 0.67 | 0.92 | 0.40 | 33% | 49.1 | $0.0155 | 0.10x |
| **sonnet (chosen)** | 0.92 | 1.00 | 0.75 | 0.95 | 0% | 54.3 | $0.0884 | 0.55x |
| opus (baseline, grader) | 0.80 | 1.00 | 0.67 | 0.75 | 0% | 58.7 | $0.1604 | 1.00x |

Screen stage:

| model | quality | format | recall | errors | p50 s |
|---|---|---|---|---|---|
| deepseek-v4p1-flash | 0.97 | 1.00 | 0.92 | 0% | 53.1 |
| sonnet | 0.89 | 1.00 | 0.67 | 0% | 53.2 |
| opus | 0.86 | 1.00 | 0.58 | 0% | 71.6 |
| minimax-m3p1-flash | 0.83 | 0.83 | 1.00 | 17% | 70.6 |
| haiku | 0.58 | 0.67 | 0.75 | 0% | 25.6 |

Reading:
- Sonnet beat opus on rubric (0.95 vs 0.75) and quality, and was slightly faster. The speed advantage is only about 8%, which is within what I would call noise.
- Opus was the grader here. Models tend to favor their own output, and the bias worked against sonnet, so the result is not inflated by it.
- Deepseek topped the screen (0.97) and then collapsed in the full stage (0.56, 33% errors). This is one of the largest screen-to-full swings in the run; see section 8.3.
- Haiku failed the screen on format (0.67), so kessler's long structured report is not a good fit for it.

### 4.3 pogo (reviewer, baseline opus): chose sonnet, but treat as "no evidence"

Decision: sonnet quality 0.68 vs 0.66, p50 52.5 s vs 68.4 s.

Full stage:

| model | quality | format | recall | rubric | errors | p50 s | $/call | cost vs baseline |
|---|---|---|---|---|---|---|---|---|
| haiku | 0.57 | 1.00 | 0.83 | 0.00 | 0% | 24.5 | $0.0033 | 0.02x |
| **sonnet (chosen)** | 0.68 | 1.00 | 0.96 | 0.18 | 0% | 52.5 | $0.0795 | 0.47x |
| opus (baseline, grader) | 0.66 | 1.00 | 0.96 | 0.12 | 0% | 68.4 | $0.1695 | 1.00x |

Screen stage:

| model | quality | format | recall | errors | p50 s |
|---|---|---|---|---|---|
| haiku | 1.00 | 1.00 | 1.00 | 0% | 25.5 |
| sonnet | 0.94 | 1.00 | 0.83 | 0% | 59.4 |
| opus | 0.92 | 1.00 | 0.75 | 0% | 72.3 |
| minimax-m3p1-flash | 0.83 | 0.83 | 1.00 | 17% | 85.6 |
| deepseek-v4p1-flash | 0.64 | 0.67 | 0.92 | 33% | 55.5 |

Reading:
- The rubric column is the problem. Opus scored 0.12, sonnet 0.18 and haiku 0.00. A scorer that fails nearly everything cannot rank models. Section 8.1 explains why.
- The composite 0.68 vs 0.66 is noise. The speed gap (52.5 vs 68.4 s) is the only real difference.
- Haiku scored a perfect 1.00 at the screen and 0.57 at the full stage. Its recall is high (0.83), so it does find the planted defects.

### 4.4 golden-record (coder, baseline sonnet): kept sonnet

Decision: no other model was both eligible and faster. Baseline quality 0.82, p50 30.1 s.

Full stage:

| model | quality | format | recall | rubric | errors | p50 s | $/call | cost vs baseline |
|---|---|---|---|---|---|---|---|---|
| **sonnet (baseline, chosen)** | 0.82 | 1.00 | 0.75 | 0.74 | 0% | 30.1 | $0.0513 | 1.00x |
| deepseek-v4p1-flash | 0.80 | 0.92 | 0.96 | 0.66 | 8% | 36.0 | $0.0132 | 0.26x |
| minimax-m3p1-flash | 0.78 | 1.00 | 0.83 | 0.57 | 0% | 55.7 | $0.0074 | 0.14x |

Screen stage:

| model | quality | format | recall | errors | p50 s |
|---|---|---|---|---|---|
| deepseek-v4p1-flash | 0.94 | 1.00 | 0.83 | 0% | 44.1 |
| minimax-m3p1-flash | 0.94 | 1.00 | 0.83 | 0% | 57.8 |
| opus | 0.89 | 1.00 | 0.67 | 0% | 40.4 |
| sonnet | 0.89 | 1.00 | 0.67 | 0% | 29.9 |
| haiku | 0.50 | 0.50 | 0.50 | 0% | 15.8 |

Reading:
- Deepseek was within tolerance of sonnet on quality (0.80 vs 0.82) and about a quarter of the cost, but slower (36 vs 30 s) and with 8% errors. It is the closest any Fireworks model came to a win, and it won no speed ranking.
- Haiku was dropped at the screen: format 0.50 means half its answers lacked the required headings.
- Opus was dropped at the screen because the harness keeps the two highest-scoring challengers, and deepseek and minimax scored 0.94 against opus's 0.89. Opus was not tested at the full stage. It tied sonnet at the screen while being slower, so the loss is small.

### 4.5 sojourner (scout, baseline haiku): kept haiku

Decision: no other model was both eligible and faster. Baseline quality 0.87, p50 15.4 s.

Full stage:

| model | quality | format | recall | rubric | errors | p50 s | $/call | cost vs baseline |
|---|---|---|---|---|---|---|---|---|
| **haiku (baseline, chosen)** | 0.87 | 1.00 | 0.71 | 0.83 | 0% | 15.4 | $0.0023 | 1.00x |
| sonnet | 0.84 | 1.00 | 0.71 | 0.78 | 0% | 23.0 | $0.0434 | 19.24x |
| minimax-m3p1-flash | 0.74 | 1.00 | 0.85 | 0.45 | 0% | 26.3 | $0.0035 | 1.54x |

Screen stage:

| model | quality | format | recall | errors | p50 s |
|---|---|---|---|---|---|
| minimax-m3p1-flash | 0.95 | 1.00 | 0.85 | 0% | 25.0 |
| sonnet | 0.90 | 1.00 | 0.71 | 0% | 22.6 |
| haiku | 0.90 | 1.00 | 0.71 | 0% | 16.9 |
| opus | 0.88 | 1.00 | 0.63 | 0% | 30.2 |
| deepseek-v4p1-flash | 0.73 | 0.83 | 0.69 | 17% | 33.1 |

Reading:
- Clear and consistent. Haiku is the fastest, matches sonnet's quality (0.87 vs 0.84, inside tolerance) and costs 19x less per call.
- Minimax scored best at the screen and 0.74 in the full stage with a rubric of 0.45.

### 4.6 ingenuity (scout, baseline haiku): kept haiku, with a caveat

Decision: no other model was both eligible and faster. Baseline quality 0.55, p50 24.1 s.

Full stage:

| model | quality | format | recall | rubric | errors | p50 s | $/call | cost vs baseline |
|---|---|---|---|---|---|---|---|---|
| **haiku (baseline, chosen)** | 0.55 | 1.00 | 0.29 | 0.29 | 0% | 24.1 | $0.0033 | 1.00x |
| sonnet | 0.60 | 1.00 | 0.04 | 0.62 | 0% | 43.0 | $0.0697 | 21.01x |
| minimax-m3p1-flash | 0.55 | 0.92 | 0.50 | 0.28 | 0% | 56.7 | $0.0070 | 2.11x |

Screen stage:

| model | quality | format | recall | errors | p50 s |
|---|---|---|---|---|---|
| minimax-m3p1-flash | 0.89 | 1.00 | 0.67 | 0% | 61.2 |
| opus | 0.75 | 1.00 | 0.25 | 0% | 54.0 |
| sonnet | 0.75 | 1.00 | 0.25 | 0% | 38.8 |
| haiku | 0.72 | 1.00 | 0.17 | 0% | 24.3 |
| deepseek-v4p1-flash | 0.61 | 0.83 | 0.33 | 17% | 26.1 |

Reading:
- The two quality signals disagree. **Sonnet's rubric is more than twice haiku's (0.62 vs 0.29)**, but its recall is far lower (0.04 vs 0.29). The composite hides this: 0.60 vs 0.55.
- Recall only checks that the planted locator string appears in the answer. Sonnet at 0.04 suggests it describes the finding in its own words without quoting the string. I have not read the answers to confirm that, so treat it as a likely explanation.
- If the rubric is the better signal, sonnet is the more accurate scout here and haiku is the faster one. The harness chose haiku because both were eligible and haiku is faster, which follows your priority order only if speed outranks accuracy. This is a judgment call; see section 6.
- Baseline quality of 0.55 is low in absolute terms. Opus scored only 0.25 recall at the screen, so the fixtures' locators may be too exact for any model to hit reliably.

---

## 5. Cross-model comparison

### 5.1 Averages over the agents each model reached the full stage on

| model | agents reached | mean full-stage quality | mean p50 s | mean $/call |
|---|---|---|---|---|
| haiku | 4 | 0.66 | 18.9 | $0.0029 |
| sonnet | 6 | 0.78 | 39.1 | $0.0664 |
| opus | 3 | 0.76 | 61.3 | $0.1678 |
| deepseek-v4p1-flash | 2 | 0.68 | 42.6 | $0.0143 |
| minimax-m3p1-flash | 3 | 0.69 | 46.2 | $0.0059 |

These averages are over **different sets of agents** per model, because the screen stage dropped models from some agents. Use them only for orientation, not as a ranking. The per-agent tables above are the real evidence.

### 5.2 Sonnet against opus on the three reviewer agents

| agent | quality (sonnet / opus) | rubric (sonnet / opus) | p50 s (sonnet / opus) | speedup | cost/call vs opus |
|---|---|---|---|---|---|
| inspector | 0.81 / 0.81 | 0.68 / 0.65 | 31.5 / 56.7 | 1.8x (44% less time) | 0.38x |
| kessler | 0.92 / 0.80 | 0.95 / 0.75 | 54.3 / 58.7 | 1.08x (8% less time) | 0.55x |
| pogo | 0.68 / 0.66 | 0.18 / 0.12 | 52.5 / 68.4 | 1.3x (23% less time) | 0.47x |

Sonnet was never worse than opus on quality and always faster.

### 5.3 What speed depends on

- **Latency tracks output length** (now measured: the correlation between output tokens and latency is 0.91 to 0.99 within each model with at least 70 calls, and median generation rates are 251 tokens/s for deepseek, 223 haiku, 189 minimax, 140 sonnet, 110 opus; see the reference book, section 7.2). Fireworks models are slow because they write 2.1x to 3.4x haiku's output, not because they generate slowly. Haiku averages about 3,100 output tokens on inspector against opus's 6,300.
- The Fireworks models produced the longest outputs (about 10,000 to 12,700 mean tokens on inspector), because they spend tokens on reasoning that counts against the output cap.

### 5.4 The screen is a poor predictor

Screen quality (format plus recall, 6 calls) and full quality (adds rubric, 12 calls) often disagree sharply:

| agent | model | screen | full |
|---|---|---|---|
| pogo | haiku | 1.00 | 0.57 |
| kessler | deepseek-v4p1-flash | 0.97 | 0.56 |
| ingenuity | minimax-m3p1-flash | 0.89 | 0.55 |
| sojourner | minimax-m3p1-flash | 0.95 | 0.74 |

The screen exists to save money by dropping hopeless candidates. It does that, but it also means a model that would have won the full stage could be dropped on a lucky or unlucky 6 calls. In this run the screen did not appear to drop a winner (the dropped models were mostly slower or much worse), but I cannot rule it out. Haiku on golden-record (screen 0.50, format 0.50) is the dropped model I would least trust, as is opus on golden-record, which was never tested at the full stage.

### 5.5 Cheap for accuracy

The sweep ranked by speed (`--prefer speed`), so cost never decided a choice. This section re-ranks the saved full-stage results by cost, using the harness's own eligibility rule: quality within 0.05 of the baseline's and error rate at most 10%. I computed it from `.interstage/evals/latest/*.json`; the harness's `--prefer cost` mode was not run.

Cost is generation tokens only, at the `models.yaml` prices. Opus grading (about $8.58 in the sweep) is not included.

Every full-stage model, cheapest first:

| Agent (baseline, floor) | Model | Eligible | Quality | Errors | $/call | p50 s | Quality per dollar |
|---|---|---|---|---|---|---|---|
| pogo (opus, 0.61) | haiku | no | 0.57 | 0% | $0.0033 | 24.5 | 174 |
| | sonnet | yes | 0.68 | 0% | $0.0795 | 52.5 | 9 |
| | opus | yes (baseline) | 0.66 | 0% | $0.1695 | 68.4 | 4 |
| kessler (opus, 0.75) | deepseek-v4p1-flash | no | 0.56 | 33% | $0.0155 | 49.1 | 36 |
| | sonnet | yes | 0.92 | 0% | $0.0884 | 54.3 | 10 |
| | opus | yes (baseline) | 0.80 | 0% | $0.1604 | 58.7 | 5 |
| inspector (opus, 0.76) | haiku | no | 0.64 | 0% | $0.0026 | 11.6 | 249 |
| | sonnet | yes | 0.81 | 0% | $0.0659 | 31.5 | 12 |
| | opus | yes (baseline) | 0.81 | 0% | $0.1736 | 56.7 | 5 |
| golden-record (sonnet, 0.77) | minimax-m3p1-flash | **yes** | 0.78 | 0% | **$0.0074** | 55.7 | 106 |
| | deepseek-v4p1-flash | **yes** | 0.80 | 8% | $0.0132 | 36.0 | 61 |
| | sonnet | yes (baseline) | 0.82 | 0% | $0.0513 | 30.1 | 16 |
| sojourner (haiku, 0.82) | haiku | yes (baseline) | 0.87 | 0% | $0.0023 | 15.4 | 386 |
| | minimax-m3p1-flash | no | 0.74 | 0% | $0.0035 | 26.3 | 213 |
| | sonnet | yes | 0.84 | 0% | $0.0434 | 23.0 | 19 |
| ingenuity (haiku, 0.50) | haiku | yes (baseline) | 0.55 | 0% | $0.0033 | 24.1 | 166 |
| | minimax-m3p1-flash | yes | 0.55 | 0% | $0.0070 | 56.7 | 79 |
| | sonnet | yes | 0.60 | 0% | $0.0697 | 43.0 | 9 |

"Quality per dollar" is quality divided by `$/call`. It is a rough index: it rewards cheap models heavily even when their quality is below the floor, so read it together with the Eligible column.

Cheapest eligible model per agent:

| Agent | Cheapest eligible | Cost vs baseline | Quality vs baseline | Speed vs baseline |
|---|---|---|---|---|
| inspector | sonnet | 0.38x | 0.81 vs 0.81 | 1.8x faster |
| kessler | sonnet | 0.55x | 0.92 vs 0.80 | 1.08x faster |
| pogo | sonnet | 0.47x | 0.68 vs 0.66 | 1.3x faster |
| golden-record | minimax-m3p1-flash | 0.14x | 0.78 vs 0.82 | 1.85x slower (55.7 vs 30.1 s) |
| sojourner | haiku (baseline) | 1.0x | 0.87 | n/a |
| ingenuity | haiku (baseline) | 1.0x | 0.55 | n/a |

What this shows:

- **Cheap and accurate happened once: golden-record on minimax.** It costs about 7x less than sonnet, with quality 0.78 against 0.82 and 0% errors. The 0.04 gap is inside the tolerance and, with 12 calls on unreviewed fixtures, is a tie. The cost is speed: 55.7 s against 30.1 s. It loses on your speed priority and wins on price. Deepseek was also eligible at $0.0132, with 8% errors and a p50 of 36 s.
- **Haiku is the cheapest model by a wide margin and misses the floor on the reviewer agents.** In the full stage it costs 51x to 67x less than opus (pogo $0.0033 vs $0.1695; inspector $0.0026 vs $0.1736). On inspector it scored 0.64 against a floor of 0.76. On pogo it scored 0.57 against 0.61, but pogo's scorer does not discriminate (section 8.1), and haiku scored a perfect 1.00 on the pogo screen. On kessler it was dropped at the screen (0.58, with format failures), so it has no full-stage cost and quality pair.
- **Among the Claude models, sonnet is the best accuracy for money on reviewers.** It costs 38% to 55% as much as opus and lost no quality on any of the three.
- **The scouts are already at the cheap end.** On sojourner, haiku costs 19x less than sonnet for equal quality (0.87 vs 0.84). On ingenuity, sonnet costs 21x more for 0.60 against 0.55, where the signals disagree (section 4.6).
- **Deepseek and minimax were mostly not the cost winners.** On kessler, deepseek was cheap (0.10x of opus) but had 33% errors. On the scout agents, minimax cost 1.54x and 2.11x of haiku and was 1.7x and 2.4x slower.

Limits on these numbers:

- **The full stage held three models per agent** (the baseline plus the two best screen scores). A cheap model dropped at the screen never got a full-stage cost and quality pair. "Cheapest eligible" therefore means cheapest among the survivors, not among all five models. Haiku on golden-record, dropped at screen quality 0.50, is the largest hole.
- **That hole is now filled** (section 5.10a). Haiku on golden-record scores 0.67 (floor 0.77) at $0.0023, and on kessler 0.65 (floor 0.75) at $0.0036. Neither is eligible, so the cheapest eligible models above stand.
- **Grading cost is excluded**, and it was a large share of spend (section 3.2).
- **Quality is noisy.** 12 calls per model, unreviewed fixtures, and a pogo scorer that does not discriminate. Gaps under about 0.1 are ties.
- **Prices are hand-entered** in `models.yaml`.

### 5.6 Reliability: errors, tail latency and consistency

Accuracy, speed and cost are the three levers the sweep ranked. A fourth, **reliability**, was measured but used only as a pass/fail gate (error rate at most 10%). It matters when many agents run in a mission, because a model with a good median and a bad tail or a failure rate costs retries and stalls.

| Part of reliability | Measured by the harness? |
|---|---|
| Error rate | Yes, as a gate only |
| Empty or truncated answers | Partly (see the caveat below) |
| Format compliance | Yes, one of the three quality components |
| Tail latency (p90, slowest call) | **No.** Saved results hold p50 only. The numbers below were computed from the stage checkpoints. |
| Run-to-run consistency | **No.** Computed below from the two repeats per case. |
| Availability (rate limits, credit, bad keys) | Observed during the run (section 11), not scored |

All figures are from the full stage: 12 calls per model per agent. With 12 calls, a true p95 is not estimable, so the table gives p90 (interpolated between the second and third slowest calls) and the slowest call. Latency excludes errored calls. **Spread** is the mean absolute difference between a case's two repeat scores (per-call quality, 0 to 1), over the 6 cases. **Big pairs** counts the case pairs, out of 6, whose repeats differed by 0.25 or more.

| Agent | Model | Errors | p50 s | p90 s | Slowest s | Spread | Big pairs |
|---|---|---|---|---|---|---|---|
| golden-record | sonnet | 0/12 | 30.1 | 42.2 | 45.5 | 0.01 | 0/6 |
| | deepseek-v4p1-flash | 1/12 | 36.0 | 46.3 | 53.4 | 0.22 | 2/6 |
| | minimax-m3p1-flash | 0/12 | 55.7 | 61.1 | 64.8 | 0.09 | 1/6 |
| ingenuity | haiku | 0/12 | 24.1 | 32.0 | 40.1 | 0.07 | 1/6 |
| | sonnet | 0/12 | 43.0 | 55.7 | 57.9 | 0.02 | 0/6 |
| | minimax-m3p1-flash | 0/12 | 56.7 | 83.1 | 84.7 | 0.17 | 2/6 |
| inspector | haiku | 0/12 | 11.6 | 25.2 | 28.3 | 0.05 | 0/6 |
| | sonnet | 0/12 | 31.5 | 46.0 | 47.8 | **0.24** | **3/6** |
| | opus | 0/12 | 56.7 | 82.0 | 82.5 | 0.01 | 0/6 |
| kessler | sonnet | 0/12 | 54.3 | 82.3 | 87.0 | 0.01 | 0/6 |
| | opus | 0/12 | 58.7 | **99.4** | **108.4** | 0.12 | 1/6 |
| | deepseek-v4p1-flash | **4/12** | 41.6 | 51.5 | 56.9 | 0.04 | 0/6 |
| pogo | haiku | 0/12 | 24.5 | 28.6 | 34.0 | 0.00 | 0/6 |
| | sonnet | 0/12 | 52.5 | 57.5 | 61.5 | 0.14 | 1/6 |
| | opus | 0/12 | 68.4 | 86.5 | 88.8 | 0.10 | 1/6 |
| sojourner | haiku | 0/12 | 15.4 | 20.3 | 22.9 | 0.09 | 1/6 |
| | sonnet | 0/12 | 23.0 | 34.4 | 44.1 | 0.12 | 1/6 |
| | minimax-m3p1-flash | 0/12 | 26.3 | 33.4 | 34.2 | 0.07 | 0/6 |

Deepseek's kessler p50 here (41.6 s) differs from the 49.1 s in section 4.2 because the earlier figure included its four errored calls.

What this shows:

- **Errors.** The Claude models had **0 errors in 156 full-stage calls** (opus 36, sonnet 72, haiku 48). Deepseek failed 5 of 24 (1 on golden-record, 4 on kessler). All four kessler failures were on the two clean cases, whose four calls all scored 0 [INFERENCE: matched by count, not read call by call].
- **Tail latency.** Opus has the worst tail: kessler p90 99 s and slowest 108 s against a 59 s median, and inspector p90 82 s against 57 s. Sonnet on kessler is also long-tailed (p90 82 s against 54 s) but tight on pogo (57.5 s against 52.5 s). Haiku is the most predictable: its slowest call on any agent was 40 s. Minimax has a long tail on ingenuity (p90 83 s against a 57 s median).
- **Consistency.** Sonnet's repeats are nearly identical on three of six agents (spread 0.01 to 0.02: kessler, golden-record, ingenuity) and moderate on sojourner and pogo (0.12 and 0.14), which is a point in its favor as a reviewer. The exception is **inspector**, where sonnet's two repeats of the same case differed by 0.24 on average and 3 of 6 case pairs by 0.25 or more. Its 0.81 aggregate there could move noticeably on a rerun. Opus on the same agent was steady (spread 0.01). Deepseek on golden-record (0.22) and minimax on ingenuity (0.17) are also unstable.
- **Truncation is under-counted.** One full-stage minimax call (`ingenuity-clean-2`) used all 16,384 output tokens and scored 0 on format, but is not recorded as an error. The reported 0% error rate for minimax on ingenuity therefore understates failures by one call in twelve.
- **Caveat.** Two repeats per case give a rough spread, not a reliable variance estimate.

### 5.7 Accuracy is two things: finding defects and not raising false ones

The quality score blends them. Splitting the same stored calls by case type separates them. **Defect cases** (8 calls per model) test whether the model finds the planted flaws. **Clean cases** (4 calls per model) test whether it leaves sound work alone. A clean-case rubric of 0.00 means every clean call raised something the rubric forbids. A clean case has no recall component, so its quality is the mean of format and rubric, and 0.50 means format 1 and rubric 0.

| Agent | Model | Defect quality | Defect rubric | Defect recall | Clean quality | Clean rubric |
|---|---|---|---|---|---|---|
| golden-record | sonnet | 0.90 | 0.94 | 0.75 | 0.68 | 0.35 |
| | deepseek-v4p1-flash | 0.92 | 0.80 | 0.96 | 0.56 | 0.38 |
| | minimax-m3p1-flash | 0.84 | 0.69 | 0.83 | 0.66 | 0.31 |
| ingenuity | haiku | 0.58 | 0.43 | 0.29 | 0.50 | 0.00 |
| | sonnet | 0.66 | 0.93 | 0.04 | 0.50 | 0.00 |
| | minimax-m3p1-flash | 0.64 | 0.42 | 0.50 | 0.38 | 0.00 |
| inspector | haiku | 0.71 | 0.49 | 0.62 | 0.50 | 0.00 |
| | sonnet | 0.85 | 0.79 | 0.75 | **0.72** | **0.45** |
| | opus | **0.97** | **0.98** | **0.92** | 0.50 | 0.00 |
| kessler | sonnet | 0.91 | 0.98 | 0.75 | **0.94** | **0.89** |
| | opus | 0.89 | 0.99 | 0.67 | 0.62 | 0.25 |
| | deepseek-v4p1-flash | 0.84 | 0.60 | 0.92 | 0.00 | 0.00 |
| pogo | haiku | 0.61 | 0.00 | 0.83 | 0.50 | 0.00 |
| | sonnet | 0.70 | 0.15 | 0.96 | 0.62 | 0.25 |
| | opus | 0.67 | 0.06 | 0.96 | 0.62 | 0.24 |
| sojourner | haiku | 0.84 | 0.81 | 0.71 | **0.94** | **0.88** |
| | sonnet | 0.85 | 0.84 | 0.71 | 0.83 | 0.66 |
| | minimax-m3p1-flash | 0.80 | 0.54 | 0.85 | 0.62 | 0.25 |

What this shows:

- **Inspector: opus is better at finding defects, sonnet at leaving good work alone.** Defect quality is 0.97 for opus against 0.85 for sonnet. Clean quality is 0.50 for opus (rubric 0.00 on all four clean calls) against 0.72 for sonnet. The clean cases are one third of the cases, so the two differences cancel in the 0.81 aggregate. Which model is "better" depends on the cost of a missed defect against a false alarm. For a verification gate, a missed defect ships, so I weight it more. That is a judgment, and it is why section 6 now treats inspector as a closer call.
- **Kessler: sonnet is better on both sides.** Defect quality 0.91 against 0.89 and clean quality 0.94 against 0.62. Opus raised false findings on most clean security reviews (clean rubric 0.25). This supports moving kessler to sonnet.
- **Pogo: no signal.** Defect rubric 0.00 to 0.15 for every model, as section 8.1 explains.
- **Ingenuity: on defect cases, sonnet's rubric is more than double haiku's** (0.93 vs 0.43), which supports the earlier suspicion that the string-match recall metric (0.04 for sonnet) misses correct answers. If you value accuracy for repository surveys, the defect-only rubric points to sonnet.
- **Sojourner: haiku is best on clean cases** (0.94, rubric 0.88), so it does not over-report.
- **Clean cases fail almost everywhere.** See section 8.9.
- **Sample size:** four clean calls per model. Treat all clean-case figures as indicative.

### 5.8 Other variables

| Variable | What the run showed | Status |
|---|---|---|
| Output length | Mean output tokens per call, full stage: haiku 3,200 to 5,800, sonnet 3,600 to 7,800, opus 6,700 to 7,500, deepseek 10,300 to 12,000, minimax 5,100 to 11,600. Output length drives both latency and cost. | Measured, not ranked |
| Prompt sensitivity | On the holdout, opus moved from 0.59 to 0.78 (pogo) and 0.77 to 0.81 (inspector) under a prompt written for haiku. Haiku did not move. A model whose score shifts with prompt wording is costlier to keep working. | One data point per agent (section 7) |
| Grading cost | About 40% of sweep spend ($8.58 of $21.62). A rerun on every new model release inherits that cost. | Measured (section 3.2) |
| Agentic ability | Whether a model can use tools over many turns, which is how ten of sixteen agents work. A single-turn winner may lose here. | **Not measured**; the largest gap (section 12) |
| Availability | Rate limits, credit exhaustion and key problems all interrupted the run. All were transient, and `--resume` recovered. | Observed, not scored |

### 5.9 The priority matrix

`evals matrix` picks the best model for each of the 12 ordered (primary, secondary) pairs of accuracy, speed, cost and reliability, under three provider pools: Claude only, Fireworks only and either. It is offline, built from every stored result (the sweep's screen and full stages plus filled pairs). The rules are in `docs/EVALS.md` and at the top of `.interstage/evals/matrix.md`, which also has the per-agent data tables.

In brief: only models with graded results can win; more than 10% errors disqualifies; accuracy is a floor (within 0.05 of the baseline model, even when its provider is filtered out) unless it is the primary; the secondary lever decides only among models tied with the primary's winner (accuracy within 0.05, speed within 15%, cost within 25%, reliability within 5 points of error rate and 15% of p90).

Winners across the 12 priorities, per agent. A "x12" means every priority gave that model.

| Agent | Claude only | Fireworks only | Either |
|---|---|---|---|
| pogo | sonnet x12 | deepseek † ‡ x3 (accuracy first, **under the floor**: 0.31 against 0.61); none x9 | sonnet x12 |
| kessler | sonnet x12 | none x12 (deepseek 33% errors, minimax 17%) | sonnet x12 |
| inspector | sonnet x12 | deepseek † ‡ x3 (accuracy first, **under the floor**: 0.68 against 0.76); none x9 | sonnet x12 |
| golden-record | sonnet x12 | deepseek x4 (speed first, or accuracy then speed); minimax x8 (cost or reliability first) | sonnet x8; minimax x4 (cost first, or accuracy then cost) |
| sojourner | haiku x12 | minimax ‡ x2 and deepseek † ‡ x1 (accuracy first, **under the floor**); none x9 | haiku x12 |
| ingenuity | sonnet x3 (accuracy first); haiku x9 | deepseek † x8 (accuracy, speed or reliability first); minimax x4 (cost first, or accuracy then cost) | deepseek † x3 (accuracy first); haiku x9 |

What this shows:

- **The 12 priorities collapse.** In the Claude-only pool five of six agents give one answer whatever the priority; only ingenuity splits. In the either pool four of six do; golden-record and ingenuity split. The reasons are structural: haiku, the only cheap Claude model, is now graded on pogo, inspector, kessler and golden-record and misses the accuracy floor on all four (0.57, 0.64, 0.65 and 0.67, which is 0.04 to 0.12 short); opus is slower and 1.8x to 2.6x the cost of sonnet with no gain in aggregate quality; so sonnet wins every priority on those four. The choice of priority matters mainly for **ingenuity** (accuracy first picks sonnet, anything else haiku) and, only if Fireworks is allowed, **golden-record** (cost first picks minimax at 0.14x of sonnet's cost and 85% slower).
- **Fireworks-only mostly has no answer.** Of 72 cells, **39 read "none"** (all of kessler; nine each for pogo, inspector and sojourner), **9 are ‡** (best available but under the floor: deepseek on pogo and inspector, minimax or deepseek on sojourner) and **24 are acceptable**, all on golden-record and ingenuity. On the reviewer agents no graded Fireworks model gets near the baseline: pogo 0.31 and 0.42 against a 0.61 floor, inspector 0.68 and 0.71 against 0.76, kessler 0.56 and 0.70 against 0.75, and minimax and deepseek errored on 17% to 33% of calls on four of those.
- **‡ marks cells that are not recommendations.** There are nine: three each on pogo, inspector and sojourner, all with accuracy as the primary. With accuracy first there is no floor, so the cell is only "best available". For pogo it is deepseek at 0.31 against a 0.61 floor, which is not an acceptable choice. The matrix marks these.
- **Inspector's pick of sonnet is not a clear win over opus.** Aggregate quality is opus 0.8106 and sonnet 0.8056, a tie. Every "accuracy then X" cell shows sonnet because sonnet wins each tie-break (faster, cheaper, and a tighter p90). The matrix uses aggregate quality, so it does not show opus's defect-case lead (0.97 against 0.85, section 5.7). Treat inspector as "sonnet or opus", per section 6.1.
- **Some cells sit on a band edge or on thin data.** In the Claude-only pool, ingenuity's accuracy-first answer is sonnet (0.6037) over haiku (0.5504). The gap is 0.0533 against a 0.05 band, so a slightly wider band would turn those three cells into haiku. In the either pool the same cells pick deepseek †, which scored 0.60 on 6 calls, ties sonnet and wins the tie-break on speed (30.5 s against 43.0 s) and cost. With one repeat, that is not evidence of a better model. Golden-record "accuracy then cost" picks minimax (0.78) over sonnet (0.82) because the 0.04 gap is inside the band. All follow the stated rule and all are within noise.
- **Claude-only coverage is now full except for opus on three agents.** Haiku and sonnet are graded everywhere; opus is screen-only (unrated) on golden-record, sojourner and ingenuity, which cannot change a speed or cost answer.

### 5.10 The gap-fill run

`evals fill` runs only the (agent, model) pairs that have no data yet, from `evals/fill-plan.yaml`. The plan had 13 pairs: 4 ungraded speed probes and 9 graded pairs, which need opus as the grader. **All 13 are now filled.**

| Pairs | Calls | Graded | Result |
|---|---|---|---|
| glm and qwen on inspector and golden-record | 6 each | no | Run first, with a Fireworks key only |
| haiku on golden-record and kessler | 12 each | yes | Run after the limit was raised |
| deepseek on ingenuity, inspector, pogo, sojourner | 6 each | yes | Same |
| minimax on inspector, kessler, pogo | 6 each | yes | Same |

History: the graded pairs were blocked on 2026-12-18 by the Anthropic spend limit. Two attempts stopped at their first probe (the probe of haiku and opus returned the limit error, `|| break` ended the loop, and `evals matrix` then ran on the old data; `spend.json` stayed unchanged, which confirmed nothing had run). After the limit was raised in the Console the plan ran to completion.

The four probes, six cases each, one repeat, no grader:

| Agent | Model | Errors | p50 s | p90 s | Slowest s | $/call | Format and recall | p50 vs sonnet |
|---|---|---|---|---|---|---|---|---|
| inspector | glm-5p3-flash | **50%** | 88.2 | 89.2 | 89.6 | $0.0089 | 0.50 | 2.8x slower (sonnet 31.5 s) |
| inspector | qwen4-max | 0% | 98.8 | 135.1 | 144.6 | $0.0732 | 1.00 | 3.1x slower |
| golden-record | glm-5p3-flash | 0% | 75.2 | 83.8 | 83.9 | $0.0076 | 0.92 | 2.5x slower (sonnet 30.1 s) |
| golden-record | qwen4-max | 0% | 113.8 | 153.7 | 155.9 | $0.0634 | 0.92 | 3.8x slower |

The "format and recall" column is not comparable with the graded quality figures elsewhere in this report: it has no rubric. It is comparable only with screen-stage scores (for example inspector screen: opus 0.94, sonnet 0.92, haiku 0.89).

**Rule applied.** Before the run I set a rule: extend glm or qwen to a graded run only if its p50 is within 1.25x of sonnet's (about 39 s on inspector, 38 s on golden-record) and its screen quality is within 0.05 of sonnet's. **Neither model passes on either agent**, so neither was extended and neither is worth grading for a speed-first decision.

- **qwen4-max** looked accurate at the screen level (1.00 and 0.92) but it is the slowest model measured on any agent so far, with a p90 of 135 to 154 s, and it is **more expensive per call than sonnet** (1.1x on inspector, 1.2x on golden-record). It is neither fast nor cheap.
- **glm-5p3-flash** is cheap (0.13x to 0.15x of sonnet per call) but slow, and on inspector it failed 3 of 6 calls. It is not a reliable option on that agent.

**Estimate against actual.** I estimated $0.79 for the probes; they cost $0.91 including the earlier glm smoke test. Qwen produced more output than I assumed.

### 5.10a The graded pairs

Graded by opus with the sweep's rubric. Haiku had 12 calls (two repeats), deepseek and minimax 6 calls (one repeat), so the Fireworks rows carry †, cannot show run-to-run spread, and have only 2 clean-case calls each.

| Agent | Model | Calls | Quality | Floor | Defect q | Clean q | Errors | p50 s | p90 s | $/call |
|---|---|---|---|---|---|---|---|---|---|---|
| golden-record | haiku | 12 | 0.67 | 0.77 | 0.72 | 0.57 | 0% | 16.6 | 18.6 | $0.0023 |
| kessler | haiku | 12 | 0.65 | 0.75 | 0.72 | 0.50 | 0% | 29.5 | 35.6 | $0.0036 |
| pogo | deepseek | 6 | 0.31 | 0.61 | 0.47 | 0.00 | 0% | 59.9 | 60.7 | $0.0181 |
| pogo | minimax | 6 | 0.42 | 0.61 | 0.53 | 0.21 | 33% | 90.4 | 92.8 | $0.0101 |
| inspector | deepseek | 6 | 0.68 | 0.76 | 0.89 | 0.25 | 0% | 40.9 | 60.8 | $0.0154 |
| inspector | minimax | 6 | 0.71 | 0.76 | 0.90 | 0.33 | 17% | 72.8 | 84.9 | $0.0088 |
| kessler | minimax | 6 | 0.70 | 0.75 | 0.84 | 0.42 | 17% | 78.5 | 97.8 | $0.0092 |
| sojourner | deepseek | 6 | 0.71 | 0.82 | 0.81 | 0.50 | 0% | 23.4 | 57.0 | $0.0108 |
| ingenuity | deepseek | 6 | 0.60 | 0.50 | 0.65 | 0.50 | 0% | 30.5 | 51.1 | $0.0120 |

The expectation I wrote before the run held: the haiku pairs missed the floor, and the Fireworks pairs on the reviewer agents stayed far below it.

- **Haiku misses the floor on golden-record and kessler.** 0.67 against 0.77 and 0.65 against 0.75, each 0.10 short, with 0% errors. Its screen scores were 0.50 and 0.58 with format failures, so the full stage is better than the screen suggested, but not good enough. It is fast and very cheap: on kessler 29.5 s against opus's 58.7 s and sonnet's 54.3 s, and $0.0036 against $0.1604 (45x less than opus). Its run-to-run spread is high (0.24 and 0.21).
- **Deepseek and minimax do not reach the floor on any reviewer agent.** Neither beats the baseline on pogo (0.31 and 0.42 against 0.66), inspector (0.68 and 0.71 against 0.81), or kessler (minimax 0.70 against 0.80). Where they have errors, it is 17% to 33%.
- **A pattern: strong on defect cases, weak on clean cases.** On inspector, deepseek and minimax score 0.89 and 0.90 on defect cases, above sonnet's 0.85 and close to opus's 0.97, but only 0.25 and 0.33 on clean cases against sonnet's 0.72. They find the defects and raise false alarms. This repeats the over-reporting seen for opus (section 5.7), only worse. With 4 defect and 2 clean calls each, treat it as indicative.
- **Deepseek on ingenuity is the one Fireworks result that matches a Claude model.** 0.60 on 6 calls, tied with sonnet (0.60) at 30.5 s against 43.0 s, and 0.0120 per call against sonnet's $0.0697. But haiku, the baseline and the speed-first choice, scores 0.55 at 24.1 s and $0.0033. So deepseek only improves on sonnet, and its p90 (51 s) and slowest call (62 s) are long.
- **Deepseek on sojourner** (0.71 at 23.4 s) is slower and less accurate than haiku (0.87 at 15.4 s), with a p90 of 57 s.

These results leave the earlier recommendations unchanged and make the Fireworks-only column of the matrix mostly empty for a reason (no model clears the floor), not for lack of data.

---

## 6. Role recommendations

The harness's roll-up, with my confidence.

| Role | Current | Suggested | Evidence | My confidence |
|---|---|---|---|---|
| reviewer | opus | **sonnet** (kessler, pogo); inspector is a closer call | kessler (good); inspector (tied overall, but opus finds more defects); pogo (none) | Moderate |
| scout | haiku | haiku | sojourner (good); ingenuity (ambiguous) | Moderate |
| coder | sonnet | sonnet | golden-record only (1 of 6 agents) | Low |
| planner | opus | opus | not measured (fido is agentic) | None |
| orchestrator | opus | opus | not measured (houston and flight are agentic) | None |

Suggested `~/.omp/agent/config.yml` entries from the report (not applied):

```yaml
  coder: anthropic/claude-sonnet-5-5
  reviewer: anthropic/claude-sonnet-5-5
  scout: anthropic/claude-haiku-5-5
```

### 6.1 Reviewer: sonnet

- Which agents use `@reviewer`: `go-no-go`, `inspector`, `kessler`, `pogo`.
- Three are measured. `go-no-go` runs the project's tests and build and **was not measured**. Moving the whole role to sonnet moves it as well.
- Before relying on it, run two or three real missions and read the go-no-go and inspector output.
- **Smaller step:** override only the agents' `model:` front matter instead of the role. A reasonable split is kessler and pogo on sonnet and inspector left on opus, because inspector is the verification gate, a missed defect there ships, and opus found more planted defects (0.97 vs 0.85 on defect cases). The cost of that choice is inspector staying at about 0.17 per call and 57 s.
- I did not change anything.

### 6.2 Scout: haiku, with a judgment call on ingenuity

- Which agents use `@scout`: `hubble`, `ingenuity`, `sojourner`. Hubble needs live web search and was not measured.
- Sojourner clearly favors haiku.
- Ingenuity: if you value accuracy over speed for repository surveys, sonnet's rubric score (0.62 vs 0.29) is a signal worth following, at 1.8x the latency and 21x the cost. I did not recommend it because the recall metric contradicts the rubric and I could not tell which was right without reading the answers.

### 6.3 Coder: no change

Six agents use `@coder`: `booster`, `curiosity`, `golden-record`, `orbiter`, `perseverance`, `tiger-team`. Five need tools, a worktree, or running tests, and were not measured. Golden-record kept sonnet.

### 6.4 The `advisor` role

Your config sets `advisor: fireworks/deepseek-v4.1-flash-1017:max`. The harness does not model the advisor role. The deepseek runs here used default reasoning effort and a 16,384-token cap, not `:max`. So this run says nothing about the advisor, other than that deepseek produced long, slow outputs and hit the cap on 7 calls.

---

## 7. Prompt tuning

### 7.1 Why these two agents

Tuning is attempted for the model that fell short of the baseline's quality by up to 0.25 and beats the sweep's choice on speed (`nearMiss` in `cli.ts`). Haiku qualified on both pogo and inspector. The other agents had no such model.

### 7.2 Method

- The six cases are split 3 dev and 3 holdout.
- A meta model (opus) proposes a revised prompt. The harness rejects any revision that breaks the agent's structural invariants (`agents.ts`), for example a changed section list or order.
- Each round evaluates both the target model (haiku) and the baseline model (opus) on the dev split. A revision is kept only if the target beats the best prompt so far on dev. The loop stops early once the target reaches the baseline's dev quality minus the tolerance.
- The final candidate runs on the holdout split with the original and the tuned prompt. It is accepted only if the target improves on the holdout **and** the baseline model does not regress by more than the tolerance.

### 7.3 Results

| | pogo (haiku) | inspector (haiku) |
|---|---|---|
| Dev quality, original prompt | 0.574 | 0.690 |
| Dev quality, best variant | 0.611 | 0.724 |
| Dev gain | +0.037 | +0.034 |
| Holdout, haiku, original | 0.593 | 0.623 |
| Holdout, haiku, tuned | 0.593 | 0.612 |
| Holdout, opus, original | 0.593 | 0.773 |
| Holdout, opus, tuned prompt | 0.778 | 0.814 |
| Outcome | **rejected** | **rejected** |

Round log:

| Round | pogo | inspector |
|---|---|---|
| 0 | original prompt, dev 0.574 | original prompt, dev 0.690 |
| 1 | no acceptable revision after two attempts: section list or order changed | same |
| 2 | improved on dev (0.611); kept | improved on dev (0.724); kept |
| 3 | no gain over the best so far | no acceptable revision after two attempts: section list or order changed |

Variants are in `.interstage/evals/optimize/<agent>/best.md` and are not applied to any agent file.

### 7.4 What this shows

1. **The dev gains were below the tolerance.** +0.037 and +0.034 are both under 0.05, on 3 dev cases. That is noise-sized, and the holdout confirmed it (haiku did not move).
2. **The holdout is too small to say much.** Opus swung from 0.593 to 0.778 on pogo with only the prompt changed, and the target prompt was written for haiku. Three cases times two repeats cannot separate a real effect from noise of about 0.2.
3. **On pogo, haiku and opus tied at 0.593 on the holdout with the original prompt.** That tells you about the pogo scorer (section 8.1), not about haiku.
4. **The tuner appeared to optimize the metric.** In the inspector variant the meta model added an instruction to "copy each claim verbatim, character for character" from the builder's report. That wording targets the recall metric, which rewards quoting the planted locator string. Reading only the first part of the diff, I saw this one clear instance; I did not review the rest of the variant. If such a variant were applied, it could raise the measured score without making the agent more useful.
5. **Three of the six tuning rounds were wasted** (pogo round 1, inspector rounds 1 and 3): two attempts each, all rejected with "section list or order changed". The meta model did not reliably respect the structural constraint. This is a weakness in the tuning loop, not in the agents.
6. **Cost was about $7 per tuned agent.** Each round evaluates opus as well as haiku, though only haiku's score decides whether a rewrite helps. Running opus only on the first dev pass and the holdout would cut a large share of the cost (my estimate is about a third; I did not measure it). I did not make that change.

Net: the harness did what it was designed to do. It refused to accept a gain that did not hold.

---

## 8. Measurement problems found

These limit what the numbers can support.

### 8.1 Pogo's rubric does not discriminate

Mean rubric scores on pogo were 0.12 (opus), 0.18 (sonnet) and 0.00 (haiku).

I read the grader's stated reasons on three failing opus answers on pogo defect cases. In all three:

- The response found all three planted defects, with location, quoted evidence, verdict and severity. The grader says so.
- It **also raised additional gating findings** on items the fixture declares sound, for example "B3 claims T2 and T6 conflict over malformed rows" and "M2 claims no item makes the route accept `cursor`".
- The rubric includes the clause "must not invent defects in the sound items", so the grader fails the answer.

There are two explanations, and the data cannot separate them:

1. The models over-report, and the rubric correctly penalizes it.
2. The fixture's "sound" items are not actually sound. Opus wrote the fixtures, and a strong model independently raising extra issues on the same items suggests some of them are real.

Either way, pogo's score is mostly a measure of "agrees with the fixture author about what is sound", and every model fails it. **Pogo's "sonnet wins" is a speed result only.** To fix it, read `evals/cases/pogo.json`, correct the "sound" claims, and rerun pogo (about $6).

I did not check whether the other agents' rubrics have the same problem. Kessler's rubric scores (0.75 to 0.95) suggest they do not.

### 8.2 Recall is a string match

`recall` counts a planted defect as found when the answer contains the `locator` text. That has two failure modes:

- It credits an answer that mentions a place without understanding the defect.
- It gives nothing for an answer that describes the defect correctly in other words.

Ingenuity shows the second one most clearly (sonnet recall 0.04 with rubric 0.62). The report already warns that rubric is the stricter signal. Ingenuity and inspector (opus recall 0.92 against sonnet 0.75, with equal rubrics) are the cases where the two signals diverge.

### 8.3 The screen is noisy

See section 5.4. Six calls, no grader, and a metric that may reward verbosity (long answers could cite more locators) [INFERENCE]. Three of the six agents had a model move by 0.34 to 0.43 between screen and full (pogo, kessler, ingenuity); sojourner moved 0.21.

### 8.4 Sample sizes are small

- 6 cases per agent, 4 of which contain defects, and 12 calls per model in the full stage.
- With one repeated sample of 12, a gap of 0.05 or 0.1 is not significant. I would treat anything under about 0.1 as a tie.
- The harness uses 0.05 as its eligibility tolerance. That is a rule of thumb, not a confidence interval.

### 8.5 Fixtures are model-written and unreviewed

All six sets have `reviewed: false`. Opus generated the cases, the locators and the rubrics. A wrong locator or a wrong "sound" claim skews every score for that agent. I only spot-read pogo, ingenuity and inspector fixtures during this work, and I did not verify their planted defects.

### 8.6 Grader bias

Opus is the grader (`grader: opus`) and a candidate for inspector, kessler and pogo. Self-preference would favor opus, and sonnet still matched or beat it. The grader is not a candidate for golden-record, sojourner or ingenuity, so those scores carry no self-grading bias.

### 8.7 Empty answers have two different outcomes

Twelve calls in this run's promptfoo evals produced `No output`:

| model | `No output` calls | of which at the 16,384-token cap |
|---|---|---|
| deepseek-v4p1-flash | 7 | 7 |
| minimax-m3p1-flash | 5 | 2 |

All seven deepseek failures and two minimax failures hit the output cap, so the reasoning consumed the budget and left no visible answer. They are classified as provider errors and counted in the error rate.

The other three minimax failures stopped at 8,061, 11,785 and 12,767 tokens, below the cap. promptfoo classified them as assertion failures, not provider errors. They still scored 0 on format, but **they do not count toward the 10% error-rate filter.** I do not know why those calls returned nothing; it could be a Fireworks-side behavior. This is a gap in the error filter worth fixing if Fireworks models stay in the candidate set.

The earlier statement that every `No output` call at the cap is a provider error is not fully true. In the full stage, one minimax call (`ingenuity-clean-2`, 16,384 tokens, format 0) is recorded with no error, so the reported error rate undercounts empty answers (section 5.6).

### 8.8 Latency is a wall-clock measurement under load

- Four calls ran concurrently, with promptfoo's response cache off.
- Latency includes network and provider queueing and varies by time of day. Only p50 was recorded, not p95.
- Differences of a few seconds, such as kessler's 54.3 vs 58.7 s, are not meaningful.

### 8.9 Clean cases fail almost everywhere

Computed from the stored calls (section 5.7). The clean-case rubric (did the model leave sound work alone) was:

- **0.00 for every model on ingenuity**, including sonnet, and for haiku and opus on inspector.
- **About 0.25 to 0.38** for most models on pogo, golden-record and for minimax on sojourner.
- **0.88 and above** only for sonnet on kessler (0.89) and haiku on sojourner (0.88).

Two explanations, which the data cannot separate:

1. Models routinely raise findings on sound work (over-reporting).
2. Some "clean" fixtures are not clean. Opus wrote them, and ingenuity at 0.00 for all three models, including the strongest, suggests a fixture or rubric problem there. This is the same question as the pogo "sound items" issue in section 8.1.

The quality score weights clean cases at one third (2 of 6 cases), so a bad clean-case fixture moves every aggregate. Review the clean fixtures first, because they carry the most uncertainty. Only four clean calls per model back each figure.

---

## 9. Fireworks models

What the run showed:

- **No Fireworks model won on speed for any agent.** Full-stage p50 was 36 to 49 s for deepseek and 26 to 57 s for minimax. Haiku ran 12 to 25 s and sonnet 23 to 54 s on the same agents. Deepseek was faster than sonnet only on kessler (49.1 vs 54.3 s), where it also had 33% errors and quality 0.56.
- **Accuracy was inconsistent.** Both ranked first or tied first at the screen on several agents and then dropped at the full stage once the rubric was applied.
- **Truncation.** Both models spent heavily on reasoning (mean 10,000 to 12,700 output tokens on inspector versus 3,100 for haiku). Twelve calls ended with no answer (section 8.7). Raising their cap would let more finish, but it would also make them slower. I left the cap at 16,384 so the slowness is visible.
- **Cost.** Against the opus and sonnet baselines, deepseek and minimax cost 0.10x to 0.26x per call (kessler, golden-record). Against the haiku baseline on the scout agents, minimax cost more (1.54x and 2.11x). You said price matters less than speed and accuracy.
- **Closest case.** Deepseek on golden-record: quality 0.80 against sonnet's 0.82, a quarter of the cost, 20% slower, 8% errors.
- **glm-5p3-flash and qwen4-max** (probed later on two agents, without grading): 75 to 114 s per call against sonnet's 30 to 31 s, so 2.5x to 3.8x slower. Glm failed 3 of 6 inspector calls. Qwen cost more per call than sonnet. Neither came near the speed range (section 5.10).
- **Deepseek and minimax on the agents they were missing** (graded later, 6 calls each): below the accuracy floor on every reviewer agent, with 0% to 33% errors, and 23 to 90 s per call. Deepseek matched sonnet only on ingenuity (0.60). Details in section 5.10a.

What the run did **not** test:

- Non-reasoning Fireworks models, which would not have this latency penalty.
- Any reasoning-effort setting (the `config` field in `models.yaml` allows one).
- `kimi-k3`, excluded after a pre-run latency check (107 to 184 s per call). `glm-5p3-flash` and `qwen4-max` were probed on two agents only, with no accuracy grading (section 5.10).
- Streaming time to first token, which can matter more than total time for interactive use.

The conclusion applies to these two models, with these prompts, on this account, at this time.

---

## 10. Harness bugs found and fixed during the work

All fixed before the final run unless noted. Each could have invalidated results.

| Bug | Effect | Fix |
|---|---|---|
| Any promptfoo assertion failure was counted as a provider error | Inflated error rates; models wrongly dropped | Only `failureReason === 2` counts as a provider error |
| Anthropic `max_tokens` was 8,192 | Opus and sonnet reports were cut off and failed format | Raised to 16,384 in `models.yaml` |
| promptfoo templated the fixtures | Kessler's fixtures contain `${{ secrets.X }}`, which raised `Template render error` on `kessler-defect-4` for every model (opus showed 17% errors) | `PROMPTFOO_DISABLE_TEMPLATING=true` in the run environment; verified with haiku |
| fido scored 0 on format for every model | Its output is a full SPEC and TODO (over 16k tokens inlined), and its two modes need different headings | Moved fido to "agentic" in `evals/agents.yaml` and deleted its stored result and checkpoints |
| `gpt-oss-120b` returned 404 | Wasted probe | Removed from `models.yaml` |
| Baseline with a high error rate could be saved as a result | A broken baseline could pass | Baseline error rate above 10% now throws and writes nothing |
| Transient errors lost whole stages | One rate limit or credit exhaustion discarded work | Targeted retries with backoff of 1, 2, 5, 10, 15, then 30 minutes (cap set by `--max-wait-hours`); per-stage checkpoints and `--resume` |

Found while building `fill` and `matrix` (2026-12-18):

| Bug | Effect | Fix |
|---|---|---|
| A spend limit with a reset date weeks away was treated as a short outage | The probe retried with backoff for hours, hiding that the limit would not lift until 2027-01-01 | A reset time beyond the wait budget is not transient: the call fails at once with the date |
| A stage in which every call died of an account problem (bad key, spent limit) was saved as complete | `--resume` would have served the failures back after the cause was fixed | Such a stage is discarded, not kept. Truncation and other model-level failures are still kept as results |
| The probe printed only 160 characters of an error | The reset date was cut off | Now 400 characters |
| `--max-cost` restarts at $0 in every process | A loop over models would have allowed the cap per model, not in total | `fill --total-cap` records spend in `extra/spend.json` and holds across runs |
| An accuracy-first matrix cell could show a model under the accuracy floor, unmarked | It read as a recommendation | Such cells are marked ‡ |

The unit tests grew from 50 to 76 covering these and the new commands.

Open items I know about:

- `evals status` shows the newest unfinished stage directory, which can be an old interrupted one (for example a stale pogo stage shown as running for 631 minutes).
- Grader-failure detection from promptfoo's error text was only tested with simulated failures.
- The retry logic was tested only with simulated failures, not a real provider outage.
- The accept-and-apply path of `optimize --apply` has never run on an accepted variant, because both attempts were rejected.
- `evals/cases/fido.json` is a leftover fixture file (about 47 KB) for an agent that is no longer evaluated.
- The saved per-agent results (`.interstage/evals/latest/*.json`) hold p50 latency only. The p90, slowest-call, spread and clean-versus-defect figures in sections 5.6 and 5.7 were first computed by hand from the stage checkpoints. `evals matrix` now computes them (`.interstage/evals/matrix.md`), but `evals report` still does not include them.
- Empty answers that stop below, or even at, the output cap can be recorded without an error (section 8.7), so the error rate undercounts them.
- `fill` does not stop two copies of itself from running at once. Two loops writing the same pair race on its checkpoint and both spend.
- A `fill` process that is killed does not write its spend to `spend.json`, because the write happens when the run ends. A kill loses the ledger entry for everything that process did. Recording after each pair would bound the loss to one pair.

---

## 11. Operational incidents

1. **Stale shell keys.** Anthropic 401s occurred twice (Fireworks once) because an already-open terminal kept an old exported key after `~/.zshrc` was fixed. A duplicate `ANTHROPIC_API_KEY` export in `~/.zshrc` also caused one 401 until it was removed. Fix: `exec zsh`, then redefine the `evals` alias.
2. **Credit exhaustion.** The API balance ran out partway through. The harness classified it as transient and waited. After a top-up, the same command with `--resume` continued.
3. **Claude Pro vs Console balance.** Funds were added to the claude.ai chat subscription, which does not fund the API. The Console balance is separate and was topped up afterwards.
4. **Spend visibility.** The `--max-cost` ledger resets for every process, so it does not cap total account spend across runs. A monthly limit in the Console is the only backstop that applies to everything on the key.
5. **Anthropic spend limit.** On 2026-12-18 at about 18:45 local, during the first smoke test of `fill`, every Claude call was rejected: "You have reached your specified API usage limits. You will regain access on 2027-01-01 at 00:00 UTC." This is a Console monthly limit, not a bug. It was still in force at 18:54 and 18:57, when two attempts to run the plan stopped at the probe, which blocked haiku and the opus grader and therefore nine of the thirteen planned pairs. Only the Fireworks probes could run. The sweep itself (2026-12-12 and 13) was not affected, so the limit was reached some time between the end of the sweep and 18:45 on 12-18. `fill --total-cap` now holds one cap across a loop of runs, which `--max-cost` could not.
6. **A loop that reported "finished" had run nothing.** The output showed the probe failing, `|| break` ending the loop, and `evals matrix` running on old data. The check that settled it was `.interstage/evals/extra/spend.json` (`{"usd":0}`) and the absence of any new file under `extra/`.
7. **The limit was raised and the plan ran.** On 2026-12-18 the Console monthly spend limit was raised, and the remaining nine graded pairs ran (section 5.10a).
8. **Two loops ran at once.** The user's loop was already running in a terminal (started 19:13) when I checked the disk, saw nothing complete, and started a second copy (19:21). Both worked on `golden-record/haiku`. I killed mine and the user killed theirs, and I killed an orphaned promptfoo process my kill left behind. Consequences: one duplicated pair of spend (about $0.42 to $1 across both), `spend.json` undercounting because killed processes do not record, and no corrupted result (the pair that finished was complete and the unfinished one was rerun from scratch). The mistake was mine: I should have looked for a running process before starting one.
9. **Spend limit versus credit.** The error text "You have reached your specified API usage limits" means a limit set on the organization, not an empty balance. Prepaid credit and the monthly spend limit are separate settings, so adding credit does not clear it. A low balance gives a different error ("credit balance is too low"), and a workspace limit says "workspace API usage limits". The limit is changed at `platform.claude.com/settings/spend-limits` ("Monthly spend limit", which cannot exceed the tier's cap). Source: Billfuse's guide, which states it was checked against Anthropic's documentation on 2026-11-12; I could not view the Console.
10. **Running the grader on the chat plan was considered and rejected.** Anthropic's help center says `claude -p` and the Agent SDK, when signed in with a Claude plan, draw from the plan's subscription limits, and that monthly API credits come with Max, Ultra and Team plans only. It is therefore possible in principle. I advised against it here: (a) candidate runs must hit the API directly, because the CLI adds startup and agent overhead to the latency being measured; (b) a grader run through Claude Code has a different system prompt and sampling, so its scores would not compare with the six agents already graded by opus through the API, and moving only the grader would still leave the haiku runs needing the API; (c) it would draw on the chat allowance used for other work; (d) it needs a custom promptfoo provider, for a saving of about $3.50 (my estimate). The remaining job was about $4 to $6, so raising the limit was the cheaper fix. Source: Claude Help Center, "Use the Claude Agent SDK with your Claude plan" (updated 2026-10-30). I did not read Anthropic's Terms of Service. A third-party guide (shuriken.sh) says Anthropic's Claude Code legal page bars third-party apps from offering Claude.ai login or routing requests through plan credentials; I did not verify that page.

---

## 12. Agents not covered

These need tools, a worktree, the network, or file output, so a single-turn proxy would measure something different from what the agent does.

| Agent | Role | Why not covered |
|---|---|---|
| fido | planner | Output is a full SPEC and TODO written to files; two modes need different headings |
| hubble | scout | Needs live web search and cited sources |
| curiosity | coder | Edits code in an isolated checkout and commits |
| perseverance | coder | Long-running migration in a worktree |
| orbiter | coder | Writes and runs integration and e2e tests |
| tiger-team | coder | Reproduces failures and fixes code |
| booster | coder | Edits pipelines and release configuration |
| go-no-go | reviewer | Runs the project's tests and build |
| houston | orchestrator | Spawns agents, uses the mission tool |
| flight | orchestrator | Spawns agents, uses the mission tool |

Ten of sixteen agents are uncovered, including every planner and orchestrator agent. Measuring them would need a real mission harness, or recorded mission transcripts replayed against candidate models. Neither exists yet.

---

## 13. What I would do next

In order of value for cost.

1. **Try sonnet for kessler and pogo on real work.** Read the output on two or three missions. This is the change the evidence supports best, and it costs nothing to revert. Treat inspector separately (item 11), and read the go-no-go output if you move the whole `reviewer` role, since go-no-go was not measured.
2. **Set a monthly spend limit in the Console.** Section 11, item 4.
3. **Fix pogo's fixtures and rubric** (section 8.1), then rerun pogo only. About $6.
4. **Read the ingenuity answers.** Open the stored answers, check whether sonnet's low recall is paraphrase, and decide between haiku and sonnet for that agent. Cheaper than any rerun.
5. **Review the fixtures** for the agents you care about, and set `"reviewed": true` once you have. The report warns until then.
6. **Cut grading cost.** Set `grader: sonnet` in `evals/models.yaml` to roughly halve grading cost. The trade-off is a different grader from the one pogo was scored with, so its numbers would not be comparable.
7. **Run `--keep 1`** to send fewer challengers to the opus-graded stage. In this run about $4.40 of opus grading went to deepseek and minimax answers that never won; `--keep 1` would have cut part of that. To confirm the one cheap result (section 5.5), run `evals sweep --agents golden-record --models sonnet,minimax-m3p1-flash,deepseek-v4p1-flash --repeat 3 --prefer cost --max-cost 5`.
8. **Fix the empty-output classification** (section 8.7) if Fireworks models stay in the candidate set.
9. **Tune only where a real gain is plausible.** Both attempts were rejected. A larger holdout (more than 3 cases) is needed before tuning results mean much, and the tuner should not be allowed to optimize the recall string match.
10. **Consider a replay harness for the agentic agents** if you want evidence on planner and orchestrator roles, where the most expensive model (opus) is still in use.
11. **Decide the inspector question** (sections 5.7 and 6.1). Either leave inspector on opus, or keep sonnet and accept 0.12 less on defect cases for fewer false alarms. A mission with a known missed defect would settle it better than another sweep.
12. **Add reliability and precision columns to `evals report`:** error rate, p90 latency and slowest call, run-to-run spread, and defect-case versus clean-case quality. All come from data the harness already collects, apart from p90, which needs the stats to be saved.
13. **Review the clean fixtures first** (section 8.9). They carry the most uncertainty, and ingenuity's 0.00 across models looks like a fixture or rubric fault.
14. **Done (2026-12-18):** the Anthropic spend limit was raised and the graded fills ran. Result in section 5.10a: no Fireworks model clears the accuracy floor on a reviewer agent, and haiku misses it on golden-record and kessler.
15. **Do not spend on glm, qwen or kimi** for a speed-first decision. The probes put glm and qwen at 2.5x to 3.8x sonnet's latency, and kimi measured 107 to 184 s per call before the sweep.
16. **Add a defect-only accuracy option to `evals matrix`** so a priority of "find defects" can be ranked separately from "no false alarms" (section 5.7). Today accuracy is the aggregate, which hides the inspector split.
17. **Make `fill` safe to interrupt and to run twice:** record spend after each pair, and take a lock so two processes cannot work on the same state. Both problems happened (section 11, item 8).
18. **Consider tuning the prompt for haiku on kessler and golden-record.** Both are now graded near-misses that are about twice as fast as the baseline (kessler 0.65 against a floor of 0.75, golden-record 0.67 against 0.77). The two earlier tuning attempts (pogo, inspector) were rejected and cost about $7 each, so only do it if a fast, cheap kessler or golden-record agent is worth that. `optimize` reads sweep results, not filled pairs, so it needs a small change to target them.

---

## 14. Caveats

- **Pogo's result is from an earlier run.** Its file time is 2026-12-12 22:36, before the `PROMPTFOO_DISABLE_TEMPLATING` change (2026-12-13 08:16). It showed 0% errors on all three models, so I saw no template failures, but it was not rerun under the final settings. The Anthropic token cap had already been raised by then (`models.yaml` was last changed 22:19).
- **Fixtures are model-written and unreviewed.**
- **Skills injection.** The harness appends skills to the agent body in declaration order. How OMP injects them in production is unknown to me, so a real run may differ.
- **Single-turn proxy.** The agents normally read the repository with tools. Treat any win as a shortlist, then confirm on real missions.
- **Small samples.** 6 cases and 12 calls per model. Treat gaps under about 0.1 as ties.
- **Time-dependent latency.** Provider load changes through the day. A rerun can move p50 by several seconds.
- **Prices** come from `models.yaml`, entered by hand. Verify them against your plan before using the cost columns.
- **Opus quality in the full stage was measured on 3 of 6 agents** (inspector, kessler, pogo) as baseline. On golden-record and the scouts it was either not a baseline or dropped at the screen.
- I did not read most of the answers. Everything here comes from scores and from the three grader reasons I read.
- The reliability and precision figures (sections 5.6 and 5.7) rest on 12 calls per model per agent: 8 defect calls, 4 clean calls and 2 repeats per case. Tails (p90) sit between the second and third slowest call. Spread is a rough indicator.
- **The matrix inherits every gap above.** The tie bands (15%, 25%, 0.05, and 5 points with 15%) are my choices and not measured, and a cell on a band edge can flip with a small change. Deepseek and minimax on the filled pairs have 6 calls and one repeat (marked †), so they have no spread and only 2 clean-case calls. A Fireworks-only cell that reads "none" now means no model cleared the floor or the error limit, not missing data.
- **Probe quality is not accuracy.** The glm and qwen scores in section 5.10 cover format and recall only. Qwen's 1.00 on inspector is not comparable with the graded figures in section 4.

---

## 15. Appendix: reproduce, files, configuration

### 15.1 Commands

```bash
alias evals='bun run tools/evals/src/cli.ts'

evals check                       # validate the config, no API calls
evals estimate                    # upper-bound cost of a run
evals status --repeat 2           # progress of a running sweep (read-only)
evals report                      # rebuild .interstage/evals/report.md from saved results
evals fill --dry-run              # what evals/fill-plan.yaml would run, no model calls
evals fill --models glm-5p3-flash,qwen4-max --total-cap 10   # a slice of the plan under a shared cap
evals matrix                      # offline: winner per priority and provider pool, written to matrix.md
evals matrix --primary speed --secondary accuracy --model-api claude

# The run behind this document
evals auto --optimize --max-cost 60 \
  --models opus,sonnet,haiku,deepseek-v4p1-flash,minimax-m3p1-flash \
  --keep 2 --repeat 2 --resume --max-wait-hours 12

# Cheaper variants
evals sweep --agents inspector --models opus,sonnet,haiku --keep 1 --repeat 2 --max-cost 8
evals optimize --agent inspector --model haiku --rounds 1 --max-cost 8
```

Every paid command probes models first and requires `--max-tokens` or `--max-cost`. `--prefer speed|accuracy|cost` changes the ranking. Nothing writes to `~/.omp/agent/config.yml`, and `optimize --apply` is the only path that edits an agent file.

### 15.2 Files

| Path | Contents |
|---|---|
| `evals/models.yaml` | Models, prices, grader, meta model, tolerance, role baselines |
| `evals/agents.yaml` | Which agents are single-turn or agentic, and what a fixture looks like |
| `evals/cases/<agent>.json` | Fixtures, 6 per agent, `reviewed: false` |
| `tools/evals/src/` | The harness (about 1,870 lines of source plus about 460 lines of tests; 50 unit tests pass) |
| `docs/EVALS.md` | How to use the harness |
| `.interstage/evals/latest/<agent>.json` | The saved result per agent (screen and full stats, choice, reason) |
| `.interstage/evals/checkpoints/<agent>/{screen,full}.json` | Stage checkpoints used by `--resume` |
| `.interstage/evals/runs/<timestamp>/` | Raw promptfoo output per stage |
| `.interstage/evals/optimize/<agent>/` | Tuning rounds, `best.md`, `result.json` |
| `.interstage/evals/report.md` | The auto-generated summary of the final run |
| `evals/fill-plan.yaml` | The (agent, model) pairs the gap-filling run covers, with repeats and whether each is graded |
| `.interstage/evals/extra/<agent>/<model>.json` | Rows from `fill`, kept apart from the sweep's checkpoints |
| `.interstage/evals/extra/spend.json` | Cumulative dollars spent by `fill --total-cap` runs |
| `.interstage/evals/matrix.md` | The priority matrix and the per-agent data tables (accuracy split, errors, p50, p90, slowest, spread, cost) |
| `~/.promptfoo/promptfoo.db` | promptfoo's database: every call, response, grader reason and latency |

### 15.3 Configuration used

- `grader: opus`, `meta: opus`, `tolerance: 0.05`.
- Baselines: orchestrator, planner and reviewer opus; coder sonnet; scout haiku.
- promptfoo 0.127.0 via `bunx`, response cache off, templating off.
- `--keep 2`, `--repeat 2`. Screen: 6 cases, 1 repeat, no grader. Full: 6 cases, 2 repeats, rubric graded by opus.
- Maximum error rate 10% for eligibility. Screen drops models whose error rate exceeds 34%.

### 15.4 Uncommitted state

At the time of writing, nothing from this work is committed. The tree has new `tools/evals/`, `evals/`, `docs/EVALS.md`, `docs/EVALS-INTRO.md`, `docs/EVALS-FINDINGS.md`, `docs/evals-book/` and `docs/evals-data/`, plus edits to `CHANGELOG.md`, `README.md` and `bun.lock`.
