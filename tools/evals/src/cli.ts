#!/usr/bin/env bun
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { loadAgent, systemPrompt } from "./agents";
import { casesPath, loadCases, saveCases } from "./cases";
import { estimateSweep, tokens } from "./estimate";
import { exportSnapshot } from "./export";
import { describeFill, fillAll, pairsOf, parsePlan, recordSpend, spentSoFar, type FillPair } from "./fill";
import { generateCases, pool } from "./generate";
import { BudgetExceeded, Ledger } from "./ledger";
import { TransientExhausted } from "./stage";
import { printStatus } from "./status";
import { complete, setRetryBudget } from "./llm";
import { byId, loadModels, preflight, type Model } from "./models";
import { COMBINATIONS, LEVERS, POOLS, loadAgentData, renderChoice, renderMatrix, type AgentData, type Lever, type Pool } from "./matrix";
import { optimizeAgent, type OptimizeResult } from "./optimize";
import { buildReport, loadAgentsConfig } from "./report";
import { loadLatest, stateDir, sweepAgent, type AgentResult } from "./sweep";
import { compareKeys, rankKey, type Prefer, type Stats } from "./select";

const repo = resolve(dirname(import.meta.path), "../../..");

const USAGE = `usage: bun run tools/evals/src/cli.ts <command> [options]

commands
  check                       probe every model in evals/models.yaml with a one-token call
  estimate                    token and spend upper bound for a sweep, no model calls
  fixtures                    generate eval cases per agent (writes evals/cases/<agent>.json)
  sweep                       screen then grade models per agent, pick the best eligible for --prefer
  optimize --agent <name>     tune an agent's prompt for a faster model; --apply writes it
  fill                        run only the (agent, model) pairs in a plan that have no data yet; never touches sweep results
  matrix                      offline: the best model for every primary and secondary priority, per provider pool
  export                      offline: write rows, profiles, model answers, state copies and a checksum manifest to --out
  auto                        fixtures if missing, sweep, report; --optimize also tunes near-misses
  report                      rebuild .interstage/evals/report.md from the last sweep
  status                      read-only progress of a running sweep (pass the same --repeat as the run)

options
  --agents a,b      limit to these agents (default: every single-turn agent)
  --models a,b      limit candidate models (default: all in evals/models.yaml)
  --repeat N        generations per case in the full stage (default 3)
  --keep N          models besides the baseline that reach the full stage (default 3)
  --per-agent N     fixtures per agent (default 6)
  --prefer speed|accuracy|cost  how to pick among models that stay within the accuracy tolerance (default speed)
  --max-tokens N    stop when total input+output tokens reach N (e.g. 20000000)
  --max-cost USD    stop when spend reaches this; needs prices in models.yaml. One of the two caps is REQUIRED for paid commands
  --config path     models file (default evals/models.yaml)
  --force           regenerate fixtures that already exist
  --model id|auto   optimize: model to tune for (default auto = fastest near-miss)
  --rounds N        optimize: revision rounds (default 3)
  --apply           optimize: write the accepted prompt into the agent file and run the validator
  --resume          sweep/auto: skip agents that already have a result in .interstage/evals/latest, and reuse the stage checkpoints of an interrupted agent (checkpoints are keyed on fixtures, prompt, models and repeat)
  --max-wait-hours N  longest total wait for rate or usage limits to clear before stopping (default 6); work done so far is checkpointed
  --plan path       fill: the plan file (default evals/fill-plan.yaml); --models and --agents run only the matching pairs
  --dry-run         fill: list what would run and the worst-case spend, with no model calls
  --total-cap USD   fill: one dollar cap shared by every fill process (a loop over models, or reruns), instead of --max-cost, which restarts at $0 each run
  --out dir         export: destination (default docs/evals-data/<today>)
  --primary lever   matrix: print one priority instead of the full tables; accuracy, speed, cost or reliability
  --secondary lever matrix: break near-ties on this lever (needs --primary)
  --model-api pool  matrix: claude, fireworks or any (default: all three)
`;

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    agents: { type: "string" },
    agent: { type: "string" },
    models: { type: "string" },
    model: { type: "string" },
    repeat: { type: "string", default: "3" },
    keep: { type: "string", default: "3" },
    "per-agent": { type: "string", default: "6" },
    "max-cost": { type: "string" },
    "max-tokens": { type: "string" },
    "max-wait-hours": { type: "string", default: "6" },
    prefer: { type: "string", default: "speed" },
    config: { type: "string" },
    rounds: { type: "string", default: "3" },
    force: { type: "boolean", default: false },
    apply: { type: "boolean", default: false },
    optimize: { type: "boolean", default: false },
    resume: { type: "boolean", default: false },
    plan: { type: "string" },
    "dry-run": { type: "boolean", default: false },
    primary: { type: "string" },
    secondary: { type: "string" },
    "model-api": { type: "string" },
    "total-cap": { type: "string" },
    out: { type: "string" },
  },
});

