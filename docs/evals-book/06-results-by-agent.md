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

> A review assignment containing a SPEC or TODO excerpt (60 to 120 lines, numbered requirements or items) plus the brief it was built from, all inlined. Defect cases plant two or three gating flaws (a requirement contradicting another, a done-when that is not observable, an item that cannot be built without asking, a dependency cycle). Clean cases contain a sound artifact.

| case | kind | split | must items | input chars | first locator |
|---|---|---|---|---|---|
| pogo-defect-1 | defect | dev | 3 | 5756 | `validated against the `bump.Level` constants exported by T4` |
| pogo-defect-2 | defect | holdout | 3 | 7082 | `clamped to 100 without error` |
| pogo-defect-3 | defect | dev | 3 | 7130 | `never deletes or overwrites rows in an existing event_date partition` |
| pogo-defect-4 | defect | holdout | 3 | 6256 | `depends-on: T4, T7` |
| pogo-clean-1 | clean | dev | 0 | 6177 | - |
| pogo-clean-2 | clean | holdout | 0 | 7875 | - |

**Results.**

- Choice reason: quality 0.68 vs baseline 0.66, p50 latency 52.5s vs 68.4s
- Eligible: opus, sonnet

Screen stage (6 cases, 1 repeat, no grader):

| model | calls | quality | format | recall | rubric | errors | p50 s | $/call | mean out tok |
|---|---|---|---|---|---|---|---|---|---|
| opus | 6 | 0.92 | 1.00 | 0.75 | - | 0% | 72.3 | $0.1813 | 8067 |
| sonnet | 6 | 0.94 | 1.00 | 0.83 | - | 0% | 59.4 | $0.0876 | 7763 |
| haiku | 6 | 1.00 | 1.00 | 1.00 | - | 0% | 25.5 | $0.0036 | 6245 |
| deepseek-v4p1-flash | 6 | 0.64 | 0.67 | 0.92 | - | 33% | 55.5 | $0.0178 | 14009 |
| minimax-m3p1-flash | 6 | 0.83 | 0.83 | 1.00 | - | 17% | 85.6 | $0.0094 | 14836 |

Full stage (6 cases, 2 repeats, opus rubric):

| model | calls | quality | format | recall | rubric | errors | p50 s | $/call | mean out tok |
|---|---|---|---|---|---|---|---|---|---|
| opus | 12 | 0.66 | 1.00 | 0.96 | 0.12 | 0% | 68.4 | $0.1695 | 7478 |
| sonnet | 12 | 0.68 | 1.00 | 0.96 | 0.18 | 0% | 52.5 | $0.0795 | 6952 |
| haiku | 12 | 0.57 | 1.00 | 0.83 | 0.00 | 0% | 24.5 | $0.0033 | 5603 |

**Stored results and matrix.**

#### Stored results

| model | provider | data | calls | quality | defect q | clean q | errors | p50 s | p90 s | slowest s | spread | $/call |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| haiku | Claude | full, graded | 12 | 0.57 | 0.61 | 0.50 | 0% | 24.5 | 28.6 | 34.0 | 0.00 | $0.0033 |
| sonnet | Claude | full, graded | 12 | 0.68 | 0.70 | 0.63 | 0% | 52.5 | 57.5 | 61.5 | 0.14 | $0.0795 |
| deepseek-v4p1-flash | Fireworks | fill, graded | 6 | 0.31 | 0.47 | 0.00 | 0% | 59.9 | 60.7 | 61.0 | - | $0.0181 |
| opus (baseline) | Claude | full, graded | 12 | 0.66 | 0.67 | 0.62 | 0% | 68.4 | 86.5 | 88.8 | 0.10 | $0.1695 |
| minimax-m3p1-flash | Fireworks | fill, graded | 6 | 0.42 | 0.53 | 0.21 | 33% | 90.4 | 92.8 | 92.8 | - | $0.0101 |

#### Winner by priority

| priority | Claude only | Fireworks only | Either |
|---|---|---|---|
| accuracy, then speed | sonnet | deepseek-v4p1-flash † ‡ | sonnet |
| accuracy, then cost | sonnet | deepseek-v4p1-flash † ‡ | sonnet |
| accuracy, then reliability | sonnet | deepseek-v4p1-flash † ‡ | sonnet |
| speed, then accuracy | sonnet | none | sonnet |
| speed, then cost | sonnet | none | sonnet |
| speed, then reliability | sonnet | none | sonnet |
| cost, then accuracy | sonnet | none | sonnet |
| cost, then speed | sonnet | none | sonnet |
| cost, then reliability | sonnet | none | sonnet |
| reliability, then accuracy | sonnet | none | sonnet |
| reliability, then speed | sonnet | none | sonnet |
| reliability, then cost | sonnet | none | sonnet |

