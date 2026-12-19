import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { Ledger } from "./ledger";
import { runEval, type RunSpec } from "./promptfoo";
import type { Row } from "./select";
import { ACCOUNT_FAILURE, backoffMs, isTransient } from "./transient";

/** Thrown when transient errors (rate limits, usage limits, outages) outlast the allowed waiting time. Partial results stay checkpointed. */
export class TransientExhausted extends Error {}

export interface StageCheckpoint {
  path: string;
  /** Hash of everything that determines the rows. A checkpoint with another key is ignored. */
  key: string;
  /** Reuse an existing checkpoint (--resume). Without it the stage always starts fresh, so timings are not served from an old run. */
  resume: boolean;
}

export interface StageOpts {
  spec: RunSpec;
  ledger: Ledger;
  /** Longest total time to spend waiting for transient errors to clear. */
  maxWaitMs: number;
  log: (message: string) => void;
  checkpoint?: StageCheckpoint;
  /** Injection points for tests. */
  run?: (spec: RunSpec) => Promise<Row[]>;
  sleep?: (ms: number) => Promise<void>;
}

interface Saved {
  key: string;
  complete: boolean;
  rows: Row[];
}

export const stageKey = (parts: unknown): string => createHash("sha256").update(JSON.stringify(parts)).digest("hex");

const SEP = "\u0000";

/** Group the missing (model, case) pairs so each promptfoo run covers a rectangle: models that need the same cases run together. */
function groupNeeds(need: Array<{ m: string; c: string }>): Array<{ models: string[]; cases: string[] }> {
  const byModel = new Map<string, Set<string>>();
  for (const p of need) {
    const set = byModel.get(p.m) ?? new Set<string>();
    set.add(p.c);
    byModel.set(p.m, set);
  }
  const groups = new Map<string, { models: string[]; cases: string[] }>();
  for (const [m, set] of byModel) {
    const cases = [...set].sort();
    const key = cases.join(SEP);
    const group = groups.get(key);
    if (group) group.models.push(m);
    else groups.set(key, { models: [m], cases });
  }
  return [...groups.values()];
}

/**
 * Run one eval stage so that transient provider failures cannot lose work or bias results:
 * rows are checkpointed after every run, and only the (model, case) pairs that hit a transient error are
 * rerun, after a growing pause, until none remain or `maxWaitMs` is spent.
 */
export async function runStage(o: StageOpts): Promise<Row[]> {
  const run = o.run ?? runEval;
  const sleep = o.sleep ?? ((ms: number) => Bun.sleep(ms));
  const { spec, checkpoint: cp } = o;
  let rows: Row[] = [];

  if (cp?.resume && existsSync(cp.path)) {
    const saved = JSON.parse(readFileSync(cp.path, "utf8")) as Saved;
    if (saved.key === cp.key) {
      rows = saved.rows;
      if (saved.complete) {
        o.log("reusing the completed checkpoint for this stage");
        return rows;
      }
      o.log(`resuming from a partial checkpoint (${rows.length} rows)`);
    }
  }
  const save = (complete: boolean): void => {
    if (!cp) return;
    mkdirSync(dirname(cp.path), { recursive: true });
    writeFileSync(cp.path, JSON.stringify({ key: cp.key, complete, rows } satisfies Saved));
  };

  const pairs = spec.models.flatMap((m) => spec.cases.map((c) => ({ m: m.id, c: c.id })));
  const needed = () =>
    pairs.filter((p) => {
      const mine = rows.filter((r) => r.model === p.m && r.caseId === p.c);
      return mine.length === 0 || mine.some((r) => isTransient(r, o.maxWaitMs - waited));
    });

  let waited = 0;
  for (let round = 0; ; round++) {
    let part = 0;
    for (const g of groupNeeds(needed())) {
      o.ledger.guard();
      const whole = g.models.length === spec.models.length && g.cases.length === spec.cases.length;
      const sub: RunSpec = {
        ...spec,
        dir: round === 0 && whole ? spec.dir : join(spec.dir, `retry-${round}-${part++}`),
        models: spec.models.filter((m) => g.models.includes(m.id)),
        cases: spec.cases.filter((c) => g.cases.includes(c.id)),
      };
      const fresh = await run(sub);
      o.ledger.addRows(fresh, sub.models, spec.grader);
      const replaced = new Set(g.models.flatMap((m) => g.cases.map((c) => `${m}${SEP}${c}`)));
      rows = rows.filter((r) => !replaced.has(`${r.model}${SEP}${r.caseId}`)).concat(fresh);
      save(false);
    }
    const still = needed();
    if (!still.length) break;
    const missing = still.filter((p) => !rows.some((r) => r.model === p.m && r.caseId === p.c));
    if (missing.length) throw new Error(`promptfoo returned no result for ${missing.length} (model, case) pairs, e.g. ${missing[0]?.m} / ${missing[0]?.c}`);
    const sample = rows.find((r) => isTransient(r, o.maxWaitMs - waited));
    const reason = (sample?.error ?? sample?.failures[0] ?? "").slice(0, 160);
    const delay = backoffMs(round);
    if (waited + delay > o.maxWaitMs) {
      save(false);
      throw new TransientExhausted(`${still.length} calls still failing after ${Math.round(waited / 60000)} min of waiting (${reason}). Completed work is checkpointed; rerun with --resume once the limit has cleared.`);
    }
    o.log(`${still.length} calls hit a transient limit or outage (${reason}); waiting ${Math.round(delay / 60000)} min, then retrying only those (waited ${Math.round(waited / 60000)} min so far)`);
    await sleep(delay);
    waited += delay;
  }
  // A stage in which every call died of an account problem (a bad key, a spend limit that outlasts the wait) says nothing about the
  // models, and keeping its rows would let --resume serve the failures back after the cause is fixed. Truncation and other
  // model-level failures are results and are kept.
  if (rows.length > 0 && rows.every((r) => r.error && ACCOUNT_FAILURE.test(r.error))) {
    const reason = (rows[0]?.error ?? "").slice(0, 200);
    rows = [];
    save(false);
    throw new Error(`every call in this stage failed (${reason}). Nothing was kept, so a rerun starts clean once the cause is fixed.`);
  }
  save(true);
  return rows;
}