const command = positionals[0];
const file = loadModels(values.config ? resolve(values.config) : join(repo, "evals/models.yaml"));
const agentsConfig = loadAgentsConfig(join(repo, "evals/agents.yaml"));
const list = (v: string | undefined): string[] | undefined => v?.split(",").map((s) => s.trim()).filter(Boolean);
const int = (v: string | undefined, name: string): number => {
  const n = Number(v);
  if (!Number.isInteger(n) || n < 1) throw new Error(`--${name} must be a positive integer`);
  return n;
};

const singleTurn = Object.entries(agentsConfig).filter(([, c]) => c.mode === "single-turn").map(([name]) => name);
const agentNames = list(values.agents) ?? (values.agent ? [values.agent] : singleTurn);
for (const a of agentNames) {
  if (!singleTurn.includes(a)) throw new Error(`${a} is not a single-turn agent in evals/agents.yaml (known: ${singleTurn.join(", ")})`);
}
const candidates: Model[] = (list(values.models) ?? file.models.map((m) => m.id)).map((id) => byId(file, id));
const repeat = int(values.repeat, "repeat");
const keep = int(values.keep, "keep");

const prefer = values.prefer as Prefer;
if (!["speed", "accuracy", "cost"].includes(prefer)) throw new Error("--prefer must be speed, accuracy or cost");

const maxWaitMs = Number(values["max-wait-hours"]) * 3_600_000;
if (!(maxWaitMs >= 0)) throw new Error("--max-wait-hours must be a non-negative number");
setRetryBudget(maxWaitMs);

function ledgerFromFlags(): Ledger {
  const usd = values["max-cost"] === undefined ? undefined : Number(values["max-cost"]);
  const tok = values["max-tokens"] === undefined ? undefined : Number(values["max-tokens"]);
  if (usd === undefined && tok === undefined) throw new Error("paid commands need --max-tokens <n> or --max-cost <usd>; run `estimate` first to size it");
  if (usd !== undefined && !(usd > 0)) throw new Error("--max-cost must be a positive number");
  if (tok !== undefined && !(tok > 0)) throw new Error("--max-tokens must be a positive number");
  return new Ledger(usd, tok);
}

/** Every model a paid command may call: candidates, the baselines of the selected agents, grader and meta. */
function modelsInUse(): Model[] {
  const ids = new Set([...candidates.map((m) => m.id), file.grader, file.meta]);
  for (const a of agentNames) ids.add(file.baseline[loadAgent(repo, a).role] ?? "");
  ids.delete("");
  return [...ids].map((id) => byId(file, id));
}

/** One-token call per model. Prints a line each and returns how many failed. */
async function probe(models: Model[]): Promise<number> {
  let failed = 0;
  for (const m of models) {
    try {
      const r = await complete(m, "Reply with the single word ok.", "ok?", Math.min(m.maxTokens, 400));
      console.log(`ok    ${m.id.padEnd(22)} ${r.inTok} in / ${r.outTok} out tokens, reply ${JSON.stringify(r.text.trim().slice(0, 20))}`);
    } catch (error) {
      failed++;
      console.log(`FAIL  ${m.id.padEnd(22)} ${error instanceof Error ? error.message.slice(0, 400) : String(error)}`);
    }
  }
  return failed;
}

async function check(): Promise<void> {
  preflight(candidates, { needPrices: false });
  if (await probe(candidates)) process.exitCode = 1;
}

/** Everything a paid command needs: keys, prices, and proof that each model answers, before any spend. */
async function preparePaid(models: Model[]): Promise<void> {
  preflight(models, { needPrices: values["max-cost"] !== undefined || values["total-cap"] !== undefined });
  if (await probe(models)) throw new Error("some models failed the probe above; fix the key or drop them with --models (grader and meta models cannot be dropped)");
}

