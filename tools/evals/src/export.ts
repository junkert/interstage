import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { isDict } from "../../validate/src/types";
import { loadAgent, systemPrompt } from "./agents";
import { loadCases, type Case } from "./cases";
import { extraPath } from "./fill";
import { loadAgentData } from "./matrix";
import type { ModelsFile } from "./models";
import { PROMPTFOO_VERSION } from "./promptfoo";
import { rowQuality, type Row } from "./select";
import { stateDir } from "./sweep";

/** One CSV line. Cells containing a comma, quote or line break are quoted with doubled quotes. */
export const csvLine = (cells: Array<string | number | boolean | undefined>): string =>
  cells
    .map((c) => {
      const s = c === undefined ? "" : String(c);
      return /[",\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
    })
    .join(",");

/** One model answer exactly as promptfoo recorded it, with the prompt and fixture input left out (the fixtures hold those). */
export interface ResponseRecord {
  /** Directory of the run, relative to the state directory. */
  run: string;
  agent: string;
  /** screen, full, a retry directory, fill/<model>, or an optimize split such as dev-original. */
  stage: string;
  model: string;
  caseId: string;
  repeat: number;
  output: string;
  latencyMs: number | undefined;
  inTok: number | undefined;
  outTok: number | undefined;
  success: boolean;
  /** promptfoo's failure reason: 0 none, 1 an assertion failed, 2 the provider call errored. */
  failureReason: number | undefined;
  error: string | undefined;
  /** Each assertion's metric and the grader's stated reason, so a score can be traced to its cause. */
  graded: Array<{ metric: string; pass: boolean; reason: string }>;
}

const str = (v: unknown): string | undefined => (typeof v === "string" ? v : undefined);
const num = (v: unknown): number | undefined => (typeof v === "number" ? v : undefined);

/** Agent and stage from a results file's directory, whose layout differs between sweep, fill and optimize runs. */
export function locate(dirParts: string[]): { agent: string; stage: string } {
  const [root, a, b, c, ...rest] = dirParts;
  if (root === "optimize") return { agent: a ?? "", stage: [b, c, ...rest].filter(Boolean).join("/") };
  // runs/<timestamp>/fill/<agent>/<model>
  if (b === "fill") return { agent: c ?? "", stage: ["fill", ...rest].join("/") };
  // runs/<timestamp>/<agent>/<stage...>
  return { agent: b ?? "", stage: [c, ...rest].filter(Boolean).join("/") };
}

/** The records in one promptfoo results.json. Anything that is not the expected shape is skipped, not guessed at. */
export function recordsFromResults(json: unknown, dirParts: string[]): ResponseRecord[] {
  const outer = isDict(json) && isDict(json.results) ? json.results.results : undefined;
  if (!Array.isArray(outer)) return [];
  const { agent, stage } = locate(dirParts);
  return outer.flatMap((r: unknown): ResponseRecord[] => {
    if (!isDict(r)) return [];
    const provider = isDict(r.provider) ? r.provider : {};
    const testCase = isDict(r.testCase) ? r.testCase : {};
    const response = isDict(r.response) ? r.response : {};
    const tokens = isDict(response.tokenUsage) ? response.tokenUsage : isDict(r.tokenUsage) ? r.tokenUsage : {};
    const components = isDict(r.gradingResult) && Array.isArray(r.gradingResult.componentResults) ? r.gradingResult.componentResults : [];
    return [
      {
        run: dirParts.join("/"),
        agent,
        stage,
        model: str(provider.label) ?? str(provider.id) ?? "",
        caseId: str(testCase.description) ?? "",
        repeat: num(r.repeatIndex) ?? 0,
        output: str(response.output) ?? "",
        latencyMs: num(r.latencyMs),
        inTok: num(tokens.prompt),
        outTok: num(tokens.completion),
        success: r.success === true,
        failureReason: num(r.failureReason),
        error: str(r.error),
        graded: components.flatMap((c: unknown) => {
          if (!isDict(c)) return [];
          const assertion = isDict(c.assertion) ? c.assertion : {};
          return [{ metric: str(assertion.metric) ?? str(assertion.type) ?? "", pass: c.pass === true, reason: str(c.reason) ?? "" }];
        }),
      },
    ];
  });
}

interface SavedRows {
  complete?: boolean;
  rows: Row[];
}

const readRows = (path: string): SavedRows | undefined => (existsSync(path) ? (JSON.parse(readFileSync(path, "utf8")) as SavedRows) : undefined);

/** Every stored per-call row with its source, in the order the harness holds them. */
function allRows(repo: string, file: ModelsFile, agent: string): Array<{ source: "screen" | "full" | "fill"; row: Row }> {
  const out: Array<{ source: "screen" | "full" | "fill"; row: Row }> = [];
  for (const source of ["screen", "full"] as const) {
    for (const row of readRows(join(stateDir(repo), "checkpoints", agent, `${source}.json`))?.rows ?? []) out.push({ source, row });
  }
  for (const m of file.models) {
    const saved = readRows(extraPath(repo, agent, m.id));
    if (saved?.complete) for (const row of saved.rows) out.push({ source: "fill", row });
  }
  return out;
}

const ROW_HEADER = ["agent", "source", "model", "provider", "case", "kind", "repeat", "format", "recall", "rubric", "quality", "latency_ms", "in_tok", "out_tok", "grader_in_tok", "grader_out_tok", "error", "failures"];
const PROFILE_HEADER = ["agent", "role", "baseline", "reference_quality", "model", "provider", "source", "graded", "calls", "quality", "format", "recall", "rubric", "defect_quality", "clean_quality", "defect_rubric", "clean_rubric", "error_rate", "p50_ms", "p90_ms", "slowest_ms", "spread", "cost_per_call", "mean_out_tok"];

function walkResults(root: string): string[] {
  return existsSync(root) ? readdirSync(root, { recursive: true }).map(String).filter((p) => basename(p) === "results.json") : [];
}

export interface ExportSummary {
  outDir: string;
  rows: number;
  profiles: number;
  responses: number;
  files: Array<{ path: string; bytes: number; sha256: string }>;
}

/**
 * Write a self-contained snapshot of everything the harness holds: per-call rows and per-model profiles as CSV, the model answers
 * as gzipped JSON lines, copies of the state files, the configuration the run used, and a manifest with checksums.
 * The state directory is git-ignored, so this is how results outlive a clean checkout.
 */
export function exportSnapshot(repo: string, file: ModelsFile, agents: string[], outDir: string): ExportSummary {
  const state = stateDir(repo);
  mkdirSync(outDir, { recursive: true });

  const rows = [csvLine(ROW_HEADER)];
  const profiles = [csvLine(PROFILE_HEADER)];
  let rowCount = 0;
  let profileCount = 0;
  for (const agent of agents) {
    const cases = loadCases(repo, agent);
    const kinds = new Map<string, Case["kind"]>((cases?.cases ?? []).map((c) => [c.id, c.kind]));
    const seen = new Map<string, number>();
    for (const { source, row } of allRows(repo, file, agent)) {
      const key = `${source}|${row.model}|${row.caseId}`;
      const repeat = (seen.get(key) ?? 0) + 1;
      seen.set(key, repeat);
      const provider = file.models.find((m) => m.id === row.model)?.provider ?? "";
      rows.push(csvLine([agent, source, row.model, provider, row.caseId, kinds.get(row.caseId), repeat, row.format, row.recall, row.rubric, rowQuality(row).toFixed(4), row.latencyMs, row.inTok, row.outTok, row.graderInTok, row.graderOutTok, row.error, row.failures.join(" || ")]));
      rowCount++;
    }
    const data = loadAgentData(repo, file, agent);
    for (const p of data?.profiles ?? []) {
      const provider = file.models.find((m) => m.id === p.model)?.provider ?? "";
      profiles.push(csvLine([agent, data?.role, data?.baseline, data?.reference.toFixed(4), p.model, provider, p.source, p.graded, p.n, p.quality.toFixed(4), p.format.toFixed(4), p.recall?.toFixed(4), p.rubric?.toFixed(4), p.defectQuality?.toFixed(4), p.cleanQuality?.toFixed(4), p.defectRubric?.toFixed(4), p.cleanRubric?.toFixed(4), p.errorRate.toFixed(4), Math.round(p.p50LatencyMs), Math.round(p.p90LatencyMs), Math.round(p.maxLatencyMs), p.spread?.toFixed(4), p.costPerCall.toFixed(6), Math.round(p.meanOutTok)]));
      profileCount++;
    }
  }
  writeFileSync(join(outDir, "rows.csv"), rows.join("\n") + "\n");
  writeFileSync(join(outDir, "profiles.csv"), profiles.join("\n") + "\n");

  const lines: string[] = [];
  for (const dir of ["runs", "optimize"]) {
    for (const rel of walkResults(join(state, dir)).sort()) {
      const parts = [dir, ...dirname(rel).split("/")];
      for (const rec of recordsFromResults(JSON.parse(readFileSync(join(state, dir, rel), "utf8")), parts)) lines.push(JSON.stringify(rec));
    }
  }
  writeFileSync(join(outDir, "responses.jsonl.gz"), Bun.gzipSync(lines.join("\n") + "\n"));

  const copies: Array<[string, string]> = [
    [join(state, "latest"), "state/latest"],
    [join(state, "checkpoints"), "state/checkpoints"],
    [join(state, "extra"), "state/extra"],
    [join(state, "matrix.md"), "state/matrix.md"],
    [join(state, "report.md"), "state/report.md"],
    [join(repo, "evals/models.yaml"), "config/models.yaml"],
    [join(repo, "evals/agents.yaml"), "config/agents.yaml"],
    [join(repo, "evals/fill-plan.yaml"), "config/fill-plan.yaml"],
    [join(repo, "evals/cases"), "config/cases"],
  ];
  for (const [from, to] of copies) if (existsSync(from)) cpSync(from, join(outDir, to), { recursive: true });
  // The exact system prompt each model received, assembled from the agent and skill files as they are now. Those files can change.
  mkdirSync(join(outDir, "config/system-prompts"), { recursive: true });
  for (const agent of agents) {
    const a = loadAgent(repo, agent);
    writeFileSync(join(outDir, "config/system-prompts", `${agent}.txt`), systemPrompt(repo, readFileSync(a.path, "utf8"), a.skills));
  }
  for (const agent of agents) {
    const dir = join(state, "optimize", agent);
    if (!existsSync(dir)) continue;
    for (const f of readdirSync(dir).filter((n) => statSync(join(dir, n)).isFile())) cpSync(join(dir, f), join(outDir, "state/optimize", agent, f));
  }

  const files = (readdirSync(outDir, { recursive: true }) as string[])
    .map(String)
    .filter((p) => statSync(join(outDir, p)).isFile() && p !== "MANIFEST.json")
    .sort()
    .map((p) => ({ path: p, bytes: statSync(join(outDir, p)).size, sha256: createHash("sha256").update(readFileSync(join(outDir, p))).digest("hex") }));
  const git = (...args: string[]): string => new TextDecoder().decode(Bun.spawnSync(["git", ...args], { cwd: repo }).stdout).trim();
  const summary: ExportSummary = { outDir, rows: rowCount, profiles: profileCount, responses: lines.length, files };
  writeFileSync(
    join(outDir, "MANIFEST.json"),
    JSON.stringify({ generatedAt: new Date().toISOString(), gitCommit: git("rev-parse", "HEAD"), gitDirty: git("status", "--porcelain").length > 0, bun: Bun.version, promptfoo: PROMPTFOO_VERSION, agents, rows: rowCount, profiles: profileCount, responses: lines.length, files }, null, 2) + "\n",
  );
  return summary;
}
