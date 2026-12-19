import { readFileSync } from "node:fs";
import type { Model, ModelsFile } from "./models";
import { compareKeys, rankKey, rollup, type RoleInput, type Stats } from "./select";
import type { AgentResult } from "./sweep";
import type { OptimizeResult } from "./optimize";

export interface AgentConfig {
  mode: "single-turn" | "agentic";
  fixture?: string;
  why?: string;
}

export function loadAgentsConfig(path: string): Record<string, AgentConfig> {
  const raw = Bun.YAML.parse(readFileSync(path, "utf8")) as Record<string, AgentConfig> | null;
  if (!raw) throw new Error(`${path} is empty`);
  for (const [name, c] of Object.entries(raw)) {
    if (c.mode !== "single-turn" && c.mode !== "agentic") throw new Error(`${path}: ${name}.mode must be single-turn or agentic`);
    if (c.mode === "single-turn" && !c.fixture) throw new Error(`${path}: ${name} needs a fixture brief`);
  }
  return raw;
}

const f2 = (n: number | undefined): string => (n === undefined ? "-" : n.toFixed(2));
const usd = (n: number, m: Model | undefined): string => (m && m.inputPerMTok !== null ? `$${n.toFixed(4)}` : "n/a");

function agentTable(r: AgentResult, models: Model[], graderId: string): string {
  const base = r.full.find((s) => s.model === r.baseline);
  const rows = [...r.full].sort((a, b) => compareKeys(rankKey(a, r.prefer), rankKey(b, r.prefer))).map((s: Stats) => {
    const m = models.find((x) => x.id === s.model);
    const tags = [s.model === r.baseline ? "baseline" : "", s.model === r.choice.model ? "chosen" : "", s.model === graderId ? "grader" : ""].filter(Boolean);
    const rel = base && base.costPerCall > 0 ? `${(s.costPerCall / base.costPerCall).toFixed(2)}x` : "-";
    return `| ${s.model}${tags.length ? ` (${tags.join(", ")})` : ""} | ${f2(s.quality)} | ${f2(s.format)} | ${f2(s.recall)} | ${f2(s.rubric)} | ${(s.errorRate * 100).toFixed(0)}% | ${(s.p50LatencyMs / 1000).toFixed(1)} | ${usd(s.costPerCall, m)} | ${rel} |`;
  });
  const dropped = r.screen.filter((s) => !r.full.some((x) => x.model === s.model)).map((s) => `${s.model} (${f2(s.quality)})`);
  return [
    `### ${r.agent} (role @${r.role})`,
    "",
    `${r.caseCount} cases x ${r.repeat} repeats per model, ranked by ${r.prefer}. Choice: **${r.choice.model}**, ${r.choice.reason}.`,
    "",
    "| model | quality | format | recall | rubric | errors | p50 s | $/call | cost vs baseline |",
    "|---|---|---|---|---|---|---|---|---|",
    ...rows,
    "",
    dropped.length ? `Dropped at screen (screen quality): ${dropped.join(", ")}.\n` : "",
  ].join("\n");
}

export function buildReport(results: AgentResult[], file: ModelsFile, agents: Record<string, AgentConfig>, optimizations: OptimizeResult[]): string {
  const out: string[] = ["# Interstage model sweep", ""];
  const covered = new Set(results.map((r) => r.agent));
  const uncovered = Object.entries(agents).filter(([name]) => !covered.has(name));

  out.push("## Suggested roles", "");
  const roles = [...new Set(results.map((r) => r.role))].sort();
  const roleLines: string[] = [];
  for (const role of roles) {
    const baseline = file.baseline[role] ?? "";
    const inputs: RoleInput[] = results.filter((r) => r.role === role).map((r) => ({ agent: r.agent, stats: r.full, choice: r.choice }));
    const pick = rollup(role, baseline, inputs, results.find((r) => r.role === role)?.prefer ?? "speed");
    const model = file.models.find((m) => m.id === pick.model);
    const others = Object.entries(agents).filter(([name, c]) => c.mode === "agentic" && !covered.has(name)).length > 0;
    out.push(`- @${role}: **${pick.model}** (baseline ${baseline}): ${pick.reason}.${others ? " Agentic agents in this role were not evaluated; see Not covered." : ""}`);
    roleLines.push(`  ${role}: ${model?.omp ?? `# no omp id for ${pick.model}`}`);
  }
  out.push("", "Suggested `modelRoles` entries for `~/.omp/agent/config.yml` (not applied):", "", "```yaml", ...roleLines, "```", "");

  out.push("## Per agent", "");
  for (const r of results) out.push(agentTable(r, file.models, file.grader));

  out.push("## Prompt variants", "");
  if (!optimizations.length) out.push("None generated. Run `optimize --agent <name>` or `auto --optimize`.");
  for (const o of optimizations) {
    const h = o.holdout;
    const detail = h ? ` Holdout quality for ${o.target}: ${f2(h.targetBefore)} to ${f2(h.targetAfter)}; ${o.baseline}: ${f2(h.baselineBefore)} to ${f2(h.baselineAfter)}.` : "";
    const where = h ? ` Variant: .interstage/evals/optimize/${o.agent}/best.md` : "";
    out.push(`- ${o.agent} tuned for ${o.target}: **${o.accepted ? "accepted" : "rejected"}**, ${o.reason}.${detail}${where}`);
  }
  out.push("");
  out.push("## Not covered", "");
  out.push("These agents need tools, a worktree or the network, so a single-turn eval would measure something else.", "");
  for (const [name, c] of uncovered) out.push(`- ${name}: ${c.mode === "agentic" ? c.why : "no fixtures yet; run `fixtures`"}`);

  out.push("", "## Read this before trusting the numbers", "");
  const warnings = [
    results.some((r) => !r.fixturesReviewed) && `Fixtures for ${results.filter((r) => !r.fixturesReviewed).map((r) => r.agent).join(", ")} are model-generated and not marked \`reviewed\`. A wrong locator or rubric skews every score; read evals/cases/<agent>.json and set "reviewed": true.`,
    results.some((r) => r.graderIsCandidate.length) && `The grader (${file.grader}) is also a candidate for ${results.filter((r) => r.graderIsCandidate.length).map((r) => r.agent).join(", ")}; models tend to score their own output higher.`,
    "`recall` only checks that the response cites the planted location, so a response that mentions a place without finding the defect still scores; `rubric` is the stricter signal.",
    "A single-turn eval approximates agents that normally read the repository with tools. Treat a win as a shortlist, then confirm on real missions.",
    "Skills are appended to the agent body in declaration order; OMP's real injection format may differ [INFERENCE].",
    `Quality differences under ${file.tolerance} are within the tolerance and are not evidence of a better model; repeats are small.`,
  ].filter(Boolean);
  for (const w of warnings) out.push(`- ${w}`);
  out.push("");
  return out.join("\n");
}
