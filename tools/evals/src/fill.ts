import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { isDict } from "../../validate/src/types";
import { loadAgent, requiredHeadings, systemPrompt } from "./agents";
import { loadCases, type CaseFile } from "./cases";
import { GRADER_OUT_TOKENS, GRADER_WRAPPER_TOKENS, tokens } from "./estimate";
import type { Ledger } from "./ledger";
import { byId, costUsd, type Model, type ModelsFile } from "./models";
import type { RunSpec } from "./promptfoo";
import { runStage, stageKey, type StageCheckpoint } from "./stage";
import { summarize, type Row } from "./select";
import { loadLatest, stateDir } from "./sweep";

/** One line of a fill plan: every agent in `agents` runs every model in `models` with the same settings. */
export interface FillRun {
  agents: string[];
  models: string[];
  repeat: number;
  /** Add the LLM-graded rubric. Without it a pair still yields latency, errors, cost, format and recall, but no accuracy score. */
  grade: boolean;
}

export interface FillPair {
  agent: string;
  model: string;
  repeat: number;
  grade: boolean;
}

export function parsePlan(text: string, path: string): FillRun[] {
  const raw: unknown = Bun.YAML.parse(text);
  if (!isDict(raw) || !Array.isArray(raw.runs) || raw.runs.length === 0) throw new Error(`${path}: needs a non-empty "runs" list`);
  return raw.runs.map((r: unknown, i: number) => {
    const where = `${path}: runs[${i}]`;
    if (!isDict(r)) throw new Error(`${where} must be a mapping`);
    const names = (key: "agents" | "models"): string[] => {
      const v = r[key];
      if (!Array.isArray(v) || v.length === 0 || !v.every((x) => typeof x === "string")) throw new Error(`${where}.${key} must be a non-empty list of names`);
      return v as string[];
    };
    if (typeof r.repeat !== "number" || !Number.isInteger(r.repeat) || r.repeat < 1) throw new Error(`${where}.repeat must be a positive integer`);
    if (typeof r.grade !== "boolean") throw new Error(`${where}.grade must be true or false`);
    return { agents: names("agents"), models: names("models"), repeat: r.repeat, grade: r.grade };
  });
}

/** Expand runs into (agent, model) pairs. A pair named twice is an error: its settings would be ambiguous. */
export function pairsOf(runs: FillRun[]): FillPair[] {
  const seen = new Map<string, FillPair>();
  for (const run of runs) {
    for (const agent of run.agents) {
      for (const model of run.models) {
        const key = `${agent}/${model}`;
        if (seen.has(key)) throw new Error(`${key} appears in more than one run of the plan`);
        seen.set(key, { agent, model, repeat: run.repeat, grade: run.grade });
      }
    }
  }
  return [...seen.values()];
}

/** Where a filled pair's rows are kept. Separate from the sweep's checkpoints, so a fill can never disturb a sweep result. */
export const extraPath = (repo: string, agent: string, model: string): string => join(stateDir(repo), "extra", agent, `${model}.json`);

const spendPath = (repo: string): string => join(stateDir(repo), "extra", "spend.json");

/** Dollars that earlier `fill` processes spent under `--total-cap`, so the cap holds across a loop of runs and across reruns. */
export function spentSoFar(repo: string): number {
  const path = spendPath(repo);
  if (!existsSync(path)) return 0;
  const saved: unknown = JSON.parse(readFileSync(path, "utf8"));
  // A damaged file must not read as $0: that would quietly lift the cap.
  if (!isDict(saved) || typeof saved.usd !== "number") throw new Error(`${path} is not a spend record; fix or delete it to reset the total`);
  return saved.usd;
}

export function recordSpend(repo: string, usd: number): void {
  mkdirSync(dirname(spendPath(repo)), { recursive: true });
  writeFileSync(spendPath(repo), JSON.stringify({ usd: spentSoFar(repo) + usd }) + "\n");
}

export interface FillOpts {
  repo: string;
  file: ModelsFile;
  ledger: Ledger;
  maxWaitMs: number;
  log: (message: string) => void;
  /** Injection point for tests. */
  run?: (spec: RunSpec) => Promise<Row[]>;
}

/** Everything that determines a pair's rows, and the checkpoint that stores them. */
interface FillStage {
  model: Model;
  grader: Model;
  system: string;
  headings: string[];
  checkpoint: StageCheckpoint;
}

function stageFor(pair: FillPair, cases: CaseFile, o: Pick<FillOpts, "repo" | "file">): FillStage {
  const agent = loadAgent(o.repo, pair.agent);
  const model = byId(o.file, pair.model);
  const grader = byId(o.file, o.file.grader);
  const system = systemPrompt(o.repo, readFileSync(agent.path, "utf8"), agent.skills);
  const headings = requiredHeadings(agent);
  const checkpoint: StageCheckpoint = {
    path: extraPath(o.repo, pair.agent, pair.model),
    key: stageKey({ stage: "fill", system, headings, cases: cases.cases, models: [[model.id, model.name, model.maxTokens, model.config]], repeat: pair.repeat, rubric: pair.grade, grader: [grader.id, grader.name] }),
    // A completed pair is always reused. That is what makes rerunning the same plan free.
    resume: true,
  };
  return { model, grader, system, headings, checkpoint };
}

