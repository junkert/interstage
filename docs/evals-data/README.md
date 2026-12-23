# Evaluation data snapshots

> Landing page: [../EVALS-INTRO.md](../EVALS-INTRO.md).

Each dated folder is a complete, self-checking snapshot of everything the evaluation harness (`tools/evals`) produced, written by `evals export`. The live state lives in `.interstage/evals/`, which is git-ignored, so these snapshots are how results survive a clean checkout. The reference book that explains them is `docs/evals-book/`.

```bash
bun run tools/evals/src/cli.ts export                 # writes docs/evals-data/<today, local date>/
bun run tools/evals/src/cli.ts export --out /somewhere/else
```

## 2026-12-18

The sweep of 2026-12-12 and 12-13, the prompt tuning, and the gap-fill run of 12-18. Size about 5.2 MB.

| Path | What it is |
|---|---|
| `MANIFEST.json` | When it was written, the git commit and whether the tree was dirty, bun and promptfoo versions, counts, and the size and SHA-256 of every file |
| `rows.csv` | **One line per stored call (486).** Columns: agent, source (screen, full or fill), model, provider, case, kind, repeat, format, recall, rubric, quality, latency_ms, in_tok, out_tok, grader_in_tok, grader_out_tok, error, failures. `failures` holds the failed assertions' reasons joined with ` \|\| `, and contains commas and line breaks, so parse it as CSV |
| `profiles.csv` | **One line per (agent, model) (34)**: the statistics the matrix uses: quality, defect and clean quality and rubric, error rate, p50, p90, slowest, spread, cost per call, mean output tokens, and whether the data is graded |
| `responses.jsonl.gz` | **Every model answer promptfoo recorded (946),** one JSON object per line, gzipped: run directory, agent, stage, model, case, repeat, the answer text, latency, tokens, success, failure reason, error, and each assertion's metric, pass flag and the grader's stated reason. Includes superseded early runs; see chapter 5 of the book |
| `state/latest/` | The sweep's per-agent results (`<agent>.json`) |
| `state/checkpoints/` | The sweep's stage rows (`<agent>/screen.json`, `full.json`). **These, with `state/extra/`, are the canonical data.** |
| `state/extra/` | Filled pairs (`<agent>/<model>.json`) and `spend.json`, the fill run's ledger |
| `state/optimize/` | The tuner's `result.json`, `best.md` and `variant-round-N.md` per agent |
| `state/matrix.md`, `state/report.md` | The generated priority matrix and sweep report |
| `config/models.yaml`, `agents.yaml`, `fill-plan.yaml` | The configuration the runs used |
| `config/cases/` | The fixtures (test cases), including fido's unused set. `kessler.json` differs from the version the runs used by one inserted underscore in each of two fake Stripe keys, so that secret scanners do not flag it; see incident I-10 in the book |
| `config/system-prompts/` | The exact system prompt each model received, per agent |

## 2026-12-22

The output-cap re-measurement and the graded Fireworks pass of 12-20 to 12-22, and the role changes it
produced. Size about 7.3 MB, **582 rows, 44 (agent, model) profiles, 1,090 model answers**. The tree is the
same as 2026-12-18 (see the table above); what differs:

- **Every Fireworks candidate was measured at a 65,536-token output cap**, up from 16,384, and
  `minimax-m3` was added at that cap. All 23 error rows here read `No output` and every one sits exactly at
  its model's declared `maxTokens` (deepseek 11 at 16,384, minimax-m3 4 at 65,536, minimax-m3p1-flash 8 at
  16,384): they are the cap, not the models. `glm-5p3-flash` at 65,536 has no errors at all. See M-14 and Q9
  in the book.
- **`glm-5p3-flash` is graded on all six agents**, mean quality 0.812 — the highest here — and took the
  `coder` and `reviewer` roles. Graded means for comparison: sonnet 0.779, opus 0.755, haiku 0.658,
  minimax-m3p1-flash 0.652, deepseek-v4p1-flash 0.609. The reasoning behind each role is in
  [../fireworks-model-selection.md](../fireworks-model-selection.md).
- **The error text still says `No output`** because these rows were written before the fix recorded as B-23,
  which reports truncation as `truncated: stopped at the <n>-token output limit ...` and flags the row.
  Rows written after it carry the new text. The graders' own reasons already described the answers as "only
  a truncated thinking trace".
- `state/optimize/` still holds the two failed tuning attempts (pogo, inspector), unchanged from 12-18.

## Quick queries

```bash
cd docs/evals-data/2026-12-18

# mean quality per model, full stage
sqlite3 :memory: ".mode csv" ".import rows.csv rows" \
  "select model, count(*) n, round(avg(quality),3) q from rows where source='full' group by 1 order by q desc;"

# read one answer
gzip -dc responses.jsonl.gz | jq -r 'select(.agent=="kessler" and .model=="sonnet" and .caseId=="kessler-defect-1" and (.stage|startswith("full"))) | .output'

# verify a file against the manifest
jq -r '.files[] | select(.path=="rows.csv") | .sha256' MANIFEST.json; shasum -a 256 rows.csv
```

## What is not here

- promptfoo's own database, `~/.promptfoo/promptfoo.db` (97 MB at the time), which also holds the prompts and inputs. The answers and grader reasons are in `responses.jsonl.gz`; the inputs are in `config/cases/`; the system prompts are in `config/system-prompts/`.
- API keys, of course.
