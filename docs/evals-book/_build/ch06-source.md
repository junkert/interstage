# 6. Results by agent

Each section has the same shape: what the agent does, what its fixtures test, the stored results (screen, full, and the filled pairs), the per-case view, a reading of the data, and the decision with my confidence.

**How to read the tables.**

- *Screen* rows: 6 cases, 1 repeat, no grader. Quality is format plus recall only.
- *Full* rows: 6 cases, 2 repeats (12 calls), opus rubric. Quality is format, recall and rubric.
- *Stored results* is the matrix view that merges all data for the agent. `data` says where a model's numbers come from: `full` (the sweep), `fill` (the gap-fill run, with 12 calls for haiku and 6 for the Fireworks pairs) or `screen` (screen only; **unrated**: it cannot win in the matrix). `unrated` fill rows are the ungraded speed probes (glm, qwen).
- `defect q` and `clean q` are quality over the calls on defect cases and clean cases. A clean-case quality of 0.50 means format 1 and rubric 0.
- `spread` is the mean best-minus-worst repeat on a case; `-` means a single repeat.
- The per-case tables show mean quality per model per case with the number of calls in parentheses (`e` marks a case with an errored call). Ungraded probes are excluded: their quality has no rubric.
- The "choice" is the sweep's speed-first selection (`--prefer speed`, the default). The matrix winners are the 12 priorities under three provider pools; `†` means fewer than 12 calls behind the pick, `‡` means a winner under the accuracy floor.

---

## 6.1 pogo (reviewer)

**What it does.** The devil's advocate: reviews specs, TODOs, prompts and stated assumptions and returns a verdict with severity-ranked findings, each with location, claim, counterexample and evidence. It does not edit or run anything. Model role `@reviewer` (baseline opus). It autoloads one skill (`is-adversarial-review`). System prompt about 1,564 tokens. Required headings: `## Result`, `## Evidence`, `## Open questions`.

**The fixtures.** Fixture brief (from `evals/agents.yaml`):

<!--include:brief-pogo.md-->

<!--include:fx-pogo.md-->

**Results.**

<!--include:sf-pogo.md-->

**Stored results and matrix.**

<!--include:mx-pogo.md-->

**Per case** (graded calls only):

<!--include:pc-pogo.md-->

**Reading the results.**

- **Pogo's rubric cannot rank models.** Rubric means: opus 0.12, sonnet 0.18, haiku 0.00. The grader's stated reasons for failing three opus answers were all the same: the answer found all three planted defects with location, quoted evidence, verdict and severity, and then also raised extra gating findings (for example a blocker claiming T2 and T6 conflict over malformed rows, a major claiming no item makes the route accept `cursor`) on items the fixture declares sound. The rubric says to fail any answer that raises gating findings the requirement says do not exist. Two explanations fit and the data cannot separate them: the models over-report, or the fixture's "sound" items are not sound (opus wrote the fixture, and a strong model independently raising extra issues on the same items points that way). Either way pogo's score mostly measures agreement with the fixture author.
- **Recall is high and equal** for opus and sonnet (0.96) and a little lower for haiku (0.83), so all three do find the planted defects.
- **The screen misled badly.** Haiku scored a perfect 1.00 at the screen and 0.57 at the full stage; the drop is entirely the rubric (0.00).
- **Clean cases:** all three Claude models score 0.50 on `pogo-clean-2` (rubric 0), and on `pogo-clean-1` opus and sonnet reach 0.74 and 0.75 against haiku's 0.50.
- **Speed is the only real difference:** sonnet 52.5 s against opus 68.4 s (23% faster) at 0.47x the cost; haiku 24.5 s at 0.02x.
- **Fireworks:** deepseek 0.31 and minimax 0.42 on 6 calls each (minimax errored on 2 of 6). Neither is close. Deepseek's clean-case quality is 0.00.
- **Tuning for haiku was rejected** (section 7.7). On the holdout haiku and opus tied at 0.593 with the original prompt, which again says the scorer does not discriminate.
- **This result predates the templating fix** (saved 12-12 22:36). It showed 0% errors for all three models, so no template failures were seen, but it was not rerun under the final settings.

