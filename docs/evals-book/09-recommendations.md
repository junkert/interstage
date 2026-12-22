# 9. Recommendations and open questions

## 9.1 What to change, what to leave, and how sure I am

"Confidence" is my judgment of how well the data supports the change, not a probability. Every recommendation is a **shortlist item to confirm on real missions**: the evaluation is a single-turn proxy (section 3.2).

| Decision | Recommendation | Evidence | Confidence | Main risk | How to confirm or undo |
|---|---|---|---|---|---|
| **kessler** model | Role moved to **glm-5p3-flash**; kessler is where that is closest to a loss | glm 0.85 (defect 0.90, clean 0.77) against opus 0.80 (0.89/0.63) and sonnet 0.92 (0.91/0.94). glm clears the opus baseline and misses the sonnet one by 0.02 | **Moderate** | The whole miss is on clean cases, whose validity M-9 questions: kessler-clean-2 averages 0.18 across six models | Watch real reviews for false alarms; put kessler back on sonnet alone only if OMP accepts a concrete id in its `model:` line |
| **pogo** model | Moved to **glm-5p3-flash** with the rest of the role | glm 0.70 (defect 0.73, clean 0.63) against opus 0.66 and sonnet 0.68; $0.0109 against $0.0795 per call; 168.5 s p50 against 52.5 s | **Weak** on accuracy: pogo's rubric still fails nearly every model (M-1) | The scorer does not discriminate, so this rests on speed, cost and a small aggregate lead | Fix the fixtures and rerun pogo (about $6) |
| **inspector** model | Inherits **glm-5p3-flash** with the role. It is the best of the three on aggregate (0.91) and on false alarms (clean 0.91 against opus 0.50 and sonnet 0.72), but opus still finds more planted defects (0.97 against 0.91) | Sections 6.3 and 7.4; the re-measurement in [fireworks-model-selection.md](../fireworks-model-selection.md) | **Moderate** | A missed defect ships: inspector is the verification gate, and defect recall is the one axis where opus leads | Watch the first real reviews for misses; a per-agent override puts opus back if OMP accepts a concrete id in an agent's `model:` line |
| **scout** role (sojourner, ingenuity) | Keep **haiku** | Sojourner: 0.87, fastest, 19x cheaper than sonnet. Ingenuity: ambiguous (sonnet's defect rubric 0.93 against haiku's 0.43) | Moderate to good (sojourner); moderate (ingenuity) | Ingenuity recall metric hides a possible accuracy gap | Read ingenuity answers (the archive has them); if accuracy matters more than 1.8x latency, use sonnet there |
| **coder** role | Move to **`glm-5p3-flash`** (Fireworks) | golden-record 0.93 against sonnet's 0.82, 0% errors, $0.0107 against $0.0513 per call — at 112.6 s p50 against 30.1 s. Applied 12-20. | **Low to moderate** | One of six coder agents is measured, and it writes docs rather than code; glm is 3.7x slower | Watch the five unmeasured coder agents, or switch to `deepseek-v4p1-flash` (36 s, 0.80, 8% errors) if latency outranks price |
| **planner, orchestrator** roles | **No evidence; leave on opus** | Fido, houston, flight are agentic | None | | Needs a mission-replay harness |
| **go-no-go** (shares `@reviewer`) | Do not move it blindly | Not measured | None | It runs tests and builds, which a single-turn eval cannot test | If the whole `reviewer` role moves, watch go-no-go separately |
| **Fireworks** as a provider | **Adopted for `coder` and `reviewer`** (`glm-5p3-flash`); `scout` stays on haiku | The floor failures in the sweep were the harness's own cap (M-14, Q9). Re-graded at 65,536, glm clears golden-record, pogo and inspector and beats opus on all three reviewer agents; it misses kessler against sonnet's 0.92, and misses sojourner and ingenuity | Moderate | `scout` has no Fireworks upgrade: glm is worse there (0.76 and 0.72 against haiku's 0.87) and about 3x the price per call. Reasoning-effort settings are still untried | Sections 3.1-3.2 of [fireworks-model-selection.md](../fireworks-model-selection.md); Q1 |
| **advisor** role (deepseek, `:max`) | Not covered | The harness does not model it | None | | |

**How to apply a change.** The harness never writes your configuration. The role mapping is in `~/.omp/agent/config.yml` (`modelRoles`); the sweep's `report.md` prints suggested lines. To move a single agent instead of a whole role, its front matter `model:` key would need a concrete model id in place of `@reviewer`; **[INFERENCE]** I did not verify that OMP accepts that syntax, so check OMP's documentation before relying on it.

> Later analysis (2026-12-18), [fireworks-model-selection.md](../fireworks-model-selection.md): the Fireworks rows above
> are measured with the harness's own 16,384-token output cap, which truncated 22 rows to zero. With those rows
> dropped, `minimax-m3p1-flash` is within tolerance of the baseline on five of the six agents, so "no Fireworks
> model clears the floor" is a cap artifact rather than a quality result. The same analysis found that
> `minimax-m3p1-flash` and `qwen4-max` are not in omp's model catalog and so cannot be named in `modelRoles` at
> all. Every Fireworks row above except sojourner's moves when the truncated rows are dropped (kessler's deepseek
> 0.56 to 0.84, minimax 0.70 to 0.84; inspector's minimax 0.71 to 0.85; pogo's minimax 0.42 to 0.64); sojourner is
> the one agent where the cap explains none of the gap.

## 9.2 Next steps, in order