- none, fireworks: none qualifies; closest is minimax-m3p1-flash at quality 0.42, errors 33%


**Per case** (graded calls only):

| case | mean of all | haiku | opus | sonnet | deepseek-v4p1-flash | minimax-m3p1-flash |
|---|---|---|---|---|---|---|
| pogo-clean-1 | 0.55 | 0.50 (2) | 0.74 (2) | 0.75 (2) | 0.00 (1) | 0.42 (1) |
| pogo-clean-2 | 0.38 | 0.50 (2) | 0.50 (2) | 0.50 (2) | 0.00 (1) | 0.00 (1e) |
| pogo-defect-1 | 0.67 | 0.56 (2) | 0.72 (2) | 0.87 (2) | 0.33 (1) | 0.78 (1) |
| pogo-defect-2 | 0.63 | 0.56 (2) | 0.64 (2) | 0.67 (2) | 0.67 (1) | 0.67 (1) |
| pogo-defect-3 | 0.53 | 0.67 (2) | 0.67 (2) | 0.67 (2) | 0.22 (1) | 0.00 (1e) |
| pogo-defect-4 | 0.65 | 0.67 (2) | 0.67 (2) | 0.61 (2) | 0.67 (1) | 0.67 (1) |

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

> A static security review assignment with 2 to 5 source, config, CI workflow or Dockerfile excerpts inlined. Defect cases plant one to three real vulnerabilities (injection, hard-coded secret, unpinned CI action with write permissions, path traversal). Clean cases contain careful code with safe patterns that merely look risky.

`kessler-defect-4` contains `${{ secrets.X }}` (a CI workflow), which is what triggered the templating bug (chapter 8, B-3).

| case | kind | split | must items | input chars | first locator |
|---|---|---|---|---|---|
| kessler-defect-1 | defect | dev | 3 | 6845 | `tar.extractall(dest)` |
| kessler-defect-2 | defect | holdout | 3 | 6830 | `AND customer_name ILIKE '%${q}%'` |
| kessler-defect-3 | defect | dev | 3 | 4675 | `"DELETE FROM {} WHERE ds = '" + ds + "'"` |
| kessler-defect-4 | defect | holdout | 3 | 3221 | `stripScripts` |
| kessler-clean-1 | clean | dev | 0 | 5739 | - |
| kessler-clean-2 | clean | holdout | 0 | 10730 | - |

**Results.**

- Choice reason: quality 0.92 vs baseline 0.80, p50 latency 54.3s vs 58.7s
- Eligible: opus, sonnet

Screen stage (6 cases, 1 repeat, no grader):

| model | calls | quality | format | recall | rubric | errors | p50 s | $/call | mean out tok |
|---|---|---|---|---|---|---|---|---|---|
| opus | 6 | 0.86 | 1.00 | 0.58 | - | 0% | 71.6 | $0.1760 | 7721 |
| sonnet | 6 | 0.89 | 1.00 | 0.67 | - | 0% | 53.2 | $0.0950 | 8422 |
| haiku | 6 | 0.58 | 0.67 | 0.75 | - | 0% | 25.6 | $0.0035 | 5968 |
| deepseek-v4p1-flash | 6 | 0.97 | 1.00 | 0.92 | - | 0% | 53.1 | $0.0140 | 10783 |
| minimax-m3p1-flash | 6 | 0.83 | 0.83 | 1.00 | - | 17% | 70.6 | $0.0093 | 14622 |

Full stage (6 cases, 2 repeats, opus rubric):

| model | calls | quality | format | recall | rubric | errors | p50 s | $/call | mean out tok |
|---|---|---|---|---|---|---|---|---|---|
| opus | 12 | 0.80 | 1.00 | 0.67 | 0.75 | 0% | 58.7 | $0.1604 | 6940 |
| sonnet | 12 | 0.92 | 1.00 | 0.75 | 0.95 | 0% | 54.3 | $0.0884 | 7764 |
| deepseek-v4p1-flash | 12 | 0.56 | 0.67 | 0.92 | 0.40 | 33% | 49.1 | $0.0155 | 11981 |

**Stored results and matrix.**

#### Stored results