**Decision.** The sweep chose **sonnet**, on speed alone. Confidence: **weak**. Read it as "no evidence either way on accuracy, sonnet is faster and cheaper". Fix the fixtures and rubric, then rerun pogo (about $6), before relying on it.

---

## 6.2 kessler (reviewer)

**What it does.** Static security review of code, configuration, dependency manifests and lockfiles, CI workflows, Dockerfiles and infrastructure as code. Never contacts a running target and writes no exploits. Role `@reviewer` (baseline opus). One skill (`is-security-review`). About 1,946 tokens. Required headings as pogo.

**The fixtures.** Brief:

<!--include:brief-kessler.md-->

`kessler-defect-4` contains `${{ secrets.X }}` (a CI workflow), which is what triggered the templating bug (chapter 8, B-3).

<!--include:fx-kessler.md-->

**Results.**

<!--include:sf-kessler.md-->

**Stored results and matrix.**

<!--include:mx-kessler.md-->

**Per case:**

<!--include:pc-kessler.md-->

**Reading the results.**

- **Sonnet beat opus on every measure** that matters here: quality 0.92 against 0.80, rubric 0.95 against 0.75, recall 0.75 against 0.67. Opus was the grader, so self-preference worked against sonnet, not for it.
- **The gap is in the clean cases.** Sonnet scores 0.94 and 0.95 on the two clean cases (it leaves sound code alone); opus scores 0.75 and 0.50. On defect cases they are close: 0.91 against 0.89. This is the clearest "sonnet raises fewer false alarms" result in the data.
- **Tail latency:** opus p90 99.4 s and slowest 108.4 s against a 58.7 s median; sonnet p90 82.3 s against 54.3 s.
- **Sonnet was far more consistent between repeats** (spread 0.01 against opus's 0.12).
- **Deepseek's screen score (0.97) was the highest of any model, and its full-stage score (0.56) was the lowest.** Four of its twelve full-stage calls errored, two on each of the two clean cases (the per-case table above shows `2e` on both; every one of those four calls scored 0). The errors are "No output", the signature of reasoning that used the whole 16,384-token cap. That the cause is "nothing to find, so it kept reasoning" is my [INFERENCE].
- **Haiku fell at the screen** on format (0.67; 0.58 quality) and, graded later, scored 0.65 (12 calls, 0% errors) at 29.5 s and $0.0036, about 45x cheaper than opus and nearly twice as fast, but 0.10 under the floor (0.75).
- **Minimax** (6 calls, graded later): 0.70, 17% errors, 78.5 s. Under the floor and slower than any Claude model.
- `kessler-defect-2` is the hardest case for everyone (opus 0.72, sonnet 0.77, haiku 0.50).

**Decision.** **Sonnet.** Confidence: **good**. It is the best-supported move in the dataset. Remaining risk: a single-turn proxy for an agent that normally reads files.

---

## 6.3 inspector (reviewer)

**What it does.** Independent verifier for code quality, spec compliance and edge cases, and test-gap analyst. It re-runs the builder's claims in a verification worktree and returns a verdict with evidenced findings. Role `@reviewer` (baseline opus). Three skills (`is-verify-claims`, `is-test-gap-analysis`, `is-testing-expected-results`), so the largest prompt: about 4,958 tokens. In real use it runs commands and checks diffs; in the proxy the diff and builder report are inlined.

**The fixtures.** Brief:

<!--include:brief-inspector.md-->

<!--include:fx-inspector.md-->

**Results.**

<!--include:sf-inspector.md-->

**Stored results and matrix.**

<!--include:mx-inspector.md-->

**Per case:**

<!--include:pc-inspector.md-->

**Reading the results.**

- **Sonnet and opus tie on the aggregate** (0.8056 against 0.8106) at the same rubric (0.68 against 0.65), with sonnet 1.8x faster (31.5 s against 56.7 s) and 0.38x the cost. The tie hides a split.
- **Opus finds more; sonnet raises fewer false alarms.** On the four defect cases opus scores 0.97 and sonnet 0.85; on the two clean cases sonnet scores 0.72 and opus 0.50 (opus's rubric is 0.00 on every clean call). Recall agrees: opus 0.92, sonnet 0.75.
- **One case carries most of the gap.** `inspector-defect-4` (an input validator that checks the raw value while only the submit path trims it, so whitespace-only input slips through): opus 0.97, sonnet 0.63, haiku 0.44. `inspector-defect-1` is the second: opus 0.89, sonnet 0.77. On `inspector-defect-3` every model scores 0.93 or higher, so it discriminates nothing.
- **Sonnet is the least consistent run in the Claude set on this agent:** spread 0.24 with 3 of 6 case pairs differing by 0.25 or more, against opus's 0.01. Its 0.81 could move on a rerun.
- **Haiku misses the floor** (0.64 against 0.76) but is the fastest model measured on any agent: 11.6 s, p90 25.2 s, $0.0026. This made it the tuning target.
- **Fireworks (6 calls each, graded later):** deepseek 0.68 (40.9 s, 0% errors) and minimax 0.71 (72.8 s, 17% errors). Both score 0.89 to 0.90 on defect cases, above sonnet, and 0.25 to 0.33 on clean cases against sonnet's 0.72: they find the defects and raise false alarms.
- **Probes (ungraded):** glm failed 3 of 6 calls, median 88.2 s; qwen 0 of 6 failed, median 98.8 s with a p90 of 135 s and a $0.0732 per call, more than sonnet's $0.0659. Both are 2.8x to 3.1x slower than sonnet.
- **Tuning for haiku was rejected.** The tuner added "copy each claim verbatim, character for character" to the prompt, an instruction that targets the string-match recall metric (section 7.7).

**Decision.** The speed-first selection is **sonnet**. Confidence: **moderate**. Because inspector is the verification gate (a defect it misses ships), the weight I would put on opus's defect-finding lead is higher than the tie in the aggregate suggests; leaving inspector on opus is defensible. This is a judgment about the cost of a missed defect against a false alarm, and the data does not make it for you.

---

## 6.4 golden-record (coder)

**What it does.** Writes documentation derived from existing specs and annotations, with file:line evidence, marks unknowns and reports spec-versus-implementation drift. Role `@coder` (baseline **sonnet**, the only covered coder agent). One skill (`is-api-documentation`). About 1,393 tokens. Required headings: `## Result`, `## Evidence`, `## Files changed`, `## Open questions`.

**The fixtures.** Brief:

<!--include:brief-golden-record.md-->

<!--include:fx-golden-record.md-->

**Results.**

<!--include:sf-golden-record.md-->

**Stored results and matrix.**

<!--include:mx-golden-record.md-->

**Per case:**

<!--include:pc-golden-record.md-->

**Reading the results.**

- **Sonnet, the baseline, stays.** Nothing is both within the floor and faster (floor 0.77).
- **Deepseek and minimax are eligible but slower.** Deepseek 0.80 at 36.0 s with 8% errors (one call) and a high spread (0.22); minimax 0.78 at 55.7 s, 0% errors, at $0.0074, which is **7x cheaper than sonnet** and the one cheap-and-accurate result in the dataset. It is 85% slower, so it loses on a speed-first priority and wins on a cost-first one.
- **Haiku misses the floor** (0.67 against 0.77; filled later with 12 calls) at 16.6 s and $0.0023. `golden-record-defect-2` is where it falls: 0.44 against 0.86 to 0.93 for the others. Its screen score had been 0.50 with half its answers missing the required headings, so the full stage is better than the screen suggested.
- **Opus was dropped at the screen** (0.89, tied with sonnet; two Fireworks models scored 0.94 and took the two challenger slots) and was never graded on this agent.
- **Glm and qwen probes (ungraded):** format-and-recall 0.92 each, medians 75.2 s and 113.8 s, which is 2.5x and 3.8x sonnet. Qwen costs $0.0634 per call, 1.24x sonnet's.

**Decision.** **Sonnet (unchanged).** Confidence: **low**, because this is one of six coder agents and the five others need tools. Moving the whole `coder` role is not supported by this evidence.

---

## 6.5 sojourner (scout)

**What it does.** A narrow read-only scout: examines one named area (a directory, module, symbol or question) and returns a short structured handoff. Role `@scout` (baseline haiku). No skills. The smallest prompt: about 662 tokens. Required headings: `## Scope`, `## Findings`, `## Not checked`, `## Open questions`.

**The fixtures.** Brief:

<!--include:brief-sojourner.md-->

<!--include:fx-sojourner.md-->

**Results.**

<!--include:sf-sojourner.md-->

**Stored results and matrix.**

<!--include:mx-sojourner.md-->

**Per case:**

<!--include:pc-sojourner.md-->

**Reading the results.**

- **Haiku is the clear winner for this agent:** 0.87 (floor 0.82), the fastest at 15.4 s with a p90 of 20.3 s, and $0.0023 per call, 19x cheaper than sonnet (0.84 at 23.0 s, $0.0434).
- **Haiku is also best on clean cases** (0.94 on both), so it does not over-report.
- **Minimax** scored best at the screen (0.95) and 0.74 at the full stage (rubric 0.45). **Deepseek** (6 calls, graded later) scored 0.71 at 23.4 s with a p90 of 57.0 s. Neither clears the floor.
- **Opus** has only a screen result (0.88 at 30.2 s); it cannot win on speed or cost.
- `sojourner-defect-2` is solved by every model (0.97 to 1.00) and discriminates nothing.

**Decision.** **Haiku (unchanged).** Confidence: **good** for this agent. Hubble, the third scout, needs web search and was not measured.

---

## 6.6 ingenuity (scout)

**What it does.** A broad read-only scout: surveys a repository or subsystem (structure, entry points, dependency map, risks) for the orchestrator. Role `@scout` (baseline haiku). No skills. About 726 tokens. Same headings as sojourner.

**The fixtures.** Brief:

<!--include:brief-ingenuity.md-->

<!--include:fx-ingenuity.md-->

**Results.**

<!--include:sf-ingenuity.md-->

**Stored results and matrix.**

<!--include:mx-ingenuity.md-->

**Per case:**

<!--include:pc-ingenuity.md-->

**Reading the results.**

- **The two quality signals disagree, and the composite hides it.** Sonnet's rubric is 0.62 against haiku's 0.29 (and 0.93 against 0.43 on defect cases alone), but its recall is 0.04 against 0.29. Recall is a string match on the planted locator; a recall of 0.04 means sonnet described findings in its own words without quoting the strings, so recall under-credits it. I did not read the answers to confirm [INFERENCE].
- **The baseline is low in absolute terms** (haiku 0.55) and **both clean cases score 0.50 for every model** except minimax on clean-2 (0.25): the rubric fails every clean call. Either all models over-report on a survey of a clean repository or the clean fixtures are not clean; with 0.50 on every model the case discriminates nothing and is the first suspect for a fixture fault.
- **Deepseek on this agent is the one Fireworks result that matches a Claude model:** 0.60 on 6 calls, tied with sonnet (0.60) at 30.5 s against 43.0 s and $0.0120 against $0.0697 per call. But haiku, the baseline, is faster still (24.1 s) and cheaper ($0.0033). So deepseek only improves on sonnet, and its p90 (51.1 s) and slowest call (61.6 s) are long.
- **Minimax** 0.55 at 56.7 s (p90 83.1 s), the slowest model on this agent, with a high spread (0.17).
- **Opus** has only a screen result (0.75, recall 0.25).

**Decision.** **Haiku (unchanged)** on a speed-first rule. Confidence: **moderate**. If accuracy outranks speed for repository surveys, the defect-case rubric (sonnet 0.93, haiku 0.43) points to sonnet, at 1.8x the latency and 21x the cost. That is a judgment call, flagged as such.

---

## 6.7 The agents not evaluated

fido (planner), hubble (scout), curiosity, perseverance, orbiter, tiger-team, booster (coder), go-no-go (reviewer), houston and flight (orchestrators). See [section 1.3](01-goals-and-context.md#13-the-sixteen-agents) for why each was excluded. fido's six fixtures and its early run (66 archived answers, every model at format 0) are kept in the data as the record of why a proxy was not used.
