# Changelog

All notable changes to Interstage are recorded here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Version 0.1.0 was tagged on 2026-10-17 but never published as a GitHub release; 0.2.0 is the first published release and includes everything in 0.1.0.

## [Unreleased]

### Fixed

- `nx.json` sets `"analytics": false`. nx's analytics prompt rewrote the tracked file the first time a command ran in an interactive terminal, adding `"analytics": true` and re-serialising the file, so a config file changed underneath whoever ran nx. The setting settles the preference, so nx neither asks again nor writes to the file.

## [0.3.0] - 2026-12-25

### Added

- `pao`: a documentation and release-facing prose writer, replacing `golden-record`. It derives docs from specs and code with `file:line` evidence, marks unknown sources, reports spec drift, and drafts or revises PR descriptions, release notes, `CHANGELOG` entries, blog posts, CLI and error text and commit messages against the repo's own prose baseline. It autoloads `is-prose-craft` and `is-api-documentation` and is an executor for `builder_done` (`plugins/interstage/extension/credits.ts`). Documentation, PR descriptions, release notes, `CHANGELOG` entries, blog posts, CLI and error-message text and commit-message text route to it as prose items, one deliverable per item.
- `is-prose-craft`: measures a draft's AI-writing tells against the repo's own committed prose, revises only the tells above the baseline rate, and returns the re-measured rate. `references/tells.md` holds the tell list.
- The builder and QA agents (curiosity, perseverance, tiger-team, booster, go-no-go, inspector) read the `ansible-playbook`, `ansible-convert` and `ansible-debug` skills on demand when the optional `ansible-skills` plugin is installed, so Ansible playbook, conversion and debugging work follows those skills. A missing plugin is never an error.
- ESLint across the workspace (`eslint.config.mjs`, `bun run lint`), with a `Lint` step in CI and lint folded into `bun run check`.
- `docs/fireworks-model-selection.md`: the Fireworks re-measurement, the output-cap artifact and the role recommendations it produced.
- `docs/evals-data/2026-12-22/`: the second `evals export` snapshot (582 rows, 44 profiles, 1,090 answers) covering the output-cap re-measurement and the graded Fireworks pass, with SHA-256 hashes in `MANIFEST.json`.

### Changed

- `evals/models.yaml`: the Fireworks output cap rises from 16,384 to 65,536, because the old cap truncated 22 reasoning rows to `No output`, which the matrix read as a provider error. `glm-5p3-flash` also moves to its correct omp id `fireworks/glm-5.3-flash`; `qwen4-max` and `minimax-m3p1-flash` are marked `omp: null` because omp cannot address them; `minimax-m3` is added as the deployable spelling of that family. The `reviewer` baseline moves to `sonnet` and `coder` to `glm-5p3-flash`, mirroring `modelRoles`.
- `evals/fill-plan.yaml` re-scoped to the re-measurement at the raised cap: `glm-5p3-flash` is graded, `minimax-m3` stays ungraded until its own 131,072-token ceiling is used.

### Fixed

- `evals optimize` re-scored the baseline model on every round and discarded the result. The baseline is now scored once, in the first evaluation, because a round is kept or dropped on the target's dev quality alone.
- `evals` reported a truncated answer as the provider error `No output`, which read as provider flakiness and hid the fix. A `finishReason: length` response is now named as truncation with its token cap and the file to raise (`evals/models.yaml`). It still counts as an error, so a model that returns nothing cannot clear the 10% gate and win on quality.

### Removed

- The `golden-record` agent, replaced by `pao`. Its name is gone from `AGENT_NAMES` and `EXECUTORS` (`plugins/interstage/extension/contracts.ts`, `credits.ts`) and from the docs; `evals/cases/golden-record.json` is now `evals/cases/pao.json`. The snapshots under `docs/evals-data/` keep the old name because they record runs made under it.

## [0.2.0] - 2026-12-19

### Added