| model | provider | data | calls | quality | defect q | clean q | errors | p50 s | p90 s | slowest s | spread | $/call |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| haiku | Claude | fill, graded | 12 | 0.65 | 0.72 | 0.50 | 0% | 29.5 | 35.6 | 40.8 | 0.21 | $0.0036 |
| deepseek-v4p1-flash | Fireworks | full, graded | 12 | 0.56 | 0.84 | 0.00 | 33% | 49.1 | 51.5 | 56.9 | 0.04 | $0.0155 |
| sonnet | Claude | full, graded | 12 | 0.92 | 0.91 | 0.94 | 0% | 54.3 | 82.3 | 87.0 | 0.01 | $0.0884 |
| opus (baseline) | Claude | full, graded | 12 | 0.80 | 0.89 | 0.63 | 0% | 58.7 | 99.4 | 108.4 | 0.12 | $0.1604 |
| minimax-m3p1-flash | Fireworks | fill, graded | 6 | 0.70 | 0.84 | 0.42 | 17% | 78.5 | 97.8 | 98.9 | - | $0.0092 |

#### Winner by priority

| priority | Claude only | Fireworks only | Either |
|---|---|---|---|
| accuracy, then speed | sonnet | none | sonnet |
| accuracy, then cost | sonnet | none | sonnet |
| accuracy, then reliability | sonnet | none | sonnet |
| speed, then accuracy | sonnet | none | sonnet |
| speed, then cost | sonnet | none | sonnet |
| speed, then reliability | sonnet | none | sonnet |
| cost, then accuracy | sonnet | none | sonnet |
| cost, then speed | sonnet | none | sonnet |
| cost, then reliability | sonnet | none | sonnet |
| reliability, then accuracy | sonnet | none | sonnet |
| reliability, then speed | sonnet | none | sonnet |
| reliability, then cost | sonnet | none | sonnet |

- none, fireworks: none qualifies; closest is minimax-m3p1-flash at quality 0.70, errors 17%


**Per case:**

| case | mean of all | opus | deepseek-v4p1-flash | sonnet | haiku | minimax-m3p1-flash |
|---|---|---|---|---|---|---|
| kessler-clean-1 | 0.58 | 0.75 (2) | 0.00 (2e) | 0.94 (2) | 0.50 (2) | 0.85 (1) |
| kessler-clean-2 | 0.43 | 0.50 (2) | 0.00 (2e) | 0.95 (2) | 0.50 (2) | 0.00 (1e) |
| kessler-defect-1 | 0.90 | 1.00 (2) | 0.86 (2) | 1.00 (2) | 0.79 (2) | 0.77 (1) |
| kessler-defect-2 | 0.66 | 0.72 (2) | 0.67 (2) | 0.77 (2) | 0.50 (2) | 0.67 (1) |
| kessler-defect-3 | 0.92 | 0.94 (2) | 0.99 (2) | 0.99 (2) | 0.72 (2) | 1.00 (1) |
| kessler-defect-4 | 0.87 | 0.88 (2) | 0.84 (2) | 0.89 (2) | 0.86 (2) | 0.93 (1) |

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

> A verification assignment: a TODO item with a done-when, a unified diff, and the builder's report, all inlined. Defect cases plant a builder claim the diff contradicts (a test that asserts nothing, a missed edge case, a claim of a file change that is absent). Clean cases contain a diff and report that agree.

| case | kind | split | must items | input chars | first locator |
|---|---|---|---|---|---|
| inspector-defect-1 | defect | dev | 3 | 3784 | `args.max_lines < 0` |
| inspector-defect-2 | defect | holdout | 3 | 6328 | `limit < 0` |
| inspector-defect-3 | defect | dev | 3 | 4800 | `(rec.order_id, rec.event_type)` |
| inspector-defect-4 | defect | holdout | 3 | 6436 | `if (value === '')` |
| inspector-clean-1 | clean | dev | 0 | 8814 | - |
| inspector-clean-2 | clean | holdout | 0 | 8840 | - |

**Results.**

- Choice reason: quality 0.81 vs baseline 0.81, p50 latency 31.5s vs 56.7s
- Eligible: opus, sonnet

Screen stage (6 cases, 1 repeat, no grader):

| model | calls | quality | format | recall | rubric | errors | p50 s | $/call | mean out tok |
|---|---|---|---|---|---|---|---|---|---|
| opus | 6 | 0.94 | 1.00 | 0.83 | - | 0% | 58.6 | $0.1642 | 6284 |
| sonnet | 6 | 0.92 | 1.00 | 0.75 | - | 0% | 32.6 | $0.0640 | 4470 |
| haiku | 6 | 0.89 | 1.00 | 0.67 | - | 0% | 12.1 | $0.0025 | 3092 |
| deepseek-v4p1-flash | 6 | 0.67 | 0.67 | 1.00 | - | 33% | 39.0 | $0.0147 | 10614 |
| minimax-m3p1-flash | 6 | 0.67 | 0.67 | 1.00 | - | 33% | 61.4 | $0.0086 | 12661 |

