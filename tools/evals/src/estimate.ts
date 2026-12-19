import { costUsd, type Model } from "./models";

/** English-text heuristic. The estimate is an upper bound on output and approximate on input. */
export const CHARS_PER_TOKEN = 4;
/** Assumed size of one llm-rubric verdict. This is an assumption, not a measurement. */
export const GRADER_OUT_TOKENS = 400;
/** Overhead of the rubric wrapper around the graded output. Assumption. */
export const GRADER_WRAPPER_TOKENS = 600;

export const tokens = (text: string): number => Math.ceil(text.length / CHARS_PER_TOKEN);

export interface AgentLoad {
  agent: string;
  systemTokens: number;
  caseTokens: number[];
}

export interface Plan {
  /** Number of agents' cases each model sees in the screen stage, and in the full stage. */
  repeat: number;
  keep: number;
}

export interface Line {
  agent: string;
  calls: number;
  inTok: number;
  /** Upper bound: every call fills its maxTokens. */
  outTokMax: number;
  usdMax: number | undefined;
}

function priced(models: Model[]): boolean {
  return models.every((m) => m.inputPerMTok !== null && m.outputPerMTok !== null);
}

/**
 * Upper-bound spend of one sweep. Screen: every model x case once, no grader.
 * Full: the baseline plus `keep` models (taken as the most expensive, the worst case) x case x repeat,
 * each with one grader call. Output is bounded by maxTokens on every call.
 */
export function estimateSweep(loads: AgentLoad[], models: Model[], baselineOf: (agent: string) => Model, grader: Model, plan: Plan): Line[] {
  return loads.map((load) => {
    const base = baselineOf(load.agent);
    const others = models.filter((m) => m.id !== base.id).sort((a, b) => (b.outputPerMTok ?? 0) - (a.outputPerMTok ?? 0));
    const full = [base, ...others.slice(0, plan.keep)];
    let inTok = 0;
    let outTokMax = 0;
    let calls = 0;
    let usd = 0;
    const add = (m: Model, i: number, o: number) => {
      inTok += i;
      outTokMax += o;
      calls += 1;
      usd += costUsd(m, i, o);
    };
    for (const caseTok of load.caseTokens) {
      const callIn = load.systemTokens + caseTok;
      for (const m of models) add(m, callIn, m.maxTokens);
      for (const m of full) {
        for (let r = 0; r < plan.repeat; r++) {
          add(m, callIn, m.maxTokens);
          add(grader, m.maxTokens + GRADER_WRAPPER_TOKENS + caseTok, GRADER_OUT_TOKENS);
        }
      }
    }
    return { agent: load.agent, calls, inTok, outTokMax, usdMax: priced([...models, grader]) ? usd : undefined };
  });
}