function estimate(): void {
  const loads = agentNames.flatMap((name) => {
    const cases = loadCases(repo, name);
    if (!cases) {
      console.log(`${name}: no fixtures yet (run \`fixtures\`); skipped`);
      return [];
    }
    const agent = loadAgent(repo, name);
    return [{ agent: name, systemTokens: tokens(systemPrompt(repo, readFileSync(agent.path, "utf8"), agent.skills)), caseTokens: cases.cases.map((c) => tokens(c.input)) }];
  });
  const baselineOf = (name: string): Model => byId(file, file.baseline[loadAgent(repo, name).role] ?? "");
  const lines = estimateSweep(loads, candidates, baselineOf, byId(file, file.grader), { repeat, keep });
  const mtok = (n: number) => (n / 1e6).toFixed(2);
  console.log("\nagent            calls   input Mtok   output Mtok (max)   USD (max)");
  for (const l of lines) {
    console.log(`${l.agent.padEnd(16)} ${String(l.calls).padStart(5)}   ${mtok(l.inTok).padStart(10)}   ${mtok(l.outTokMax).padStart(17)}   ${l.usdMax === undefined ? "no prices" : `$${l.usdMax.toFixed(2)}`}`);
  }
  const sum = (f: (l: (typeof lines)[number]) => number) => lines.reduce((a, l) => a + f(l), 0);
  console.log(`${"total".padEnd(16)} ${String(sum((l) => l.calls)).padStart(5)}   ${mtok(sum((l) => l.inTok)).padStart(10)}   ${mtok(sum((l) => l.outTokMax)).padStart(17)}   ${lines.every((l) => l.usdMax !== undefined) ? `$${sum((l) => l.usdMax ?? 0).toFixed(2)}` : "no prices"}`);
  console.log("\nOutput is an upper bound: every call is assumed to fill its model's maxTokens. Input is chars/4. Grader output is assumed at 400 tokens per verdict.");
  console.log("Actual usage is tracked from reported tokens and capped by --max-tokens (or --max-cost when models are priced).");
}

async function fixtures(ledger: Ledger): Promise<void> {
  const meta = byId(file, file.meta);
  // All of an agent's fixtures run in parallel; three agents at a time keeps provider rate limits comfortable.
  await pool(agentNames, 3, async (name) => {
    if (!values.force && loadCases(repo, name)) {
      console.log(`${name}: fixtures exist (use --force to regenerate)`);
      return;
    }
    const count = int(values["per-agent"], "per-agent");
    console.log(`${name}: generating ${count} fixtures in parallel with ${meta.id}...`);
    const progress = (done: number, total: number, id: string, seconds: number) => console.log(`${name}: ${done}/${total} done (${id}, ${seconds.toFixed(0)}s)`);
    const generated = await generateCases(loadAgent(repo, name), agentsConfig[name]?.fixture ?? "", meta, count, ledger, progress);
    saveCases(repo, generated);
    console.log(`${name}: wrote ${casesPath(repo, name)} (usage so far ${ledger.summary()}). Read it, then set "reviewed": true.`);
  });
}

async function sweep(ledger: Ledger): Promise<AgentResult[]> {
  const results: AgentResult[] = [];
  const finished = values.resume ? loadLatest(repo) : [];
  for (const name of agentNames) {
    const done = finished.find((r) => r.agent === name);
    if (done) {
      console.log(`${name}: already swept (--resume), keeping ${done.choice.model}. Delete .interstage/evals/latest/${name}.json to redo it.`);
      results.push(done);
      continue;
    }
    const cases = loadCases(repo, name);
    if (!cases) throw new Error(`${name}: no fixtures; run \`fixtures --agents ${name}\` first`);
    console.log(`${name}: sweeping ${candidates.length} models over ${cases.cases.length} cases...`);
    const r = await sweepAgent(name, cases, { repo, file, candidates, repeat, keep, prefer, ledger, resume: values.resume, maxWaitMs });
    console.log(`${name}: ${r.choice.model} (${r.choice.reason}); usage so far ${ledger.summary()}`);
    results.push(r);
  }
  return results;
}

/** The plan's models and the grader when any run is graded: what a paid `fill` may call. */
function fillModels(pairs: FillPair[]): Model[] {
  const ids = new Set(pairs.map((p) => p.model));
  if (pairs.some((p) => p.grade)) ids.add(file.grader);
  return [...ids].map((id) => byId(file, id));
}

function leverOf(value: string, flag: string): Lever {
  if (!LEVERS.includes(value as Lever)) throw new Error(`--${flag} must be one of ${LEVERS.join(", ")}`);
  return value as Lever;
}