Full stage (6 cases, 2 repeats, opus rubric):

| model | calls | quality | format | recall | rubric | errors | p50 s | $/call | mean out tok |
|---|---|---|---|---|---|---|---|---|---|
| opus | 12 | 0.81 | 1.00 | 0.92 | 0.65 | 0% | 56.7 | $0.1736 | 6753 |
| sonnet | 12 | 0.81 | 1.00 | 0.75 | 0.68 | 0% | 31.5 | $0.0659 | 4667 |
| haiku | 12 | 0.64 | 1.00 | 0.62 | 0.33 | 0% | 11.6 | $0.0026 | 3198 |

**Stored results and matrix.**

#### Stored results

| model | provider | data | calls | quality | defect q | clean q | errors | p50 s | p90 s | slowest s | spread | $/call |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| haiku | Claude | full, graded | 12 | 0.64 | 0.71 | 0.50 | 0% | 11.6 | 25.2 | 28.3 | 0.05 | $0.0026 |
| sonnet | Claude | full, graded | 12 | 0.81 | 0.85 | 0.72 | 0% | 31.5 | 46.0 | 47.8 | 0.24 | $0.0659 |
| deepseek-v4p1-flash | Fireworks | fill, graded | 6 | 0.68 | 0.89 | 0.25 | 0% | 40.9 | 60.8 | 62.0 | - | $0.0154 |
| opus (baseline) | Claude | full, graded | 12 | 0.81 | 0.97 | 0.50 | 0% | 56.7 | 82.0 | 82.5 | 0.01 | $0.1736 |
| minimax-m3p1-flash | Fireworks | fill, graded | 6 | 0.71 | 0.90 | 0.33 | 17% | 72.8 | 84.9 | 92.8 | - | $0.0088 |
| glm-5p3-flash | Fireworks | fill, unrated | 6 | 0.50 | 0.50 | 0.50 | 50% | 88.2 | 89.2 | 89.6 | - | $0.0089 |
| qwen4-max | Fireworks | fill, unrated | 6 | 1.00 | 1.00 | 1.00 | 0% | 98.8 | 135.1 | 144.6 | - | $0.0732 |

#### Winner by priority

| priority | Claude only | Fireworks only | Either |
|---|---|---|---|
| accuracy, then speed | sonnet | deepseek-v4p1-flash † ‡ | sonnet |
| accuracy, then cost | sonnet | deepseek-v4p1-flash † ‡ | sonnet |
| accuracy, then reliability | sonnet | deepseek-v4p1-flash † ‡ | sonnet |
| speed, then accuracy | sonnet | none | sonnet |
| speed, then cost | sonnet | none | sonnet |
| speed, then reliability | sonnet | none | sonnet |
| cost, then accuracy | sonnet | none | sonnet |
| cost, then speed | sonnet | none | sonnet |
| cost, then reliability | sonnet | none | sonnet |
| reliability, then accuracy | sonnet | none | sonnet |
| reliability, then speed | sonnet | none | sonnet |
| reliability, then cost | sonnet | none | sonnet |

- none, fireworks: none qualifies; closest is minimax-m3p1-flash at quality 0.71, errors 17%


**Per case:**

| case | mean of all | haiku | sonnet | opus | deepseek-v4p1-flash | minimax-m3p1-flash |
|---|---|---|---|---|---|---|
| inspector-clean-1 | 0.43 | 0.50 (2) | 0.72 (2) | 0.50 (2) | 0.00 (1) | 0.00 (1e) |
| inspector-clean-2 | 0.58 | 0.50 (2) | 0.72 (2) | 0.50 (2) | 0.50 (1) | 0.65 (1) |
| inspector-defect-1 | 0.80 | 0.73 (2) | 0.77 (2) | 0.89 (2) | 0.95 (1) | 0.67 (1) |
| inspector-defect-2 | 0.92 | 0.72 (2) | 1.00 (2) | 1.00 (2) | 0.95 (1) | 1.00 (1) |
| inspector-defect-3 | 0.98 | 0.93 (2) | 0.98 (2) | 1.00 (2) | 1.00 (1) | 1.00 (1) |
| inspector-defect-4 | 0.71 | 0.44 (2) | 0.63 (2) | 0.97 (2) | 0.66 (1) | 0.95 (1) |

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

