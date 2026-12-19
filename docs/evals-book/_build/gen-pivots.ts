import { readFileSync, writeFileSync, readdirSync } from "node:fs";
const snap = "docs/evals-data/2026-12-18", out = "/tmp/book-parts";
function parse(t: string): string[][] { const rows: string[][] = []; let row: string[] = [], c = "", q = false; for (let i = 0; i < t.length; i++) { const ch = t[i]; if (q) { if (ch === '"' && t[i+1] === '"') { c += '"'; i++; } else if (ch === '"') q = false; else c += ch; } else if (ch === '"') q = true; else if (ch === ",") { row.push(c); c = ""; } else if (ch === "\n") { row.push(c); rows.push(row); row = []; c = ""; } else c += ch; } return rows.filter(r => r.length > 1); }
const [h, ...d] = parse(readFileSync(`${snap}/profiles.csv`, "utf8"));
const ix = (n: string) => h!.indexOf(n);
type P = Record<string, string>;
const ps: P[] = d.map(r => Object.fromEntries(h!.map((k, i) => [k, r[i] ?? ""])));
const agents = ["pogo","kessler","inspector","golden-record","sojourner","ingenuity"];
const models = ["opus","sonnet","haiku","deepseek-v4p1-flash","minimax-m3p1-flash","glm-5p3-flash","qwen4-max"];
const get = (a: string, m: string) => ps.find(p => p.agent === a && p.model === m);
function pivot(title: string, f: (p: P) => string, graded = true): string {
  const rows = models.map(m => `| ${m} | ${agents.map(a => { const p = get(a, m); if (!p) return "-"; if (graded && p.graded !== "true") return "(unrated)"; const mark = Number(p.calls) < 12 ? " †" : ""; return f(p) + mark; }).join(" | ")} |`);
  return `${["| model | " + agents.join(" | ") + " |", "|---|" + agents.map(() => "---").join("|") + "|", ...rows].join("\n")}\n`;
}
const f2 = (s: string) => s === "" ? "-" : Number(s).toFixed(2);
const sec = (s: string) => (Number(s) / 1000).toFixed(1);
writeFileSync(`${out}/pv-quality.md`, pivot("quality", p => f2(p.quality)));
writeFileSync(`${out}/pv-defect.md`, pivot("defect", p => f2(p.defect_quality)));
writeFileSync(`${out}/pv-clean.md`, pivot("clean", p => f2(p.clean_quality)));
writeFileSync(`${out}/pv-p50.md`, pivot("p50", p => sec(p.p50_ms), false));
writeFileSync(`${out}/pv-p90.md`, pivot("p90", p => sec(p.p90_ms), false));
writeFileSync(`${out}/pv-err.md`, pivot("err", p => `${Math.round(Number(p.error_rate) * 100)}%`, false));
writeFileSync(`${out}/pv-cost.md`, pivot("cost", p => `$${Number(p.cost_per_call).toFixed(4)}`, false));
writeFileSync(`${out}/pv-outtok.md`, pivot("outtok", p => Number(p.mean_out_tok).toLocaleString("en-US"), false));
writeFileSync(`${out}/pv-spread.md`, pivot("spread", p => f2(p.spread)));
// screen vs full swing table from latest files
const sw: string[] = [];
for (const a of agents) { const r = JSON.parse(readFileSync(`${snap}/state/latest/${a}.json`, "utf8")); for (const f of r.full) { const s = r.screen.find((x: any) => x.model === f.model); if (s) sw.push(`| ${a} | ${f.model} | ${s.quality.toFixed(2)} | ${f.quality.toFixed(2)} | ${(f.quality - s.quality >= 0 ? "+" : "") + (f.quality - s.quality).toFixed(2)} |`); } }
writeFileSync(`${out}/pv-swing.md`, ["| agent | model | screen | full | change |", "|---|---|---|---|---|", ...sw].join("\n") + "\n");
// cheapest-eligible per agent
const ce: string[] = [];
for (const a of agents) {
  const rows = ps.filter(p => p.agent === a && p.graded === "true");
  const ref = Number(rows[0]!.reference_quality), floor = ref - 0.05, base = rows[0]!.baseline;
  const baseCost = Number(get(a, base)!.cost_per_call);
  for (const p of rows.sort((x, y) => Number(x.cost_per_call) - Number(y.cost_per_call))) {
    const ok = Number(p.error_rate) <= 0.1 && Number(p.quality) >= floor;
    ce.push(`| ${a} | ${p.model}${p.model === base ? " (baseline)" : ""} | ${p.calls} | ${Number(p.quality).toFixed(2)} | ${floor.toFixed(2)} | ${Math.round(Number(p.error_rate)*100)}% | $${Number(p.cost_per_call).toFixed(4)} | ${(Number(p.cost_per_call)/baseCost).toFixed(2)}x | ${(Number(p.p50_ms)/1000).toFixed(1)} | ${ok ? "yes" : "no"} |`);
  }
}
writeFileSync(`${out}/pv-cheap.md`, ["| agent | model | calls | quality | floor | errors | $/call | cost vs baseline | p50 s | eligible |", "|---|---|---|---|---|---|---|---|---|---|", ...ce].join("\n") + "\n");
console.log(readdirSync(out).filter(f => f.startsWith("pv-")).join(", "));
