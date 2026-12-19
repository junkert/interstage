# 3. Method

## 3.1 The idea in one paragraph

For each agent we need an answer to: *is there a model that is faster (or cheaper) than the one we use now and still as good?* We cannot run real missions at scale, so we build a **test set per agent** (inputs with known planted flaws and inputs with none), run **every candidate model** over it with **the agent's own system prompt**, score the answers **mechanically where possible** (required headings, planted locations cited) and **with an LLM judge where not** (did the answer actually find the defect and avoid inventing others), measure **wall-clock latency and tokens**, and then apply a simple, explicit **selection rule**. A second tool then reuses the same data to answer questions the first run did not ask.

```mermaid
flowchart LR
  A[Agent file + skills] --> P[System prompt]
  F[Fixtures: 4 defect + 2 clean cases] --> S
  P --> S[Screen: all models x 6 cases x 1]
  S -->|baseline + best 2| U[Full: 3 models x 6 cases x 2, opus rubric]
  U --> C[Choice: fastest model within 0.05 of baseline quality]
  U --> T[Tune: prompt for a faster near-miss model]
  C --> R[Report + suggested modelRoles]
  U --> M[Matrix: any priority, any provider pool]
  X[Fill: fill gaps the screen left] --> M
```

## 3.2 Why a single-turn proxy, and what it costs us

The agents normally read a repository with tools and write files. A model evaluation that gave them a real repository would measure tool use, long-horizon planning and the environment as much as the model. It would also be slow, expensive and hard to make repeatable.

So the harness evaluates only agents whose output is a **report that can be produced from inputs pasted into one message**. Every artifact the agent needs (the spec, the diff, the files, the directory listing) is inlined in the test input, and a harness note tells the model that no tools are available:

> `[Evaluation harness: no tools are available in this run. Every artifact you need is inlined below. Treat anything you cannot verify from the text as untested.]`

This is a **proxy**. What it measures: can the model follow the agent's instructions, find planted defects in supplied text, avoid fabricating findings, and produce the required report structure. What it does not measure: whether the model can navigate a repository, run commands, edit files, or sustain a long task. A single-turn win is therefore a **shortlist**, not proof. Chapter 9 says so in each recommendation.

Agents that need tools, a worktree or the network are marked `agentic` in `evals/agents.yaml` and reported as "not covered" instead of being scored with a proxy that would mislead (fido is the cautionary case: all models scored 0 on format, an artifact of the proxy, not a property of the models).

## 3.3 The metrics

Every call produces up to three component scores in the range 0 to 1, plus measurements.

| Metric | How it is computed | Applies to |
|---|---|---|
| **format** | A JavaScript assertion: 1 if the answer contains every required heading as a substring, else 0. The required headings are the ones the agent's own `## Output` section names in backticks, for example `## Result`, `## Evidence`, `## Open questions`. | every call |
| **recall** | One promptfoo `icontains` (case-insensitive substring) assertion **per planted defect**: the planted location's `locator` string (an identifier, section number or distinctive phrase that appears verbatim in the input) must appear in the answer. The component is the mean over the defect's locators. | defect cases only (clean cases have no locators) |
| **rubric** | promptfoo's `llm-rubric` assertion: a grader model reads the answer and a per-case rubric and returns a score in 0 to 1 (fractional values occur) plus a reason. The rubric lists the required findings, restates the case's own rubric sentence, and instructs the grader to fail the answer if it omits a required item, fabricates evidence, or raises gating findings the case says do not exist. | **full stage and fill only**; the screen stage has no grader |

**Quality.** For one call, quality is the mean of the components that call carries (format; plus recall if the case has locators; plus rubric if the stage graded). For a model on an agent, quality is the mean over its calls. An errored call scores 0 on every component that applies, so errors can never raise a mean.

Consequences worth keeping in mind:

- **Quality is not comparable across stages.** Screen quality is format plus recall only. Full-stage quality adds the rubric. A model that cites locators but reasons badly scores high at the screen and lower at full. The screen/full comparison in [chapter 7](07-results-cross-cutting.md) shows swings of 0.21 to 0.43.
- **A clean case has two components** (format and rubric), so a clean case where the model passes format and fails the rubric scores exactly **0.50**. A value of 0.50 on a clean case almost always means "rubric 0".
- **Recall is a string match.** It credits a mention of the right place whether or not the model understood the defect, and gives nothing for a correct answer phrased without the exact string. Ingenuity's sonnet (recall 0.04, rubric 0.62) is the clearest case of the second failure.

