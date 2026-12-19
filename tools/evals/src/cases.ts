import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

export interface Must {
  /** Short exact token present in `input` at the place a correct response must cite. */
  locator: string;
  description: string;
}

export interface Case {
  id: string;
  split: "dev" | "holdout";
  /** "defect" cases carry `must` items; "clean" cases have none and test for fabricated findings. */
  kind: "defect" | "clean";
  /** The full task message, with every artifact inlined. */
  input: string;
  must: Must[];
  /** What a correct response looks like beyond the `must` items, in one or two sentences. */
  rubric: string;
}

export interface CaseFile {
  agent: string;
  /** Set to true after a human has read the cases. The sweep warns while it is false. */
  reviewed: boolean;
  generatedBy: string;
  cases: Case[];
}

export const casesPath = (repo: string, agent: string): string => join(repo, "evals/cases", `${agent}.json`);

export function loadCases(repo: string, agent: string): CaseFile | undefined {
  const path = casesPath(repo, agent);
  if (!existsSync(path)) return undefined;
  const file = JSON.parse(readFileSync(path, "utf8")) as CaseFile;
  const problems = validateCases(file);
  if (problems.length) throw new Error(`${path}:\n${problems.map((p) => `- ${p}`).join("\n")}`);
  return file;
}

export function saveCases(repo: string, file: CaseFile): void {
  const path = casesPath(repo, file.agent);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(file, null, 2) + "\n");
}

/** Problems with one case on its own. Empty means usable. */
export function validateCase(c: Case): string[] {
  const problems: string[] = [];
  if (!c.input?.trim()) problems.push(`${c.id}: empty input`);
  if (c.kind === "clean" && c.must.length) problems.push(`${c.id}: clean cases cannot have must items`);
  if (c.kind === "defect" && !c.must.length) problems.push(`${c.id}: defect cases need at least one must item`);
  for (const m of c.must) {
    if (!c.input.includes(m.locator)) problems.push(`${c.id}: locator "${m.locator}" does not appear in the input`);
  }
  return problems;
}

export function validateCases(file: CaseFile): string[] {
  const problems = file.cases.flatMap(validateCase);
  const ids = new Set<string>();
  for (const c of file.cases) {
    if (ids.has(c.id)) problems.push(`duplicate case id ${c.id}`);
    ids.add(c.id);
  }
  if (!file.cases.some((c) => c.split === "dev")) problems.push("no dev cases");
  if (!file.cases.some((c) => c.split === "holdout")) problems.push("no holdout cases");
  return problems;
}

/** Every task message starts with this so models know tools are absent. The system prompt stays the agent's own. */
export const HARNESS_NOTE =
  "[Evaluation harness: no tools are available in this run. Every artifact you need is inlined below. Treat anything you cannot verify from the text as untested.]\n\n";
