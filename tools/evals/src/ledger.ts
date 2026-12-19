import { costUsd, type Model } from "./models";
import type { Row } from "./select";

export class BudgetExceeded extends Error {}

/** Tracks actual token usage (and dollars when the models are priced) and stops the run when a cap is crossed. */
export class Ledger {
  total = 0;
  inTok = 0;
  outTok = 0;
  /** True once any call used a model without a price; dollar figures are then incomplete. */
  unpriced = false;

  constructor(
    readonly maxUsd: number | undefined,
    readonly maxTokens: number | undefined,
  ) {}

  add(model: Model, inTok: number, outTok: number): void {
    this.total += costUsd(model, inTok, outTok);
    this.inTok += inTok;
    this.outTok += outTok;
    if (model.inputPerMTok === null || model.outputPerMTok === null) this.unpriced = true;
  }

  /** Account for graded rows: generation tokens at each row's model price, grader tokens at the grader's. */
  addRows(rows: Row[], models: Model[], grader: Model): void {
    for (const r of rows) {
      const m = models.find((x) => x.id === r.model);
      if (m) this.add(m, r.inTok, r.outTok);
      this.add(grader, r.graderInTok, r.graderOutTok);
    }
  }

  /** e.g. "1.20M tokens" when unpriced, "1.20M tokens, $3.40" when every model had a price. */
  summary(): string {
    const tokens = `${((this.inTok + this.outTok) / 1e6).toFixed(2)}M tokens`;
    return this.unpriced ? tokens : `${tokens}, $${this.total.toFixed(2)}`;
  }

  /** Throw before the next paid step when a cap is already spent. */
  guard(): void {
    if (this.maxUsd !== undefined && this.total >= this.maxUsd) {
      throw new BudgetExceeded(`spend $${this.total.toFixed(2)} reached the --max-cost cap of $${this.maxUsd.toFixed(2)}`);
    }
    if (this.maxTokens !== undefined && this.inTok + this.outTok >= this.maxTokens) {
      throw new BudgetExceeded(`${this.summary()} reached the --max-tokens cap of ${(this.maxTokens / 1e6).toFixed(2)}M`);
    }
  }
}