Measurements recorded per call: latency (promptfoo's wall-clock for the provider call), input and output tokens (as reported by the provider; for reasoning models the output includes hidden reasoning tokens), grader tokens, any provider error, and the reasons of failed assertions.

**Derived statistics** (computed from stored calls, [chapter 7](07-results-cross-cutting.md)):

| Statistic | Definition |
|---|---|
| error rate | share of calls where the provider call failed (promptfoo `failureReason` 2, or an error in the response) |
| p50, p90, slowest | median, 90th percentile (linear interpolation) and maximum latency over non-errored calls. With 12 calls, p90 lies between the second and third slowest call, and a true p95 is not estimable. |
| spread | mean over cases of (best repeat minus worst repeat) in per-call quality. Defined only with two or more repeats. |
| defect quality, clean quality | quality over the calls on defect cases and on clean cases separately |
| cost per call | generation tokens at the prices in `models.yaml`. **Grading tokens are not included.** |

## 3.4 The prompt the model receives

- **System prompt:** the agent's markdown body with the front matter removed, followed by the body of each skill named in `autoload-skills`, joined with `\n\n---\n\n`, in the order the skills are declared. **[INFERENCE]** OMP's real skill-injection format is not documented in this repository, so this order and separator are a guess. The effect on results is unknown.
- **User message:** the harness note above, then the case input.
- **No tools. No temperature, top-p or reasoning-effort setting** is passed (the `config` field in `models.yaml` can carry one and none was set); providers use their defaults. Output is capped at 16,384 tokens for every model.
- **Concurrency:** promptfoo runs four requests at a time (`-j 4`) and the response cache is off (`--no-cache`).

Why cache off: latency is a selection criterion, and a cache hit would make a repeat look instant.

Why templating off (`PROMPTFOO_DISABLE_TEMPLATING=true`): fixtures legitimately contain text like `${{ secrets.X }}` (CI workflows) and JSX `{{ }}`, which promptfoo's Nunjucks templating tried to render and failed on. The prompt is also a function (`prompt.cjs`), so the agent text, which itself contains `{{`, is never templated.

## 3.5 Fixtures

A **fixture** (a "case") is one complete task message plus ground truth.

```jsonc
{
  "id": "kessler-defect-1",
  "split": "dev",                 // dev or holdout
  "kind": "defect",               // defect or clean
  "input": "...the full task, every artifact inlined...",
  "must": [                       // empty for clean cases
    { "locator": "tar.extractall(dest)", "description": "..." }
  ],
  "rubric": "one or two sentences: what a correct answer looks like and what it must not do"
}
```

**Generation** (`generate.ts`). For each agent the `meta` model (opus) wrote six cases in parallel, one request per case:

- Two thirds are defect cases (4 of 6) and the rest clean (2 of 6; `max(2, round(n/3))`).
- Each request gives the meta model the agent's own instructions, a hand-written **fixture brief** per agent (in `evals/agents.yaml`, quoted in [section 6](06-results-by-agent.md)), a setting drawn in rotation from eight domains (command-line tool, REST API service, data pipeline, React web app, Python library, infrastructure as code, mobile app backend, payments service), and the kind.
- Defect cases must plant one to three independent real defects, each listed in `must` with a short exact `locator`, no hint inside the input ("BUG", "TODO: fix" are forbidden).
- Clean cases must contain no gating defect and one or two patterns that merely *look* suspicious.
- The reply must be a single JSON object; a case that fails mechanical validation gets up to two repair requests (three attempts) before the run aborts.
- Splits alternate within each kind: defect-1 dev, defect-2 holdout, defect-3 dev, defect-4 holdout, clean-1 dev, clean-2 holdout. The split is used only by the prompt tuner.

**Mechanical validation** (`cases.ts`): input non-empty; clean cases have no `must`; defect cases have at least one; every locator appears verbatim in the input; ids unique; at least one dev and one holdout case.

**Never human-reviewed.** All 42 fixtures (six agents, plus fido's six, now unused) are marked `reviewed: false`. This is the largest unaddressed threat to validity (section 3.15 and chapter 9).

The catalog of every case (id, kind, split, size, first locator) is in [appendix A](appendix-a-data-tables.md#a3-fixture-catalog).

## 3.6 The grader

The rubric score comes from **opus**, set as `grader: opus` in `models.yaml` and passed to promptfoo as the provider for `llm-rubric`. The grader prompt is promptfoo's default rubric wrapper around the text built by `rubricText()`:

```
You are grading one agent response to a task whose full input is not repeated here.
The response must identify each of these, citing the location or evidence:
- <locator>: <description>        (one line per planted defect)
Further requirement: <the case's own rubric sentence>
Fail the response if it omits a required item, fabricates evidence that is not in the task input,
or raises gating findings the requirement says do not exist.
```

Known properties of this setup:

- **Self-preference.** Opus is both a candidate and the grader for the reviewer agents. Models tend to score their own output higher. The bias runs against the sonnet-beats-opus finding, so it does not explain it; the grader is not a candidate on golden-record, sojourner or ingenuity.
- **The grader never sees the task input**, only the rubric. It cannot check a claim against the source, so "fabricated evidence" is judged from the rubric's own description of the defects.
- **One grading call per answer, no repeats**, so grader noise is folded into the answer's score.
- **Grader failures** surface as rubric failures whose reason is the provider's error text; the harness detects transient ones this way (chapter 4), but this path was only tested with simulated failures.
- **Why not a cheaper grader.** Grading was 40% of sweep spend and 72% of the gap-fill plan's. Sonnet would roughly halve that. It was rejected because every existing score was graded by opus and a different grader changes the scale, so new and old rows would not compare. Running the grader on the operator's chat subscription was investigated and rejected for the same comparability reason plus latency and effort (chapter 8, I-9).

## 3.7 The stages

### Screen

Every candidate model answers every case **once**, with **no grader**. Quality is format plus recall. Cost is generation only. Its job is to drop hopeless candidates cheaply.

Survivors: the baseline model plus the `keep` best other models by screen quality (ties broken by lower p50), excluding any model with an error rate above 0.34. The sweep ran with `--keep 2`.

### Full

Survivors answer every case `--repeat` times (the sweep used 2, so 12 calls per model) with the rubric grader. Quality now has three components.

### Why two stages

A full-stage call costs a generation plus an opus grading call. Screening five models on six cases costs generation only, and the harness's own upper bound for the six-agent sweep was $75.70 against $21.62 actually spent. The price of this economy is the screen's noise: on four of six agents a model's score moved by 0.21 to 0.43 between screen and full, so a model dropped at the screen might have won the full stage. The gap-fill run existed to close the worst of those holes.

## 3.8 The selection rule

Applied per agent to the full-stage statistics (`select.ts`, `choose`):

1. **Eligible** means: quality is at least the baseline's quality minus `tolerance` (0.05), **and** error rate is at most 10% (`MAX_ERROR_RATE`). The baseline is always eligible.
2. **Among the eligible, `--prefer` decides:** `speed` (default) takes the lowest p50 latency; `accuracy` takes the highest quality; `cost` takes the lowest cost per call. Ties fall through a fixed key order (speed, then quality, then cost, and so on).
3. If no other model is eligible and better, **the baseline stays**.

So accuracy is a **floor, not a target**: a model must not be materially worse than today's choice, and then the user's priority picks among those that qualify. This implements "speed and accuracy over price" literally: it never trades accuracy below the floor for speed or price.

**The baseline guard.** Every threshold is relative to the baseline's score. If the baseline has more than 10% provider errors after retries, the agent's sweep throws and writes nothing, because a broken baseline would lower the bar for everyone.

**Tolerance 0.05** is a rule of thumb, not a confidence interval. With 12 calls per model, differences under about 0.1 are within noise (see the spread statistics in chapter 7).

**Role roll-up.** The report picks one model per role: best on `--prefer` summed over the role's covered agents, among models eligible for every covered agent. It prints suggested `modelRoles` lines and never applies them.

## 3.9 Post hoc analyses added after the sweep

These were not in the first design. They were added because the first results raised questions, and each uses only data already collected.

- **Cost for accuracy** (re-rank by cost within the floor).
- **Reliability** (error rate, p90, slowest, spread) as a fourth lever.
- **Accuracy split into defect and clean cases**, which separates "finds defects" from "avoids false alarms".
- **Output length against latency** (r and tokens per second).

## 3.10 The priority matrix

`matrix.ts` answers "what should I use if I care most about X and second about Y, and may only use Claude (or only Fireworks)?"

- **Levers:** accuracy, speed, cost, reliability. **Ordered pairs of distinct levers:** 4 x 3 = 12. **Pools:** claude, fireworks, either (36 cells per agent in total).
- **Only graded data can win.** A model seen only at the screen, or only in an ungraded probe, is listed but never chosen: its quality is not comparable.
- **Gate:** error rate above 10% disqualifies.
- **Accuracy floor** (within `tolerance` of the agent's baseline quality, *the baseline being the reference even when its provider is filtered out*) applies unless accuracy is the primary lever. With accuracy primary there is no floor, and the cell is "best available"; such a cell is marked ‡ when the winner is below what the floor would have been.
- **Primary picks the winner. Secondary decides only among models "tied" with the winner on the primary.** The tie bands are my choices and not measured:

| Primary lever | Ranking | A model is tied with the best if |
|---|---|---|
| accuracy | highest quality | its quality is within 0.05 of the best |
| speed | lowest p50 | its p50 is within 15% of the fastest |
| cost | lowest cost per call | its cost is within 25% of the cheapest |
| reliability | error rate, then p90, then spread | its error rate is within 5 points and its p90 within 15% |

The first sweep ranked only by speed with the floor (cost as a late tiebreak). The matrix generalizes that and can reproduce it.

## 3.11 Prompt tuning

`optimize.ts` tries to rewrite an agent's prompt so a **faster, cheaper model** (the target) performs like the baseline.

- **Which model to tune for:** the model that fell short of the baseline by up to 0.25 and beats the sweep's choice on speed (`nearMiss`).
- **What may change:** the sections before `## Operating rules`. The front matter, title, preamble, section list and order, the `## Operating rules` block (byte for byte), and every output heading named in `## Output` must stay; the rewritten file must also pass the repository's content linter (`lintMarkdown`). A revision that breaks an invariant is rejected before it is tested.
- **The proposer:** opus, with a system prompt asking for shorter, ordered, explicit steps and a concrete output template, no invented data, no findings quotas. It is shown up to eight failure digests (the grader's reasons) from the target's worst dev cases. It gets two attempts per round (a rejection reason is fed back).
- **The loop:** up to 3 rounds. Each evaluates the target **and the baseline** on the dev split (3 cases, 2 repeats). A candidate is kept only if its dev quality beats the best so far by more than `MIN_GAIN` = 0.02. The loop stops early if the target reaches the baseline's dev quality minus the tolerance.
- **Acceptance:** the best candidate runs on the holdout split (3 cases) with the original prompt and the new one. It is accepted only if the target's holdout quality rises by at least 0.02 **and** the baseline model does not fall by more than the tolerance.
- **`--apply`** writes the accepted text into the agent file and runs the repository validator, restoring the file if it fails. It was never used.

## 3.12 The gap-fill run

After the sweep, the screen had left many (agent, model) pairs with no comparable data. `fill.ts` runs a hand-written **plan** (`evals/fill-plan.yaml`) of pairs, each with a repeat count and a flag for grading:

- Graded pairs use the same fixtures, system prompt, grader and rubric as the sweep, so rows are comparable. Haiku got 2 repeats (12 calls, like the sweep); deepseek and minimax got 1 (6 calls) to halve the cost, which means no spread and only two clean-case calls each.
- Ungraded probes (glm and qwen on two agents) answer only "is it even in the speed range?", with a pre-set rule: extend to graded only if p50 is within 1.25x of sonnet's and screen-level quality within 0.05 of sonnet's.
- Results go to a separate store, never into the sweep's checkpoints or `latest/`, one pair at a time (so latency is measured under the same load as the sweep), with a shared dollar cap that persists across processes (`--total-cap`).

Not run, on purpose: opus on three agents where it had only a screen result (about $5.70; it cannot win on speed or cost); kimi (slow and expensive); second repeats for the Fireworks pairs (about $3 more).

## 3.13 Cost estimation

Two methods, because the harness's own is a deliberate over-estimate:

- **Upper bound** (`evals estimate`, `fill --dry-run`): every call is assumed to fill the model's output cap, and the grader to read all of it. Useful as a cap that can never be exceeded. The sweep's bound was $75.70 for $21.62 spent (29%); the fill plan's bound was $6.31 for the nine graded pairs against $4.95 spent (78%), because that plan is grading-dominated.
- **Calibrated estimate** (done by hand): per-call output tokens, input tokens and grader tokens measured from stored rows, applied to the missing pairs. For models never run (glm, qwen, kimi) the output was assumed to equal the mean of deepseek and minimax (11,157 tokens) with 0.7x to 1.4x for low and high. Actual versus calibrated: fill probes estimated $0.79 and cost $0.86 (qwen wrote more than assumed); the nine graded pairs estimated $4.10 and cost $4.95.

## 3.14 Decision log

| # | Decision | Why | Alternatives rejected |
|---|---|---|---|
| D1 | Single-turn proxy for six agents only | Tool-using agents cannot be measured with a one-message proxy | Scoring all sixteen with a proxy (misleading, as fido showed); building a mission replay harness (large, not started) |
| D2 | Accuracy as a floor, speed as the ranking | The operator's stated priority | Weighted score (hides trade-offs); accuracy as the target (ignores speed) |
| D3 | Composite quality = mean of available components | Simple, transparent | Weighted components (no basis for weights) |
| D4 | Fixtures written by opus, six per agent (4 defect, 2 clean) | Fast and cheap; planted ground truth enables recall | Human-written fixtures (slow); real repository defects (not controllable); more fixtures (cost) |
| D5 | Opus as grader | Strongest available; consistent across agents | Sonnet (cheaper, different scale); chat-subscription grader (latency, comparability, effort) |
| D6 | Screen then full, `keep 2`, `repeat 2` | Cost control | Full on everything ($144 bound for all eight models) |
| D7 | Tolerance 0.05 | Rule of thumb; matches the noise seen | Statistical test (samples too small) |
| D8 | Response cache off, templating off | Honest latency; fixtures contain `{{` | Cache on (fake latency) |
| D9 | Reduced model list for the main run (opus, sonnet, haiku, deepseek, minimax) | A pre-run probe measured kimi, qwen and glm at 107 to 184 s per call against opus at 50 to 70 s, so they could not win a speed ranking | Running all eight (about $144 bound) |
| D10 | Anthropic `maxTokens` 16,384; Fireworks left at 16,384 | Opus and sonnet answers were cut off at 8,192; raising Fireworks caps only slows reasoning models and hides truncation | Higher caps for Fireworks |
| D11 | Retry only transient failures, with backoff 1, 2, 5, 10, 15, then 30 min | A rate limit or exhausted credit must not lose work or bias results | Failing fast; retrying everything |
| D12 | Fido reclassified agentic | Output too large for one reply; two modes need different headings; every model scored 0 on format | Raising the cap; splitting the modes |
| D13 | Fill: 1 repeat for the Fireworks graded pairs, none for opus gaps, probes ungraded | Cost: about $5 instead of $44 | The full 30-pair plan (about $44) |
| D14 | `fill --total-cap` persisted across processes | A per-process cap cannot hold across a loop | Parsing each process's printed spend |

## 3.15 Assumptions and threats to validity

Read this before relying on any number.

1. **Fixtures are model-written and unreviewed.** A wrong locator or a wrong "this item is sound" claim skews every score for that agent. Evidence that this happens: pogo's rubric fails nearly every answer including opus's, apparently for raising findings on items the fixture calls sound; ingenuity's clean cases score 0.50 for every model.
2. **Six cases per agent, two repeats.** 12 calls per model per agent at best; 6 for the Fireworks fill pairs. A difference under about 0.1 is a tie.
3. **A single-turn proxy** (section 3.2).
4. **Opus both candidate and grader** on three agents.
5. **Latency is wall-clock under four concurrent requests**, with no control over provider load, time of day or region. Differences of a few seconds are not meaningful.
6. **Skill injection order is a guess** (section 3.4).
7. **Reasoning-model output tokens include hidden reasoning**, so token counts and per-call costs for deepseek, minimax, glm and qwen include thinking.
8. **Prices are hand-entered and unverified.**
9. **The tie bands and the 0.25 near-miss limit are my choices.**
10. **Pogo's result is from an earlier run** (12-12 22:36), before the templating fix. It showed no templating errors, but it was not rerun under the final settings.
