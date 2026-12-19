import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { loadCases, type Case } from "./cases";
import { extraPath } from "./fill";
import type { Model, ModelsFile, Provider } from "./models";
import { MAX_ERROR_RATE, rowQuality, summarize, type Row, type Stats } from "./select";
import { loadLatest, stateDir } from "./sweep";

export type Lever = "accuracy" | "speed" | "cost" | "reliability";
export const LEVERS: Lever[] = ["accuracy", "speed", "cost", "reliability"];

/** Which providers may compete. `any` is every model with data. */
export type Pool = "claude" | "fireworks" | "any";
export const POOLS: Pool[] = ["claude", "fireworks", "any"];
const POOL_PROVIDER: Record<Exclude<Pool, "any">, Provider> = { claude: "anthropic", fireworks: "fireworks" };

/**
 * Two models are "tied" on a lever when the worse one is within this band of the best. The secondary lever only decides among
 * tied models. Accuracy uses the file's tolerance, the same noise floor the sweep applies.
 */
export const SPEED_BAND = 0.15;
export const COST_BAND = 0.25;
export const RELIABILITY_ERROR_BAND = 0.05;
export const RELIABILITY_P90_BAND = 0.15;

/** Calls per model that the sweep's full stage makes (6 cases x 2 repeats). Fewer calls are marked as lower confidence. */
const FULL_CALLS = 12;

export type Source = "full" | "fill" | "screen";

/** Everything the matrix and the report know about one model on one agent. */
export interface Profile extends Stats {
  source: Source;
  /** True when the rows carry LLM-graded rubric scores. Only graded profiles can win: quality is not comparable without them. */
  graded: boolean;
  p90LatencyMs: number;
  maxLatencyMs: number;
  /** Mean over cases of (best repeat - worst repeat) in per-call quality. Undefined with a single repeat. */
  spread: number | undefined;
  defectQuality: number | undefined;
  cleanQuality: number | undefined;
  defectRubric: number | undefined;
  cleanRubric: number | undefined;
}

export interface AgentData {
  agent: string;
  role: string;
  baseline: string;
  /** The accuracy every floor is measured against: the baseline model's full-stage quality. */
  reference: number;
  profiles: Profile[];
  /** Pairs whose fill never completed; they are ignored until `fill` is rerun. */
  incomplete: string[];
}

const mean = (xs: number[]): number | undefined => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : undefined);

/** Linear-interpolated percentile of an unsorted list. */
export function percentile(xs: number[], p: number): number {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const k = (s.length - 1) * p;
  const lo = Math.floor(k);
  const hi = Math.min(lo + 1, s.length - 1);
  return (s[lo] as number) + ((s[hi] as number) - (s[lo] as number)) * (k - lo);
}

export function profileOf(rows: Row[], model: Model, kinds: ReadonlyMap<string, Case["kind"]>, source: Source): Profile {
  const stats = summarize(rows, [model])[0];
  if (!stats) throw new Error(`no rows for ${model.id}`);
  const ok = rows.filter((r) => !r.error).map((r) => r.latencyMs);
  const byCase = new Map<string, number[]>();
  for (const r of rows) byCase.set(r.caseId, [...(byCase.get(r.caseId) ?? []), rowQuality(r)]);
  const spreads = [...byCase.values()].filter((q) => q.length > 1).map((q) => Math.max(...q) - Math.min(...q));
  const of = (kind: Case["kind"]) => rows.filter((r) => kinds.get(r.caseId) === kind);
  const quality = (rs: Row[]) => mean(rs.map(rowQuality));
  const rubric = (rs: Row[]) => mean(rs.flatMap((r) => (r.rubric === undefined ? [] : [r.rubric])));
  return {
    ...stats,
    source,
    graded: stats.rubric !== undefined,
    p90LatencyMs: percentile(ok, 0.9),
    maxLatencyMs: ok.length ? Math.max(...ok) : 0,
    spread: mean(spreads),
    defectQuality: quality(of("defect")),
    cleanQuality: quality(of("clean")),
    defectRubric: rubric(of("defect")),
    cleanRubric: rubric(of("clean")),
  };
}