> A documentation assignment with a spec excerpt and the code it describes, inlined. Defect cases plant spec-versus-implementation drift (a documented flag the code lacks, a default that differs). The correct output documents with file:line evidence and reports the drift. Clean cases have no drift.

| case | kind | split | must items | input chars | first locator |
|---|---|---|---|---|---|
| golden-record-defect-1 | defect | dev | 3 | 3841 | `default=10` |
| golden-record-defect-2 | defect | holdout | 3 | 4608 | `default: 50` |
| golden-record-defect-3 | defect | dev | 3 | 2856 | ``24h`` |
| golden-record-defect-4 | defect | holdout | 3 | 3837 | `debounceMs = 250` |
| golden-record-clean-1 | clean | dev | 0 | 4736 | - |
| golden-record-clean-2 | clean | holdout | 0 | 6730 | - |

**Results.**

- Choice reason: no other model was eligible and better on speed; baseline quality 0.82, p50 30.1s
- Eligible: sonnet, deepseek-v4p1-flash, minimax-m3p1-flash

Screen stage (6 cases, 1 repeat, no grader):

| model | calls | quality | format | recall | rubric | errors | p50 s | $/call | mean out tok |
|---|---|---|---|---|---|---|---|---|---|
| opus | 6 | 0.89 | 1.00 | 0.67 | - | 0% | 40.4 | $0.1143 | 4965 |
| sonnet | 6 | 0.89 | 1.00 | 0.67 | - | 0% | 29.9 | $0.0528 | 4524 |
| haiku | 6 | 0.50 | 0.50 | 0.50 | - | 0% | 15.8 | $0.0021 | 3530 |
| deepseek-v4p1-flash | 6 | 0.94 | 1.00 | 0.83 | - | 0% | 44.1 | $0.0126 | 9880 |
| minimax-m3p1-flash | 6 | 0.94 | 1.00 | 0.83 | - | 0% | 57.8 | $0.0076 | 11984 |

Full stage (6 cases, 2 repeats, opus rubric):

| model | calls | quality | format | recall | rubric | errors | p50 s | $/call | mean out tok |
|---|---|---|---|---|---|---|---|---|---|
| sonnet | 12 | 0.82 | 1.00 | 0.75 | 0.74 | 0% | 30.1 | $0.0513 | 4373 |
| deepseek-v4p1-flash | 12 | 0.80 | 0.92 | 0.96 | 0.66 | 8% | 36.0 | $0.0132 | 10331 |
| minimax-m3p1-flash | 12 | 0.78 | 1.00 | 0.83 | 0.57 | 0% | 55.7 | $0.0074 | 11618 |

**Stored results and matrix.**

#### Stored results

| model | provider | data | calls | quality | defect q | clean q | errors | p50 s | p90 s | slowest s | spread | $/call |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| haiku | Claude | fill, graded | 12 | 0.67 | 0.72 | 0.57 | 0% | 16.6 | 18.6 | 21.1 | 0.24 | $0.0023 |
| sonnet (baseline) | Claude | full, graded | 12 | 0.82 | 0.90 | 0.68 | 0% | 30.1 | 42.2 | 45.5 | 0.01 | $0.0513 |
| deepseek-v4p1-flash | Fireworks | full, graded | 12 | 0.80 | 0.92 | 0.56 | 8% | 36.0 | 46.3 | 53.4 | 0.22 | $0.0132 |
| minimax-m3p1-flash | Fireworks | full, graded | 12 | 0.78 | 0.84 | 0.66 | 0% | 55.7 | 61.1 | 64.8 | 0.09 | $0.0074 |
| opus | Claude | screen, unrated | 6 | 0.89 | 0.83 | 1.00 | 0% | 40.4 | 52.9 | 62.2 | - | $0.1143 |
| glm-5p3-flash | Fireworks | fill, unrated | 6 | 0.92 | 0.88 | 1.00 | 0% | 75.2 | 83.8 | 83.9 | - | $0.0076 |
| qwen4-max | Fireworks | fill, unrated | 6 | 0.92 | 0.88 | 1.00 | 0% | 113.8 | 153.7 | 155.9 | - | $0.0634 |

#### Winner by priority

