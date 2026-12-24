import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { isDict, type Dict } from "../../validate/src/types";
import { HARNESS_NOTE, type Case } from "./cases";
import { promptfooId, type Model } from "./models";
import type { Row } from "./select";

/** Pinned so a sweep is reproducible. Run through bunx, so nothing is added to the workspace. */
export const PROMPTFOO_VERSION = "0.127.0";

export interface RunSpec {
  /** Directory for this run's config, prompt and results. */
  dir: string;
  systemPrompt: string;
  cases: Case[];
  models: Model[];
  /** Headings the response must contain. */
  headings: string[];
  repeat: number;
  /** Add the llm-rubric assertion (costs one grader call per response). */
  rubric: boolean;
  grader: Model;
  concurrency?: number;
}

// The prompt is a function so the agent text, which contains `{{`, is never run through templating.
const PROMPT_FN = `const fs = require("fs");
const path = require("path");
const system = fs.readFileSync(path.join(__dirname, "system.txt"), "utf8");
module.exports = function ({ vars }) {
  return [{ role: "system", content: system }, { role: "user", content: vars.input }];
};
`;

export function rubricText(c: Case): string {
  const required = c.must.length
    ? `The response must identify each of these, citing the location or evidence:\n${c.must.map((m) => `- ${m.locator}: ${m.description}`).join("\n")}\n`
    : "";
  return (
    `You are grading one agent response to a task whose full input is not repeated here.\n${required}` +
    `Further requirement: ${c.rubric}\n` +
    "Fail the response if it omits a required item, fabricates evidence that is not in the task input, or raises gating findings the requirement says do not exist."
  );
}

function buildConfig(spec: RunSpec): object {
  const headings = JSON.stringify(spec.headings);
  return {
    description: "interstage eval",
    prompts: [`file://${join(spec.dir, "prompt.cjs")}`],
    providers: spec.models.map((m) => ({
      id: promptfooId(m),
      label: m.id,
      config: { max_tokens: m.maxTokens, ...m.config },
    })),
    defaultTest: { options: { provider: promptfooId(spec.grader) } },
    tests: spec.cases.map((c) => ({
      description: c.id,
      vars: { input: HARNESS_NOTE + c.input },
      assert: [
        { type: "javascript", metric: "format", value: `${headings}.every((h) => String(output).includes(h))` },
        ...c.must.map((m) => ({ type: "icontains", metric: "recall", value: m.locator })),
        ...(spec.rubric ? [{ type: "llm-rubric", metric: "rubric", value: rubricText(c) }] : []),
      ],
    })),
  };
}

interface PfComponent {
  pass: boolean;
  score: number;
  reason: string;
  metric: string | undefined;
  tokensIn: number;
  tokensOut: number;
}

interface PfResult {
  label: string;
  caseId: string;
  latencyMs: number;
  inTok: number;
  outTok: number;
  error: string | undefined;
  /** The provider stopped at its output limit (`finishReason: "length"`) instead of finishing its answer. */
  truncated: boolean;
  graded: boolean;
  comps: PfComponent[];
}

const asNum = (v: unknown): number => (typeof v === "number" ? v : 0);
const asDict = (v: unknown): Dict => (isDict(v) ? v : {});

function readComponent(v: unknown): PfComponent {
  const c = asDict(v);
  const tokens = asDict(c.tokensUsed);
  return {
    pass: c.pass === true,
    score: asNum(c.score),
    reason: typeof c.reason === "string" ? c.reason : "",
    metric: typeof asDict(c.assertion).metric === "string" ? (asDict(c.assertion).metric as string) : undefined,
    tokensIn: asNum(tokens.prompt),
    tokensOut: asNum(tokens.completion),
  };
}

