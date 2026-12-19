# 7. Cross-cutting results

Chapter 6 reads the data agent by agent. This chapter reads it by question: what did it cost, what makes things fast or slow, how reliable are the models, what does "accuracy" hide, how much can the screen be trusted, what is cheap and good enough, did prompt tuning work, and what does the priority matrix say.

Table conventions (as in chapter 6): `†` marks a cell backed by fewer than 12 calls (the Fireworks fill pairs have 6, and opus on three agents has only a 6-call screen); `(unrated)` marks a model with no graded data on that agent; `-` is no data. Quality figures are graded (full stage or graded fill) unless a table says otherwise.

## 7.1 Spend

### Where the money went

Recorded by the harness ledgers (per process; see section 4.6):

| Phase | Spend | Notes |
|---|---|---|
| Main sweep (5 agents; pogo reused) | $21.62 | 4.86M tokens |
| Prompt tuning (pogo, inspector) | about $14.09 | $35.71 minus $21.62; about $7 per tuned agent |
| Gap fill (13 pairs) | $5.82 | $0.86 probes + $4.95 graded pairs; includes $0.42 added by hand |
| **Recorded in ledgers** | **about $41.5** | |
| Not recorded | fixtures; the first pogo, fido and kessler runs; the first glm smoke test ($0.05); the duplicate and killed loops on 12-18 (up to about $1) | |

The Anthropic Console's own monthly total is not used here: it also counts the unrecorded items and any other use of that API key, so it cannot be reconciled with the ledger.

### The sweep, by model and by role in the bill

Measured at 10:05 on 12-13, when the sweep was finished and tuning had just begun, from promptfoo's records priced with the `models.yaml` prices (the meta model's fixture and revision calls are excluded):

| Model | Calls | Generation | Opus grading of its answers |
|---|---|---|---|
| opus | 46 | $6.72 | $0.78 |
| sonnet | 84 | $5.20 | $2.18 |
| haiku | 60 | $0.16 | $1.19 |
| deepseek-v4p1-flash | 46 | $0.60 | $1.59 |
| minimax-m3p1-flash | 60 | $0.37 | $2.84 |
| **Total** | | **$13.05** | **$8.58** |

- **Opus grading was 40% of sweep spend** ($8.58 of $21.62), and **$4.43 of it graded deepseek and minimax answers**, models that won nowhere. Opus generation plus grading was about 70% of the sweep.
- In the gap-fill plan, grading was an estimated 72% of cost ($3.54 of $4.91) because the plan is mostly short graded runs.
- The decision not to change graders (to keep scores comparable) is therefore a decision to keep paying this share.

### Cost per call (generation only)

| model | pogo | kessler | inspector | golden-record | sojourner | ingenuity |
|---|---|---|---|---|---|---|
| opus | $0.1695 | $0.1604 | $0.1736 | $0.1143 † | $0.0867 † | $0.1410 † |
| sonnet | $0.0795 | $0.0884 | $0.0659 | $0.0513 | $0.0434 | $0.0697 |
| haiku | $0.0033 | $0.0036 | $0.0026 | $0.0023 | $0.0023 | $0.0033 |
| deepseek-v4p1-flash | $0.0181 † | $0.0155 | $0.0154 † | $0.0132 | $0.0108 † | $0.0120 † |
| minimax-m3p1-flash | $0.0101 † | $0.0092 † | $0.0088 † | $0.0074 | $0.0035 | $0.0070 |
| glm-5p3-flash | - | - | $0.0089 † | $0.0076 † | - | - |
| qwen4-max | - | - | $0.0732 † | $0.0634 † | - | - |

Opus costs 1.8x to 2.6x sonnet on the three reviewer agents; sonnet costs 19x to 21x haiku on the scouts; deepseek and minimax cost 0.08x to 0.26x sonnet on the agents where they ran. Qwen costs 1.1x to 1.2x sonnet per call: it is neither fast nor cheap.

### How good were the estimates

| Estimate | Predicted | Actual | Note |
|---|---|---|---|
| Harness upper bound, sweep of five models on six agents | $75.70 | $21.62 | 29%; the bound assumes every call fills the 16,384-token cap |
| Harness upper bound, all eight models on six agents | $144.05 | not run | |
| Calibrated, glm and qwen probes | $0.79 | $0.86 | qwen wrote more than assumed |
| Calibrated, the nine graded fill pairs | $4.10 | $4.95 | +21% |
| Harness upper bound, the nine graded fill pairs | $6.31 | $4.95 | 78%; grading-dominated plans sit closer to their bound |

