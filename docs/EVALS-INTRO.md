# Start here: the Interstage model and prompt evaluation

This page is the landing point for everything the evaluation produced: a reference book, a data snapshot and a harness. It has two jobs. The first is to give an AI assistant a prompt that loads the book into its context correctly, so it can **update** the book, **answer questions** about it, or **optimize agents** (the best model and an optimized prompt for each). The second is to tell a human what is here and in what order to read it.

## Prompt for an AI assistant

Copy everything in the block below into a new session (or tell an assistant that can read files: "Read `docs/EVALS-INTRO.md` and follow the section *Prompt for an AI assistant*"). Fill in the last line.

````text
You are joining a project that already did a large evaluation. Your first job is to load its
record into your context, in the order below, before you answer or change anything.
Paths are relative to the repository root (the interstage repository, branch main).

WHAT THE PROJECT IS
The Interstage plugin has 16 agents. A promptfoo-based harness (tools/evals) measured, for the
6 agents whose work fits one prompt (pogo, kessler, inspector, pao, sojourner,
ingenuity), which model is the best across Claude (opus, sonnet, haiku) and Fireworks models
(deepseek-v4p1-flash, minimax-m3p1-flash, glm-5p3-flash, qwen4-max). The owner's priority is
speed and accuracy over price, and he is cost-sensitive about paid runs. The result is a 13-file
book plus a checksummed data snapshot. Everything in the book was verified against the data;
anything unverified is marked [INFERENCE].

STEP 1. LOAD, IN THIS ORDER (read whole files, do not skim)
 Always:
  1. docs/EVALS-INTRO.md                      (this file: map, rules, workflows)
  2. docs/evals-book/README.md                (index and summary of findings)
  3. docs/evals-book/09-recommendations.md    (what to change, next steps, open questions)
  4. docs/evals-book/appendix-b-glossary-and-faq.md
 Then, by task:
  Questions:  docs/evals-book/06-results-by-agent.md, 07-results-cross-cutting.md,
              08-problems-bugs-and-incidents.md. Open appendix-a-data-tables.md or 03-method.md
              sections when a question needs a table or the reason behind a design choice.
  Update:     every chapter 01 to 10 and both appendices, plus docs/evals-book/_build/README.md
              and docs/evals-book/10-runbook.md before touching anything.
  Optimize:   03-method.md, 06-results-by-agent.md (the target agent's section and its
              neighbours), 07-results-cross-cutting.md (sections 7.2, 7.4, 7.7, 7.8),
              08-problems-bugs-and-incidents.md, 10-runbook.md (scenarios B, D, E), then the
              agent's files listed in "Optimize agents" in docs/EVALS-INTRO.md.
 Data (open on demand, never paste whole): docs/evals-data/2026-12-18/ . profiles.csv (34 rows,
  one per agent and model), rows.csv (486 calls), responses.jsonl.gz (946 answers; use
  `gzip -dc ... | jq`), config/system-prompts/<agent>.txt, config/cases/<agent>.json.

STEP 2. CONFIRM YOU LOADED IT
 Reply with: (a) six lines on what was measured, how, and what was found; (b) the five biggest
 weaknesses of the evidence (read chapter 8 and section 3.15); (c) the files you loaded. Then
 wait for my request unless it is already written below.

