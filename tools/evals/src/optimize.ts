import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { checkInvariants, editableBlock, parseAgent, requiredHeadings, systemPrompt, withEditable, type Agent } from "./agents";
import type { CaseFile } from "./cases";
import { complete, type Completion } from "./llm";
import type { Ledger } from "./ledger";
import { runStage } from "./stage";
import type { Model } from "./models";
import type { RunSpec } from "./promptfoo";
import { summarize, type Row, type Stats } from "./select";

export interface OptimizeOpts {
  repo: string;
  agent: Agent;
  cases: CaseFile;
  target: Model;
  baseline: Model;
  grader: Model;
  meta: Model;
  tolerance: number;
  rounds: number;
  /** Generations per case per evaluation. */
  repeat: number;
  dir: string;
  ledger: Ledger;
  /** Longest total time to wait for rate or usage limits to clear. */
  maxWaitMs: number;
  /** Injection points for tests. */
  run?: (spec: RunSpec) => Promise<Row[]>;
  complete?: (model: Model, system: string, user: string, maxTokens?: number) => Promise<Completion>;
}

export interface OptimizeResult {
  agent: string;
  target: string;
  baseline: string;
  accepted: boolean;
  reason: string;
  /** Full agent file text of the best variant; equals the original when nothing beat it. */
  text: string;
  rounds: Array<{ round: number; devQuality: number; kept: boolean; note: string }>;
  holdout?: { targetBefore: number; targetAfter: number; baselineBefore: number; baselineAfter: number };
}

/** An accepted dev-set gain must exceed this, so noise does not ratchet the prompt. */
const MIN_GAIN = 0.02;

const SYSTEM = `You revise the instructions of an LLM agent so that a cheaper model follows them as reliably as a stronger one.
Rules:
- Rewrite only the sections you are given. Keep every "## " heading, its exact name and the order.
- The "## Output" section must keep naming each required heading in backticks.
- Do not change what the agent is responsible for, and do not weaken evidence requirements.
- Do not add dates, scores, dollar amounts, findings quotas ("find at least N"), invented sample reports or commands that do not exist.
- Prefer short, ordered, explicit steps and a concrete output template over prose. Remove redundancy. Fix the failures you are shown by stating the missing rule, not by adding examples that look like real data.
- Reply with only the revised sections inside one \`\`\`markdown fence.`;

function failureDigest(rows: Row[], target: string): string {
  const bad = rows
    .filter((r) => r.model === target && r.failures.length)
    .sort((a, b) => b.failures.length - a.failures.length)
    .slice(0, 8);
  return bad.map((r) => `- case ${r.caseId}${r.error ? ` (provider error: ${r.error})` : ""}:\n${r.failures.map((f) => `    ${f}`).join("\n")}`).join("\n");
}

async function propose(o: OptimizeOpts, current: Agent, rows: Row[]): Promise<string> {
  let prompt =
    `Current sections:\n\n\`\`\`markdown\n${editableBlock(current)}\n\`\`\`\n\n` +
    `Required headings the Output section must name: ${requiredHeadings(o.agent).join(", ")}\n\n` +
    `Model being tuned for: ${o.target.id}. Failures on the development cases (component: grader reason):\n${failureDigest(rows, o.target.id) || "- none recorded"}\n\n` +
    "Revise the sections so this model avoids these failures.";
  let lastRejection = "no reply";
  for (let attempt = 0; attempt < 2; attempt++) {
    o.ledger.guard();
    const reply = await (o.complete ?? complete)(o.meta, SYSTEM, prompt, 12_000);
    o.ledger.add(o.meta, reply.inTok, reply.outTok);
    const fenced = /```markdown\s*\n([\s\S]*?)\n```/.exec(reply.text)?.[1];
    if (!fenced) {
      lastRejection = `no \`\`\`markdown fence in a ${reply.text.length}-char reply (${reply.outTok} output tokens)`;
      prompt += "\n\nYour reply had no ```markdown fence. Reply with the revised sections inside one fence.";
      continue;
    }
    const text = withEditable(o.agent, fenced);
    const problems = checkInvariants(o.agent, text);
    if (!problems.length) return text;
    lastRejection = problems.join("; ");
    prompt += `\n\nYour previous revision was rejected:\n${problems.map((p) => `- ${p}`).join("\n")}\nReply again.`;
  }
  throw new Error(`no acceptable revision after two attempts; last rejection: ${lastRejection}`);
}

