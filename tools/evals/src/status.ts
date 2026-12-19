import { Database } from "bun:sqlite";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { isDict } from "../../validate/src/types";
import { loadLatest, stateDir } from "./sweep";

interface UnfinishedStage {
  agent: string;
  stage: string;
  dir: string;
  startedMs: number;
}

/** The newest stage directory that has a config but no results.json. Older ones are stages that were interrupted. */
function newestUnfinished(repo: string): UnfinishedStage | undefined {
  const runs = join(stateDir(repo), "runs");
  if (!existsSync(runs)) return undefined;
  const found: UnfinishedStage[] = [];
  for (const run of readdirSync(runs)) {
    for (const agent of readdirSync(join(runs, run))) {
      for (const stage of ["screen", "full"]) {
        const dir = join(runs, run, agent, stage);
        if (existsSync(join(dir, "config.json")) && !existsSync(join(dir, "results.json"))) {
          found.push({ agent, stage, dir, startedMs: statSync(join(dir, "config.json")).mtimeMs });
        }
      }
    }
  }
  return found.sort((a, b) => b.startedMs - a.startedMs)[0];
}

const mins = (ms: number): string => `${Math.floor(ms / 60_000)}m${String(Math.round((ms % 60_000) / 1000)).padStart(2, "0")}s`;

/** Whether an Interstage evals process other than this one is running. */
function runnerAlive(): boolean {
  const out = Bun.spawnSync(["pgrep", "-f", "tools/evals/src/cli.ts"]).stdout.toString();
  return out.split("\n").map((s) => s.trim()).some((pid) => pid !== "" && pid !== String(process.pid));
}

/**
 * Print where the sweep is without touching it: finished agents, and the active stage's progress read from
 * promptfoo's own result database. `repeat` is the sweep's --repeat, needed to know how many calls the full stage has.
 */
export function printStatus(repo: string, repeat: number): void {
  const latest = loadLatest(repo);
  console.log(runnerAlive() ? "an evals process is running" : "no evals process is running");
  console.log(`\nfinished (${latest.length}):`);
  for (const r of latest) {
    const base = r.full.find((s) => s.model === r.baseline);
    console.log(`  ${r.agent.padEnd(14)} -> ${r.choice.model} (baseline ${r.baseline}, baseline errors ${Math.round((base?.errorRate ?? 0) * 100)}%)`);
  }

  const active = newestUnfinished(repo);
  const dbPath = join(homedir(), ".promptfoo/promptfoo.db");
  if (!active || !existsSync(dbPath)) {
    console.log("\nno stage in progress");
    return;
  }
  const config: unknown = JSON.parse(readFileSync(join(active.dir, "config.json"), "utf8"));
  const tests = isDict(config) && Array.isArray(config.tests) ? config.tests.length : 0;
  const providers = isDict(config) && Array.isArray(config.providers) ? config.providers.length : 0;
  const expected = tests * providers * (active.stage === "screen" ? 1 : repeat);

  const db = new Database(dbPath, { readonly: true });
  try {
    const evalId = db.query<{ id: string }, [number]>("select id from evals where created_at >= ? order by created_at asc limit 1").get(active.startedMs - 2000)?.id;
    if (!evalId) {
      console.log(`\n${active.agent} ${active.stage}: started, no results recorded yet`);
      return;
    }
    const rows = db
      .query<{ model: string; n: number; errors: number; avg_ms: number }, [string]>(
        "select json_extract(provider, '$.label') as model, count(*) as n, sum(failure_reason = 2) as errors, avg(latency_ms) as avg_ms from eval_results where eval_id = ? group by 1 order by 1",
      )
      .all(evalId);
    const done = rows.reduce((a, r) => a + r.n, 0);
    const elapsed = Date.now() - active.startedMs;
    const eta = done > 0 ? ` (about ${mins((elapsed / done) * (expected - done))} left at this rate)` : "";
    console.log(`\n${active.agent} ${active.stage}: ${done}/${expected} calls (${Math.round((done / expected) * 100)}%), running ${mins(elapsed)}${eta}`);
    for (const r of rows) {
      console.log(`  ${r.model.padEnd(22)} ${String(r.n).padStart(3)} done, ${r.errors} errors, avg ${(r.avg_ms / 1000).toFixed(0)}s`);
    }
    if (active.stage === "full") console.log("  (full-stage calls include grading, which happens inside the same slot)");
  } finally {
    db.close();
  }
}
