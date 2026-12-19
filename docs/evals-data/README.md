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