/**
 * Evaluate one prompt text on a split, returning stats per model. `models` defaults to the target
 * and the baseline; pass only the target where the baseline's score cannot affect a decision.
 */
async function evaluate(o: OptimizeOpts, text: string, split: "dev" | "holdout", label: string, models: Model[] = [o.target, o.baseline]): Promise<{ stats: Stats[]; rows: Row[] }> {
  const rows = await runStage({
    spec: {
      dir: join(o.dir, label),
      systemPrompt: systemPrompt(o.repo, text, o.agent.skills),
      cases: o.cases.cases.filter((c) => c.split === split),
      models,
      headings: requiredHeadings(o.agent),
      repeat: o.repeat,
      rubric: true,
      grader: o.grader,
    },
    ledger: o.ledger,
    maxWaitMs: o.maxWaitMs,
    log: (message) => console.log(`${o.agent.name}: ${message}`),
    run: o.run,
  });
  return { stats: summarize(rows, models), rows };
}

const quality = (stats: Stats[], model: string): number => stats.find((s) => s.model === model)?.quality ?? 0;

/**
 * Tune the agent's editable sections for `target` on the dev split, then confirm on the holdout split.
 * Accepts a variant only when the target improves on the holdout and the baseline model does not regress.
 */
export async function optimizeAgent(o: OptimizeOpts): Promise<OptimizeResult> {
  mkdirSync(o.dir, { recursive: true });
  const original = readFileSync(o.agent.path, "utf8");
  let best = original;
  let bestAgent = o.agent;
  const first = await evaluate(o, original, "dev", "dev-original");
  let bestDev = quality(first.stats, o.target.id);
  const goal = quality(first.stats, o.baseline.id) - o.tolerance;
  let rows = first.rows;
  const history: OptimizeResult["rounds"] = [{ round: 0, devQuality: bestDev, kept: true, note: "original prompt" }];

  for (let round = 1; round <= o.rounds && bestDev < goal; round++) {
    let candidate: string;
    try {
      candidate = await propose(o, bestAgent, rows);
    } catch (error) {
      history.push({ round, devQuality: bestDev, kept: false, note: error instanceof Error ? error.message : String(error) });
      continue;
    }
    // The baseline is scored once, in `first`: `goal` was fixed from that evaluation and a round is
    // kept or dropped on the target's dev quality alone, so re-scoring the baseline here is paid for
    // and thrown away.
    const scored = await evaluate(o, candidate, "dev", `dev-round-${round}`, [o.target]);
    const q = quality(scored.stats, o.target.id);
    const kept = q > bestDev + MIN_GAIN;
    writeFileSync(join(o.dir, `variant-round-${round}.md`), candidate);
    history.push({ round, devQuality: q, kept, note: kept ? "improved on dev" : "no gain over the best so far" });
    if (kept) {
      best = candidate;
      bestAgent = parseAgent(o.agent.path, candidate);
      bestDev = q;
      rows = scored.rows;
    }
  }

  if (best === original) {
    return { agent: o.agent.name, target: o.target.id, baseline: o.baseline.id, accepted: false, reason: bestDev >= goal ? "the original prompt already meets the goal on dev" : "no revision improved the dev score", text: original, rounds: history };
  }
  const before = await evaluate(o, original, "holdout", "holdout-original");
  const after = await evaluate(o, best, "holdout", "holdout-best");
  const holdout = {
    targetBefore: quality(before.stats, o.target.id),
    targetAfter: quality(after.stats, o.target.id),
    baselineBefore: quality(before.stats, o.baseline.id),
    baselineAfter: quality(after.stats, o.baseline.id),
  };
  const targetGain = holdout.targetAfter >= holdout.targetBefore + MIN_GAIN;
  const baselineHeld = holdout.baselineAfter >= holdout.baselineBefore - o.tolerance;
  const accepted = targetGain && baselineHeld;
  const reason = accepted
    ? "improved the target on the holdout split without regressing the baseline model"
    : !targetGain
      ? "the dev gain did not hold on the holdout split"
      : "the baseline model regressed on the holdout split";
  writeFileSync(join(o.dir, "best.md"), best);
  return { agent: o.agent.name, target: o.target.id, baseline: o.baseline.id, accepted, reason, text: best, rounds: history, holdout };
}
