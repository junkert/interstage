# 8. Problems, bugs and incidents

Three kinds of things went wrong. **Measurement problems** (M-) limit what the numbers mean. **Bugs** (B-) were defects in the harness that could have produced wrong results. **Incidents** (I-) were events around the work: keys, money, limits, and human or assistant mistakes. Each entry says what happened, the evidence, the effect, and the status. Items marked **open** are not fixed.

## 8.1 Measurement problems

| ID | Problem | Evidence | Effect | Status |
|---|---|---|---|---|
| M-1 | **Pogo's rubric does not discriminate.** Rubric means: opus 0.12, sonnet 0.18, haiku 0.00. | Grader reasons for three failing opus answers: all three found the three planted defects and also raised extra gating findings on items the fixture calls sound; the rubric fails answers that do. Fixture written by opus; strong models independently raise the same extra issues. | Pogo's "sonnet wins" is a speed result only. On the holdout haiku and opus tied at 0.593. | **open**: fix the fixtures' "sound" claims, rerun pogo (about $6) |
| M-2 | **Recall is a string match** (`icontains` of the planted locator). It credits mentioning a place without understanding, and gives nothing for a correct paraphrase. | Ingenuity: sonnet recall 0.04, defect rubric 0.93. Inspector: opus recall 0.92 against sonnet 0.75 at equal rubric. | Recall and rubric disagree on ingenuity, so the composite hides a 2x rubric gap. The tuner also learned to exploit it (section 7.7). | open (the rubric is the stricter signal; consider a judged recall) |
| M-3 | **The screen overstates quality and is noisy.** 17 of 18 models scored lower at the full stage, by 0.18 on average; cheaper models fall further. | Section 7.5. | Survivors for the full stage were chosen on a poor predictor; haiku on golden-record and kessler looked hopeless and weren't. | mitigated by the fill run |
| M-4 | **Small samples.** Six cases per agent, 12 calls per model at best, 6 for the Fireworks fill pairs, 2 clean-case calls for those. | Throughout. | Differences under about 0.1 are ties. Holdout of 3 cases moved opus by 0.19 on a prompt tweak. | inherent |
| M-5 | **Fixtures are model-written and were never human-reviewed.** | `reviewed: false` on all 42. | A wrong locator or "sound" claim skews every score for that agent (M-1, M-9). | **open; first priority** |
| M-6 | **Opus is candidate and grader** on pogo, kessler and inspector. | Config. | Self-preference could favor opus; it worked against sonnet's win, so it does not explain it. | accepted |
| M-7 | **Empty answers are not always counted as errors.** Three minimax answers with 8,061, 11,785 and 12,767 tokens returned nothing and were classed as assertion failures; one full-stage minimax answer at 16,384 tokens (`ingenuity-clean-2`) also is not recorded as an error. | promptfoo database; `rows.csv`. | Error rates understate; the 10% gate can pass a model that returns nothing 1 call in 12. The `truncated` flag now marks these rows (B-23), so they can at least be counted. | **open** |
| M-8 | **Latency is wall-clock under four concurrent requests**, with provider load, time of day and region uncontrolled. | Method. | Differences of a few seconds are not meaningful (kessler sonnet 54.3 s against opus 58.7 s). | inherent |
| M-9 | **Clean cases fail for almost every model.** Haiku scores exactly 0.50 on the clean cases of four agents; opus 0.50 on inspector; every model 0.50 on ingenuity's. | Section 7.4. | Either models over-report or the clean fixtures are not clean (same question as M-1). Clean cases are one third of the weight. | **open** (review the clean fixtures first) |
| M-10 | **The aggregate hides a defect-versus-clean trade-off.** Inspector: opus 0.97 and 0.50, sonnet 0.85 and 0.72, equal aggregate. | Sections 6.3 and 7.4. | Which model is "better" depends on the cost of a missed defect against a false alarm; the matrix cannot show it. | open (a defect-only accuracy option for the matrix is proposed) |
| M-11 | **Quality is not comparable across stages or with ungraded probes.** Screen quality is format plus recall; probe quality likewise. | Section 3.3. | Probe scores (glm 0.92, qwen 1.00) must not be read against graded scores. | documented |
| M-12 | **Matrix cells on a band edge or thin data can flip.** The tie bands are my choices. | Section 7.8: ingenuity's accuracy-first cell (gap 0.0533 against 0.05). | A different band changes three cells. | accepted; marked † |
| M-13 | **Skill injection format is a guess.** | `systemPrompt()` appends skills in declaration order; OMP's real format is undocumented here. | Unknown; could change any agent's behavior, inspector most (three skills, a 4,958-token prompt). | open [INFERENCE] |
| M-14 | **The output cap is scored as a model failure.** Every provider error in the dataset sits at exactly `maxTokens`: 22 rows, all with `outTok == 16384` and error `No output`. | The rows in `extra/` and `checkpoints/`; `omp models find` gives the same models 131,072 (glm, minimax) and 384,000 (deepseek) at runtime. Re-run at 65,536, `glm-5p3-flash` returned **every** call: 0 errors in 36 ungraded and 72 graded calls. | Every Fireworks quality score in chapters 6 and 7 is a floor, not a measurement, and "no Fireworks model clears the floor" was an artifact of the cap (Q9). | caps raised in `models.yaml` and `glm-5p3-flash` re-graded (12-20); **open in code** (B-23) |

