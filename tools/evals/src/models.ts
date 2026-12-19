import { readFileSync } from "node:fs";

export type Provider = "anthropic" | "fireworks";

export interface Model {
  id: string;
  provider: Provider;
  name: string;
  omp?: string;
  inputPerMTok: number | null;
  outputPerMTok: number | null;
  maxTokens: number;
  config?: Record<string, unknown>;
}

export interface ModelsFile {
  grader: string;
  meta: string;
  tolerance: number;
  baseline: Record<string, string>;
  models: Model[];
}

export function loadModels(path: string): ModelsFile {
  const raw = Bun.YAML.parse(readFileSync(path, "utf8")) as Partial<ModelsFile> | null;
  if (!raw || !Array.isArray(raw.models) || raw.models.length === 0) throw new Error(`${path}: models list is empty`);
  const ids = new Set<string>();
  for (const m of raw.models) {
    if (!m.id || ids.has(m.id)) throw new Error(`${path}: missing or duplicate model id "${m.id}"`);
    ids.add(m.id);
    if (m.provider !== "anthropic" && m.provider !== "fireworks") throw new Error(`${path}: model ${m.id}: provider must be anthropic or fireworks`);
    if (!m.name) throw new Error(`${path}: model ${m.id}: name is required`);
    if (!(m.maxTokens > 0)) throw new Error(`${path}: model ${m.id}: maxTokens must be positive`);
  }
  const need = (key: "grader" | "meta"): string => {
    const id = raw[key];
    if (!id || !ids.has(id)) throw new Error(`${path}: ${key} must name a model id`);
    return id;
  };
  const baseline = raw.baseline ?? {};
  for (const [role, id] of Object.entries(baseline)) {
    if (!ids.has(id)) throw new Error(`${path}: baseline.${role} names unknown model "${id}"`);
  }
  return { grader: need("grader"), meta: need("meta"), tolerance: raw.tolerance ?? 0.05, baseline, models: raw.models };
}

export function byId(file: ModelsFile, id: string): Model {
  const m = file.models.find((x) => x.id === id);
  if (!m) throw new Error(`unknown model "${id}"; known: ${file.models.map((x) => x.id).join(", ")}`);
  return m;
}

/** The promptfoo provider id for a model. */
export function promptfooId(m: Model): string {
  return m.provider === "anthropic" ? `anthropic:messages:${m.name}` : `fireworks:${m.name}`;
}

/** Throw when a key variable or a price needed for a real run is missing. */
export function preflight(models: Model[], opts: { needPrices: boolean }): void {
  const problems: string[] = [];
  for (const p of new Set(models.map((m) => m.provider))) {
    const v = p === "anthropic" ? "ANTHROPIC_API_KEY" : "FIREWORKS_API_KEY";
    if (!process.env[v]) problems.push(`${v} is not set (run through \`zsh -ic '...'\` if it is exported in ~/.zshrc)`);
  }
  if (opts.needPrices) {
    const missing = models.filter((m) => m.inputPerMTok === null || m.outputPerMTok === null).map((m) => m.id);
    if (missing.length) problems.push(`no price in evals/models.yaml for: ${missing.join(", ")}`);
  }
  if (problems.length) throw new Error(problems.map((p) => `- ${p}`).join("\n"));
}

/** USD for a call. A null price counts as 0; `preflight` guards real runs. */
export function costUsd(m: Model, inTok: number, outTok: number): number {
  return ((m.inputPerMTok ?? 0) * inTok + (m.outputPerMTok ?? 0) * outTok) / 1e6;
}
