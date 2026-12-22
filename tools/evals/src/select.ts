import { costUsd, type Model } from "./models";

/** One model's answer to one case, after grading. */
export interface Row {
  model: string;
  caseId: string;
  /** Component scores in 0..1. `recall` and `rubric` are absent when the stage did not assert them. */
  format: number;
  recall?: number;
  rubric?: number;
  latencyMs: number;
  inTok: number;
  outTok: number;
  /** Tokens spent by the grader on this row. */
  graderInTok: number;
  graderOutTok: number;
  /** Provider error (rate limit, a bad key, ...). Counts as quality 0. */
  error?: string;
  /** The provider stopped at its output limit instead of answering. Scores 0 and counts as an error, but it is
   * a configuration problem rather than provider flakiness, so it is named as truncation (B-23). */
  truncated?: boolean;
  /** Short reasons for failed components, used to drive prompt revision. */
  failures: string[];
}

export interface Stats {
  model: string;
  n: number;
  /** Mean of the available component means, 0..1. */
  quality: number;
  format: number;
  recall: number | undefined;
  rubric: number | undefined;
  errorRate: number;
  p50LatencyMs: number;
  /** Mean USD per call, generation only. Grading cost is tracked separately. */
  costPerCall: number;
  meanOutTok: number;
}

const mean = (xs: number[]): number => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const meanOpt = (xs: Array<number | undefined>): number | undefined => {
  const present = xs.filter((x): x is number => x !== undefined);
  return present.length ? mean(present) : undefined;
};

function median(xs: number[]): number {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? (s[mid] as number) : ((s[mid - 1] as number) + (s[mid] as number)) / 2;
}

/** One call's quality: the mean of the components it carries. An errored row arrives with every applicable component at 0. */
export const rowQuality = (r: Row): number => mean([r.format, ...(r.recall !== undefined ? [r.recall] : []), ...(r.rubric !== undefined ? [r.rubric] : [])]);

export function summarize(rows: Row[], models: Model[]): Stats[] {
  const out: Stats[] = [];
  for (const m of models) {
    const mine = rows.filter((r) => r.model === m.id);
    if (!mine.length) continue;
    const format = mean(mine.map((r) => r.format));
    const recall = meanOpt(mine.map((r) => r.recall));
    const rubric = meanOpt(mine.map((r) => r.rubric));
    out.push({
      model: m.id,
      n: mine.length,
      quality: mean(mine.map(rowQuality)),
      format,
      recall,
      rubric,
      errorRate: mine.filter((r) => r.error).length / mine.length,
      p50LatencyMs: median(mine.map((r) => r.latencyMs)),
      costPerCall: mean(mine.map((r) => costUsd(m, r.inTok, r.outTok))),
      meanOutTok: mean(mine.map((r) => r.outTok)),
    });
  }
  return out;
}

export type Prefer = "speed" | "accuracy" | "cost";

/** Sort key, smaller is better. Lexicographic: the first entry decides, later entries break ties. */
export function rankKey(s: Stats, prefer: Prefer): number[] {
  switch (prefer) {
    case "speed":
      return [s.p50LatencyMs, -s.quality, s.costPerCall];
    case "accuracy":
      return [-s.quality, s.p50LatencyMs, s.costPerCall];
    case "cost":
      return [s.costPerCall, s.p50LatencyMs, -s.quality];
  }
}

export function compareKeys(a: number[], b: number[]): number {
  for (let i = 0; i < a.length; i++) {
    const d = (a[i] as number) - (b[i] as number);
    if (d !== 0) return d;
  }
  return 0;
}

/** Models that go on to the full stage: the baseline plus the `keep` best screen scores, fastest first on ties. */
export function screenSurvivors(stats: Stats[], baseline: string, keep: number): string[] {
  const ranked = stats
    .filter((s) => s.model !== baseline && s.errorRate <= 0.34)
    .sort((a, b) => b.quality - a.quality || a.p50LatencyMs - b.p50LatencyMs);
  return [baseline, ...ranked.slice(0, keep).map((s) => s.model)];
}

export const MAX_ERROR_RATE = 0.1;

export interface Choice {
  model: string;
  /** Models within tolerance of the baseline and under the error cap, including the baseline. */
  eligible: string[];
  reason: string;
}

/**
 * Accuracy is a floor, not a target: a model is eligible when its quality is within `tolerance` of the baseline's
 * and its error rate is under the cap. Among the eligible, `prefer` decides (speed: fastest p50 latency;
 * accuracy: highest quality; cost: cheapest). The baseline wins when nothing else qualifies.
 */
export function choose(stats: Stats[], baseline: string, tolerance: number, prefer: Prefer): Choice {
  const base = stats.find((s) => s.model === baseline);
  if (!base) throw new Error(`baseline model ${baseline} has no results`);
  const eligible = stats.filter((s) => s.model === baseline || (s.quality >= base.quality - tolerance && s.errorRate <= MAX_ERROR_RATE));
  const best = [...eligible].sort((a, b) => compareKeys(rankKey(a, prefer), rankKey(b, prefer)))[0] as Stats;
  const sec = (ms: number) => `${(ms / 1000).toFixed(1)}s`;
  const reason =
    best.model === baseline
      ? `no other model was eligible and better on ${prefer}; baseline quality ${base.quality.toFixed(2)}, p50 ${sec(base.p50LatencyMs)}`
      : `quality ${best.quality.toFixed(2)} vs baseline ${base.quality.toFixed(2)}, p50 latency ${sec(best.p50LatencyMs)} vs ${sec(base.p50LatencyMs)}`;
  return { model: best.model, eligible: eligible.map((s) => s.model), reason };
}

export interface RoleInput {
  agent: string;
  stats: Stats[];
  choice: Choice;
}

/** One model per role: best on `prefer`, summed over the agents, among models eligible for every agent in the role. */
export function rollup(role: string, baseline: string, agents: RoleInput[], prefer: Prefer): { model: string; reason: string } {
  if (!agents.length) return { model: baseline, reason: "no covered agents; keeping the baseline" };
  const shared = agents.map((a) => new Set(a.choice.eligible)).reduce((acc, s) => new Set([...acc].filter((x) => s.has(x))));
  const keyOf = (model: string): number[] => {
    const keys = agents.map((a) => rankKey(a.stats.find((s) => s.model === model) as Stats, prefer));
    return (keys[0] as number[]).map((_, i) => keys.reduce((sum, k) => sum + (k[i] as number), 0));
  };
  const best = [...shared].sort((a, b) => compareKeys(keyOf(a), keyOf(b)))[0];
  if (!best) return { model: baseline, reason: `no model is eligible for all of ${agents.map((a) => a.agent).join(", ")}; keeping ${baseline}` };
  return { model: best, reason: `best on ${prefer} among models eligible for all of ${agents.map((a) => a.agent).join(", ")}` };
}