## 8.2 Bugs

### Fixed during the work

| ID | Bug | Effect | Evidence and fix |
|---|---|---|---|
| B-1 | Any promptfoo assertion failure was counted as a provider error. | Inflated error rates; models wrongly dropped. | promptfoo fills `error` with the assertion message on a plain assertion failure (`failureReason` 1). Now only `failureReason` 2 (or a response-level error) is a provider error. Test in `promptfoo.test.ts`. |
| B-2 | Anthropic `max_tokens` was 8,192. | Opus and sonnet reports were cut off and failed the format check. | Raised to 16,384 in `models.yaml` (12-12 22:19). |
| B-3 | promptfoo templated the fixtures. | Kessler's `kessler-defect-4` contains `${{ secrets.X }}`; Nunjucks failed with "expected variable end" (a "Template render error") for every model (opus showed 17% errors). 11 archived answers contain only the stack trace. | `PROMPTFOO_DISABLE_TEMPLATING=true` in the run's environment (12-13 08:16); verified against promptfoo with haiku. |
| B-4 | Fido scored 0 on format for every model. | An invalid result: its output (a full SPEC and TODO) is over 16k tokens inlined and its two modes need different headings. | Reclassified agentic (12-13 08:16); its stored result and checkpoints were deleted; its archived answers kept. |
| B-5 | `gpt-oss-120b` was in the model list and returned 404 for this account. | A wasted probe. | Removed from `models.yaml`. |
| B-6 | A baseline with provider errors could be saved as a result. | Every eligibility threshold is relative to the baseline, so a broken baseline lowers the bar for all. | The sweep now throws and writes nothing when the baseline error rate exceeds 10%. |
| B-7 | One rate limit or exhausted credit discarded a whole stage. | Lost work, biased results. | Targeted retries with backoff (1, 2, 5, 10, 15, then 30 min), stage checkpoints, `--resume` (12-12 22:02). |
| B-8 | A spend limit with a reset date weeks away was treated as a short outage. | The probe retried with backoff, hiding that the limit would not lift until 2027-01-01. Seen 12-18 18:45. | A stated reset time beyond the wait budget is not transient (`worthWaiting`); the call fails at once with the date. Test added. |
| B-9 | A stage in which every call died of an account problem (bad key, spent limit) was saved as complete. | `--resume` would have served the failures back after the cause was fixed. | Such a stage is now discarded; truncation and other model-level failures are still kept. Test added. |
| B-10 | The probe printed only 160 characters of an error. | The limit's reset date was cut off. | Now 400. |
| B-11 | `--max-cost` restarts at $0 in every process. | A loop over models would have allowed the cap per model. | `fill --total-cap` records spend in `extra/spend.json`. |
| B-12 | An accuracy-first matrix cell could show a model below the accuracy floor, unmarked. | It read as a recommendation (sojourner's minimax at 0.74 against a 0.82 floor). | Such cells are marked ‡; nine in the final matrix. Test added. |
| B-13 | The export's default folder used the UTC date. | The 12-18 snapshot landed in a folder named 12-19. | Now the local date. |
| B-14 | A correction to the first findings report: it dated the spend-limit incident 12-13. | Wrong by five days. | Corrected after the file times showed the fill runs on 12-18 18:47 local. |
| B-23 | A response that stopped at the output limit was scored as a provider error named "No output", and a truncated answer that produced partial text was not marked at all. | Every reasoning model read as flaky, and the fix — raise the cap — was invisible: 22 rows sat at exactly 16,384 output tokens (M-14). In one real kessler file, 2 rows were truncated and only 1 of them was an error. | `readResults` now reads `response.finishReason === "length"` and writes "truncated: stopped at the <n>-token output limit ... raise maxTokens in evals/models.yaml", with a `truncated` flag on every such row. It still scores 0 and still counts as an error: a model that returns nothing must not clear the 10% gate and then win on quality. Tests in `promptfoo.test.ts` and `stage.test.ts` (12-22). |

### Open

| ID | Bug or gap | Effect |
|---|---|---|
| B-15 | `evals status` shows the newest unfinished stage directory, which can be an old interrupted one. | A stale pogo stage showed as "running 631 minutes". |
| B-16 | `fill` does not stop two copies running at once. | They race on one checkpoint and both spend (I-8). |
| B-17 | A killed `fill` process does not write its spend to `spend.json`. | The ledger undercounts; recording after each pair would bound the loss to one pair. |
| B-18 | `optimize` reads sweep results only, not filled pairs. | Cannot target haiku on kessler or golden-record without a code change. |
| B-19 | `evals report` (the sweep's report) does not include p90, spread or the defect/clean split; `evals matrix` does. | Two reports with different columns. |
| B-20 | The tuner's meta model often breaks the structure it is told to keep. | Three of six tuning rounds were wasted on rejected revisions. |
| B-21 | `evals/cases/fido.json` is a leftover fixture file for an agent no longer evaluated. | 47 KB of dead data. |
| B-22 | The grader-failure path and the retry logic were tested only with simulated failures; the accept-and-apply path of the tuner never ran. | Untested against reality. |

## 8.3 Incidents

### I-1. Stale shell keys (12-12 and 12-13)
The Anthropic API returned 401 twice and the Fireworks API once. Cause: an already-open terminal kept an old exported key after `~/.zshrc` was corrected, and `~/.zshrc` had a duplicate `ANTHROPIC_API_KEY` export line (the later one wins; it was removed). The harness reads the process environment. **Fix:** `exec zsh`, then redefine `alias evals=...`. For the assistant's own tool shell, keys were read with `zsh -ic 'printf %s "$VAR"' | grep -o '<prefix>[A-Za-z0-9_-]*'` and never printed. **Lesson:** a key problem looks like a model problem; always probe with a one-token call first (every paid command does now).

### I-2. Credit exhaustion mid-run (12-12 to 12-13)
The API balance ran out during runs. The harness classified it as transient, waited and resumed; after the operator funded the Console the same command continued with `--resume`. This is the incident that motivated checkpoints and targeted retries (B-7). The second kessler run's 164 full-stage answers against 36 expected are the visible trace of retries.

### I-3. Chat-subscription balance versus Console balance (12-13)
The operator added funds to the claude.ai chat subscription first, which does not fund the API; the Console balance is a separate account. After the Console was funded a test call succeeded. **Lesson:** chat subscription and API are billed separately.

### I-4. Spend visibility (12-13)
At 10:05 on 12-13 the operator said the sweep was costing a lot on the Claude side. The assistant measured $21.62 so far (opus generation $6.72 plus opus grading $8.58 as the two biggest lines), and advised: stop the tuning phase, set a Console monthly limit, use a lower `--max-cost`, grade with sonnet (rejected later for comparability), tune one agent at a time, and use `--keep 1`. The sweep ran on to completion at $35.71. **Lesson:** the per-process ledger cannot cap an account; only a Console limit applies to everything on a key (and it later did, I-5).

### I-5. The Console spend limit (12-18, 18:45)
Every Claude call returned 400: "You have reached your specified API usage limits. You will regain access on 2027-01-01 at 00:00 UTC." This is a monthly limit set on the organization, not an outage. The harness first treated it as transient and began to wait (B-8). Two attempts by the operator to run the plan at 18:54 and 18:57 stopped at the probe. The limit was raised between 18:57 and 19:13 and the plan ran. **Effect:** the nine graded pairs (and the haiku pairs) were delayed about 30 minutes; the Fireworks probes, which need no Anthropic call, ran in the meantime.

### I-6. A loop that "finished" had run nothing (12-18, twice)
The operator's pasted output showed the loop failing at its first probe (`|| break` ending it) and `evals matrix` then running on old data; and later "it finished" was reported when the disk showed nothing new. **How it was settled:** `extra/spend.json` was unchanged (`{"usd":0.86…}`), no new file existed under `extra/`, and a tiny API call was still rejected (first time) or accepted (second). **Lesson:** after any batch, check the state on disk before reporting; a command's last line is not its outcome.

### I-7. Spend limit versus credit
The operator first said they would "increase the cost usage" and raised the limit only after a clarification. The error wording, "specified API usage limits", means a limit set on the organization; prepaid credit is a separate setting, and a low balance gives a different message ("credit balance is too low"); a workspace limit says "workspace API usage limits". The limit is changed at `platform.claude.com/settings/spend-limits`. Source: a third-party guide (Billfuse) that says it was checked against Anthropic's documentation on 2026-11-12; the Console itself was not visible to the assistant.

### I-8. Two loops at once (12-18, 19:13 to 19:23)
The operator started the loop in a terminal at 19:13. At 19:21 the assistant, finding no completed pair on disk (the first pair was still in progress), started a second copy in its own shell. Both worked on `golden-record/haiku`. The assistant killed its process; the operator reported killing theirs. A broad `pkill` pattern could have hit both, an orphaned promptfoo process remained and was killed, and the killed processes never wrote their spend. **Consequences:** one pair of duplicated spend, `spend.json` undercounting (the $0.42 for the pair seen to finish was added by hand; the other killed run's spend is unknown, up to about $1), and no corrupted result. **The mistake was the assistant's:** it should have looked for a running process before starting one. **Lessons:** check for running processes before a paid run; record spend after each unit of work, not at the end (B-17); a lock would have prevented it (B-16).

### I-9. Could the grader run on the chat subscription instead? (12-18, a decision, not a failure)
The operator asked whether their chat plan could replace the API. Findings, with sources: Anthropic's help center states that `claude -p` and the Agent SDK, when signed in with a Claude plan, draw from the plan's subscription limits (article updated 2026-10-30), and that monthly API credits come only with Max, Ultra and Team plans. A third-party guide (shuriken.sh) says Anthropic's Claude Code legal page bars third-party apps from offering Claude.ai login; neither that page nor the Terms of Service was read. **Decision: not done**, for four reasons: candidate runs must hit the API directly (the CLI adds overhead to the very latency being measured); a grader through Claude Code has a different system prompt and sampling so its scores would not compare with the six agents graded through the API; it would use the chat allowance needed for other work; and it needs a custom promptfoo provider to save about $3.50 (an estimate). The remaining job was $4 to $6, so raising the limit was cheaper. **Left open:** if the grader ever moves, it must be validated by regrading existing cases and checking it scores like the API opus did.

### I-10. Push protection rejected a planted fake key (12-19)
Before the work was pushed to the public repository, the operator asked for a check for personal, health and financial information and secrets. The check (patterns for provider keys, tokens, emails, phone and card numbers, local paths, hostnames, account identifiers; the decompressed answer archive; the files that would be committed) found no credentials. It did find two things to remove: account-level financial figures (the Console's monthly total and the amount of a subscription top-up) and the local username and hostname. They were redacted. Per-run costs, which are the experiment's cost data, were kept. The push was then rejected by GitHub secret scanning ("Stripe API Key", `evals/cases/kessler.json:73`): kessler's fixture `kessler-defect-4` plants a fake `.env.production` containing `VITE_STRIPE_SECRET_KEY=sk_live_...`, and the model-written value matched Stripe's key format. The value is invented (32 characters after the prefix; real Stripe keys are about 100), appears only in the fixture and in the snapshot's copy of it, and in none of the 946 archived answers.

**Decision.** One underscore was inserted after the first four characters of the key body in both the fixture and the snapshot copy (`sk_live_51Nq_A9xKc2bR7vTz...`, and the same for the fake publishable key), which breaks the pattern. A first attempt placed it after eight characters; it still matched the broader scan of runbook scenario H, so it was moved. This is the only way the stored fixture differs from the text the models saw in the runs (its input is 3,221 characters in the catalogs of chapter 6 and appendix A.3; the models saw 3,219). The case's locator is `VITE_STRIPE_SECRET_KEY=`, its description tells the report to redact the value, no line numbers moved, and no archived answer quotes the value, so no score is affected. **[INFERENCE]** A model reading the altered key would behave the same; this was not rerun. The snapshot manifest's checksum and size for `config/cases/kessler.json` were updated and all 60 checksums verified. The alternative was to allow the value through GitHub's "allow secret" link, which keeps the original bytes but leaves a Stripe-shaped string in a public repository's history. **Lesson:** section 8.5, item 11.

### I-11. An OAuth login is not an API key (12-20)
The graded re-run needs a raw `ANTHROPIC_API_KEY`: `tools/evals/src/llm.ts:65` sends `x-api-key`. The machine had none — its only stored Anthropic credential was an `oauth_token` (`sk-ant-oat01-…`, in `~/.config/anthropic/credentials/default.json` and omp's `auth_credentials` table), which that header cannot use. `omp login anthropic` completed a browser OAuth flow (scopes include `user:inference` and `org:create_api_key`) and saved another `anthropic: oauth` entry, so "logged in" changed nothing the harness could read; `omp auth export` and the credential table both showed that. An `export` in the operator's own terminal does not reach it either, because the harness reads its own process environment — confirmed with `printenv` in the tool shell and in a fresh login shell. A key was then supplied so child processes inherited it, and `evals check --models opus` returned `ok` before any money moved. **Lesson:** "logged in" is not "the harness has a key"; verify with a one-token probe, and do not route a subscription token into an API-key path (I-9).

## 8.4 Mistakes by the assistant

These are recorded because they were caught by checking, and because any of them could recur.

| What | How it was caught | Correction |
|---|---|---|
| Told the operator Fireworks models were "slower everywhere"; deepseek was faster than sonnet on kessler (49.1 s against 54.3 s, with 33% errors). | Re-reading the tables before writing the report. | The report and later text name the exception. |
| Estimated 25 to 30 minutes per tuned agent; the real time was 15 to 17 minutes. | Timestamps. | The book uses measured times. |
| Said "about a third" of the worst case is the real spend for the fill plan; true for the sweep (29%), not for the grading-dominated fill plan (78%). | Comparing the dry run with the calibrated estimate. | Removed from the tool's output. |
| Wrote that a correlation of 0.91 to 0.99 meant latency was "91% to 99% explained". | Re-reading. | Reworded to the correlation. |
| Wrote that sonnet was consistent on "four of six" agents (spread 0.01 to 0.02); it is three. | Checking the pivot. | Fixed in the report and the book. |
| Dated the spend-limit incident 12-13; it was 12-18. | File times of the fill runs. | Corrected (B-14). |
| Attributed the claim about third-party login restrictions to the help center; it came from a third-party guide. | Re-reading the sources. | Corrected and flagged as unverified. |
| Ran an unconditional "kill all fill processes" that could have killed the operator's run; started a second loop without checking. | The operator's message. | I-8. |
| Called inspector "the strongest result" for sonnet before splitting defect and clean cases. | The split analysis. | The report and the book treat inspector as a close call. |
| A first draft of a test expectation was arithmetically wrong; the code was right. | The test failed. | Fixed the test. |
| Told the operator the pre-commit audit for secrets was complete; its patterns covered Anthropic, Fireworks, AWS, GitHub and private-key formats but not Stripe's, so a planted fake `sk_live_` key in a fixture went undetected. | GitHub push protection rejected the push. | Fixture edited and the audit patterns widened (I-10). |
| Reported "no Fireworks model clears the accuracy floor" without asking why every error row sat at exactly 16,384 tokens. | Re-reading `outTok` on the error rows while preparing the cap analysis. | Withdrawn; the models were re-graded (M-14, B-23). |
| Left opus in `reviewer` while the stored sweep already showed sonnet equal or better on all three reviewer agents at half the cost. | The operator asked "why are you pushing for opus so much?" | `reviewer` moved to sonnet; recorded in [fireworks-model-selection.md](../fireworks-model-selection.md). |

## 8.5 Lessons, collected

1. **Check the data before reporting it.** Most corrections above were found by re-reading the tables, not by new analysis.
2. **A proxy can be invalid; say so.** Fido scored zero for every model because the proxy was wrong, not the models.
3. **Aggregates hide trade-offs.** Split by case type before deciding (M-10).
4. **A cheap first pass is a poor predictor for cheap models** (M-3).
5. **Classify errors carefully.** Truncation, assertion failure, account problem and transient outage need different handling; getting one wrong either wastes hours (B-8) or reuses garbage (B-9).
6. **Account-level caps need account-level enforcement.** A per-process cap does not hold (I-4, B-11); the persistent `--total-cap` and the Console limit do.
7. **Verify the state on disk, not the last line of output** (I-6).
8. **Never start a paid run without looking for one already running** (I-8).
9. **Record spend as you go**, not at the end (B-17).
10. **Review the ground truth first.** The largest uncertainty in every result is fixtures that no human read (M-5).
11. **Model-written security fixtures contain realistic fake secrets, and scanners cannot tell them from real ones.** Scan for every provider's key format before publishing, and expect to alter or allow-list the planted values (I-10).
12. **When every failure in a dataset sits at exactly one value, suspect the harness.** All 22 provider errors were at `maxTokens`; the models were fine and the measurement was wrong (M-14). A cap, a timeout and a limit all look like model failures until you check the numbers.