/** Read promptfoo's results.json, checking only the fields the harness consumes. */
export function readResults(json: unknown): PfResult[] {
  const results = asDict(asDict(json).results).results;
  if (!Array.isArray(results)) throw new Error("results.json has no results.results array");
  return results.map((raw): PfResult => {
    const r = asDict(raw);
    const label = asDict(r.provider).label;
    const caseId = asDict(r.testCase).description;
    if (typeof label !== "string" || typeof caseId !== "string") throw new Error("result is missing provider.label or testCase.description");
    const grading = asDict(r.gradingResult);
    const response = asDict(r.response);
    const usage = asDict(response.tokenUsage);
    const truncated = response.finishReason === "length";
    const failed = r.failureReason === 2 || typeof response.error === "string";
    return {
      label,
      caseId,
      latencyMs: asNum(r.latencyMs),
      inTok: asNum(usage.prompt),
      outTok: asNum(usage.completion),
      // promptfoo fills `error` with the assertion message on a plain assertion failure (failureReason 1),
      // so only failureReason 2 (ERROR) or a response-level error means the provider call itself failed.
      // A truncated answer comes back as that provider error named "No output", which reads as provider
      // flakiness and hides the fix; name the cap instead. It still counts as an error, because a model that
      // returns nothing must not clear the 10% gate and then win on quality.
      error: failed
        ? truncated
          ? `truncated: stopped at the ${asNum(usage.completion)}-token output limit with no answer (finishReason length) — raise maxTokens in evals/models.yaml`
          : String(r.error ?? response.error).slice(0, 300)
        : undefined,
      truncated,
      graded: Array.isArray(grading.componentResults),
      comps: Array.isArray(grading.componentResults) ? grading.componentResults.map(readComponent) : [],
    };
  });
}

export function toRows(results: PfResult[], cases: Case[], rubric: boolean): Row[] {
  const byId = new Map(cases.map((c) => [c.id, c]));
  return results.map((r) => {
    const c = byId.get(r.caseId);
    if (!c) throw new Error(`result for unknown case ${r.caseId}`);
    const metric = (name: string) => r.comps.filter((x) => x.metric === name);
    const mean = (xs: PfComponent[]) => xs.reduce((a, x) => a + x.score, 0) / xs.length;
    // A provider error or an ungraded result scores 0 on every component that applies.
    const ok = !r.error && r.graded;
    const grader = metric("rubric")[0];
    return {
      model: r.label,
      caseId: c.id,
      format: ok ? mean(metric("format")) : 0,
      recall: c.must.length ? (ok ? mean(metric("recall")) : 0) : undefined,
      rubric: rubric ? (ok ? (grader?.score ?? 0) : 0) : undefined,
      latencyMs: r.latencyMs,
      inTok: r.inTok,
      outTok: r.outTok,
      graderInTok: grader?.tokensIn ?? 0,
      graderOutTok: grader?.tokensOut ?? 0,
      error: r.error,
      truncated: r.truncated,
      failures: r.comps.filter((x) => !x.pass).map((x) => `${x.metric ?? "assert"}: ${x.reason.slice(0, 300)}`),
    };
  });
}

/** Run one promptfoo eval and return graded rows. The response cache is always off: latency is a selection criterion and a cache hit would fake it. */
export async function runEval(spec: RunSpec): Promise<Row[]> {
  mkdirSync(spec.dir, { recursive: true });
  writeFileSync(join(spec.dir, "system.txt"), spec.systemPrompt);
  writeFileSync(join(spec.dir, "prompt.cjs"), PROMPT_FN);
  writeFileSync(join(spec.dir, "config.json"), JSON.stringify(buildConfig(spec), null, 2));
  const out = join(spec.dir, "results.json");
  const args = [
    `promptfoo@${PROMPTFOO_VERSION}`, "eval", "-c", join(spec.dir, "config.json"), "-o", out,
    "--repeat", String(spec.repeat), "-j", String(spec.concurrency ?? 4), "--no-progress-bar", "--no-table",
    "--no-cache",
  ];
  const proc = Bun.spawn(["bunx", ...args], {
    stdout: "pipe",
    stderr: "pipe",
    // Fixtures contain `${{ secrets.X }}`, JSX `{{ }}` and the like. Nunjucks would fail on them in vars, assertion values and the grader prompt.
    env: { ...process.env, PROMPTFOO_DISABLE_TELEMETRY: "1", PROMPTFOO_DISABLE_UPDATE: "1", PROMPTFOO_DISABLE_TEMPLATING: "true" },
  });
  const [stdout, stderr, code] = await Promise.all([new Response(proc.stdout).text(), new Response(proc.stderr).text(), proc.exited]);
  writeFileSync(join(spec.dir, "promptfoo.log"), stdout + stderr);
  // promptfoo exits 100 when assertions fail; that is a result, not an error.
  if (code !== 0 && code !== 100) throw new Error(`promptfoo exited ${code}; see ${join(spec.dir, "promptfoo.log")}`);
  return toRows(readResults(JSON.parse(readFileSync(out, "utf8"))), spec.cases, spec.rubric);
}
