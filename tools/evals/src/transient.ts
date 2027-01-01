import type { Row } from "./select";

/**
 * Errors that go away without anyone changing anything: throttling, overload, network blips, and spent credit
 * or usage that a top-up or a window reset fixes. Bad keys (401), missing models (404) and truncation
 * ("No output") are deliberately absent: retrying them gives the same answer.
 */
export const TRANSIENT = /\b(408|429|500|502|503|504|529)\b|rate.?limit|overloaded|too many requests|usage limit|quota|credit balance|capacity|timed? ?out|ETIMEDOUT|ECONNRESET|ECONNREFUSED|socket hang up|fetch failed|temporarily unavailable/i;

/** Errors that say nothing about the model: a bad key, no permission, or a spent limit or balance. A stage made only of these is not a result. */
export const ACCOUNT_FAILURE = /\b(401|403)\b|authentication|invalid.{0,10}api.?key|permission|usage limits?|credit balance|quota|billing/i;

const RESET_AT = /regain access on (\d{4}-\d{2}-\d{2})(?: at (\d{2}:\d{2}) UTC)?/i;

/**
 * Whether waiting can help: a transient error, unless the provider names a reset time beyond `budgetMs` from now.
 * A monthly spend limit that lifts in weeks will not clear within any sensible wait; only a person can lift it.
 */
export function worthWaiting(text: string, budgetMs: number, now = Date.now()): boolean {
  if (!TRANSIENT.test(text)) return false;
  const m = RESET_AT.exec(text);
  return !m || Date.parse(`${m[1]}T${m[2] ?? "00:00"}:00Z`) - now <= budgetMs;
}

/** A row that failed for a transient reason, either in the generation call or in the grader's call. */
export function isTransient(r: Row, budgetMs = Infinity, now = Date.now()): boolean {
  if (r.error) return worthWaiting(r.error, budgetMs, now);
  // A failing grader surfaces as a rubric failure whose reason is the provider's error text.
  return r.failures.some((f) => /^rubric: (API|Error)/i.test(f) && worthWaiting(f, budgetMs, now));
}

const SCHEDULE_S = [60, 120, 300, 600, 900, 1800];

/** Wait before retry round `round` (0-based): 1, 2, 5, 10, 15 minutes, then 30 minutes each. */
export const backoffMs = (round: number): number => (SCHEDULE_S[Math.min(round, SCHEDULE_S.length - 1)] as number) * 1000;