/** Why a pair needs no new calls, or undefined when it does. */
function alreadyHave(pair: FillPair, key: string, repo: string, latestModels: Set<string>): string | undefined {
  if (latestModels.has(`${pair.agent}/${pair.model}`)) return "has full-stage data from the sweep";
  const path = extraPath(repo, pair.agent, pair.model);
  if (!existsSync(path)) return undefined;
  const saved = JSON.parse(readFileSync(path, "utf8")) as { key: string; complete: boolean };
  return saved.key === key && saved.complete ? "already filled" : undefined;
}

function latestModelsOf(repo: string): Set<string> {
  return new Set(loadLatest(repo).flatMap((r) => r.full.map((s) => `${r.agent}/${s.model}`)));
}

/** Worst-case USD of a pair: every call fills the model's maxTokens, and the grader sees all of it. */
function upperBound(pair: FillPair, cases: CaseFile, s: FillStage): number {
  const sys = tokens(s.system);
  let usd = 0;
  for (const c of cases.cases) {
    const caseTok = tokens(c.input);
    for (let r = 0; r < pair.repeat; r++) {
      usd += costUsd(s.model, sys + caseTok, s.model.maxTokens);
      if (pair.grade) usd += costUsd(s.grader, s.model.maxTokens + GRADER_WRAPPER_TOKENS + caseTok, GRADER_OUT_TOKENS);
    }
  }
  return usd;
}

/** Print what a plan would do without any model call. */
export function describeFill(pairs: FillPair[], o: Pick<FillOpts, "repo" | "file">): void {
  const have = latestModelsOf(o.repo);
  let calls = 0;
  let bound = 0;
  console.log("agent          model                  calls  grade  status");
  for (const p of pairs) {
    const cases = loadCases(o.repo, p.agent);
    if (!cases) throw new Error(`${p.agent}: no fixtures; run \`fixtures --agents ${p.agent}\` first`);
    const s = stageFor(p, cases, o);
    const skip = alreadyHave(p, s.checkpoint.key, o.repo, have);
    const n = cases.cases.length * p.repeat;
    if (!skip) {
      calls += n;
      bound += upperBound(p, cases, s);
    }
    console.log(`${p.agent.padEnd(14)} ${p.model.padEnd(22)} ${String(n).padStart(5)}  ${(p.grade ? "yes" : "no").padEnd(5)}  ${skip ? `skip: ${skip}` : "run"}`);
  }
  console.log(`\n${calls} calls to make. Worst-case spend $${bound.toFixed(2)}: every call fills its model's output cap and the grader reads all of it. Real spend is lower because most calls stop short of the cap.`);
}

/** Run each pair in turn. Pairs run one at a time so latency is measured under the same load as the sweep. */
export async function fillAll(pairs: FillPair[], o: FillOpts): Promise<void> {
  const have = latestModelsOf(o.repo);
  for (const p of pairs) {
    const cases = loadCases(o.repo, p.agent);
    if (!cases) throw new Error(`${p.agent}: no fixtures; run \`fixtures --agents ${p.agent}\` first`);
    const s = stageFor(p, cases, o);
    const skip = alreadyHave(p, s.checkpoint.key, o.repo, have);
    const label = `${p.agent}/${p.model}`;
    if (skip) {
      o.log(`${label}: skipped, ${skip}`);
      continue;
    }
    o.ledger.guard();
    o.log(`${label}: ${cases.cases.length} cases x ${p.repeat} ${p.grade ? "graded" : "ungraded"}...`);
    const rows: Row[] = await runStage({
      spec: { dir: join(stateDir(o.repo), "runs", new Date().toISOString().replace(/[:.]/g, "-"), "fill", p.agent, p.model), systemPrompt: s.system, cases: cases.cases, models: [s.model], headings: s.headings, repeat: p.repeat, rubric: p.grade, grader: s.grader },
      ledger: o.ledger,
      maxWaitMs: o.maxWaitMs,
      log: (m) => o.log(`${label}: ${m}`),
      checkpoint: s.checkpoint,
      run: o.run,
    });
    const [stats] = summarize(rows, [s.model]);
    o.log(`${label}: quality ${stats?.quality.toFixed(2)}, errors ${Math.round((stats?.errorRate ?? 0) * 100)}%, p50 ${((stats?.p50LatencyMs ?? 0) / 1000).toFixed(1)}s; usage so far ${o.ledger.summary()}`);
  }
}
