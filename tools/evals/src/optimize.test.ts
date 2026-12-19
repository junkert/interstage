import { describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { editableBlock, parseAgent, type Agent } from "./agents";
import type { CaseFile } from "./cases";
import { Ledger } from "./ledger";
import type { Model } from "./models";
import { optimizeAgent, type OptimizeOpts } from "./optimize";
import type { RunSpec } from "./promptfoo";
import type { Row } from "./select";

const model = (id: string): Model => ({ id, provider: "fireworks", name: id, inputPerMTok: 0.1, outputPerMTok: 0.4, maxTokens: 1000 });
const TARGET = model("cheap");
const BASELINE = model("strong");
const GRADER = model("grader");
const META = model("meta");

/** The line the revision adds. A stage whose system prompt carries it is scoring the revision. */
const MARKER = "REVISED: state the missing rule explicitly.";

const AGENT_FILE = `---
name: tuned
description: test agent
model: "@reviewer"
autoload-skills: []
---

# tuned

Review the artifact.

## Task

Read the artifact and report every defect.

## Output

Reply with \`## Result\` and \`## Evidence\`.

## Operating rules

- Cite file and line for every claim.
`;

const CASES: CaseFile = {
  agent: "tuned",
  reviewed: true,
  generatedBy: "test",
  cases: [
    { id: "d1", split: "dev", kind: "clean", input: "x", must: [], rubric: "r" },
    { id: "d2", split: "dev", kind: "clean", input: "x", must: [], rubric: "r" },
    { id: "h1", split: "holdout", kind: "clean", input: "x", must: [], rubric: "r" },
  ],
};

const row = (m: string, c: string, quality: number): Row => ({ model: m, caseId: c, format: quality, rubric: quality, latencyMs: 1000, inTok: 10, outTok: 10, graderInTok: 10, graderOutTok: 10, failures: [] });

/** A valid revision of `agent`: the editable sections plus the marker line, invariants intact. */
const revision = (agent: Agent): string => `\`\`\`markdown\n${editableBlock(agent)}${MARKER}\n\`\`\``;

interface Spec {
  label: string;
  models: string[];
  cases: string[];
}

/** A fake provider: scores every requested pair from `quality`, which sees the split label and the revision flag. */
function fakeRun(quality: (label: string, modelId: string, revised: boolean) => number) {
  const specs: Spec[] = [];
  const run = async (spec: RunSpec): Promise<Row[]> => {
    const label = basename(spec.dir);
    const revised = spec.systemPrompt.includes(MARKER);
    specs.push({ label, models: spec.models.map((m) => m.id), cases: spec.cases.map((c) => c.id) });
    return spec.models.flatMap((m) => spec.cases.map((c) => row(m.id, c.id, quality(label, m.id, revised))));
  };
  return { specs, run };
}

/** One tuner run against a temp repo: the agent file, the case file, a fake provider and a fake meta model. */
function harness(over: { rounds: number; quality: (label: string, modelId: string, revised: boolean) => number; replies?: string[] }) {
  const repo = mkdtempSync(join(tmpdir(), "optimize-"));
  const path = join(repo, "plugins/interstage/agents/tuned.md");
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, AGENT_FILE);
  const agent = parseAgent(path, AGENT_FILE);
  const { specs, run } = fakeRun(over.quality);
  const replies = over.replies ?? [revision(agent)];
  let calls = 0;
  const complete = async () => ({ text: replies[Math.min(calls++, replies.length - 1)] as string, inTok: 10, outTok: 10 });
  const opts: OptimizeOpts = {
    repo,
    agent,
    cases: CASES,
    target: TARGET,
    baseline: BASELINE,
    grader: GRADER,
    meta: META,
    tolerance: 0.05,
    rounds: over.rounds,
    repeat: 2,
    dir: join(repo, ".interstage/evals/optimize/tuned"),
    ledger: new Ledger(undefined, undefined),
    maxWaitMs: 0,
    run,
    complete,
  };
  return { opts, specs, metaCalls: () => calls, best: join(opts.dir, "best.md") };
}

describe("optimizeAgent", () => {
  test("the baseline model is scored once on dev, not again in every round", async () => {
    // The target never reaches the goal (baseline 1.0 - tolerance 0.05), so both rounds run.
    const h = harness({ rounds: 2, quality: (_label, m) => (m === BASELINE.id ? 1 : 0.5) });
    const result = await optimizeAgent(h.opts);

    expect(h.specs.map((s) => [s.label, s.models])).toEqual([
      ["dev-original", [TARGET.id, BASELINE.id]],
      ["dev-round-1", [TARGET.id]],
      ["dev-round-2", [TARGET.id]],
    ]);
    expect(h.metaCalls()).toBe(2);
    expect(result.accepted).toBe(false);
    expect(h.specs.some((s) => s.label.startsWith("holdout"))).toBe(false);
  });

  test("a revision that clears the goal on dev and holds on holdout is accepted", async () => {
    const quality = (_label: string, m: string, revised: boolean) => (m === BASELINE.id ? 1 : revised ? 0.98 : 0.5);
    const h = harness({ rounds: 3, quality });
    const result = await optimizeAgent(h.opts);

    // One round is enough once the target clears the goal, and the holdout still scores both models.
    expect(h.specs.map((s) => s.label)).toEqual(["dev-original", "dev-round-1", "holdout-original", "holdout-best"]);
    expect(h.specs.filter((s) => s.label.startsWith("holdout")).map((s) => s.models)).toEqual([
      [TARGET.id, BASELINE.id],
      [TARGET.id, BASELINE.id],
    ]);
    expect(result.accepted).toBe(true);
    expect(result.holdout).toEqual({ targetBefore: 0.5, targetAfter: 0.98, baselineBefore: 1, baselineAfter: 1 });
    expect(readFileSync(h.best, "utf8")).toContain(MARKER);
  });

  test("a revision that breaks the invariants is rejected and asked for again", async () => {
    const agent = parseAgent(join(tmpdir(), "tuned.md"), AGENT_FILE);
    const renamed = revision(agent).replace("## Task", "## Assignment");
    const h = harness({ rounds: 1, quality: (_label, m) => (m === BASELINE.id ? 1 : 0.5), replies: [renamed, revision(agent)] });
    const result = await optimizeAgent(h.opts);

    expect(h.metaCalls()).toBe(2);
    expect(result.rounds.map((r) => r.note)).toEqual(["original prompt", "no gain over the best so far"]);
  });
});
