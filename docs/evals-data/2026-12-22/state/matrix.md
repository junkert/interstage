# Priority matrix

Generated from stored results. Tolerance 0.05.

How a cell is chosen:

- Only models with LLM-graded results can win. A model with a screen or an ungraded run is listed as "unrated" in the data table: its latency and errors are real, but its quality is not comparable.
- A model with more than 10% provider errors is out.
- Accuracy is a floor, not a target, unless it is the primary: quality must be within the tolerance of the agent's baseline model's quality. The baseline is the reference even when its provider is filtered out.
- The primary lever picks the winner. The secondary lever decides only among models tied with the winner on the primary: accuracy within the tolerance, speed within 15% of the fastest p50, cost within 25% of the cheapest $/call, reliability within 5 points of error rate and 15% of p90 latency.
- Reliability ranks by error rate, then p90 latency, then run-to-run spread.
- Cost is generation tokens only, at the prices in models.yaml. † marks a winner backed by fewer than 12 calls. ‡ marks a winner under the accuracy floor: with accuracy as the primary there is no floor, so the cell is the best available in that pool, not an acceptable model.

## pogo (role @reviewer, baseline opus, reference quality 0.66)

### Stored results

| model | provider | data | calls | quality | defect q | clean q | errors | p50 s | p90 s | slowest s | spread | $/call |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| haiku | Claude | full, graded | 12 | 0.57 | 0.61 | 0.50 | 0% | 24.5 | 28.6 | 34.0 | 0.00 | $0.0033 |
| sonnet | Claude | full, graded | 12 | 0.68 | 0.70 | 0.63 | 0% | 52.5 | 57.5 | 61.5 | 0.14 | $0.0795 |
| deepseek-v4p1-flash | Fireworks | fill, graded | 6 | 0.31 | 0.47 | 0.00 | 0% | 59.9 | 60.7 | 61.0 | - | $0.0181 |
| opus (baseline) | Claude | full, graded | 12 | 0.66 | 0.67 | 0.62 | 0% | 68.4 | 86.5 | 88.8 | 0.10 | $0.1695 |
| minimax-m3p1-flash | Fireworks | fill, graded | 6 | 0.42 | 0.53 | 0.21 | 33% | 90.4 | 92.8 | 92.8 | - | $0.0101 |
| glm-5p3-flash | Fireworks | fill, graded | 12 | 0.70 | 0.73 | 0.63 | 0% | 168.5 | 294.1 | 898.4 | 0.17 | $0.0109 |
| minimax-m3 | Fireworks | fill, unrated | 6 | 0.50 | 0.50 | 0.50 | 50% | 166.5 | 75.0 | 78.8 | - | $0.0459 |

### Winner by priority

| priority | Claude only | Fireworks only | Either |
|---|---|---|---|
| accuracy, then speed | sonnet | glm-5p3-flash | sonnet |
| accuracy, then cost | sonnet | glm-5p3-flash | glm-5p3-flash |
| accuracy, then reliability | sonnet | glm-5p3-flash | sonnet |
| speed, then accuracy | sonnet | glm-5p3-flash | sonnet |
| speed, then cost | sonnet | glm-5p3-flash | sonnet |
| speed, then reliability | sonnet | glm-5p3-flash | sonnet |
| cost, then accuracy | sonnet | glm-5p3-flash | glm-5p3-flash |
| cost, then speed | sonnet | glm-5p3-flash | glm-5p3-flash |
| cost, then reliability | sonnet | glm-5p3-flash | glm-5p3-flash |
| reliability, then accuracy | sonnet | glm-5p3-flash | sonnet |
| reliability, then speed | sonnet | glm-5p3-flash | sonnet |
| reliability, then cost | sonnet | glm-5p3-flash | sonnet |

## kessler (role @reviewer, baseline opus, reference quality 0.80)

### Stored results

