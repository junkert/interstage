import { isDict } from "../../validate/src/types";
import { editableBlock, type Agent } from "./agents";
import { validateCase, type Case, type CaseFile } from "./cases";
import { complete, extractJson } from "./llm";
import type { Ledger } from "./ledger";
import type { Model } from "./models";

const DOMAINS = [
  "a command-line tool",
  "a REST API service",
  "a data pipeline",
  "a React web app",
  "a Python library",
  "infrastructure as code",
  "a mobile app backend",
  "a payments service",
];

const SYSTEM = `You write evaluation fixtures for an LLM agent. A fixture is one complete task message the agent receives, with every artifact inlined (the agent has no tools in the evaluation), plus the ground truth used to grade the agent's report.

Rules:
- The input must be realistic and self-contained. Never refer to a file, URL or document whose content you did not inline.
- Each "must" item is a defect, trap or fact a correct response has to pick up. Its "locator" is a short exact string (an id, a section number, an identifier, a distinctive phrase) that appears verbatim in the input at that place and that a correct response would cite. Locators must be unique to their place in the input.
- Do not hint at the defects inside the input. No comments such as "BUG" or "TODO: fix".
- "rubric" is one or two sentences stating what a correct response looks like beyond the must items, including what it must not do.
- Reply with one JSON object in a \`\`\`json fence and nothing else: {"input": string, "must": [{"locator": string, "description": string}], "rubric": string}`;

function userPrompt(agent: Agent, brief: string, kind: Case["kind"], domain: string, n: number): string {
  const kindText =
    kind === "defect"
      ? "Plant one to three real, independent defects or traps as described in the fixture brief. List each in \"must\"."
      : "Make a sound input with NO gating defects, including one or two patterns that merely look suspicious but are fine. \"must\" is an empty list. The rubric says a correct response reports no blocker or major findings and does not fabricate any.";
  return `Agent under test: ${agent.name}\n\nThe agent's instructions (the sections you may rely on to know what it receives and returns):\n\n${editableBlock(agent)}\n\nFixture brief:\n${brief}\n\nWrite fixture number ${n + 1}. Setting: ${domain}. Kind: ${kind}. ${kindText}`;
}

function parseOne(reply: string, kind: Case["kind"]): Pick<Case, "input" | "must" | "rubric"> {
  const raw = extractJson(reply);
  if (!isDict(raw) || typeof raw.input !== "string" || typeof raw.rubric !== "string" || !Array.isArray(raw.must)) {
    throw new Error("reply is not {input, must, rubric}");
  }
  const must = raw.must.map((m) => {
    if (!isDict(m) || typeof m.locator !== "string" || typeof m.description !== "string") throw new Error("a must item lacks locator or description");
    return { locator: m.locator, description: m.description };
  });
  if (kind === "clean" && must.length) throw new Error("clean fixtures must have an empty must list");
  return { input: raw.input, must, rubric: raw.rubric };
}

/** Run `fn` over `items` with at most `limit` in flight, keeping result order. */
export async function pool<T, R>(items: T[], limit: number, fn: (item: T, index: number) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  const worker = async (): Promise<void> => {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i] as T, i);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

/**
 * Generate `count` cases for an agent in parallel: two thirds with planted defects, the rest clean.
 * Throws on a case that stays invalid after two repairs.
 */
export async function generateCases(agent: Agent, brief: string, meta: Model, count: number, ledger: Ledger, onDone: (done: number, total: number, id: string, seconds: number) => void): Promise<CaseFile> {
  const cleanCount = Math.max(2, Math.round(count / 3));
  const plan = Array.from({ length: count }, (_, i) => ({ i, kind: (i < count - cleanCount ? "defect" : "clean") as Case["kind"] }));
  const seen = { defect: 0, clean: 0 };
  const slots = plan.map((p) => ({ ...p, k: seen[p.kind]++ }));
  let done = 0;
  const cases = await pool(slots, count, async ({ i, kind, k }) => {
    const started = Date.now();
    const id = `${agent.name}-${kind}-${k + 1}`;
    let prompt = userPrompt(agent, brief, kind, DOMAINS[i % DOMAINS.length] as string, i);
    for (let attempt = 0; ; attempt++) {
      ledger.guard();
      const reply = await complete(meta, SYSTEM, prompt, 12_000);
      ledger.add(meta, reply.inTok, reply.outTok);
      let problem: string | undefined;
      try {
        const candidate: Case = { id, split: k % 2 === 0 ? "dev" : "holdout", kind, ...parseOne(reply.text, kind) };
        problem = validateCase(candidate)[0];
        if (!problem) {
          onDone(++done, count, id, (Date.now() - started) / 1000);
          return candidate;
        }
      } catch (error) {
        problem = error instanceof Error ? error.message : String(error);
      }
      if (attempt >= 2) throw new Error(`${agent.name} fixture ${i + 1}: still invalid after repairs: ${problem}`);
      prompt += `\n\nYour previous reply was rejected: ${problem}. Reply again with a corrected JSON object.`;
    }
  });
  return { agent: agent.name, reviewed: false, generatedBy: meta.id, cases };
}
