# Appendix B. Glossary and FAQ

## B.1 Glossary

| Term | Meaning |
|---|---|
| **Agent** | One of Interstage's sixteen markdown-defined assistants (pogo, kessler, ...). |
| **Role** | The model alias an agent asks for (`@reviewer`, `@coder`, `@scout`, `@planner`, `@orchestrator`), resolved to a model by `modelRoles` in the OMP config. |
| **Baseline** | The model a role resolves to today. Every result is relative to it. |
| **Candidate** | A model being tested against the baseline. |
| **Single-turn / agentic** | An agent whose output is a report producible from one message (evaluated) versus one that needs tools, a worktree or the network (not evaluated). |
| **Fixture / case** | One test input plus ground truth: `input`, `must` (planted defects with `locator`s), `rubric`, `kind` (defect or clean), `split` (dev or holdout). |
| **Locator** | A short exact string that appears in a case's input at a planted defect; the recall metric checks that the answer contains it. |
| **Planted defect / clean case** | A flaw deliberately put into an input, versus an input with no gating flaw (and with patterns that merely look suspicious). |
| **Format** | Score 1 if the answer has every heading the agent's `## Output` section names, else 0. |
| **Recall** | Share of a case's locators found (case-insensitive substring) in the answer. Defect cases only. |
| **Rubric** | A 0 to 1 score from an LLM grader against the case's rubric text. Full stage and graded fill only. |
| **Quality** | Mean of the components a call carries; averaged over calls. Not comparable across stages. |
| **Floor** | The baseline's quality minus `tolerance` (0.05). A model below it is not eligible when accuracy is not the primary. |
| **Tolerance** | 0.05, the accuracy margin counted as "as good as the baseline". A rule of thumb, not a confidence interval. |
| **Eligible** | Quality at or above the floor and error rate at most 10%. |
| **Screen** | First stage: every model, every case, once, no grader. Format and recall only. |
| **Full** | Second stage: survivors, two repeats, opus rubric. |
| **Keep** | Number of non-baseline models that advance to the full stage (the sweep used 2). |
| **Survivor** | A model that advances to the full stage: the baseline plus the best `keep` by screen quality. |
| **Repeat** | Number of generations per case in the full stage (2). |
| **Grader** | The model that scores the rubric (opus). **Meta model:** the model that wrote fixtures and proposed prompt revisions (opus). |
| **Provider error** | A failed provider call (promptfoo `failureReason` 2). Truncation ("No output") and assertion failures are different. |
| **Transient** | An error that clears by itself (rate limit, overload, exhausted credit with a near reset); retried after a pause. |
| **Checkpoint** | Stage rows saved after every run, keyed by a hash of everything that determines them. |
| **Ledger** | Per-process token and dollar accounting that enforces `--max-cost` or `--max-tokens`. `--total-cap` adds a persistent file for `fill`. |
| **Fill / pair** | The gap-filling run; a pair is one (agent, model) combination to run. |
| **Probe** | An ungraded fill pair (6 cases, 1 repeat): latency, errors, cost, format and recall only. Also the one-token call that checks a key and a model. |
| **Lever** | One of accuracy, speed, cost, reliability. |
| **Primary / secondary** | The lever that picks the winner, and the lever that breaks near-ties among models tied with it. |
| **Pool** | The providers allowed to compete in a matrix cell: `claude`, `fireworks` or `any`. |
| **Band** | How close a model must be to the best on the primary lever to count as tied (accuracy 0.05, speed 15%, cost 25%, reliability 5 points of error rate and 15% of p90). |
| **†, ‡** | † fewer than 12 calls behind a figure; ‡ a matrix winner below the accuracy floor ("best available"). |
| **p50, p90, slowest** | Median, 90th percentile and maximum latency over non-errored calls. |
| **Spread** | Mean over cases of the best repeat minus the worst repeat in per-call quality. |
| **Defect quality / clean quality** | Quality over calls on defect cases and clean cases separately. |
| **Dev / holdout** | The two halves of the fixtures used by the prompt tuner: tuned on dev, confirmed on holdout. |
| **Near-miss** | A faster model that falls short of the baseline by at most 0.25; the tuner's target. |
| **Operating rules** | The last section of every agent file; the tuner must keep it byte for byte. |
| **Snapshot** | The folder `evals export` writes: CSVs, the archive of answers, copies of state and config, a manifest. |
| **Canonical rows** | The rows in `checkpoints/` and `extra/`, from which all statistics are computed. The answer archive also holds superseded runs. |
| **Incident / bug / measurement problem** | I-, B-, M- identifiers in chapter 8. |

## B.2 FAQ

**Which model should each agent use?** Chapter 9. Short version: sonnet for kessler (good evidence) and pogo (speed evidence only); inspector is your call between opus and sonnet; haiku for the scouts; no change for the coder role; no evidence for planners and orchestrators.

**Why didn't Fireworks win?** No Fireworks model cleared the accuracy floor on a reviewer agent, and where one was acceptable (golden-record, ingenuity) it was slower than the Claude choice. They are not slow per token (deepseek 251 tokens/s against haiku's 223); they write two to three times as many tokens, mostly hidden reasoning. A lower reasoning effort was never tried (chapter 7, section 7.2; chapter 9, Q1).

**Why is the matrix almost the same for every priority?** Because with an accuracy floor, only one Claude model clears it on most agents (sonnet on the reviewers and the coder, haiku on the scouts) and it is also the fastest, cheapest and most reliable of those that clear it, or close to it. See section 7.8.

**Can I trust the numbers?** For direction, yes; for fine differences, no. Six model-written, never-reviewed cases per agent and 12 calls per model support a statement like "haiku is clearly worse than sonnet on kessler" but not "sonnet is better than opus on pogo". Chapter 8 lists what limits them.

**What did it cost?** About $41.5 in the harness ledgers plus unrecorded items; the Console is the authority. Chapter 7, section 7.1.

**Why was opus the grader?** Consistency with every existing score and strength. It is also a candidate on three agents. Changing it needs regrading (chapter 8, I-9).

**Why only six agents?** The other ten need tools, files or the network. A single-turn proxy for them scored every model zero in the one case tried (fido).

**Why did the report change dates?** The sweep ran 12-12 and 12-13; the report and the second round of tools were written on 12-18. The first report mis-dated the spend-limit incident as 12-13; it was 12-18 (B-14).

**Where is the raw data?** `docs/evals-data/2026-12-18/`: `rows.csv`, `profiles.csv`, `responses.jsonl.gz` (946 answers with grader reasons), copies of state and config, and a checksum manifest. Chapter 5.

**How do I rerun it?** Chapter 10.

**Why was nothing applied to the agents?** The harness only suggests changes. The one write path (`optimize --apply`) was never used because no tuned prompt was accepted.

**What is `†` / `‡`?** † fewer than 12 calls behind a figure; ‡ a matrix winner below the accuracy floor, i.e. "best available", not a recommendation.

**What is the single most valuable next step?** Human review of the fixtures, clean cases first (chapter 9, step 1).