| model | provider | data | calls | quality | defect q | clean q | errors | p50 s | p90 s | slowest s | spread | $/call |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| haiku | Claude | fill, graded | 12 | 0.65 | 0.72 | 0.50 | 0% | 29.5 | 35.6 | 40.8 | 0.21 | $0.0036 |
| deepseek-v4p1-flash | Fireworks | full, graded | 12 | 0.56 | 0.84 | 0.00 | 33% | 49.1 | 51.5 | 56.9 | 0.04 | $0.0155 |
| sonnet | Claude | full, graded | 12 | 0.92 | 0.91 | 0.94 | 0% | 54.3 | 82.3 | 87.0 | 0.01 | $0.0884 |
| opus (baseline) | Claude | full, graded | 12 | 0.80 | 0.89 | 0.63 | 0% | 58.7 | 99.4 | 108.4 | 0.12 | $0.1604 |
| minimax-m3p1-flash | Fireworks | fill, graded | 6 | 0.70 | 0.84 | 0.42 | 17% | 78.5 | 97.8 | 98.9 | - | $0.0092 |
| glm-5p3-flash | Fireworks | fill, graded | 12 | 0.85 | 0.90 | 0.77 | 0% | 134.1 | 545.3 | 562.4 | 0.04 | $0.0088 |
| minimax-m3 | Fireworks | fill, unrated | 6 | 0.81 | 0.96 | 0.50 | 17% | 67.7 | 80.4 | 80.7 | - | $0.0230 |

### Winner by priority

| priority | Claude only | Fireworks only | Either |
|---|---|---|---|
| accuracy, then speed | sonnet | glm-5p3-flash | sonnet |
| accuracy, then cost | sonnet | glm-5p3-flash | sonnet |
| accuracy, then reliability | sonnet | glm-5p3-flash | sonnet |
| speed, then accuracy | sonnet | glm-5p3-flash | sonnet |
| speed, then cost | sonnet | glm-5p3-flash | sonnet |
| speed, then reliability | sonnet | glm-5p3-flash | sonnet |
| cost, then accuracy | sonnet | glm-5p3-flash | glm-5p3-flash |
| cost, then speed | sonnet | glm-5p3-flash | glm-5p3-flash |
| cost, then reliability | sonnet | glm-5p3-flash | glm-5p3-flash |
| reliability, then accuracy | sonnet | glm-5p3-flash | sonnet |
| reliability, then speed | sonnet | glm-5p3-flash | sonnet |
| reliability, then cost | sonnet | glm-5p3-flash | sonnet |

## inspector (role @reviewer, baseline opus, reference quality 0.81)

### Stored results

| model | provider | data | calls | quality | defect q | clean q | errors | p50 s | p90 s | slowest s | spread | $/call |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| haiku | Claude | full, graded | 12 | 0.64 | 0.71 | 0.50 | 0% | 11.6 | 25.2 | 28.3 | 0.05 | $0.0026 |
| sonnet | Claude | full, graded | 12 | 0.81 | 0.85 | 0.72 | 0% | 31.5 | 46.0 | 47.8 | 0.24 | $0.0659 |
| deepseek-v4p1-flash | Fireworks | fill, graded | 6 | 0.68 | 0.89 | 0.25 | 0% | 40.9 | 60.8 | 62.0 | - | $0.0154 |
| opus (baseline) | Claude | full, graded | 12 | 0.81 | 0.97 | 0.50 | 0% | 56.7 | 82.0 | 82.5 | 0.01 | $0.1736 |
| minimax-m3p1-flash | Fireworks | fill, graded | 6 | 0.71 | 0.90 | 0.33 | 17% | 72.8 | 84.9 | 92.8 | - | $0.0088 |
| glm-5p3-flash | Fireworks | fill, graded | 12 | 0.91 | 0.91 | 0.91 | 0% | 172.8 | 291.2 | 465.4 | 0.14 | $0.0096 |
| minimax-m3 | Fireworks | fill, unrated | 6 | 1.00 | 1.00 | 1.00 | 0% | 36.6 | 42.5 | 44.1 | - | $0.0084 |
| qwen4-max | Fireworks | fill, unrated | 6 | 1.00 | 1.00 | 1.00 | 0% | 98.8 | 135.1 | 144.6 | - | $0.0732 |

### Winner by priority