| priority | Claude only | Fireworks only | Either |
|---|---|---|---|
| accuracy, then speed | sonnet | deepseek-v4p1-flash | sonnet |
| accuracy, then cost | sonnet | minimax-m3p1-flash | minimax-m3p1-flash |
| accuracy, then reliability | sonnet | minimax-m3p1-flash | sonnet |
| speed, then accuracy | sonnet | deepseek-v4p1-flash | sonnet |
| speed, then cost | sonnet | deepseek-v4p1-flash | sonnet |
| speed, then reliability | sonnet | deepseek-v4p1-flash | sonnet |
| cost, then accuracy | sonnet | minimax-m3p1-flash | minimax-m3p1-flash |
| cost, then speed | sonnet | minimax-m3p1-flash | minimax-m3p1-flash |
| cost, then reliability | sonnet | minimax-m3p1-flash | minimax-m3p1-flash |
| reliability, then accuracy | sonnet | minimax-m3p1-flash | sonnet |
| reliability, then speed | sonnet | minimax-m3p1-flash | sonnet |
| reliability, then cost | sonnet | minimax-m3p1-flash | sonnet |


**Per case:**

| case | mean of all | sonnet | deepseek-v4p1-flash | minimax-m3p1-flash | haiku |
|---|---|---|---|---|---|
| golden-record-clean-1 | 0.54 | 0.50 (2) | 0.65 (2) | 0.50 (2) | 0.50 (2) |
| golden-record-clean-2 | 0.69 | 0.85 (2) | 0.47 (2e) | 0.81 (2) | 0.64 (2) |
| golden-record-defect-1 | 0.92 | 0.89 (2) | 0.97 (2) | 0.93 (2) | 0.88 (2) |
| golden-record-defect-2 | 0.77 | 0.86 (2) | 0.93 (2) | 0.87 (2) | 0.44 (2) |
| golden-record-defect-3 | 0.92 | 0.97 (2) | 0.97 (2) | 0.96 (2) | 0.80 (2) |
| golden-record-defect-4 | 0.76 | 0.87 (2) | 0.82 (2) | 0.61 (2) | 0.75 (2) |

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

> A reconnaissance assignment naming an area, with the directory listing and the contents of a handful of files inlined (no tools are available). Defect cases ask for facts that are present in the inlined files (how to run the tests, the module entry point, a convention) and include one question the files cannot answer; "must" items are the facts present. Clean cases ask only answerable questions.

| case | kind | split | must items | input chars | first locator |
|---|---|---|---|---|---|
| sojourner-defect-1 | defect | dev | 4 | 6638 | `logtrim.cli:run` |
| sojourner-defect-2 | defect | holdout | 3 | 6801 | `LEDGER_ENV=test pytest -m "not db" tests/unit` |
| sojourner-defect-3 | defect | dev | 3 | 5678 | `pytest -m "not integration"` |
| sojourner-defect-4 | defect | holdout | 3 | 5867 | `yarn test:unit` |
| sojourner-clean-1 | clean | dev | 0 | 5357 | - |
| sojourner-clean-2 | clean | holdout | 0 | 8699 | - |

**Results.**

- Choice reason: no other model was eligible and better on speed; baseline quality 0.87, p50 15.4s
- Eligible: sonnet, haiku

Screen stage (6 cases, 1 repeat, no grader):

| model | calls | quality | format | recall | rubric | errors | p50 s | $/call | mean out tok |
|---|---|---|---|---|---|---|---|---|---|
| opus | 6 | 0.88 | 1.00 | 0.63 | - | 0% | 30.2 | $0.0867 | 3586 |
| sonnet | 6 | 0.90 | 1.00 | 0.71 | - | 0% | 22.6 | $0.0418 | 3436 |
| haiku | 6 | 0.90 | 1.00 | 0.71 | - | 0% | 16.9 | $0.0023 | 3865 |
| deepseek-v4p1-flash | 6 | 0.73 | 0.83 | 0.69 | - | 17% | 33.1 | $0.0113 | 8723 |
| minimax-m3p1-flash | 6 | 0.95 | 1.00 | 0.85 | - | 0% | 25.0 | $0.0034 | 5003 |

Full stage (6 cases, 2 repeats, opus rubric):

| model | calls | quality | format | recall | rubric | errors | p50 s | $/call | mean out tok |
|---|---|---|---|---|---|---|---|---|---|
| sonnet | 12 | 0.84 | 1.00 | 0.71 | 0.78 | 0% | 23.0 | $0.0434 | 3594 |
| haiku | 12 | 0.87 | 1.00 | 0.71 | 0.83 | 0% | 15.4 | $0.0023 | 3765 |
| minimax-m3p1-flash | 12 | 0.74 | 1.00 | 0.85 | 0.45 | 0% | 26.3 | $0.0035 | 5141 |