| # | Step | Why first | Cost |
|---|---|---|---|
| 1 | **Human-review the fixtures, clean cases first** (`evals/cases/<agent>.json`; set `"reviewed": true`). Check that every locator really marks the defect, that every "sound" claim is sound, and that every clean case is clean. | Every result rests on them (M-5). Ingenuity's clean cases score 0.50 for every model and pogo's rubric fails nearly all answers: both smell like fixture faults. | time only |
| 2 | **Fix pogo's fixtures and rubric, then rerun pogo.** | Its result is speed-only today. | about $6 |
| 3 | **Read the ingenuity answers** in the archive, to settle whether sonnet's low recall is paraphrase. | The two quality signals disagree (M-2). | free |
| 4 | **Try sonnet on kessler (and pogo) in real work** and compare with opus. | The best-supported change in the data. | free |
| 5 | **Decide inspector** (section 9.1), preferably with a real mission that has a known defect. | The one decision the data cannot make for you. | free |
| 6 | **Cap and record spend properly:** add a Console monthly limit you can live with; make `fill` record spend after each pair and take a lock (B-16, B-17). | Both problems happened (I-5, I-8). | small code change |
| 7 | **Test reasoning effort for deepseek and minimax** on two agents (a lower `config` setting in `models.yaml`). | The most promising unexplored way for a Fireworks model to win on speed (section 7.2): to match haiku's median, deepseek would need to halve its output. | [INFERENCE] a few dollars per model, since graded runs of a Fireworks model cost about $0.01 to $0.02 per call plus grading |
| 8 | **Add a defect-only accuracy option to `evals matrix`** and the missing columns to `evals report` (B-19). | Priorities like "find defects" are invisible in the aggregate (M-10). | small code change |
| 9 | **Improve the tuner** (keep structure; do not let it optimize the recall string match) and let `optimize` target filled pairs, then consider haiku on kessler and golden-record. | Both earlier attempts failed; haiku is now a graded near-miss twice as fast on those two agents. The "stop re-evaluating the baseline every round" half is **done** (commit `07431e7`, 12-20): about $1.50 per round on an opus baseline. | about $7 per tuned agent |
| 10 | **Build a mission-replay or tool-use evaluation** for the ten agentic agents. | Planner and orchestrator roles, where opus is in use, have no evidence at all. | large |
| 11 | **Rerun the matrix on every new model release** (runbook, chapter 10). | The data goes stale. | per run |

## 9.3 Open questions

| ID | Question | Why it matters | How to answer |
|---|---|---|---|
| Q1 | Does a lower reasoning-effort setting bring deepseek or minimax into the speed range without losing accuracy? | Latency is output length over generation rate; Fireworks models write 2.1x to 3.4x haiku's output. | Step 7 above. |
| Q2 | Is opus's inspector lead (defect quality 0.97 against 0.85) real or noise? | It decides the inspector choice. | More repeats on `inspector-defect-1` and `-4`, and more defect fixtures. |
| Q3 | Would the screen predict the full stage better if it included the rubric? | The screen misled by 0.18 on average. | Compare on the existing data by grading the screen answers (the answers are in the archive). |
| Q4 | How reliable is the grader itself? | One call per answer, no repeats, never sees the task input. | Regrade a sample several times; test a second grader on the same answers. |
| Q5 | Does skill injection order and format matter? | Unknown real format (M-13). | Learn OMP's format, regenerate prompts, rerun a few cases. |
| Q6 | Do single-turn results transfer to real missions? | The whole premise. | Compare missions run with each choice. |
| Q7 | How much does latency vary with time of day and load? | Differences of a few seconds were treated as noise without evidence. | Repeat a small fixed batch at several times. |
| Q8 | Is kimi-k3 worth a probe? | Never run; measured 107 to 184 s per call before the sweep. | An ungraded probe is about $2 for two agents (estimate from the earlier calibration). |
| Q9 | How would the answer change with a different prompt budget (cap above 16,384 for the Fireworks models)? | Truncation was the main Fireworks failure. | **Answered 12-20.** At 65,536, `glm-5p3-flash` returned every call: 0 errors in 36 ungraded and 72 graded calls. Graded quality 0.93 golden-record, 0.91 inspector, 0.85 kessler, 0.76 sojourner, 0.72 ingenuity, 0.70 pogo against baselines of 0.82, 0.81, 0.92, 0.87, 0.87 and 0.68. The cap, not the models, caused the failures (M-14, B-23). `minimax-m3` still truncated at 65,536 and needs 131,072. |

## 9.4 What would change these recommendations

- A reviewed fixture set in which sonnet's kessler lead disappears, or in which pogo's rubric starts to discriminate.
- A real mission where sonnet misses a defect opus catches (against it) or where opus raises blockers sonnet correctly leaves alone (for it).
- A new model that clears the accuracy floor on a reviewer agent at lower latency than sonnet.
- A change in how OMP assembles the system prompt from agent and skill files.
- Anthropic or Fireworks changing prices or models (prices in `models.yaml` were never verified).

## 9.5 Things not to do

- Do not read the probe scores for glm and qwen against graded scores (M-11).
- Do not treat a "none" cell in the Fireworks-only matrix as "no Fireworks model could ever be good enough": it means none of the models and settings tried cleared the floor.
- Do not treat a ‡ cell as a recommendation.
- Do not change the grader (opus) without regrading the existing cases (I-9).
- Do not run `fill` in two terminals at once (I-8).
- Do not apply a tuned prompt without reading it: the tuner optimizes the metric, not the agent (section 7.7).