| priority | Claude only | Fireworks only | Either |
|---|---|---|---|
| accuracy, then speed | sonnet | glm-5p3-flash | glm-5p3-flash |
| accuracy, then cost | sonnet | glm-5p3-flash | glm-5p3-flash |
| accuracy, then reliability | sonnet | glm-5p3-flash | glm-5p3-flash |
| speed, then accuracy | sonnet | glm-5p3-flash | sonnet |
| speed, then cost | sonnet | glm-5p3-flash | sonnet |
| speed, then reliability | sonnet | glm-5p3-flash | sonnet |
| cost, then accuracy | sonnet | glm-5p3-flash | glm-5p3-flash |
| cost, then speed | sonnet | glm-5p3-flash | glm-5p3-flash |
| cost, then reliability | sonnet | glm-5p3-flash | glm-5p3-flash |
| reliability, then accuracy | sonnet | glm-5p3-flash | sonnet |
| reliability, then speed | sonnet | glm-5p3-flash | sonnet |
| reliability, then cost | sonnet | glm-5p3-flash | sonnet |

## golden-record (role @coder, baseline sonnet, reference quality 0.82)

### Stored results

| model | provider | data | calls | quality | defect q | clean q | errors | p50 s | p90 s | slowest s | spread | $/call |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| haiku | Claude | fill, graded | 12 | 0.67 | 0.72 | 0.57 | 0% | 16.6 | 18.6 | 21.1 | 0.24 | $0.0023 |
| sonnet (baseline) | Claude | full, graded | 12 | 0.82 | 0.90 | 0.68 | 0% | 30.1 | 42.2 | 45.5 | 0.01 | $0.0513 |
| deepseek-v4p1-flash | Fireworks | full, graded | 12 | 0.80 | 0.92 | 0.56 | 8% | 36.0 | 46.3 | 53.4 | 0.22 | $0.0132 |
| minimax-m3p1-flash | Fireworks | full, graded | 12 | 0.78 | 0.84 | 0.66 | 0% | 55.7 | 61.1 | 64.8 | 0.09 | $0.0074 |
| glm-5p3-flash | Fireworks | fill, graded | 12 | 0.93 | 0.91 | 0.99 | 0% | 112.6 | 160.9 | 164.6 | 0.01 | $0.0076 |
| minimax-m3 | Fireworks | fill, unrated | 6 | 0.94 | 0.92 | 1.00 | 0% | 37.6 | 239.8 | 342.2 | - | $0.0076 |
| opus | Claude | screen, unrated | 6 | 0.89 | 0.83 | 1.00 | 0% | 40.4 | 52.9 | 62.2 | - | $0.1143 |
| qwen4-max | Fireworks | fill, unrated | 6 | 0.92 | 0.88 | 1.00 | 0% | 113.8 | 153.7 | 155.9 | - | $0.0634 |

### Winner by priority

| priority | Claude only | Fireworks only | Either |
|---|---|---|---|
| accuracy, then speed | sonnet | glm-5p3-flash | glm-5p3-flash |
| accuracy, then cost | sonnet | glm-5p3-flash | glm-5p3-flash |
| accuracy, then reliability | sonnet | glm-5p3-flash | glm-5p3-flash |
| speed, then accuracy | sonnet | deepseek-v4p1-flash | sonnet |
| speed, then cost | sonnet | deepseek-v4p1-flash | sonnet |
| speed, then reliability | sonnet | deepseek-v4p1-flash | sonnet |
| cost, then accuracy | sonnet | glm-5p3-flash | glm-5p3-flash |
| cost, then speed | sonnet | minimax-m3p1-flash | minimax-m3p1-flash |
| cost, then reliability | sonnet | minimax-m3p1-flash | minimax-m3p1-flash |
| reliability, then accuracy | sonnet | minimax-m3p1-flash | sonnet |
| reliability, then speed | sonnet | minimax-m3p1-flash | sonnet |
| reliability, then cost | sonnet | minimax-m3p1-flash | sonnet |

## sojourner (role @scout, baseline haiku, reference quality 0.87)

### Stored results

