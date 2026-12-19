#!/usr/bin/env bash
# Rebuilds the generated parts of the book from a data snapshot. Run from the repository root.
# usage: docs/evals-book/_build/build.sh [snapshot-dir]       default docs/evals-data/2026-12-18
#
# What is generated: chapter 6 and 7 tables (spliced into the *-source.md files at <!--include:name--> markers),
# and appendix A. The prose of every other chapter is hand-written. These scripts are throwaway quality:
# they were written once to avoid retyping numbers, and use loose types.
set -euo pipefail
SNAP="${1:-docs/evals-data/2026-12-18}"
B=docs/evals-book/_build
mkdir -p /tmp/book-parts
# the scripts read the snapshot path from argv[2] (gen-appendix) or a constant (the others); edit the constant for another snapshot
bun run $B/gen-appendix.ts "$SNAP"
bun run $B/gen-pivots.ts
bun run $B/gen-profiles.ts
# split the matrix into per-agent fragments
awk -v out=/tmp/book-parts '/^## /{name=$2; f=out"/mx-"name".md"; print "" > f; next} name!=""{print >> f}' "$SNAP/state/matrix.md"
# per-agent fixture briefs (JavaScript in single quotes on purpose)
# shellcheck disable=SC2016
bun -e '
import { readFileSync, writeFileSync } from "node:fs";
const y = Bun.YAML.parse(readFileSync("evals/agents.yaml","utf8"));
for (const a of ["pogo","kessler","inspector","golden-record","sojourner","ingenuity"]) writeFileSync(`/tmp/book-parts/brief-${a}.md`, "> " + String(y[a].fixture).trim() + "\n");'
# splice includes into chapters 6 and 7
splice() { perl -e 'use strict; my ($src,$dst)=@ARGV; open(my $in,"<",$src) or die; open(my $out,">",$dst) or die;
  while (my $l=<$in>) { if ($l =~ /^<!--include:(\S+)-->\s*$/) { my $n=$1; open(my $f,"<","/tmp/book-parts/$n") or die "missing $n"; local $/=undef; my $b=<$f>; close $f;
    $b =~ s/^### /#### /mg if $n =~ /^mx-/; $b =~ s/^\n+//; print $out $b; print $out "\n" unless $b =~ /\n\z/; } else { print $out $l; } }' "$1" "$2"; }
splice $B/ch06-source.md docs/evals-book/06-results-by-agent.md
splice $B/ch07-source.md docs/evals-book/07-results-cross-cutting.md
echo "chapters 6 and 7 rebuilt. Appendix A is assembled by hand from the same fragments: see appendix-a-data-tables.md for its layout."
echo "check the typed numbers in the prose against the data:  bun run $B/check-claims.ts"
