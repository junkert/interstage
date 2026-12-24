# Tell taxonomy and grep set

Distilled from the Wikipedia project page `Wikipedia:Signs_of_AI_writing` (~196 KB raw), not the
3.9 KB stub article `Signs_of_AI_writing`. The page notes that people distinguish machine-written
text from human text about as well as chance, and that it carries an ineffective-indicators
section: indicators listed there that catch nothing. Do not fetch the live page when using this
reference; this file is the local distillation. Everything here is descriptive: symptoms of generic
prose, not proof of authorship.

## Transferable tells

Tells that apply to any prose: docs, READMEs, blogs, commit messages.

| Category | What it looks like |
|---|---|
| Undue significance or legacy | "a testament to", "underscores its importance", "marks a shift", "reflects broader", "pivotal moment": inflation of stakes the subject did not earn |
| Superficial `-ing` tails | a clause ending in `, highlighting …`, `, emphasizing …`, `, underscoring …`, `, reflecting …`, `, showcasing …`, `, ensuring …` that adds emphasis, not information |
| Vague attribution | "experts argue", "experts say", "observers have noted", "industry reports": no named source |
| Challenges / future prospects | an outline that ends in "Challenges and Future Prospects"; an awards section nobody asked for |
| Era vocabulary | word lists differ by model and generation; see the grep loop below for the current set |
| Copula avoidance | `serves as`, `stands as`, `marks a`, `represents a`, `functions as`, `acts as` where `is` belongs |
| Negative parallelism | "not just X, but Y", "X is not Y, it is Z", "Y rather than X" |
| Rule of three | reflexive triples ("robust, scalable, and secure") where the list exists for rhythm, not content |
| Style block | title-case headings; bold density in running prose; curly quotes (U+2018, U+2019, U+201C, U+201D) where the baseline uses straight; spaced em dashes (an em dash with a space either side); emoji in headings; "In conclusion" |

## Wikipedia-only tells

Ignore these off Wikipedia; they say nothing about a blog post or a doc. Broken or missing DOIs and
ISBNs; chatbot tracking parameters in URLs (`utm_source=chatgpt.com`); list-defined references;
book citations with no page numbers; `↩` footnote back-arrows; edit-summary formulae; Articles for
Creation statements; wikitext or Markdown artefacts; pre-placed maintenance templates; canned user
pages.

## Ineffective indicators

Perfect grammar, formal register, transition words in isolation, unsourced content. The page lists
these because they fail: human writing shows them constantly. Flag none of them on their own.

## Nuances

- Em dashes are a historical indicator: the source page's heaviest em-dash examples come from
  earlier model generations. Newer models increasingly suppress them, so uniformly flat
  comma-and-period punctuation can itself be a sign. A dash count of zero is a starting point, not a
  finish line. This one is judgment-only: flat punctuation has no grep pattern, so it is found by
  reading the draft, not by running the set below.
- Vocabulary lists are model- and era-specific; treat the grep loop as the current set, not a fixed
  canon.

## Grep set

The set uses `grep -o`, `grep -i`, BRE alternation (`\|`), word boundaries (`\b`) and `printf` octal
escapes. GNU grep and the BSD grep on macOS both accept them; `wc` and `awk` are POSIX. Run the same
commands on baseline and draft in a UTF-8 locale: under `LC_ALL=C` one multi-byte character matches
once per byte. Rate per tell is `hits * 1000 / words`, computed with `awk`.

```sh
# Built with printf so this file holds no literal copy of the characters it searches for.
q=$(printf '\342\200\230\342\200\231\342\200\234\342\200\235')   # U+2018 U+2019 U+201C U+201D
em=$(printf '\342\200\224')                                        # U+2014

wc -w "$f"
grep -o "$em" "$f" | wc -l                  # em dashes, any spacing
grep -o " $em " "$f" | wc -l                # the flagged spaced form
grep -o "[$q]" "$f" | wc -l                 # curly quotes
grep -o '\*\*' "$f" | wc -l                 # bold markers
for w in crucial pivotal robust showcase underscore highlight delve tapestry testament \
         seamless garner foster enhance enduring interplay intricate meticulous landscape vibrant; do
  n=$(grep -oi "\b$w" "$f" | wc -l); [ "$n" != 0 ] && printf "  %-12s %s\n" "$w" "$n"
done
grep -oin 'not just .* but\|rather than\|is not [a-z]*, it' "$f"   # negative parallelism
grep -oin 'serves as\|stands as\|marks a\|represents a\|functions as\|acts as' "$f"  # copula avoidance
grep -oin ', \(highlighting\|emphasizing\|underscoring\|reflecting\|showcasing\|ensuring\)' "$f"  # -ing tails
grep -oin 'experts \(argue\|say\)\|observers have noted\|industry reports' "$f"  # vague attribution
```

Worked example (an illustration of the arithmetic, not measured data): 5 spaced em dashes in
3,000 words is 1.7 per 1,000 words. Compare that number with the same computation on the baseline
before calling it a deviation.
