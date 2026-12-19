# How the generated parts of the book were built

The prose chapters are hand-written. The tables in chapters 6 and 7 and in appendix A were generated from the data snapshot (`docs/evals-data/2026-12-18/`) so that no number is retyped.

- `gen-appendix.ts`: per-case, screen/full, fixture and run-log fragments.
- `gen-pivots.ts`: the cross-agent pivots (quality, p50, p90, errors, cost, output tokens, spread, defect, clean), the screen-to-full swing table and the cheapest-eligible table.
- `gen-profiles.ts`: the all-profiles table of appendix A.1.
- `speed.ts`: the latency against output-tokens analysis (section 7.2); prints a table.
- `check-claims.ts`: checks the figures typed into the prose against `profiles.csv`.
- `ch06-source.md`, `ch07-source.md`: the chapters with `<!--include:file-->` markers where a generated fragment goes.
- `build.sh`: regenerates the fragments and splices chapters 6 and 7.

These scripts are throwaway quality (loose types, hard-coded paths and agent lists, written once). They are kept so the tables can be regenerated from a newer snapshot, not as maintained tools. Appendix A was assembled with a one-off shell block that concatenated the fragments with the configuration files and the tuning results; its layout is in the file itself.