- `tools/evals`: promptfoo-driven model and prompt sweep for the single-turn agents (pogo, kessler, inspector, golden-record, sojourner, ingenuity). Commands `check`, `estimate`, `fixtures`, `sweep`, `optimize` and `auto`; every paid command probes its models first and needs `--max-tokens` or `--max-cost`. Picks the fastest model within an accuracy tolerance of the current one (`--prefer speed|accuracy|cost`); prices are optional. Transient provider errors are retried on their own with long backoff, stages are checkpointed for `--resume`, and a baseline with provider errors blocks the recommendation. `fill` runs only the (agent, model) pairs in `evals/fill-plan.yaml` that have no data yet, without touching sweep results; `matrix` is an offline command that picks the best model for every primary and secondary priority (accuracy, speed, cost, reliability) under Claude-only, Fireworks-only and either pools. `export` writes a checksummed snapshot of every result (per-call CSV, model answers, state and config copies) to `docs/evals-data/<date>/`. Models and baselines live in `evals/models.yaml`; see `docs/EVALS.md` and the reference book in `docs/evals-book/`.
- `/interstage:resume`: moves a paused or halted mission back to running and asks CAPCOM to hand it to Houston.
- CAPCOM is shown a snapshot of the mission state read from disk (active mission, items, pending approvals, parked missions) at the start of every turn, and the active mission is remembered in `<state dir>/active-mission` so a restart resumes the right one.
- `set_status` accepts `aborted`; CAPCOM may close any mission as `complete` or `aborted` for the user.

### Changed

- Fewer lockouts, after a run where CAPCOM could not read mission state, answer Houston, honor a direct user instruction or clear a stale mission, and Houston could not run `ssh`:
  - CAPCOM has no tool or bash block and no spawn restriction; its persona delegates by default and says how to reach `mission` (it is only a bash command in current OMP, which the old block made unreachable).
  - Houston may start while a mission is paused or halted; a budget halt lifts itself when the budget is raised; `create` parks a still-running mission as `paused` instead of refusing; budget and breaker halts record `haltCause`.
  - Flight and Houston bash may run any program; only file writes by redirect, here-document or `tee` are refused.

### Fixed

- The CI workflow (`.github/workflows/ci.yml`) never ran: two step names contained an unquoted `: `, which is invalid YAML, so GitHub started no jobs and every run since 2026-10-17 ended as a failure. The names are quoted. The `CI` entry under 0.1.0 below describes the intent; this is the first release in which it runs.

## [0.1.0] - 2026-10-17

### Changed

- Flight and Houston `task` calls that spawn an executor must set `isolated: true` and name the task exactly its TODO id (flat and `tasks` batch forms), and `set_status complete` requires at least one item with every item `done`.
- Process evidence: `transition` now requires recorded spawns (executor for builder results, `go-no-go` and `inspector` for verification results) and, for `integrate_ok`, a recorded task-branch merge newer than `builder_done` and a commit whose subject starts with `<ID>: `. Flight and Houston bash is limited to git and read-only inspection.
- Token budgets count billable tokens (`input + output + cacheWrite`) and exclude cache reads, which made a budget grow with conversation length squared. Status and the budget view show cache reads separately; usage records missing the token fields are reported as malformed.

### Added

- Marketplace catalog `.omp-plugin/marketplace.json` with six plugins: the core plugin `interstage` and the packs `interstage-observability`, `interstage-web`, `interstage-data`, `interstage-ops` and `interstage-forge`.
- Core plugin extension: the `--interstage` flag and `/interstage:launch`, the CAPCOM persona, runtime-only OMP overrides, the `mission` tool and mission state under `.interstage/`, steering packets, token budgets, the circuit breaker, autonomy gates A to G enforced by tool and spawn hooks, and the layered config (`interstage.yml` for the user, `.interstage/config.yml` per project).
- Commands: `/interstage:init`, `launch`, `status`, `abort`, `doctor` (extension) and `plan`, `import`, `promote` (markdown prompts), plus the `chunk-conversation.sh` import script.
- Agents: houston, flight, fido, pogo, hubble, sojourner, ingenuity, curiosity, perseverance, orbiter, go-no-go, inspector, kessler, tiger-team, booster and golden-record.
- Core skills (prefixed `is-`) for specification, review, verification, testing, debugging, migration, security, documentation and release, plus pack skills for observability, web, data, ops and authoring (`is-forge`), recorded in `skills.manifest.json` with upstream credit in `THIRD_PARTY_NOTICES.md`.
- `tools/validate`: validator for the marketplace catalog, plugin manifests, MCP config, commands, skills, agents, the skills manifest, third-party notices, TODO files and content lints.
- `tools/generators`: Nx generators `skill`, `agent` and `pack`.
- `install.sh`: installer wrapper around `omp plugin` with `--packs`, `--all-packs`, `--dry-run`, `--uninstall` and `--help`.
- Documentation: `README.md`, `docs/USAGE.md`, `docs/AUTHORING.md`, `docs/DESIGN.md`, `docs/PLAN.md`, `docs/CONTRACTS.md` and `CONTRIBUTING.md`.
- CI that runs validation, typechecking, tests and shellcheck on Linux and macOS.
