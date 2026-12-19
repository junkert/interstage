# The Interstage model and prompt evaluation: a reference book

> Landing page and AI loading prompt: [../EVALS-INTRO.md](../EVALS-INTRO.md).

This is the complete record of one project: finding, for each Interstage agent, the best model and prompt across Claude (Anthropic) and Fireworks models, with a harness that can be rerun. It was done between 2026-12-12 and 2026-12-18 on one machine, with one operator and one AI coding assistant working together in a terminal.

It is written to be read years later by someone who was not there. It says what was asked, what was built, exactly how the data was collected, what the data says, what went wrong, and what is still unknown. Every number has a source in the data snapshot, and every claim that I could not verify is marked `[INFERENCE]`.

## How to read it

| If you want to... | Read |
|---|---|
| Know the answer in five minutes | The summary below, then [chapter 9](09-recommendations.md) |
| Understand why we measured what we measured | [Chapter 3, method](03-method.md) |
| Rerun the evaluation when a new model ships | [Chapter 10, runbook](10-runbook.md) |
| Check a specific number | [Chapter 6](06-results-by-agent.md) (per agent), [chapter 7](07-results-cross-cutting.md) (across agents), [appendix A](appendix-a-data-tables.md) (every table) |
| Find the raw data | [Chapter 5](05-data-collection.md) and `docs/evals-data/2026-12-18/` |
| Learn what we got wrong | [Chapter 8](08-problems-bugs-and-incidents.md) |
| Look up a term | [Appendix B](appendix-b-glossary-and-faq.md) |

## Chapters

1. [Goals, context and what was in scope](01-goals-and-context.md)
2. [Timeline](02-timeline.md): what happened and when, from file timestamps
3. [Method](03-method.md): the design, its rationale and the alternatives we rejected
4. [The harness](04-harness.md): architecture, modules, commands, state, tests
5. [Data collection](05-data-collection.md): runs, schemas, provenance, how to query
6. [Results by agent](06-results-by-agent.md)
7. [Cross-cutting results](07-results-cross-cutting.md): cost, speed, reliability, accuracy split, tuning, the priority matrix
8. [Problems, bugs and incidents](08-problems-bugs-and-incidents.md)
9. [Recommendations and open questions](09-recommendations.md)
10. [Runbook](10-runbook.md)

Appendices: [A, data tables](appendix-a-data-tables.md); [B, glossary and FAQ](appendix-b-glossary-and-faq.md).

Related documents in `docs/`: [EVALS.md](../EVALS.md) is the short usage guide; [EVALS-FINDINGS.md](../EVALS-FINDINGS.md) is the findings report written during the work (it overlaps with this book and has the day-by-day edits). The data is in [evals-data](../evals-data/README.md).

## Summary

**What was evaluated.** Six of the sixteen Interstage agents (pogo, kessler, inspector, golden-record, sojourner, ingenuity), the ones whose job is a report produced from inputs that fit in one message. Ten agents need tools, a worktree or the network and were not evaluated. Candidates were opus, sonnet and haiku (Claude) and deepseek-v4p1-flash, minimax-m3p1-flash, glm-5p3-flash and qwen4-max (Fireworks); kimi-k3 was screened out before the run on latency alone.

**How.** An LLM wrote six test cases per agent (four with planted defects, two clean). Every candidate answered every case, once in a cheap screen and then twice for the best few. Each answer was scored on format, recall of the planted defects, and an opus-graded rubric. Speed is the median wall-clock time of one call. 486 stored calls, 946 archived answers, about $42 of recorded spend.

**What we found.**

| Finding | Confidence |
|---|---|
| **Sonnet can replace opus as the reviewer for kessler and pogo.** It matched or beat opus on aggregate quality and was 8% to 23% faster at 0.47x to 0.55x the cost. | Good for kessler, weak for pogo (see below) |
| **Inspector is a close call between opus and sonnet.** They tie on the aggregate (0.8106 against 0.8056). Opus finds more of the planted defects (0.97 against 0.85 on defect cases); sonnet raises far fewer false alarms (0.72 against 0.50 on clean cases). Sonnet is 1.8x faster. | Moderate |
| **Haiku stays the scout.** It is the fastest and as accurate as sonnet on sojourner. It is not accurate enough for any reviewer or coder agent: it misses the accuracy floor on pogo, inspector, kessler and golden-record by 0.04 to 0.12. | Moderate to good |
| **No Fireworks model is a good substitute for a Claude model on the reviewer agents.** Deepseek and minimax score 0.31 to 0.71 against floors of 0.61 to 0.76, with up to 33% errors. They do find the planted defects but also raise false alarms on clean inputs. | Moderate |
| **Fireworks models are not slow per token. They write far more tokens.** Deepseek generates a median 251 tokens/s against haiku's 223, but writes a median 9,594 output tokens per answer against haiku's 4,645 (reasoning tokens are counted). Within each model with at least 70 calls, the correlation between output tokens and latency is 0.91 to 0.99. | Good (measured, 464 calls) |
| **The 12 primary/secondary priority orderings almost never change the answer.** With Claude only, one agent (ingenuity) depends on the priority. | Moderate |
| **Prompt tuning for haiku did not work.** Both attempts (pogo, inspector) were rejected on the holdout. The tuner also learned to game the recall metric. | Moderate |
| **The scorers have real limits.** Pogo's rubric cannot tell models apart (0.00 to 0.18 for everyone). Clean-case rubrics fail for nearly every model. The fixtures are model-written and were never human-reviewed. | Good (this is a known weakness) |

**What to do.** Move kessler and pogo to sonnet after trying it on real missions. Decide inspector separately (it is the verification gate, so I would keep opus there). Keep scouts on haiku. Review the fixtures before trusting any further result. Details and the reasoning are in [chapter 9](09-recommendations.md).

**What was not done.** The ten agentic agents (including every planner and orchestrator) were not evaluated. Fixtures were never human-reviewed. Most claims rest on 12 calls per model per agent. Kimi was never run. The chat-subscription route was considered and not tried. Nothing in the repository's agents, skills or configuration was changed by this work; the harness, configs, fixtures and docs are uncommitted at the time of writing.

## A note on tone and honesty

This book records mistakes (including the assistant's) next to results, because a result you cannot trace to its method and its failures is not worth much. Chapter 8 lists every bug, every measurement problem and every incident, with the evidence that found it.
