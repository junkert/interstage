import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { checkInvariants, editableBlock, parseAgent, requiredHeadings, systemPrompt, withEditable } from "./agents";

const repo = resolve(import.meta.dir, "../../..");
const pogoPath = join(repo, "plugins/interstage/agents/pogo.md");
const raw = readFileSync(pogoPath, "utf8");
const pogo = parseAgent(pogoPath, raw);

describe("parseAgent", () => {
  test("reads role, skills and the exact section list of a real agent", () => {
    expect(pogo.role).toBe("reviewer");
    expect(pogo.skills).toEqual(["is-adversarial-review"]);
    expect(pogo.sections.map((s) => s.name)).toEqual(["Role", "Inputs", "Method", "Output", "Definition of done", "Operating rules"]);
  });

  test("splitting is lossless: replacing the editable block with itself reproduces the file", () => {
    expect(withEditable(pogo, editableBlock(pogo))).toBe(raw);
  });

  test("a `## ` line inside a code fence is not a section", () => {
    const text = "---\nname: x\nmodel: \"@coder, @default\"\n---\n\n# X\n\n## Role\n\n```\n## Not a section\n```\n\n## Operating rules\n\nrules\n";
    expect(parseAgent("x.md", text).sections.map((s) => s.name)).toEqual(["Role", "Operating rules"]);
  });

  test("rejects a file whose last section is not Operating rules", () => {
    expect(() => parseAgent("x.md", "---\nname: x\n---\n\n# X\n\n## Role\n\nr\n")).toThrow(/Operating rules/);
  });
});

describe("requiredHeadings", () => {
  test("collects the backticked headings the Output section names", () => {
    expect(requiredHeadings(pogo)).toEqual(["## Result", "## Evidence", "## Open questions"]);
  });
});

describe("checkInvariants", () => {
  const edit = (from: string, to: string) => raw.replace(from, to);

  test("the unmodified file is acceptable", () => {
    expect(checkInvariants(pogo, raw)).toEqual([]);
  });

  test("a rewrite of Method alone is acceptable", () => {
    expect(checkInvariants(pogo, edit("1. Extract the claims and assumptions", "1. First, extract the claims and assumptions"))).toEqual([]);
  });

  test("weakening an operating rule is rejected", () => {
    const problems = checkInvariants(pogo, edit("There is no findings quota;", "Findings are welcome;"));
    expect(problems.join("\n")).toMatch(/Operating rules.*byte-identical/);
  });

  test("renaming or dropping a section is rejected", () => {
    expect(checkInvariants(pogo, edit("## Definition of done", "## Done")).join("\n")).toMatch(/section list or order/);
  });

  test("dropping a required output heading is rejected", () => {
    expect(checkInvariants(pogo, edit("`## Evidence`", "the evidence list")).join("\n")).toMatch(/must still name `## Evidence`/);
  });

  test("content the repository lint forbids is rejected", () => {
    expect(checkInvariants(pogo, edit("neutral and technical", "neutral and technical, scoring 90/100")).join("\n")).toMatch(/lint-score/);
  });

  test("editing the frontmatter is rejected", () => {
    expect(checkInvariants(pogo, edit('model: "@reviewer, @default"', 'model: "@scout, @default"')).join("\n")).toMatch(/frontmatter/);
  });
});

describe("systemPrompt", () => {
  test("drops frontmatter and appends the autoloaded skill bodies in order", () => {
    const sys = systemPrompt(repo, raw, pogo.skills);
    expect(sys.startsWith("# Pogo")).toBe(true);
    expect(sys).not.toContain("autoload-skills:");
    expect(sys).toContain("# Adversarial review");
    expect(sys.indexOf("## Operating rules")).toBeLessThan(sys.indexOf("# Adversarial review"));
  });
});