RULES THAT ALWAYS APPLY
 - Every number you state comes from the book or the data. Cite chapter and section
   (for example "6.2") or file. If the data does not say, say "the data does not cover this".
   Mark your own reasoning that the data does not prove with [INFERENCE].
 - State confidence the way the book does (good / moderate / weak) and why. Remember the
   result is a single-turn proxy for real agent work, and the fixtures were never human-reviewed.
 - MONEY. Never start a paid command (sweep, optimize, fill, fixtures, auto) without my say-so.
   Before asking, show: the exact command, `evals estimate` or `evals fill --dry-run` output,
   the cap, and run `ps aux | grep -E "cli.ts|promptfoo"` to confirm nothing is already running
   (a duplicate run happened once, incident I-8). Always pass a cap (--max-cost, --max-tokens
   or --total-cap). Load API keys exactly as chapter 10, section 10.1 says, and never print them.
 - Do not change the grader model (opus) or the fixtures' scoring without regrading everything.
 - Do not edit evals/cases/*.json to set "reviewed": true. A human must review them.
 - Do not apply a tuned prompt (--apply) or change any agent file or modelRoles setting
   without showing me the diff and getting my approval. Do not commit unless I ask.
 - Do not overwrite a data snapshot. Write a new dated folder with `evals export`.
 - Style for code in tools/evals: extensionless imports, no `any`, no `ReturnType<typeof f>`,
   no inline-cast member access, no tiny one-use wrappers. Run
   `cd tools/evals && bunx tsc --noEmit -p tsconfig.json && bun test` after code changes.

MY REQUEST
 Mode: <QUESTIONS | UPDATE | OPTIMIZE>
 <write the request here, for example: "Which model should run kessler if speed matters most
 and I only use Claude?" or "Add the results of the glm and qwen reruns" or "Optimize pogo
 for sonnet; keep opus as the reference">
````

## What this is, in five sentences

Between 2026-12-12 and 2026-12-18 an operator and an AI assistant built a harness (`tools/evals`) that asks each model to do each agent's job on six test cases and scores the answers for format, recall of planted defects and an LLM-graded rubric. They ran 486 stored calls (946 archived answers) for about $42 and found that sonnet can replace opus for kessler (good evidence) and pogo (speed evidence only), that inspector is a close call that favours keeping opus, that haiku stays the scout, and that no Fireworks model clears the accuracy floor on a reviewer agent. They also found that Fireworks models are not slow per token but write two to three times more tokens, that the screening stage overstates quality by 0.18 on average, and that their one attempt at prompt tuning for haiku failed. The weakest point is the test cases: a model wrote them and no human has reviewed them. The book records all of this with its method, its mistakes and a runbook, so the work can be checked, repeated and extended.

The short version with confidence levels is in [the book's README](evals-book/README.md#summary). The decisions and their risks are in [chapter 9](evals-book/09-recommendations.md).

## What is where

| Path | What it is | Size |
|---|---|---|
| `docs/EVALS-INTRO.md` | This page | |
| `docs/evals-book/` | The reference book: README, chapters 1 to 10, appendices A and B | 225 KB, 13 files |
| `docs/evals-book/_build/` | The scripts that generated the book's tables, and the chapter sources with include markers. Throwaway quality; see its README | |
| `docs/evals-data/2026-12-18/` | The data snapshot: per-call CSV, per-model profiles, every model answer, harness state, configuration, fixtures, system prompts, SHA-256 manifest | 5.2 MB |
| `docs/EVALS.md` | The short usage guide for the harness commands | |
| `docs/EVALS-FINDINGS.md` | The findings report written during the work (81 KB). The book is later and corrects it; use the book | |
| `tools/evals/` | The harness: about 2,600 lines of TypeScript, 80 tests | |
| `evals/` | Configuration: `models.yaml`, `agents.yaml`, `fill-plan.yaml`, `cases/` (the fixtures) | |
| `plugins/interstage/agents/<agent>.md` | The agent prompts that are under test. Their `model:` front matter names a role (for example `@reviewer`), not a model | |
| `.interstage/evals/` | The live state of the harness. Git-ignored, so `evals export` is how results survive | |

The book's chapters, in one line each:

| Chapter | Answers |
|---|---|
| 1 Goals and context | What was asked, the 16 agents, the candidate models, scope decisions |
| 2 Timeline | What happened and when, from file timestamps; spend by phase |
| 3 Method | Metrics, fixtures, grader, stages, selection rule, matrix, tuning, decision log, threats to validity |
| 4 Harness | Architecture, modules, commands, state on disk, resilience, tests, how to extend |
| 5 Data collection | Every collection event, schemas, which data is canonical, how to query it |
| 6 Results by agent | One section per agent: fixtures, every model's numbers, what the answers looked like, the choice |
| 7 Cross-cutting | Spend, speed, reliability, accuracy split, screen bias, cost for accuracy, tuning, the priority matrix |
| 8 Problems | 13 measurement problems, 22 bugs, 10 incidents, 11 assistant mistakes, lessons |
| 9 Recommendations | What to change and how sure, next steps in order, open questions, what to avoid |
| 10 Runbook | Prerequisites, pre-flight checklist, scenarios A to H (H is the pre-publish scan), fixture review checklist, troubleshooting |
| A Data tables | All 34 profiles, per-case tables, fixture catalog, run log, configs, tuning results |
| B Glossary and FAQ | Terms and common questions |

## Three ways to use it

### 1. Ask questions

Load the "Questions" set from the prompt. Good questions are specific: "Why was haiku rejected for kessler?", "What does inspector's tie hide?", "Which Fireworks model is closest to the floor on golden-record (now pao), and how far?". The assistant should answer from chapters 6 to 9, cite sections, quote the confidence, and use appendix A or the data files for exact numbers. If a question is outside the data (a model never tested, an agent not covered), the right answer is "not measured" and a pointer to what would measure it (chapter 9, questions Q1 to Q9).

### 2. Update the book

Updating is needed when a new model ships, fixtures are reviewed, a rerun is done or a recommendation is acted on. The procedure that keeps the book consistent:

1. **Snapshot first.** `bun run tools/evals/src/cli.ts export` writes a new dated folder in `docs/evals-data/`. Never edit or delete the old one: the book cites it.
2. **Run what needs running** using the runbook (chapter 10, scenarios A to D) and the money rules in the prompt.
3. **Regenerate the generated parts.** `docs/evals-book/_build/build.sh <new snapshot>` rebuilds the tables of chapters 6 and 7. Its scripts hard-code the snapshot path and agent list in places, so read `_build/README.md` first and expect to edit constants. Appendix A is assembled from the same fragments by hand.
4. **Edit the prose.** Append to the timeline (chapter 2) instead of rewriting it. Continue the ID series (the next free IDs are M-14, B-23 and I-11; check chapter 8 for the current highest). Record any mistake the assistant made in section 8.4. Update the README summary and chapter 9, and say what changed and why.
5. **Verify.** `bun run docs/evals-book/_build/check-claims.ts` checks the numbers typed into the prose against `profiles.csv` (extend its list for new claims). Check that relative links resolve, that no `<!--include:` marker is left, and in `tools/evals` run `bunx tsc --noEmit -p tsconfig.json && bun test`.
6. Update this page if files, sizes or the next steps changed.

Conventions: numbers come from the data, never from memory; `[INFERENCE]` marks anything unverified; confidence is stated as good, moderate or weak; mistakes are recorded, not hidden.

### 3. Optimize agents: the best model and prompt for each

This is the purpose the whole harness exists for. Two separate questions:

**Which model?** Use the matrix, which is offline and free: `bun run tools/evals/src/cli.ts matrix --primary <accuracy|speed|cost|reliability> --secondary <...> --model-api <claude|fireworks|any>`. Read the cell with chapter 7.8 and chapter 6 for the agent, check the daggers (‡ below the accuracy floor, † fewer than 12 calls), and remember that a recommendation is a shortlist item to confirm on real missions. Current answers are in [chapter 9](evals-book/09-recommendations.md).

**Which prompt?** The approach, grounded in what already worked and failed:

1. **Pick the agent and the target model together.** The most promising pairs are in chapter 9, section 9.2: haiku on kessler and golden-record (now pao), both graded near-misses that are about twice as fast, and deepseek or minimax with a lower reasoning effort (their latency comes from output length, section 7.2). Check that the scorer can see the improvement: pogo's rubric cannot discriminate (M-1), so a pogo prompt change is not measurable until its fixtures and rubric are fixed.
2. **Read the failure, not just the score.** In `rows.csv`, filter the agent and model, then read the `failures` column and the answers in `responses.jsonl.gz` (recipes: book section 5.6). Typical failure modes are in chapter 6: missed planted defects, false alarms on clean inputs, missing headings, answers cut off at the token cap, answers that cite the right place in different words.
3. **Read the current prompt as the model gets it.** The evaluated text is `docs/evals-data/2026-12-18/config/system-prompts/<agent>.txt` (the agent file's body plus its autoloaded skills). The source is `plugins/interstage/agents/<agent>.md` and `plugins/interstage/skills/<skill>/SKILL.md`. **[INFERENCE]** OMP's real skill-injection format was never verified (M-13).
4. **Change only what is allowed.** A variant must keep the section list, the `## Operating rules` block byte for byte and the required output headings, and pass the repository content lint (`bun run validate` or the nx `validate` target). Do not make the model copy text from the input to raise recall: that is how the one tuned inspector variant gamed the metric (section 7.7).
5. **Measure on held-out cases.** `evals optimize --agent <name> --model <faster-model-id> --rounds 3 --max-cost 12` proposes revisions, scores them on the `dev` cases and accepts one only if it beats the original on `holdout` for the target model and does not regress the baseline model (section 3.11). Budget about $7 per agent. Read `.interstage/evals/optimize/<name>/best.md` and the stated reason; never use `--apply` without reading the diff.
6. **Confirm, then change the role.** A better prompt plus a faster model is still a proxy result. Try it on two or three real missions, then change `modelRoles` in `~/.omp/agent/config.yml` (the harness never writes it).

**Known limits before optimizing:** fixtures unreviewed (M-5, top risk); most pairs rest on about 12 calls (6 cases, 2 repeats); opus is both a candidate and the grader on three agents, which could bias the scores (3.15); `optimize` cannot yet target pairs created by `fill` (B-18); tuning haiku failed twice before (section 7.7); pao has no stored scores, because the stored baselines predate the merged prompt and its 10-case fixture, so drift detection on pao is unmeasured until a capped `evals fill` runs.

## Ready-made requests

| Mode | Request to write after "MY REQUEST" |
|---|---|
| Questions | "Summarise the evidence for moving kessler to sonnet, then list what would make you retract it." |
| Questions | "I only use Claude and care most about speed, then accuracy. What does each of the six agents get, and which cells are weak?" |
| Questions | "Which results should I not trust, and why?" |
| Update | "I reviewed the pogo fixtures and set reviewed: true. Rerun pogo, export a new snapshot and update chapters 6, 7 and 9." |
| Update | "A new model, <id>, shipped. Add it with runbook scenario B, cap $10, and update the matrix and recommendations." |
| Optimize | "Optimize kessler for haiku. Start with failure analysis from the data, propose a variant, and show me the cost before running anything." |
| Optimize | "Test whether a lower reasoning effort makes deepseek competitive on pao (question Q1). Plan it, estimate it, do not run it yet." |

## State of the work, and what to trust

- **Nothing is committed.** The book, the data, the harness and the configuration are uncommitted working-tree files. Commit them (the repository's convention is the `commit` eval namespace) before relying on them.
- **The strongest result** is kessler on sonnet. **The weakest** are pogo (speed only) and everything about the ten agentic agents (not evaluated).
- **The top open risk** is that the fixtures were written by a model and never reviewed by a person. Reviewing them (runbook 10.4) is step 1 of chapter 9's plan.
- **Data goes stale.** Models, prices and Fireworks behaviour change; the book says what would change its recommendations (9.4).
- The harness and book were written by an AI assistant working with the operator, and the book lists the assistant's own mistakes (8.4) next to the results.

## Keeping this page true

If you add a chapter, a snapshot or a command, update the load list in the prompt, the file table and the chapter table above. A prompt that names a file that does not exist is worse than no prompt.