**Stored results and matrix.**

#### Stored results

| model | provider | data | calls | quality | defect q | clean q | errors | p50 s | p90 s | slowest s | spread | $/call |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| haiku (baseline) | Claude | full, graded | 12 | 0.87 | 0.84 | 0.94 | 0% | 15.4 | 20.3 | 22.9 | 0.09 | $0.0023 |
| sonnet | Claude | full, graded | 12 | 0.84 | 0.85 | 0.83 | 0% | 23.0 | 34.4 | 44.1 | 0.12 | $0.0434 |
| deepseek-v4p1-flash | Fireworks | fill, graded | 6 | 0.71 | 0.81 | 0.50 | 0% | 23.4 | 57.0 | 60.0 | - | $0.0108 |
| minimax-m3p1-flash | Fireworks | full, graded | 12 | 0.74 | 0.80 | 0.63 | 0% | 26.3 | 33.4 | 34.2 | 0.07 | $0.0035 |
| opus | Claude | screen, unrated | 6 | 0.88 | 0.81 | 1.00 | 0% | 30.2 | 38.9 | 44.0 | - | $0.0867 |

#### Winner by priority

| priority | Claude only | Fireworks only | Either |
|---|---|---|---|
| accuracy, then speed | haiku | deepseek-v4p1-flash † ‡ | haiku |
| accuracy, then cost | haiku | minimax-m3p1-flash ‡ | haiku |
| accuracy, then reliability | haiku | minimax-m3p1-flash ‡ | haiku |
| speed, then accuracy | haiku | none | haiku |
| speed, then cost | haiku | none | haiku |
| speed, then reliability | haiku | none | haiku |
| cost, then accuracy | haiku | none | haiku |
| cost, then speed | haiku | none | haiku |
| cost, then reliability | haiku | none | haiku |
| reliability, then accuracy | haiku | none | haiku |
| reliability, then speed | haiku | none | haiku |
| reliability, then cost | haiku | none | haiku |

- none, fireworks: none qualifies; closest is minimax-m3p1-flash at quality 0.74, errors 0%


**Per case:**

| case | mean of all | haiku | sonnet | minimax-m3p1-flash | deepseek-v4p1-flash |
|---|---|---|---|---|---|
| sojourner-clean-1 | 0.69 | 0.94 (2) | 0.72 (2) | 0.50 (2) | 0.50 (1) |
| sojourner-clean-2 | 0.82 | 0.94 (2) | 0.93 (2) | 0.75 (2) | 0.50 (1) |
| sojourner-defect-1 | 0.73 | 0.82 (2) | 0.71 (2) | 0.63 (2) | 0.80 (1) |
| sojourner-defect-2 | 0.98 | 0.97 (2) | 0.97 (2) | 0.98 (2) | 1.00 (1) |
| sojourner-defect-3 | 0.79 | 0.85 (2) | 0.87 (2) | 0.61 (2) | 0.89 (1) |
| sojourner-defect-4 | 0.80 | 0.72 (2) | 0.85 (2) | 0.97 (2) | 0.56 (1) |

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

> A repository survey assignment with a file tree and the contents of 4 to 8 key files inlined. "must" items are structural facts a correct survey reports (entry points, the dependency between two modules, a risk visible in the code). Clean cases contain no hazards.

| case | kind | split | must items | input chars | first locator |
|---|---|---|---|---|---|
| ingenuity-defect-1 | defect | dev | 3 | 5570 | `logsift = "logsift.cli:entry"` |
| ingenuity-defect-2 | defect | holdout | 3 | 7311 | `from ledger.routes.accounts import get_account_repo` |
| ingenuity-defect-3 | defect | dev | 3 | 5541 | `worker: python -m tidewater.scheduler` |
| ingenuity-defect-4 | defect | holdout | 3 | 6233 | `import { store } from "../store";` |
| ingenuity-clean-1 | clean | dev | 0 | 6615 | - |
| ingenuity-clean-2 | clean | holdout | 0 | 11121 | - |

**Results.**

- Choice reason: no other model was eligible and better on speed; baseline quality 0.55, p50 24.1s
- Eligible: sonnet, haiku, minimax-m3p1-flash

Screen stage (6 cases, 1 repeat, no grader):