interface Saved {
  complete: boolean;
  rows: Row[];
}

const readSaved = (path: string): Saved | undefined => (existsSync(path) ? (JSON.parse(readFileSync(path, "utf8")) as Saved) : undefined);

/** Every stored result for an agent: the sweep's full and screen stages and any filled pairs. Undefined without a sweep result. */
export function loadAgentData(repo: string, file: ModelsFile, agent: string): AgentData | undefined {
  const latest = loadLatest(repo).find((r) => r.agent === agent);
  const cases = loadCases(repo, agent);
  if (!latest || !cases) return undefined;
  const kinds = new Map(cases.cases.map((c) => [c.id, c.kind] as const));
  const best = new Map<string, Profile>();
  const incomplete: string[] = [];
  /** Keep one profile per model: graded beats ungraded, then more calls beat fewer. */
  const offer = (rows: Row[], source: Source, modelId: string): void => {
    const model = file.models.find((m) => m.id === modelId);
    if (!model || !rows.length) return;
    const p = profileOf(rows, model, kinds, source);
    const have = best.get(modelId);
    if (!have || (p.graded !== have.graded ? p.graded : p.n > have.n)) best.set(modelId, p);
  };
  for (const [name, source] of [["screen", "screen"], ["full", "full"]] as const) {
    const saved = readSaved(join(stateDir(repo), "checkpoints", agent, `${name}.json`));
    for (const id of new Set(saved?.rows.map((r) => r.model))) offer(saved?.rows.filter((r) => r.model === id) ?? [], source, id);
  }
  for (const m of file.models) {
    const saved = readSaved(extraPath(repo, agent, m.id));
    if (!saved) continue;
    if (saved.complete) offer(saved.rows, "fill", m.id);
    else incomplete.push(m.id);
  }
  const baseline = best.get(latest.baseline);
  if (!baseline?.graded) throw new Error(`${agent}: no graded results for baseline ${latest.baseline}`);
  return { agent, role: latest.role, baseline: latest.baseline, reference: baseline.quality, profiles: [...best.values()], incomplete };
}

interface LeverRule {
  /** Negative when `a` is better than `b`. */
  compare(a: Profile, b: Profile): number;
  /** Whether `m` is close enough to `best` that the secondary lever may overrule it. */
  tied(best: Profile, m: Profile, tolerance: number): boolean;
}

const RULES: Record<Lever, LeverRule> = {
  accuracy: { compare: (a, b) => b.quality - a.quality, tied: (best, m, tol) => best.quality - m.quality <= tol },
  speed: { compare: (a, b) => a.p50LatencyMs - b.p50LatencyMs, tied: (best, m) => m.p50LatencyMs <= best.p50LatencyMs * (1 + SPEED_BAND) },
  cost: { compare: (a, b) => a.costPerCall - b.costPerCall, tied: (best, m) => m.costPerCall <= best.costPerCall * (1 + COST_BAND) },
  reliability: {
    compare: (a, b) => a.errorRate - b.errorRate || a.p90LatencyMs - b.p90LatencyMs || (a.spread ?? 0) - (b.spread ?? 0),
    tied: (best, m) => m.errorRate - best.errorRate <= RELIABILITY_ERROR_BAND && m.p90LatencyMs <= best.p90LatencyMs * (1 + RELIABILITY_P90_BAND),
  },
};

export interface Winner {
  /** Undefined when no model in the pool qualifies. */
  model: string | undefined;
  /** The winner's call count, or why nobody qualified. */
  note: string;
  /** Calls behind the winner, for the lower-confidence mark. */
  calls: number;
  /** True when the winner is under the accuracy floor: only possible with accuracy as the primary, where it is the best available, not an acceptable model. */
  belowFloor: boolean;
}

