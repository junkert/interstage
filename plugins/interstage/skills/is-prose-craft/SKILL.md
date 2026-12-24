---
name: is-prose-craft
description: Use when writing or revising documentation and release-facing prose (docs, PR descriptions, release notes, CHANGELOG entries, blog posts, CLI and error-message text, commit messages), or when checking a draft for machine-writing tells against the repo's own prose baseline. Measures per-tell rates on a human-written baseline and a draft, revises only deviations, and never presents style evidence as proof of authorship.
license: MIT
---

# Prose craft

## 1. Writing clean prose

Write and revise prose that reads like the repository's own writing: concrete subjects and verbs,
`is` where it belongs, every claim carrying its source, no significance framing ("a testament to",
"underscores its importance"). Match the baseline's house conventions: heading case, bullet form,
dash and quote style. State the method so a reviewer can follow it; never invent sample numbers.

## 2. Baseline measurement

A tell count in isolation means nothing; a rate compared to the repository's known-human prose
means everything. Pick the baseline (default: `README.md`, `CHANGELOG.md`, `docs/*.md` minus
`docs/EVALS-FINDINGS.md`, or the set the assignment names). Compute each tell's rate as
`hits * 1000 / words` on baseline and draft with the same commands. Report rate pairs, never
absolute counts alone. A tell at or below its baseline rate is not a finding and is not revised.
Compare densities, not raw totals. Worked example (an illustration of the arithmetic, not
measured data): one tell per 71 words against a baseline of one per 65 is below the
baseline, so it is not a finding.

## 3. Revision pass

Revise per clause, never by find-and-replace. Choose what each clause needs:

| Clause shape | Replacement |
|---|---|
| Restatement or explanation | colon |
| Appositive pair | comma pair |
| Aside the sentence can lose | parentheses |
| Two independent clauses | semicolon or full stop |
| Trailing afterthought | new sentence |

Keep en dashes in ranges (`0x700–0x7FE`); that is correct typography, not the flagged form.
Rewrite where repunctuating is not enough: an em dash often joins two thoughts that read better
as two sentences. Never change a fact, command, flag, default or `file:line` reference while
revising; if style demands it, the fact wins and the tell stays, with the reason stated.
Afterwards re-run the full grep set (see `references/tells.md`): fixing one tell can introduce
another. Report before/after rates against the baseline.

## 4. Honest reporting

Style evidence is weak evidence of authorship; never claim proof. Report clean results too: a line
such as "0 vocabulary hits, 0 curly quotes" stops the reader assuming everything is suspect (that is
the report form, not measured data). Density and
co-occurrence matter: two or three isolated flagged words are not a finding. The tell list is
descriptive, not prescriptive. These are symptoms of generic prose, not the problem; repunctuating
without fixing the underlying tendency only hides the pattern.

## 5. Tell taxonomy

Tells split into transferable categories (undue significance or legacy framing, superficial `-ing`
tails, vague attribution, "challenges and future prospects" outlines and awards sections,
era-specific vocabulary, copula avoidance, negative parallelism, rule of three, and a style block of
title-case headings, bold density, curly quotes, spaced em dashes and emoji headings) and tells that
only apply on
Wikipedia (citation formats, edit summaries, wikitext artefacts). The full table and the grep set
are in `references/tells.md`. One example rate command:

```sh
f=<file>; em=$(printf '\342\200\224')
w=$(wc -w < "$f"); grep -o " $em " "$f" | wc -l | awk -v w="$w" '{printf "spaced em dash: %d hits, %.1f per 1000 words\n", $1, $1*1000/w}'
```

## 6. Out of scope

Fact derivation from specs and code is `skill://is-api-documentation`. Sibling skills for PR
descriptions and review comments are future work, deliberately not built here.