## 7.2 Speed: why Fireworks models are slow and Claude's are fast

Median latency (seconds) per model per agent:

| model | pogo | kessler | inspector | golden-record | sojourner | ingenuity |
|---|---|---|---|---|---|---|
| opus | 68.4 | 58.7 | 56.7 | 40.4 † | 30.2 † | 54.0 † |
| sonnet | 52.5 | 54.3 | 31.5 | 30.1 | 23.0 | 43.0 |
| haiku | 24.5 | 29.5 | 11.6 | 16.6 | 15.4 | 24.1 |
| deepseek-v4p1-flash | 59.9 † | 49.1 | 40.9 † | 36.0 | 23.4 † | 30.5 † |
| minimax-m3p1-flash | 90.4 † | 78.5 † | 72.8 † | 55.7 | 26.3 | 56.7 |
| glm-5p3-flash | - | - | 88.2 † | 75.2 † | - | - |
| qwen4-max | - | - | 98.8 † | 113.8 † | - | - |

Mean output tokens per call:

| model | pogo | kessler | inspector | golden-record | sojourner | ingenuity |
|---|---|---|---|---|---|---|
| opus | 7,478 | 6,940 | 6,753 | 4,965 † | 3,586 † | 6,223 † |
| sonnet | 6,952 | 7,764 | 4,667 | 4,373 | 3,594 | 6,140 |
| haiku | 5,603 | 6,188 | 3,198 | 3,799 | 3,765 | 5,806 |
| deepseek-v4p1-flash | 14,264 † | 11,981 | 11,247 † | 10,331 | 8,359 † | 9,289 † |
| minimax-m3p1-flash | 16,040 † | 14,360 † | 13,117 † | 11,618 | 5,141 | 10,928 |
| glm-5p3-flash | - | - | 15,940 † | 14,416 † | - | - |
| qwen4-max | - | - | 14,079 † | 13,216 † | - | - |

**Measured** over the 464 non-errored calls with latency and output tokens (screen, full and fill, all agents):

| Model | Calls | Correlation r (output tokens, latency) | Median tokens/s | Median output tokens | Median latency (s) |
|---|---|---|---|---|---|
| deepseek-v4p1-flash | 73 | 0.91 | 251 | 9,594 | 37.9 |
| minimax-m3p1-flash | 82 | 0.98 | 189 | 11,368 | 59.2 |
| glm-5p3-flash | 9 | 0.76 | 186 | 14,246 | 79.8 |
| qwen4-max | 12 | 0.87 | 132 | 15,686 | 103.9 |
| haiku | 108 | 0.99 | 223 | 4,645 | 20.6 |
| sonnet | 108 | 0.99 | 140 | 5,290 | 37.5 |
| opus | 72 | 0.99 | 110 | 6,488 | 59.0 |
| all models pooled | 464 | 0.82 | | | |

What this shows:

1. **Latency is almost entirely output length divided by generation rate.** Within each model with at least 70 calls the correlation is 0.91 to 0.99.
2. **Deepseek generates faster than haiku** (251 against 223 tokens/s) and minimax at a similar rate (189), and **opus is the slowest generator** (110). The Fireworks models are slow end to end because they write **2.1x to 3.4x as many tokens as haiku**: deepseek's median answer is 9,594 tokens against haiku's 4,645; qwen's is 15,686, at the cap's edge.
3. **The extra tokens are mostly hidden reasoning** [INFERENCE: the providers report output tokens including reasoning, and these models answer in visible text of roughly the same length as Claude's]. They are paid for (the cost columns include them) and they are what hits the 16,384-token cap (section 7.3).
4. **Implication for a future run.** To reach haiku's 20.6 s median, deepseek would have to cut its output to about 5,200 tokens (20.6 s at 251 tokens/s), roughly half. Whether a lower reasoning-effort setting does that without losing accuracy is untested: no `config` was set for any model. This is the single most promising unexplored lever for a Fireworks win on speed.
5. **Latency also depends on the task.** For sonnet the slowest agents are kessler (54.3 s) and pogo (52.5 s) and the fastest is sojourner (23.0 s); for haiku the fastest is inspector (11.6 s) and the slowest kessler and ingenuity (29.5 s and 24.1 s).

Tail latency (p90, seconds):

| model | pogo | kessler | inspector | golden-record | sojourner | ingenuity |
|---|---|---|---|---|---|---|
| opus | 86.5 | 99.4 | 82.0 | 52.9 † | 38.9 † | 69.9 † |
| sonnet | 57.5 | 82.3 | 46.0 | 42.2 | 34.4 | 55.7 |
| haiku | 28.6 | 35.6 | 25.2 | 18.6 | 20.3 | 32.0 |
| deepseek-v4p1-flash | 60.7 † | 51.5 | 60.8 † | 46.3 | 57.0 † | 51.1 † |
| minimax-m3p1-flash | 92.8 † | 97.8 † | 84.9 † | 61.1 | 33.4 | 83.1 |
| glm-5p3-flash | - | - | 89.2 † | 83.8 † | - | - |
| qwen4-max | - | - | 135.1 † | 153.7 † | - | - |

Among the Claude models opus has the worst tail in absolute terms (kessler p90 99.4 s, slowest call 108.4 s); qwen's is worse still (p90 135 s and 154 s on its two probes). Relative to the median, haiku on inspector has the heaviest tail (p90 25.2 s against a median of 11.6 s, 2.2x) but small absolute times. Sonnet on pogo is the tightest (p90 57.5 s against 52.5 s).

## 7.3 Reliability

Error rate (provider errors; not truncation scored as format failures; see below):

| model | pogo | kessler | inspector | golden-record | sojourner | ingenuity |
|---|---|---|---|---|---|---|
| opus | 0% | 0% | 0% | 0% † | 0% † | 0% † |
| sonnet | 0% | 0% | 0% | 0% | 0% | 0% |
| haiku | 0% | 0% | 0% | 0% | 0% | 0% |
| deepseek-v4p1-flash | 0% † | 33% | 0% † | 8% | 0% † | 0% † |
| minimax-m3p1-flash | 33% † | 17% † | 17% † | 0% | 0% | 0% |
| glm-5p3-flash | - | - | 50% † | 0% † | - | - |
| qwen4-max | - | - | 0% † | 0% † | - | - |

Run-to-run spread (mean best-minus-worst repeat per case; needs two repeats, so the one-repeat Fireworks pairs show `-`):

| model | pogo | kessler | inspector | golden-record | sojourner | ingenuity |
|---|---|---|---|---|---|---|
| opus | 0.10 | 0.12 | 0.01 | (unrated) | (unrated) | (unrated) |
| sonnet | 0.14 | 0.01 | 0.24 | 0.01 | 0.12 | 0.02 |
| haiku | 0.00 | 0.21 | 0.05 | 0.24 | 0.09 | 0.07 |
| deepseek-v4p1-flash | - † | 0.04 | - † | 0.22 | - † | - † |
| minimax-m3p1-flash | - † | - † | - † | 0.09 | 0.07 | 0.17 |
| glm-5p3-flash | - | - | (unrated) | (unrated) | - | - |
| qwen4-max | - | - | (unrated) | (unrated) | - | - |

- **The Claude models had 0 errors in all 180 graded calls** (opus 36, sonnet 72, haiku 72) and none at the screen. Deepseek failed 5 of its 48 graded calls (1 on golden-record, 4 on kessler); minimax failed 1 to 2 of every 6 calls on the three reviewer agents where it ran with one repeat; glm failed half of its inspector calls.
- **The errors are truncation, not outages.** In the main sweep window (promptfoo's database, from 12-13 09:04) there were 12 "No output" results, 7 deepseek and 5 minimax; all seven deepseek and two minimax calls used exactly 16,384 output tokens (the cap). A reasoning model that spends its whole budget thinking returns no visible answer.
- **Truncation is under-counted.** Promptfoo classed three minimax answers that returned nothing at 8,061, 11,785 and 12,767 tokens (below the cap) as assertion failures, not provider errors, so they scored 0 on format but did not count toward the 10% error gate. In the full stage one more, `ingenuity-clean-2` on minimax, used all 16,384 tokens, scored 0 on format and is also not recorded as an error; minimax's reported 0% error rate on ingenuity is therefore one call in twelve too low. The matrix inherits this.
- **Sonnet is highly consistent on three of six agents** (spread 0.01 to 0.02 on kessler, golden-record and ingenuity), moderate on sojourner and pogo (0.12 and 0.14) and **least consistent on inspector (0.24)**, where 3 of its 6 case pairs differed by 0.25 or more between the two repeats. Opus on inspector is steady (0.01), on kessler 0.12.
- **Haiku is erratic on golden-record and kessler** (spread 0.24 and 0.21) despite 0% errors: it passes or fails the same case differently between repeats.
- **Spread is a rough indicator**: two repeats cannot give a variance.

## 7.4 Accuracy is two things

Quality splits into how well a model does on cases that contain defects and how well it does on cases that do not. The two are weighted 4 to 2 in the aggregate (four defect cases, two clean).

Defect-case quality:

| model | pogo | kessler | inspector | golden-record | sojourner | ingenuity |
|---|---|---|---|---|---|---|
| opus | 0.67 | 0.89 | 0.97 | (unrated) | (unrated) | (unrated) |
| sonnet | 0.70 | 0.91 | 0.85 | 0.90 | 0.85 | 0.66 |
| haiku | 0.61 | 0.72 | 0.71 | 0.72 | 0.84 | 0.58 |
| deepseek-v4p1-flash | 0.47 † | 0.84 | 0.89 † | 0.92 | 0.81 † | 0.65 † |
| minimax-m3p1-flash | 0.53 † | 0.84 † | 0.90 † | 0.84 | 0.80 | 0.64 |
| glm-5p3-flash | - | - | (unrated) | (unrated) | - | - |
| qwen4-max | - | - | (unrated) | (unrated) | - | - |

Clean-case quality (0.50 means format 1 and rubric 0):

| model | pogo | kessler | inspector | golden-record | sojourner | ingenuity |
|---|---|---|---|---|---|---|
| opus | 0.62 | 0.63 | 0.50 | (unrated) | (unrated) | (unrated) |
| sonnet | 0.63 | 0.94 | 0.72 | 0.68 | 0.83 | 0.50 |
| haiku | 0.50 | 0.50 | 0.50 | 0.57 | 0.94 | 0.50 |
| deepseek-v4p1-flash | 0.00 † | 0.00 | 0.25 † | 0.56 | 0.50 † | 0.50 † |
| minimax-m3p1-flash | 0.21 † | 0.42 † | 0.33 † | 0.66 | 0.63 | 0.38 |
| glm-5p3-flash | - | - | (unrated) | (unrated) | - | - |
| qwen4-max | - | - | (unrated) | (unrated) | - | - |

- **Most models fail most clean cases.** Haiku scores exactly 0.50 on the clean cases of pogo, kessler, inspector and ingenuity (rubric 0 on all of them). Opus scores 0.50 on inspector and 0.62 to 0.63 on pogo and kessler. Only sonnet on kessler (0.94) and haiku on sojourner (0.94) pass clean cases reliably. Two explanations fit and the data does not separate them: models routinely raise findings on sound work, or some "clean" fixtures are not clean (the same question as pogo's "sound items").
- **Opus finds more; sonnet raises fewer false alarms.** Inspector: defect 0.97 against 0.85, clean 0.50 against 0.72. Kessler is better for sonnet on both: defect 0.91 against 0.89, clean 0.94 against 0.63. This is why the aggregate is a poor basis for the inspector decision (section 6.3).
- **Fireworks models are the extreme of the pattern.** On inspector deepseek and minimax score 0.89 and 0.90 on defect cases (above sonnet) and 0.25 and 0.33 on clean cases. They reliably find what is planted and also raise findings on sound work. With four defect calls and two clean calls each, this is indicative.
- **Recall is a poor tool where the answer is paraphrased.** Ingenuity's sonnet has recall 0.04 and a defect rubric of 0.93.
- **Per-case discrimination** (appendix A.2). Cases that separate models: `inspector-defect-4` (opus 0.97, sonnet 0.63, haiku 0.44), `inspector-defect-1`, `golden-record-defect-2` (haiku 0.44 against 0.86 to 0.93), `kessler-defect-2`, the kessler clean cases (sonnet 0.94 and 0.95 against opus 0.75 and 0.50). Cases that separate nothing: `sojourner-defect-2` (every model 0.97 to 1.00), `inspector-defect-3` (every model 0.93 or higher), and the ingenuity clean cases (0.50 for every model except one). A refreshed fixture set should replace the second group.

## 7.5 The screen overstates quality

Screen quality (format plus recall, 6 calls) against full quality (adds the rubric, 12 calls), for every model that reached the full stage:

| agent | model | screen | full | change |
|---|---|---|---|---|
| pogo | opus | 0.92 | 0.66 | -0.26 |
| pogo | sonnet | 0.94 | 0.68 | -0.27 |
| pogo | haiku | 1.00 | 0.57 | -0.43 |
| kessler | opus | 0.86 | 0.80 | -0.06 |
| kessler | sonnet | 0.89 | 0.92 | +0.03 |
| kessler | deepseek-v4p1-flash | 0.97 | 0.56 | -0.41 |
| inspector | opus | 0.94 | 0.81 | -0.13 |
| inspector | sonnet | 0.92 | 0.81 | -0.11 |
| inspector | haiku | 0.89 | 0.64 | -0.25 |
| golden-record | sonnet | 0.89 | 0.82 | -0.07 |
| golden-record | deepseek-v4p1-flash | 0.94 | 0.80 | -0.14 |
| golden-record | minimax-m3p1-flash | 0.94 | 0.78 | -0.16 |
| sojourner | sonnet | 0.90 | 0.84 | -0.06 |
| sojourner | haiku | 0.90 | 0.87 | -0.03 |
| sojourner | minimax-m3p1-flash | 0.95 | 0.74 | -0.21 |
| ingenuity | sonnet | 0.75 | 0.60 | -0.15 |
| ingenuity | haiku | 0.72 | 0.55 | -0.17 |
| ingenuity | minimax-m3p1-flash | 0.89 | 0.55 | -0.34 |

- **17 of 18 models scored lower at the full stage**, by 0.18 on average (the exception is sonnet on kessler, +0.03).
- **Cheaper models fall further:** mean change sonnet -0.11, opus -0.15, haiku -0.22, Fireworks models -0.25 (means of the rows above).
- **The biggest drops** are haiku on pogo (1.00 to 0.57, the rubric), deepseek on kessler (0.97 to 0.56, errors on clean cases) and minimax on ingenuity (0.89 to 0.55).
- **Consequence for the design.** The screen is a poor predictor of the full stage for exactly the models we most want to find (cheap ones). It chose the survivors, so the gap-fill run existed to rescue the pairs it dropped. In this dataset it did not drop a winner, but haiku on golden-record (screen 0.50) and kessler (0.58) looked hopeless and scored 0.67 and 0.65 once graded: still under the floor, but a different distance from it.

## 7.6 Cheap for accuracy

The sweep ranked by speed. Re-ranking the stored graded results by cost within the same accuracy floor (quality at least the baseline's minus 0.05, error rate at most 10%):

| agent | model | calls | quality | floor | errors | $/call | cost vs baseline | p50 s | eligible |
|---|---|---|---|---|---|---|---|---|---|
| pogo | haiku | 12 | 0.57 | 0.61 | 0% | $0.0033 | 0.02x | 24.5 | no |
| pogo | minimax-m3p1-flash | 6 | 0.42 | 0.61 | 33% | $0.0101 | 0.06x | 90.4 | no |
| pogo | deepseek-v4p1-flash | 6 | 0.31 | 0.61 | 0% | $0.0181 | 0.11x | 59.9 | no |
| pogo | sonnet | 12 | 0.68 | 0.61 | 0% | $0.0795 | 0.47x | 52.5 | yes |
| pogo | opus (baseline) | 12 | 0.66 | 0.61 | 0% | $0.1695 | 1.00x | 68.4 | yes |
| kessler | haiku | 12 | 0.65 | 0.75 | 0% | $0.0036 | 0.02x | 29.5 | no |
| kessler | minimax-m3p1-flash | 6 | 0.70 | 0.75 | 17% | $0.0092 | 0.06x | 78.5 | no |
| kessler | deepseek-v4p1-flash | 12 | 0.56 | 0.75 | 33% | $0.0155 | 0.10x | 49.1 | no |
| kessler | sonnet | 12 | 0.92 | 0.75 | 0% | $0.0884 | 0.55x | 54.3 | yes |
| kessler | opus (baseline) | 12 | 0.80 | 0.75 | 0% | $0.1604 | 1.00x | 58.7 | yes |
| inspector | haiku | 12 | 0.64 | 0.76 | 0% | $0.0026 | 0.01x | 11.6 | no |
| inspector | minimax-m3p1-flash | 6 | 0.71 | 0.76 | 17% | $0.0088 | 0.05x | 72.8 | no |
| inspector | deepseek-v4p1-flash | 6 | 0.68 | 0.76 | 0% | $0.0154 | 0.09x | 40.9 | no |
| inspector | sonnet | 12 | 0.81 | 0.76 | 0% | $0.0659 | 0.38x | 31.5 | yes |
| inspector | opus (baseline) | 12 | 0.81 | 0.76 | 0% | $0.1736 | 1.00x | 56.7 | yes |
| golden-record | haiku | 12 | 0.67 | 0.77 | 0% | $0.0023 | 0.04x | 16.6 | no |
| golden-record | minimax-m3p1-flash | 12 | 0.78 | 0.77 | 0% | $0.0074 | 0.14x | 55.7 | yes |
| golden-record | deepseek-v4p1-flash | 12 | 0.80 | 0.77 | 8% | $0.0132 | 0.26x | 36.0 | yes |
| golden-record | sonnet (baseline) | 12 | 0.82 | 0.77 | 0% | $0.0513 | 1.00x | 30.1 | yes |
| sojourner | haiku (baseline) | 12 | 0.87 | 0.82 | 0% | $0.0023 | 1.00x | 15.4 | yes |
| sojourner | minimax-m3p1-flash | 12 | 0.74 | 0.82 | 0% | $0.0035 | 1.54x | 26.3 | no |
| sojourner | deepseek-v4p1-flash | 6 | 0.71 | 0.82 | 0% | $0.0108 | 4.79x | 23.4 | no |
| sojourner | sonnet | 12 | 0.84 | 0.82 | 0% | $0.0434 | 19.24x | 23.0 | yes |
| ingenuity | haiku (baseline) | 12 | 0.55 | 0.50 | 0% | $0.0033 | 1.00x | 24.1 | yes |
| ingenuity | minimax-m3p1-flash | 12 | 0.55 | 0.50 | 0% | $0.0070 | 2.11x | 56.7 | yes |
| ingenuity | deepseek-v4p1-flash | 6 | 0.60 | 0.50 | 0% | $0.0120 | 3.62x | 30.5 | yes |
| ingenuity | sonnet | 12 | 0.60 | 0.50 | 0% | $0.0697 | 21.01x | 43.0 | yes |

- **Sonnet is the cheapest eligible model on all three reviewer agents** (0.38x to 0.55x opus's cost per call).
- **Haiku is 45x to 67x cheaper than opus on the reviewer agents and fails the floor on every reviewer and coder agent.** Inspector 0.64 against 0.76, pogo 0.57 against 0.61, kessler 0.65 against 0.75, golden-record 0.67 against 0.77 (against sonnet, the coder baseline, haiku is 22x cheaper).
- **The one cheap-and-accurate result:** minimax on golden-record: 0.78 against a 0.77 floor, 0.14x sonnet's cost per call, 0% errors, but 85% slower (55.7 s against 30.1 s). Deepseek is also eligible there (0.80, 8% errors, 36.0 s, 0.26x cost).
- **On the scouts the baseline is already the cheapest and the answer is unchanged:** sojourner's haiku costs 19x less than sonnet at equal quality; ingenuity's sonnet costs 21x more for 0.60 against 0.55.
- **Quality per dollar** (quality divided by $/call) rewards cheap models heavily, including those under the floor, so it must be read with the eligible column. Computed on the quality column above, it ranges from about 4 for opus on pogo to about 390 for haiku on sojourner.

Cost excludes grading, which was a large share of spend (section 7.1).

## 7.7 Prompt tuning

### What was tried

Two agents, one target each: **pogo for haiku** (10:05 to 10:22 on 12-13) and **inspector for haiku** (10:22 to 10:37). Haiku was chosen by `nearMiss`: the model that fell short of the baseline by up to 0.25 and was faster than the sweep's choice. Method in section 3.11.

### Results

| | pogo (haiku) | inspector (haiku) |
|---|---|---|
| Dev quality, original prompt | 0.574 | 0.690 |
| Round 1 | no acceptable revision after two attempts ("section list or order changed") | same |
| Round 2 | 0.611, kept | 0.724, kept |
| Round 3 | 0.611, no gain over the best so far | no acceptable revision after two attempts ("section list or order changed") |
| Dev gain of the best variant | +0.037 | +0.034 |
| Holdout, haiku, original prompt | 0.593 | 0.623 |
| Holdout, haiku, best variant | 0.593 | 0.612 |
| Holdout, opus, original prompt | 0.593 | 0.773 |
| Holdout, opus, best variant's prompt | 0.778 | 0.814 |
| **Outcome** | **rejected** ("the dev gain did not hold on the holdout split") | **rejected** (same) |
| Agent file, original / best variant | 3,896 / 6,403 bytes | 4,626 / 6,772 bytes |

### What it shows

1. **The dev gains were barely above the keep threshold** (0.02) and below the 0.05 tolerance, on 3 dev cases with 2 repeats. The holdout then showed no gain for haiku: 0.593 to 0.593 and 0.623 to 0.612.
2. **The holdout is too small to say much.** Opus, the *baseline*, moved from 0.593 to 0.778 on pogo with only the prompt changed and the prompt written for haiku. Three holdout cases with two repeats cannot separate a real effect from noise of that size.
3. **Pogo's holdout again showed the scorer cannot rank models:** haiku and opus tied at 0.593 with the original prompt.
4. **The tuner learned to game the recall metric.** The inspector variant's first change (seen in the first 80 lines of the diff; the rest was not reviewed) adds an instruction to copy each builder claim "verbatim, character for character" and cite the command output. That wording serves the recall check (string match on the planted locator), not the agent's purpose. A variant like that could raise the measured score without making the agent more useful.
5. **Three of the six tuning rounds were wasted** on revisions the invariant check rejected ("section list or order changed"): the meta model did not reliably keep the structure.
6. **Cost:** about $7 per tuned agent. Each round evaluated opus as well as haiku although only haiku's score decides whether a rewrite helps; running opus only on the first dev pass and the holdout would save an estimated third (not measured).
7. **`optimize --apply` was never exercised** because nothing was accepted, so the apply-and-validate path is untested against a real accepted variant.
8. **Not tried:** kessler and golden-record, where haiku is now a graded near-miss twice as fast as the baseline. `optimize` reads sweep results, not filled pairs, so it needs a small change to target them.

## 7.8 The priority matrix

`evals matrix` picked a winner for each of the 12 (primary, secondary) pairs under three provider pools (rules in section 3.10). Summary across agents (per-agent tables in chapter 6):

| Agent | Claude only | Fireworks only | Either |
|---|---|---|---|
| pogo | sonnet x12 | deepseek † ‡ x3 (accuracy first, **under the floor**: 0.31 against 0.61); none x9 | sonnet x12 |
| kessler | sonnet x12 | none x12 (deepseek 33% errors, minimax 17%) | sonnet x12 |
| inspector | sonnet x12 | deepseek † ‡ x3 (accuracy first, **under the floor**: 0.68 against 0.76); none x9 | sonnet x12 |
| golden-record | sonnet x12 | deepseek x4 (speed first, or accuracy then speed); minimax x8 (cost or reliability first) | sonnet x8; minimax x4 (cost first, or accuracy then cost) |
| sojourner | haiku x12 | minimax ‡ x2 and deepseek † ‡ x1 (accuracy first, **under the floor**); none x9 | haiku x12 |
| ingenuity | sonnet x3 (accuracy first); haiku x9 | deepseek † x8 (accuracy, speed or reliability first); minimax x4 (cost first, or accuracy then cost) | deepseek † x3 (accuracy first); haiku x9 |

Across the 72 Fireworks-only cells: **39 are "none"** (no model clears the floor and the error gate; all of kessler, nine each for pogo, inspector and sojourner), **9 are ‡** (best available but under the floor) and **24 are acceptable**, all on golden-record and ingenuity.

- **The 12 priorities collapse.** In the Claude-only pool five of six agents give one answer whatever the priority; only ingenuity splits. In the either pool four of six do; golden-record and ingenuity split. Haiku, the only cheap Claude model, is graded on pogo, inspector, kessler and golden-record and misses the floor on all four, opus is slower and costlier than sonnet with no gain in aggregate quality, so sonnet wins every priority on those agents.
- **The priority matters mainly for ingenuity** (accuracy first picks sonnet, anything else haiku) and, only if Fireworks is allowed, **golden-record** (cost first picks minimax).
- **Inspector's pick of sonnet is not a clear win over opus:** quality 0.8106 against 0.8056, and every "accuracy then X" cell shows sonnet because sonnet wins each tie-break. The matrix uses aggregate quality, so it does not show opus's defect-case lead (0.97 against 0.85).
- **Some cells sit on a band edge or on thin data.** Ingenuity's accuracy-first sonnet over haiku is a gap of 0.0533 against a band of 0.05. In the either pool, ingenuity's accuracy-first cells pick deepseek †, which ties sonnet at 0.60 on 6 calls and wins the tie-break on speed and cost; with one repeat that is not evidence of a better model. Golden-record "accuracy then cost" picks minimax (0.78) over sonnet (0.82) because the 0.04 gap is inside the band.

## 7.9 The gap-fill run and the probes

Plan: 13 pairs (4 ungraded probes, 9 graded). All completed. Graded pairs, in the order of the matrix columns (quality and floor from the table above):

| Pair | Calls | Quality | Floor | Errors | p50 s | $/call | Result |
|---|---|---|---|---|---|---|---|
| haiku, golden-record | 12 | 0.67 | 0.77 | 0% | 16.6 | $0.0023 | misses floor |
| haiku, kessler | 12 | 0.65 | 0.75 | 0% | 29.5 | $0.0036 | misses floor |
| deepseek, pogo | 6 | 0.31 | 0.61 | 0% | 59.9 | $0.0181 | far under |
| deepseek, inspector | 6 | 0.68 | 0.76 | 0% | 40.9 | $0.0154 | under |
| deepseek, sojourner | 6 | 0.71 | 0.82 | 0% | 23.4 | $0.0108 | under |
| deepseek, ingenuity | 6 | 0.60 | 0.50 | 0% | 30.5 | $0.0120 | **eligible**, but slower than haiku |
| minimax, pogo | 6 | 0.42 | 0.61 | 33% | 90.4 | $0.0101 | far under, errors |
| minimax, inspector | 6 | 0.71 | 0.76 | 17% | 72.8 | $0.0088 | under, errors |
| minimax, kessler | 6 | 0.70 | 0.75 | 17% | 78.5 | $0.0092 | under, errors |

Ungraded probes (6 cases, 1 repeat, format and recall only; **not comparable with the graded quality above**):

| Agent | Model | Errors | p50 s | p90 s | Slowest s | $/call | Format and recall | p50 vs sonnet |
|---|---|---|---|---|---|---|---|---|
| inspector | glm-5p3-flash | 50% | 88.2 | 89.2 | 89.6 | $0.0089 | 0.50 | 2.8x slower (sonnet 31.5 s) |
| inspector | qwen4-max | 0% | 98.8 | 135.1 | 144.6 | $0.0732 | 1.00 | 3.1x slower |
| golden-record | glm-5p3-flash | 0% | 75.2 | 83.8 | 83.9 | $0.0076 | 0.92 | 2.5x slower (sonnet 30.1 s) |
| golden-record | qwen4-max | 0% | 113.8 | 153.7 | 155.9 | $0.0634 | 0.92 | 3.8x slower |

**The pre-set rule** (extend a probe to a graded run only if its p50 is within 1.25x of sonnet's, about 39 s on inspector and 38 s on golden-record, and its screen-level quality within 0.05 of sonnet's) **was failed by every probe**, so neither glm nor qwen was graded.

What the fill run settled: no Fireworks model clears the accuracy floor on a reviewer agent; haiku is not a substitute for a reviewer or coder; the Fireworks-only column of the matrix is mostly empty because nothing qualifies, not because data is missing. My expectation before the run (that the haiku pairs would miss the floor and the Fireworks reviewer pairs would stay far below it) held.

## 7.10 The role-level view

What the evidence says per role, and how far it goes (the harness's own roll-up line, from the sweep's `report.md`, and my confidence):

| Role | Today | Evidence says | Agents measured | Confidence |
|---|---|---|---|---|
| reviewer | opus | **sonnet** for kessler and pogo; inspector a close call; go-no-go unmeasured | pogo, kessler, inspector of 4 | kessler good; inspector moderate; pogo weak |
| scout | haiku | haiku | sojourner, ingenuity of 3 | moderate to good |
| coder | sonnet | sonnet | golden-record of 6 | low |
| planner | opus | opus (no evidence) | 0 of 1 | none |
| orchestrator | opus | opus (no evidence) | 0 of 2 | none |
| advisor | deepseek (`:max`) | not modeled by the harness | 0 | none |

The `advisor` role in the operator's config uses deepseek at maximum effort. The harness ran deepseek at default effort with a 16,384-token cap, so this work says nothing about the advisor beyond that deepseek's answers are long and slow.