/**
 * The model for a primary lever, with an optional secondary that breaks near-ties.
 * Gates: only graded profiles compete, and an error rate above 10 percent disqualifies. Accuracy is a floor (within `tolerance`
 * of the agent's baseline) unless it is the primary, where it is the target and has no floor.
 */
export function pickWinner(data: AgentData, models: Model[], pool: Pool, primary: Lever, secondary: Lever | undefined, tolerance: number): Winner {
  if (secondary === primary) throw new Error("the secondary lever must differ from the primary");
  const rated = data.profiles.filter((p) => {
    const provider = models.find((m) => m.id === p.model)?.provider;
    return p.graded && (pool === "any" || provider === POOL_PROVIDER[pool]);
  });
  if (!rated.length) return { model: undefined, note: "no graded data in this pool", calls: 0, belowFloor: false };
  const reliable = rated.filter((p) => p.errorRate <= MAX_ERROR_RATE);
  const eligible = primary === "accuracy" ? reliable : reliable.filter((p) => p.quality >= data.reference - tolerance);
  if (!eligible.length) {
    const closest = [...rated].sort(RULES.accuracy.compare)[0] as Profile;
    return { model: undefined, note: `none qualifies; closest is ${closest.model} at quality ${closest.quality.toFixed(2)}, errors ${Math.round(closest.errorRate * 100)}%`, calls: 0, belowFloor: false };
  }
  const first = RULES[primary];
  const best = [...eligible].sort(first.compare)[0] as Profile;
  const belowFloor = (p: Profile): boolean => p.quality < data.reference - tolerance;
  if (!secondary) return { model: best.model, note: `${best.n} calls`, calls: best.n, belowFloor: belowFloor(best) };
  const second = RULES[secondary];
  const tie = eligible.filter((p) => p.model === best.model || first.tied(best, p, tolerance));
  const winner = [...tie].sort((a, b) => second.compare(a, b) || first.compare(a, b))[0] as Profile;
  return { model: winner.model, note: `${winner.n} calls`, calls: winner.n, belowFloor: belowFloor(winner) };
}

/** A cell's text: the model, with † for fewer than a full sweep's calls and ‡ for a winner under the accuracy floor. */
const cellText = (w: Winner): string => (w.model ? `${w.model}${w.calls < FULL_CALLS ? " †" : ""}${w.belowFloor ? " ‡" : ""}` : "none");

const f2 = (n: number | undefined): string => (n === undefined ? "-" : n.toFixed(2));
const sec = (ms: number): string => (ms / 1000).toFixed(1);

/** One agent's stored results, one row per model: the accuracy split, reliability and cost columns. */
function profileTable(data: AgentData, models: Model[]): string {
  const rows = [...data.profiles]
    .sort((a, b) => Number(b.graded) - Number(a.graded) || a.p50LatencyMs - b.p50LatencyMs)
    .map((p) => {
      const provider = models.find((m) => m.id === p.model)?.provider === "fireworks" ? "Fireworks" : "Claude";
      return `| ${p.model}${p.model === data.baseline ? " (baseline)" : ""} | ${provider} | ${p.source}, ${p.graded ? "graded" : "unrated"} | ${p.n} | ${f2(p.quality)} | ${f2(p.defectQuality)} | ${f2(p.cleanQuality)} | ${Math.round(p.errorRate * 100)}% | ${sec(p.p50LatencyMs)} | ${sec(p.p90LatencyMs)} | ${sec(p.maxLatencyMs)} | ${f2(p.spread)} | $${p.costPerCall.toFixed(4)} |`;
    });
  return [
    "| model | provider | data | calls | quality | defect q | clean q | errors | p50 s | p90 s | slowest s | spread | $/call |",
    "|---|---|---|---|---|---|---|---|---|---|---|---|---|",
    ...rows,
  ].join("\n");
}

const label = (primary: Lever, secondary: Lever | undefined): string => (secondary ? `${primary}, then ${secondary}` : primary);

