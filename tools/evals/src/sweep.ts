import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { loadAgent, requiredHeadings, systemPrompt } from "./agents";
import type { CaseFile } from "./cases";
import type { Ledger } from "./ledger";
import { byId, type Model, type ModelsFile } from "./models";
import { runStage, stageKey } from "./stage";
import { choose, MAX_ERROR_RATE, screenSurvivors, summarize, type Choice, type Prefer, type Stats } from "./select";

export interface AgentResult {
  agent: string;
  role: string;
  baseline: string;
  fixturesReviewed: boolean;
  caseCount: number;
  repeat: number;
  screen: Stats[];
  full: Stats[];
  choice: Choice;
  prefer: Prefer;
  /** Models in `full` that are also the grader, whose rubric scores are biased towards themselves. */
  graderIsCandidate: string[];
  spendUsd: number;
}

export const stateDir = (repo: string): string => join(repo, ".interstage/evals");

export interface SweepOpts {
  repo: string;
  file: ModelsFile;
  candidates: Model[];
  repeat: number;
  keep: number;
  prefer: Prefer;
  ledger: Ledger;
  /** Reuse completed or partial stage checkpoints from an interrupted run. */
  resume: boolean;
  /** Longest total time to wait for rate or usage limits to clear before giving up. */
  maxWaitMs: number;
}

/** Screen every candidate cheaply, then grade the survivors with repeats and pick the best eligible model for `prefer`. */
export async function sweepAgent(name: string, cases: CaseFile, opts: SweepOpts): Promise<AgentResult> {
  const { repo, file, ledger } = opts;
  const agent = loadAgent(repo, name);
  const baselineId = file.baseline[agent.role];
  if (!baselineId) throw new Error(`evals/models.yaml has no baseline for role "${agent.role}" (agent ${name})`);
  const baseline = byId(file, baselineId);
  const candidates = opts.candidates.some((m) => m.id === baseline.id) ? opts.candidates : [baseline, ...opts.candidates];
  const grader = byId(file, file.grader);
  const system = systemPrompt(repo, readFileSync(agent.path, "utf8"), agent.skills);
  const headings = requiredHeadings(agent);
  const dir = join(stateDir(repo), "runs", new Date().toISOString().replace(/[:.]/g, "-"), name);
  const startSpend = ledger.total;

  const checkpointFor = (stage: "screen" | "full", models: Model[], repeat: number, rubric: boolean) => ({
    path: join(stateDir(repo), "checkpoints", name, `${stage}.json`),
    key: stageKey({ stage, system, headings, cases: cases.cases, models: models.map((m) => [m.id, m.name, m.maxTokens, m.config]), repeat, rubric, grader: [grader.id, grader.name] }),
    resume: opts.resume,
  });
  const log = (message: string) => console.log(`${name}: ${message}`);

  const screenRows = await runStage({
    spec: { dir: join(dir, "screen"), systemPrompt: system, cases: cases.cases, models: candidates, headings, repeat: 1, rubric: false, grader },
    ledger,
    maxWaitMs: opts.maxWaitMs,
    log,
    checkpoint: checkpointFor("screen", candidates, 1, false),
  });
  const screen = summarize(screenRows, candidates);
  const survivors = screenSurvivors(screen, baseline.id, opts.keep);

  const fullModels = candidates.filter((m) => survivors.includes(m.id));
  const fullRows = await runStage({
    spec: { dir: join(dir, "full"), systemPrompt: system, cases: cases.cases, models: fullModels, headings, repeat: opts.repeat, rubric: true, grader },
    ledger,
    maxWaitMs: opts.maxWaitMs,
    log,
    checkpoint: checkpointFor("full", fullModels, opts.repeat, true),
  });
  const full = summarize(fullRows, fullModels);

  // Every eligibility threshold is relative to the baseline's score. A baseline that errored would lower the bar
  // and let weaker models through, so refuse to produce a recommendation from it.
  const baseStats = full.find((s) => s.model === baseline.id);
  if (!baseStats || baseStats.errorRate > MAX_ERROR_RATE) {
    const pct = Math.round((baseStats?.errorRate ?? 1) * 100);
    throw new Error(`${name}: baseline ${baseline.id} had ${pct}% provider errors after retries, so comparisons against it would be biased. Nothing was written to latest/. The stage is checkpointed; fix the cause (see .interstage/evals/runs) and rerun with --resume.`);
  }

  const result: AgentResult = {
    agent: name,
    role: agent.role,
    baseline: baseline.id,
    fixturesReviewed: cases.reviewed,
    caseCount: cases.cases.length,
    repeat: opts.repeat,
    screen,
    full,
    choice: choose(full, baseline.id, file.tolerance, opts.prefer),
    prefer: opts.prefer,
    graderIsCandidate: fullModels.filter((m) => m.id === grader.id).map((m) => m.id),
    spendUsd: ledger.total - startSpend,
  };
  const latest = join(stateDir(repo), "latest");
  mkdirSync(latest, { recursive: true });
  writeFileSync(join(latest, `${name}.json`), JSON.stringify(result, null, 2) + "\n");
  return result;
}

export function loadLatest(repo: string): AgentResult[] {
  const dir = join(stateDir(repo), "latest");
  try {
    return readdirSync(dir)
      .filter((f) => f.endsWith(".json"))
      .sort()
      .map((f) => JSON.parse(readFileSync(join(dir, f), "utf8")) as AgentResult);
  } catch {
    return [];
  }
}