/** Offline. Writes the full tables to matrix.md, or prints one priority when --primary is given. */
function matrix(): void {
  const all: AgentData[] = [];
  for (const name of agentNames) {
    const data = loadAgentData(repo, file, name);
    if (data) all.push(data);
    else console.log(`${name}: no sweep result or fixtures, skipped`);
  }
  if (values.secondary && !values.primary) throw new Error("--secondary needs --primary");
  if (values.primary) {
    const primary = leverOf(values.primary, "primary");
    const secondary = values.secondary ? leverOf(values.secondary, "secondary") : undefined;
    if (secondary === primary) throw new Error("--secondary must differ from --primary");
    const api = values["model-api"];
    if (api !== undefined && !POOLS.includes(api as Pool)) throw new Error(`--model-api must be one of ${POOLS.join(", ")}`);
    console.log(renderChoice(all, file, primary, secondary, api ? [api as Pool] : POOLS));
    return;
  }
  const path = join(stateDir(repo), "matrix.md");
  mkdirSync(stateDir(repo), { recursive: true });
  writeFileSync(path, renderMatrix(all, file));
  console.log(`wrote ${path} (${all.length} agents x ${COMBINATIONS.length} priorities x ${POOLS.length} pools)`);
}

function writeReport(): string {
  const dir = stateDir(repo);
  mkdirSync(dir, { recursive: true });
  const path = join(dir, "report.md");
  writeFileSync(path, buildReport(loadLatest(repo), file, agentsConfig, loadOptimizations()));
  return path;
}

function loadOptimizations(): OptimizeResult[] {
  return agentNames.flatMap((name) => {
    try {
      return [JSON.parse(readFileSync(join(stateDir(repo), "optimize", name, "result.json"), "utf8")) as OptimizeResult];
    } catch {
      return [];
    }
  });
}

/** Write an accepted prompt into the agent file; keep it only if the repository validator passes. */
async function applyVariant(name: string, text: string): Promise<boolean> {
  const path = loadAgent(repo, name).path;
  const before = readFileSync(path, "utf8");
  writeFileSync(path, text);
  const proc = Bun.spawn(["bun", "run", "tools/validate/src/cli.ts", ".", "--plugin", "plugins/interstage"], { cwd: repo, stdout: "pipe", stderr: "pipe" });
  const [out, err, code] = await Promise.all([new Response(proc.stdout).text(), new Response(proc.stderr).text(), proc.exited]);
  if (code === 0) return true;
  writeFileSync(path, before);
  console.log(`validator rejected the variant, agent file restored:\n${out}${err}`);
  return false;
}

async function optimize(name: string, ledger: Ledger, targetId: string): Promise<void> {
  const cases = loadCases(repo, name);
  if (!cases) throw new Error(`${name}: no fixtures`);
  const agent = loadAgent(repo, name);
  const baseline = byId(file, file.baseline[agent.role] ?? "");
  const target = byId(file, targetId);
  const dir = join(stateDir(repo), "optimize", name);
  console.log(`${name}: tuning the prompt for ${target.id} against baseline ${baseline.id}...`);
  const result = await optimizeAgent({
    repo, agent, cases, target, baseline,
    grader: byId(file, file.grader), meta: byId(file, file.meta),
    tolerance: file.tolerance, rounds: int(values.rounds, "rounds"), repeat: 2, dir, ledger, maxWaitMs,
  });
  const { text, ...summary } = result;
  writeFileSync(join(dir, "result.json"), JSON.stringify(summary, null, 2) + "\n");
  console.log(`${name}: ${result.accepted ? "ACCEPTED" : "rejected"}: ${result.reason}.${result.holdout ? ` Variant: ${join(dir, "best.md")}` : ""}`);
  if (result.accepted && values.apply) {
    console.log(`${name}: ${(await applyVariant(name, text)) ? "applied to the agent file" : "not applied"}`);
  }
}

/** The model that fell short of the baseline by up to 0.25 and beats the sweep's choice on speed (or cost, when preferring cost). */
function nearMiss(r: AgentResult): string | undefined {
  const base = r.full.find((s) => s.model === r.baseline);
  const chosen = r.full.find((s) => s.model === r.choice.model);
  if (!base || !chosen) return undefined;
  const axis: Prefer = r.prefer === "cost" ? "cost" : "speed";
  const better = (s: Stats) => (rankKey(s, axis)[0] as number) < (rankKey(chosen, axis)[0] as number);
  return r.full
    .filter((s) => s.quality < base.quality - file.tolerance && s.quality >= base.quality - 0.25 && better(s) && s.errorRate <= 0.1)
    .sort((a, b) => compareKeys(rankKey(a, axis), rankKey(b, axis)))[0]?.model;
}