| model | provider | data | calls | quality | defect q | clean q | errors | p50 s | p90 s | slowest s | spread | $/call |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| haiku (baseline) | Claude | full, graded | 12 | 0.87 | 0.84 | 0.94 | 0% | 15.4 | 20.3 | 22.9 | 0.09 | $0.0023 |
| sonnet | Claude | full, graded | 12 | 0.84 | 0.85 | 0.83 | 0% | 23.0 | 34.4 | 44.1 | 0.12 | $0.0434 |
| deepseek-v4p1-flash | Fireworks | fill, graded | 6 | 0.71 | 0.81 | 0.50 | 0% | 23.4 | 57.0 | 60.0 | - | $0.0108 |
| minimax-m3p1-flash | Fireworks | full, graded | 12 | 0.74 | 0.80 | 0.63 | 0% | 26.3 | 33.4 | 34.2 | 0.07 | $0.0035 |
| glm-5p3-flash | Fireworks | fill, graded | 12 | 0.76 | 0.83 | 0.61 | 0% | 57.8 | 88.3 | 99.9 | 0.16 | $0.0038 |
| minimax-m3 | Fireworks | fill, unrated | 6 | 0.92 | 0.89 | 1.00 | 0% | 15.2 | 21.1 | 22.5 | - | $0.0044 |
| opus | Claude | screen, unrated | 6 | 0.88 | 0.81 | 1.00 | 0% | 30.2 | 38.9 | 44.0 | - | $0.0867 |

### Winner by priority

| priority | Claude only | Fireworks only | Either |
|---|---|---|---|
| accuracy, then speed | haiku | deepseek-v4p1-flash † ‡ | haiku |
| accuracy, then cost | haiku | minimax-m3p1-flash ‡ | haiku |
| accuracy, then reliability | haiku | minimax-m3p1-flash ‡ | haiku |
| speed, then accuracy | haiku | none | haiku |
| speed, then cost | haiku | none | haiku |
| speed, then reliability | haiku | none | haiku |
| cost, then accuracy | haiku | none | haiku |
| cost, then speed | haiku | none | haiku |
| cost, then reliability | haiku | none | haiku |
| reliability, then accuracy | haiku | none | haiku |
| reliability, then speed | haiku | none | haiku |
| reliability, then cost | haiku | none | haiku |

- none, fireworks: none qualifies; closest is glm-5p3-flash at quality 0.76, errors 0%

## ingenuity (role @scout, baseline haiku, reference quality 0.55)

### Stored results

| model | provider | data | calls | quality | defect q | clean q | errors | p50 s | p90 s | slowest s | spread | $/call |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| haiku (baseline) | Claude | full, graded | 12 | 0.55 | 0.58 | 0.50 | 0% | 24.1 | 32.0 | 40.1 | 0.07 | $0.0033 |
| deepseek-v4p1-flash | Fireworks | fill, graded | 6 | 0.60 | 0.65 | 0.50 | 0% | 30.5 | 51.1 | 61.6 | - | $0.0120 |
| sonnet | Claude | full, graded | 12 | 0.60 | 0.66 | 0.50 | 0% | 43.0 | 55.7 | 57.9 | 0.02 | $0.0697 |
| minimax-m3p1-flash | Fireworks | full, graded | 12 | 0.55 | 0.64 | 0.38 | 0% | 56.7 | 83.1 | 84.7 | 0.17 | $0.0070 |
| glm-5p3-flash | Fireworks | fill, graded | 12 | 0.72 | 0.83 | 0.50 | 0% | 94.2 | 134.9 | 251.9 | 0.14 | $0.0067 |
| minimax-m3 | Fireworks | fill, unrated | 6 | 0.78 | 0.67 | 1.00 | 0% | 34.2 | 42.0 | 43.5 | - | $0.0067 |
| opus | Claude | screen, unrated | 6 | 0.75 | 0.63 | 1.00 | 0% | 54.0 | 69.9 | 78.9 | - | $0.1410 |

### Winner by priority

| priority | Claude only | Fireworks only | Either |
|---|---|---|---|
| accuracy, then speed | sonnet | glm-5p3-flash | glm-5p3-flash |
| accuracy, then cost | sonnet | glm-5p3-flash | glm-5p3-flash |
| accuracy, then reliability | sonnet | glm-5p3-flash | glm-5p3-flash |
| speed, then accuracy | haiku | deepseek-v4p1-flash † | haiku |
| speed, then cost | haiku | deepseek-v4p1-flash † | haiku |
| speed, then reliability | haiku | deepseek-v4p1-flash † | haiku |
| cost, then accuracy | haiku | glm-5p3-flash | haiku |
| cost, then speed | haiku | minimax-m3p1-flash | haiku |
| cost, then reliability | haiku | minimax-m3p1-flash | haiku |
| reliability, then accuracy | haiku | deepseek-v4p1-flash † | haiku |
| reliability, then speed | haiku | deepseek-v4p1-flash † | haiku |
| reliability, then cost | haiku | deepseek-v4p1-flash † | haiku |