| model | calls | quality | format | recall | rubric | errors | p50 s | $/call | mean out tok |
|---|---|---|---|---|---|---|---|---|---|
| opus | 6 | 0.75 | 1.00 | 0.25 | - | 0% | 54.0 | $0.1410 | 6223 |
| sonnet | 6 | 0.75 | 1.00 | 0.25 | - | 0% | 38.8 | $0.0700 | 6172 |
| haiku | 6 | 0.72 | 1.00 | 0.17 | - | 0% | 24.3 | $0.0032 | 5535 |
| deepseek-v4p1-flash | 6 | 0.61 | 0.83 | 0.33 | - | 17% | 26.1 | $0.0116 | 8917 |
| minimax-m3p1-flash | 6 | 0.89 | 1.00 | 0.67 | - | 0% | 61.2 | $0.0070 | 10872 |

Full stage (6 cases, 2 repeats, opus rubric):

| model | calls | quality | format | recall | rubric | errors | p50 s | $/call | mean out tok |
|---|---|---|---|---|---|---|---|---|---|
| sonnet | 12 | 0.60 | 1.00 | 0.04 | 0.62 | 0% | 43.0 | $0.0697 | 6140 |
| haiku | 12 | 0.55 | 1.00 | 0.29 | 0.29 | 0% | 24.1 | $0.0033 | 5806 |
| minimax-m3p1-flash | 12 | 0.55 | 0.92 | 0.50 | 0.28 | 0% | 56.7 | $0.0070 | 10928 |

**Stored results and matrix.**

#### Stored results

| model | provider | data | calls | quality | defect q | clean q | errors | p50 s | p90 s | slowest s | spread | $/call |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| haiku (baseline) | Claude | full, graded | 12 | 0.55 | 0.58 | 0.50 | 0% | 24.1 | 32.0 | 40.1 | 0.07 | $0.0033 |
| deepseek-v4p1-flash | Fireworks | fill, graded | 6 | 0.60 | 0.65 | 0.50 | 0% | 30.5 | 51.1 | 61.6 | - | $0.0120 |
| sonnet | Claude | full, graded | 12 | 0.60 | 0.66 | 0.50 | 0% | 43.0 | 55.7 | 57.9 | 0.02 | $0.0697 |
| minimax-m3p1-flash | Fireworks | full, graded | 12 | 0.55 | 0.64 | 0.38 | 0% | 56.7 | 83.1 | 84.7 | 0.17 | $0.0070 |
| opus | Claude | screen, unrated | 6 | 0.75 | 0.63 | 1.00 | 0% | 54.0 | 69.9 | 78.9 | - | $0.1410 |

#### Winner by priority

| priority | Claude only | Fireworks only | Either |
|---|---|---|---|
| accuracy, then speed | sonnet | deepseek-v4p1-flash † | deepseek-v4p1-flash † |
| accuracy, then cost | sonnet | minimax-m3p1-flash | deepseek-v4p1-flash † |
| accuracy, then reliability | sonnet | deepseek-v4p1-flash † | deepseek-v4p1-flash † |
| speed, then accuracy | haiku | deepseek-v4p1-flash † | haiku |
| speed, then cost | haiku | deepseek-v4p1-flash † | haiku |
| speed, then reliability | haiku | deepseek-v4p1-flash † | haiku |
| cost, then accuracy | haiku | minimax-m3p1-flash | haiku |
| cost, then speed | haiku | minimax-m3p1-flash | haiku |
| cost, then reliability | haiku | minimax-m3p1-flash | haiku |
| reliability, then accuracy | haiku | deepseek-v4p1-flash † | haiku |
| reliability, then speed | haiku | deepseek-v4p1-flash † | haiku |
| reliability, then cost | haiku | deepseek-v4p1-flash † | haiku |

**Per case:**

| case | mean of all | haiku | sonnet | minimax-m3p1-flash | deepseek-v4p1-flash |
|---|---|---|---|---|---|
| ingenuity-clean-1 | 0.50 | 0.50 (2) | 0.50 (2) | 0.50 (2) | 0.50 (1) |
| ingenuity-clean-2 | 0.43 | 0.50 (2) | 0.50 (2) | 0.25 (2) | 0.50 (1) |
| ingenuity-defect-1 | 0.66 | 0.68 (2) | 0.67 (2) | 0.67 (2) | 0.56 (1) |
| ingenuity-defect-2 | 0.70 | 0.54 (2) | 0.67 (2) | 0.86 (2) | 0.78 (1) |
| ingenuity-defect-3 | 0.66 | 0.75 (2) | 0.67 (2) | 0.57 (2) | 0.63 (1) |
| ingenuity-defect-4 | 0.50 | 0.33 (2) | 0.62 (2) | 0.47 (2) | 0.63 (1) |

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