async function main(): Promise<void> {
  switch (command) {
    case "status":
      printStatus(repo, repeat);
      return;
    case "check":
      await check();
      return;
    case "estimate":
      estimate();
      return;
    case "report":
      console.log(`wrote ${writeReport()}`);
      return;
    case "matrix":
      matrix();
      return;
    case "export": {
      const outDir = resolve(values.out ?? join(repo, "docs/evals-data", new Date().toLocaleDateString("en-CA")));
      const s = exportSnapshot(repo, file, agentNames, outDir);
      console.log(`wrote ${s.files.length} files to ${s.outDir}: ${s.rows} rows, ${s.profiles} profiles, ${s.responses} model answers`);
      return;
    }
    case "fill": {
      const planPath = values.plan ? resolve(values.plan) : join(repo, "evals/fill-plan.yaml");
      const wantModels = list(values.models);
      const wantAgents = list(values.agents);
      const pairs = pairsOf(parsePlan(readFileSync(planPath, "utf8"), planPath)).filter((p) => (!wantModels || wantModels.includes(p.model)) && (!wantAgents || wantAgents.includes(p.agent)));
      if (!pairs.length) throw new Error("no pair in the plan matches --models/--agents");
      for (const p of pairs) {
        if (!singleTurn.includes(p.agent)) throw new Error(`${p.agent} is not a single-turn agent in evals/agents.yaml`);
        byId(file, p.model);
      }
      if (values["dry-run"]) {
        describeFill(pairs, { repo, file });
        return;
      }
      const totalCap = values["total-cap"] === undefined ? undefined : Number(values["total-cap"]);
      if (totalCap !== undefined && (!(totalCap > 0) || values["max-cost"] !== undefined || values["max-tokens"] !== undefined)) throw new Error("--total-cap must be a positive number and replaces --max-cost and --max-tokens");
      const left = totalCap === undefined ? undefined : totalCap - spentSoFar(repo);
      if (left !== undefined && left <= 0) throw new Error(`the --total-cap of $${totalCap} is spent: earlier fill runs cost $${spentSoFar(repo).toFixed(2)}`);
      const ledger = left === undefined ? ledgerFromFlags() : new Ledger(left, undefined);
      try {
        await preparePaid(fillModels(pairs));
        await fillAll(pairs, { repo, file, ledger, maxWaitMs, log: console.log });
      } finally {
        if (totalCap !== undefined) recordSpend(repo, ledger.total);
      }
      console.log(`done; usage ${ledger.summary()}${totalCap === undefined ? "" : `; all fill runs so far $${spentSoFar(repo).toFixed(2)} of the $${totalCap} cap`}\nnext: evals matrix`);
      return;
    }
    case "fixtures": {
      const ledger = ledgerFromFlags();
      await preparePaid(modelsInUse().filter((m) => m.id === file.meta));
      await fixtures(ledger);
      return;
    }
    case "sweep": {
      const ledger = ledgerFromFlags();
      await preparePaid(modelsInUse());
      await sweep(ledger);
      console.log(`wrote ${writeReport()}`);
      return;
    }
    case "optimize": {
      if (!values.agent) throw new Error("optimize needs --agent <name>");
      const ledger = ledgerFromFlags();
      await preparePaid(modelsInUse());
      const latest = loadLatest(repo).find((r) => r.agent === values.agent);
      const target = values.model && values.model !== "auto" ? values.model : latest ? nearMiss(latest) : undefined;
      if (!target) throw new Error("no near-miss model to tune for; run `sweep` first or pass --model <id>");
      await optimize(values.agent, ledger, target);
      console.log(`usage ${ledger.summary()}`);
      return;
    }
    case "auto": {
      const ledger = ledgerFromFlags();
      await preparePaid(modelsInUse());
      await fixtures(ledger);
      const results = await sweep(ledger);
      if (values.optimize) {
        for (const r of results) {
          const target = nearMiss(r);
          if (target) await optimize(r.agent, ledger, target);
        }
      }
      console.log(`wrote ${writeReport()}\nusage ${ledger.summary()}`);
      return;
    }
    default:
      console.log(USAGE);
      process.exitCode = command ? 1 : 0;
  }
}

main().catch((error: unknown) => {
  if (error instanceof TransientExhausted) {
    console.error(`stopped: ${error.message}`);
  } else if (error instanceof BudgetExceeded) {
    console.error(`stopped: ${error.message}. Partial results are in ${stateDir(repo)}.`);
  } else {
    console.error(error instanceof Error ? error.message : String(error));
  }
  process.exit(1);
});
