import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseFrontmatter, toList } from "../../validate/src/frontmatter";
import { lintMarkdown } from "../../validate/src/lint";

export interface Section {
  name: string;
  /** Heading line through the line before the next `## ` heading, verbatim. */
  text: string;
}

export interface Agent {
  name: string;
  path: string;
  /** First `@role` alias of the `model` key, without the `@`. */
  role: string;
  skills: string[];
  /** Everything before the first `## ` heading: frontmatter, title and preamble. */
  head: string;
  /** Length of the frontmatter block inside `head`. */
  headerLength: number;
  sections: Section[];
}

/** Split a markdown body on `## ` headings, ignoring headings inside fenced code. */
function splitSections(text: string): { head: string; sections: Section[] } {
  const lines = text.split("\n");
  let fenced = false;
  let current: { name: string; start: number } | undefined;
  const sections: Section[] = [];
  let headEnd = text.length;
  let offset = 0;
  const close = (end: number) => {
    if (current) sections.push({ name: current.name, text: text.slice(current.start, end) });
  };
  for (const line of lines) {
    if (/^\s*(?:```|~~~)/.test(line)) fenced = !fenced;
    const heading = !fenced ? /^## (.+?)\s*$/.exec(line) : null;
    if (heading) {
      if (!current) headEnd = offset;
      close(offset);
      current = { name: heading[1] ?? "", start: offset };
    }
    offset += line.length + 1;
  }
  close(text.length);
  return { head: text.slice(0, headEnd), sections };
}

export function parseAgent(path: string, raw: string): Agent {
  const fm = parseFrontmatter(raw);
  if ("error" in fm) throw new Error(`${path}: ${fm.error}`);
  const { head, sections } = splitSections(raw);
  const last = sections.at(-1);
  if (last?.name !== "Operating rules") throw new Error(`${path}: the last section must be "Operating rules"`);
  const models = toList(fm.data.model) ?? [];
  const role = (models[0] ?? "").replace(/^@/, "");
  return {
    name: String(fm.data.name ?? ""),
    path,
    role,
    skills: toList(fm.data["autoload-skills"]) ?? [],
    head,
    headerLength: raw.length - fm.body.length,
    sections,
  };
}

export function loadAgent(repo: string, name: string): Agent {
  const path = join(repo, "plugins/interstage/agents", `${name}.md`);
  return parseAgent(path, readFileSync(path, "utf8"));
}

/** The sections a prompt revision may rewrite: everything before `## Operating rules`. */
export function editableBlock(a: Agent): string {
  return a.sections.slice(0, -1).map((s) => s.text).join("");
}

/** The agent text with its editable sections replaced. Operating rules stay byte-identical. */
export function withEditable(a: Agent, editable: string): string {
  const tail = a.sections.at(-1)?.text ?? "";
  return a.head + editable.trimEnd() + "\n\n" + tail;
}

const stripFrontmatter = (raw: string): string => {
  const fm = parseFrontmatter(raw);
  return "error" in fm ? raw : fm.body;
};

/**
 * The system prompt a model receives: the agent body (frontmatter removed) followed by each
 * autoloaded skill body. [INFERENCE] OMP's exact skill injection format is not documented in
 * this repo, so skills are appended in declaration order separated by a rule.
 */
export function systemPrompt(repo: string, agentText: string, skills: string[]): string {
  const parts = [stripFrontmatter(agentText).trim()];
  for (const skill of skills) {
    const path = join(repo, "plugins/interstage/skills", skill, "SKILL.md");
    parts.push(stripFrontmatter(readFileSync(path, "utf8")).trim());
  }
  return parts.join("\n\n---\n\n") + "\n";
}

/** Headings the `## Output` section names in backticks, e.g. `## Result`. */
export function requiredHeadings(a: Agent): string[] {
  const out = a.sections.find((s) => s.name === "Output")?.text ?? "";
  const found = [...out.matchAll(/`(## [^`]+)`/g)].map((m) => m[1] as string);
  return found.length ? [...new Set(found)] : ["## Result", "## Evidence", "## Open questions"];
}

/** Reasons a candidate rewrite is not an acceptable version of `original`. Empty means acceptable. */
export function checkInvariants(original: Agent, candidateText: string): string[] {
  const problems: string[] = [];
  let cand: Agent;
  try {
    cand = parseAgent(original.path, candidateText);
  } catch (error) {
    return [error instanceof Error ? error.message : String(error)];
  }
  if (cand.head !== original.head) problems.push("frontmatter, title or preamble changed; only the sections may be rewritten");
  const names = (a: Agent) => a.sections.map((s) => s.name).join(" | ");
  if (names(cand) !== names(original)) problems.push(`section list or order changed: expected ${names(original)}`);
  if (cand.sections.at(-1)?.text !== original.sections.at(-1)?.text) problems.push("`## Operating rules` must stay byte-identical");
  const out = cand.sections.find((s) => s.name === "Output")?.text ?? "";
  for (const h of requiredHeadings(original)) {
    if (!out.includes(`\`${h}\``)) problems.push(`\`## Output\` must still name \`${h}\``);
  }
  for (const f of lintMarkdown(original.path, candidateText)) problems.push(`[${f.rule}] ${f.message}`);
  return problems;
}
