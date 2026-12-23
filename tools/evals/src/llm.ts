import { isDict, type Dict } from "../../validate/src/types";
import type { Model } from "./models";
import { worthWaiting } from "./transient";

export interface Completion {
  text: string;
  inTok: number;
  outTok: number;
}

const num = (v: unknown): number => (typeof v === "number" ? v : 0);
const dict = (v: unknown): Dict => (isDict(v) ? v : {});

/** Longest total time one direct call may spend waiting out transient errors. Set from --max-wait-hours. */
let retryBudgetMs = 15 * 60_000;
export const setRetryBudget = (ms: number): void => {
  retryBudgetMs = ms;
};

const MAX_DELAY_MS = 30 * 60_000;

/** Seconds from a `retry-after` header, when present and sane. */
function retryAfterMs(res: Response): number | undefined {
  const s = Number(res.headers.get("retry-after"));
  return Number.isFinite(s) && s > 0 ? Math.min(s * 1000, MAX_DELAY_MS) : undefined;
}

async function post(url: string, headers: Record<string, string>, body: unknown): Promise<Dict> {
  const started = Date.now();
  // Assigned on both paths that reach the throw below (a non-ok response, or a thrown fetch), so it needs no
  // placeholder value.
  let lastError: string;
  for (let attempt = 0; ; attempt++) {
    let delay = Math.min(5000 * 2 ** attempt, MAX_DELAY_MS);
    let transient = true;
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json", ...headers },
        body: JSON.stringify(body),
        // Non-streaming: a long reply from a large model can take minutes before the first byte.
        signal: AbortSignal.timeout(600_000),
      });
      if (res.ok) {
        const json: unknown = await res.json();
        if (!isDict(json)) throw new Error(`${url}: response is not a JSON object`);
        return json;
      }
      lastError = `${res.status} ${(await res.text()).slice(0, 300)}`;
      transient = worthWaiting(lastError, retryBudgetMs);
      delay = retryAfterMs(res) ?? delay;
    } catch (error) {
      if (error instanceof Error && error.message.endsWith("response is not a JSON object")) throw error;
      lastError = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
    }
    if (!transient || Date.now() - started + delay > retryBudgetMs) throw new Error(`${url}: ${lastError}`);
    if (delay >= 30_000) console.log(`  waiting ${Math.round(delay / 60_000)} min for a transient API error (${lastError.slice(0, 100)})`);
    await Bun.sleep(delay);
  }
}

/** One direct chat completion, used for fixture generation, prompt revision and model probes. */
export async function complete(m: Model, system: string, user: string, maxTokens = m.maxTokens): Promise<Completion> {
  if (m.provider === "anthropic") {
    const json = await post(
      "https://api.anthropic.com/v1/messages",
      { "x-api-key": process.env.ANTHROPIC_API_KEY ?? "", "anthropic-version": "2023-06-01" },
      { model: m.name, max_tokens: maxTokens, system, messages: [{ role: "user", content: user }] },
    );
    const blocks = Array.isArray(json.content) ? json.content : [];
    const text = blocks.map((b) => (dict(b).type === "text" ? String(dict(b).text ?? "") : "")).join("");
    const usage = dict(json.usage);
    return { text, inTok: num(usage.input_tokens), outTok: num(usage.output_tokens) };
  }
  const json = await post(
    "https://api.fireworks.ai/inference/v1/chat/completions",
    { authorization: `Bearer ${process.env.FIREWORKS_API_KEY ?? ""}` },
    { model: m.name, max_tokens: maxTokens, messages: [{ role: "system", content: system }, { role: "user", content: user }] },
  );
  const content = dict(dict(Array.isArray(json.choices) ? json.choices[0] : undefined).message).content;
  const usage = dict(json.usage);
  return { text: typeof content === "string" ? content : "", inTok: num(usage.prompt_tokens), outTok: num(usage.completion_tokens) };
}

/** Pull the first JSON object out of a reply that may wrap it in a code fence. */
export function extractJson(text: string): unknown {
  const fenced = /```(?:json)?\s*\n([\s\S]*?)\n```/.exec(text);
  const candidate = fenced?.[1] ?? text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1);
  return JSON.parse(candidate);
}
