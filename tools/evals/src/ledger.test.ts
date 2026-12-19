import { describe, expect, test } from "bun:test";
import { BudgetExceeded, Ledger } from "./ledger";
import type { Model } from "./models";

const priced: Model = { id: "p", provider: "anthropic", name: "p", inputPerMTok: 2, outputPerMTok: 10, maxTokens: 100 };
const unpriced: Model = { ...priced, id: "u", inputPerMTok: null, outputPerMTok: null };

describe("Ledger", () => {
  test("a token cap stops the run even when no model has a price", () => {
    const ledger = new Ledger(undefined, 1000);
    ledger.add(unpriced, 600, 300);
    expect(() => ledger.guard()).not.toThrow();
    ledger.add(unpriced, 50, 50);
    expect(() => ledger.guard()).toThrow(BudgetExceeded);
  });

  test("a dollar cap stops the run once priced spend reaches it", () => {
    const ledger = new Ledger(1, undefined);
    ledger.add(priced, 0, 100_000); // 100k output tokens at 10 USD per million
    expect(() => ledger.guard()).toThrow(/--max-cost/);
  });

  test("the summary shows dollars only while every call was priced", () => {
    const ledger = new Ledger(undefined, undefined);
    ledger.add(priced, 1_000_000, 0);
    expect(ledger.summary()).toBe("1.00M tokens, $2.00");
    ledger.add(unpriced, 500_000, 0);
    expect(ledger.summary()).toBe("1.50M tokens");
  });
});
