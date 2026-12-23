// One-off generator for the book's data appendices. Reads the snapshot, writes markdown fragments to /tmp/book-parts.
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";

const snap = process.argv[2] ?? "docs/evals-data/2026-12-18";
const out = "/tmp/book-parts";
mkdirSync(out, { recursive: true });

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
    else cell += c;
  }
  return rows.filter((r) => r.length > 1);
}
const table = (header: string[], rows: Array<Array<string | number>>): string => [`| ${header.join(" | ")} |`, `|${header.map(() => "---").join("|")}|`, ...rows.map((r) => `| ${r.join(" | ")} |`)].join("\n");
const f2 = (n: number) => n.toFixed(2);

// ---- rows.csv -> per-case table
const [hdr, ...data] = parseCsv(readFileSync(join(snap, "rows.csv"), "utf8"));
const ix = (n: string) => hdr!.indexOf(n);
interface R { agent: string; source: string; model: string; case: string; kind: string; quality: number; err: boolean; hasRubric: boolean }
const rows: R[] = data.map((r) => ({ agent: r[ix("agent")]!, source: r[ix("source")]!, model: r[ix("model")]!, case: r[ix("case")]!, kind: r[ix("kind")]!, quality: Number(r[ix("quality")]), err: (r[ix("error")] ?? "") !== "", hasRubric: (r[ix("rubric")] ?? "") !== "" }));
const graded = (r: R) => r.hasRubric;
const agents = [...new Set(rows.map((r) => r.agent))].sort();
let perCase = "";
for (const a of agents) {
  const rs = rows.filter((r) => r.agent === a && graded(r));
  const models = [...new Set(rs.map((r) => r.model))];
  const cases = [...new Set(rs.map((r) => r.case))].sort();
  const body = cases.map((c) => {
    const cells = models.map((m) => {
      const x = rs.filter((r) => r.case === c && r.model === m);
      if (!x.length) return "-";
      const mean = x.reduce((s, r) => s + r.quality, 0) / x.length;
      return `${f2(mean)} (${x.length}${x.some((r) => r.err) ? "e" : ""})`;
    });
    const all = rs.filter((r) => r.case === c);
    return [c, f2(all.reduce((s, r) => s + r.quality, 0) / all.length), ...cells];
  });
  const pc = `${table(["case", "mean of all", ...models], body)}\n`;
  writeFileSync(join(out, `pc-${a}.md`), pc);
  perCase += `\n#### ${a}\n\n${pc}`;
}
writeFileSync(join(out, "percase.md"), perCase);

/** One model's row in a `latest/<agent>.json` profile, as the snapshot writes it. */
interface ProfileRow {
  model: string;
  n: number;
  quality: number;
  format: number;
  recall?: number | null;
  rubric?: number | null;
  errorRate: number;
  p50LatencyMs: number;
  costPerCall: number;
  meanOutTok: number;
}

/** One case in `config/cases/<agent>.json`. */
interface FixtureCase {
  id: string;
  kind: string;
  split: string;
  must: { locator: string }[];
  input: string;
}

/** One line of `responses.jsonl.gz`. */
interface AnswerRecord {
  run: string;
  agent: string;
  stage: string;
  model: string;
  failureReason?: number | null;
  error?: string | null;
  output: string;
}

// ---- screen vs full per agent from latest/*.json
let sf = "";
for (const f of readdirSync(join(snap, "state/latest")).sort()) {
  const r = JSON.parse(readFileSync(join(snap, "state/latest", f), "utf8"));
  const line = (s: ProfileRow) => [s.model, s.n, f2(s.quality), f2(s.format), s.recall == null ? "-" : f2(s.recall), s.rubric == null ? "-" : f2(s.rubric), `${Math.round(s.errorRate * 100)}%`, (s.p50LatencyMs / 1000).toFixed(1), `$${s.costPerCall.toFixed(4)}`, Math.round(s.meanOutTok)];
  const h = ["model", "calls", "quality", "format", "recall", "rubric", "errors", "p50 s", "$/call", "mean out tok"];
  const frag = `- Choice reason: ${r.choice.reason}\n- Eligible: ${r.choice.eligible.join(", ")}\n\nScreen stage (6 cases, 1 repeat, no grader):\n\n${table(h, r.screen.map(line))}\n\nFull stage (6 cases, 2 repeats, opus rubric):\n\n${table(h, r.full.map(line))}\n`;
  writeFileSync(join(out, `sf-${r.agent}.md`), frag);
  sf += `\n#### ${r.agent} (role @${r.role}, baseline ${r.baseline}, chosen ${r.choice.model})\n\n${frag}`;
}
writeFileSync(join(out, "screenfull.md"), sf);

// ---- fixture catalog
let fx = "";
for (const a of agents) {
  const c = JSON.parse(readFileSync(join(snap, "config/cases", `${a}.json`), "utf8"));
  const fxa = `${table(["case", "kind", "split", "must items", "input chars", "first locator"], c.cases.map((k: FixtureCase) => [k.id, k.kind, k.split, k.must.length, k.input.length, k.must[0] ? "`" + k.must[0].locator.replaceAll("|", "\\|").slice(0, 70) + "`" : "-"]))}\n`;
  writeFileSync(join(out, `fx-${a}.md`), fxa);
  fx += `\n#### ${a}\n\n${fxa}`;
}
writeFileSync(join(out, "fixtures.md"), fx);

// ---- run log from responses
const recs = gunzipSync(readFileSync(join(snap, "responses.jsonl.gz"))).toString().trim().split("\n").map((l) => JSON.parse(l));
const key = (r: AnswerRecord) => `${r.run}|${r.agent}|${r.stage.split("/")[0]}`;
const groups = new Map<string, AnswerRecord[]>();
for (const r of recs) groups.set(key(r), [...(groups.get(key(r)) ?? []), r]);
const local = (utcDir: string) => {
  const m = /(\d{4})-(\d{2})-(\d{2})T(\d{2})-(\d{2})-(\d{2})/.exec(utcDir);
  if (!m) return utcDir;
  const d = new Date(Date.UTC(+m[1]!, +m[2]! - 1, +m[3]!, +m[4]!, +m[5]!, +m[6]!));
  return d.toLocaleString("en-CA", { timeZone: "America/Denver", hour12: false }).replace(",", "");
};
const log = [...groups.entries()].sort().map(([k, v]) => {
  const [run, agent, stage] = k.split("|") as [string, string, string];
  const dir = run.split("/")[1] ?? run;
  const models = [...new Set(v.map((r) => r.model))].join(", ");
  const errs = v.filter((r) => r.failureReason === 2 || (r.error && r.failureReason == null)).length;
  const empty = v.filter((r) => r.output === "").length;
  return [run.startsWith("optimize") ? `optimize (${dir})` : local(dir), agent, stage, v.length, models, errs, empty];
});
writeFileSync(join(out, "runlog.md"), table(["started (local, MST)", "agent", "stage", "answers", "models", "provider errors", "empty outputs"], log));

console.log("parts written:", readdirSync(out).join(", "), "| answers:", recs.length);