/** The 12 ordered (primary, secondary) pairs of four levers. */
export const COMBINATIONS: Array<[Lever, Lever]> = LEVERS.flatMap((p) => LEVERS.filter((s) => s !== p).map((s): [Lever, Lever] => [p, s]));

function matrixTable(data: AgentData, models: Model[], tolerance: number): { table: string; reasons: string[] } {
  const reasons = new Set<string>();
  const cell = (pool: Pool, primary: Lever, secondary: Lever): string => {
    const w = pickWinner(data, models, pool, primary, secondary, tolerance);
    if (!w.model) reasons.add(`${pool}: ${w.note}`);
    return cellText(w);
  };
  const rows = COMBINATIONS.map(([p, s]) => `| ${label(p, s)} | ${cell("claude", p, s)} | ${cell("fireworks", p, s)} | ${cell("any", p, s)} |`);
  return { table: ["| priority | Claude only | Fireworks only | Either |", "|---|---|---|---|", ...rows].join("\n"), reasons: [...reasons].sort() };
}

const RULES_TEXT = `How a cell is chosen:

- Only models with LLM-graded results can win. A model with a screen or an ungraded run is listed as "unrated" in the data table: its latency and errors are real, but its quality is not comparable.
- A model with more than ${Math.round(MAX_ERROR_RATE * 100)}% provider errors is out.
- Accuracy is a floor, not a target, unless it is the primary: quality must be within the tolerance of the agent's baseline model's quality. The baseline is the reference even when its provider is filtered out.
- The primary lever picks the winner. The secondary lever decides only among models tied with the winner on the primary: accuracy within the tolerance, speed within ${Math.round(SPEED_BAND * 100)}% of the fastest p50, cost within ${Math.round(COST_BAND * 100)}% of the cheapest $/call, reliability within ${Math.round(RELIABILITY_ERROR_BAND * 100)} points of error rate and ${Math.round(RELIABILITY_P90_BAND * 100)}% of p90 latency.
- Reliability ranks by error rate, then p90 latency, then run-to-run spread.
- Cost is generation tokens only, at the prices in models.yaml. † marks a winner backed by fewer than ${FULL_CALLS} calls. ‡ marks a winner under the accuracy floor: with accuracy as the primary there is no floor, so the cell is the best available in that pool, not an acceptable model.`;

/** The whole matrix as markdown: per agent, the stored data and the winner of every combination under each provider pool. */
export function renderMatrix(all: AgentData[], file: ModelsFile): string {
  const out = ["# Priority matrix", "", `Generated from stored results. Tolerance ${file.tolerance}.`, "", RULES_TEXT];
  for (const data of all) {
    const m = matrixTable(data, file.models, file.tolerance);
    out.push("", `## ${data.agent} (role @${data.role}, baseline ${data.baseline}, reference quality ${f2(data.reference)})`, "", "### Stored results", "", profileTable(data, file.models));
    if (data.incomplete.length) out.push("", `Ignored, fill not completed: ${data.incomplete.join(", ")}. Rerun \`fill\`.`);
    out.push("", "### Winner by priority", "", m.table);
    if (m.reasons.length) out.push("", ...m.reasons.map((r) => `- none, ${r}`));
  }
  return out.join("\n") + "\n";
}

/** One priority across every agent and pool, for answering "what should I use if I care about X then Y". */
export function renderChoice(all: AgentData[], file: ModelsFile, primary: Lever, secondary: Lever | undefined, pools: Pool[]): string {
  const rows = all.map((d) => {
    const cells = pools.map((pool) => cellText(pickWinner(d, file.models, pool, primary, secondary, file.tolerance)));
    return `| ${d.agent} | ${d.baseline} | ${cells.join(" | ")} |`;
  });
  return [`Priority: ${label(primary, secondary)}`, "", `| agent | baseline | ${pools.join(" | ")} |`, `|---|---|${pools.map(() => "---").join("|")}|`, ...rows, "", `† fewer than ${FULL_CALLS} calls behind the pick. ‡ under the accuracy floor: the best available, not an acceptable model.`].join("\n");
}
