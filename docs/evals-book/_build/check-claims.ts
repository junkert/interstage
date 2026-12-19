import { readFileSync } from "node:fs";
function parse(t: string): string[][] { const rows: string[][] = []; let row: string[] = [], c = "", q = false; for (let i = 0; i < t.length; i++) { const ch = t[i]; if (q) { if (ch === '"' && t[i+1] === '"') { c += '"'; i++; } else if (ch === '"') q = false; else c += ch; } else if (ch === '"') q = true; else if (ch === ",") { row.push(c); c = ""; } else if (ch === "\n") { row.push(c); rows.push(row); row = []; c = ""; } else c += ch; } return rows.filter(r => r.length > 1); }
const [h, ...d] = parse(readFileSync("docs/evals-data/2026-12-18/profiles.csv", "utf8"));
const P = d.map(r => Object.fromEntries(h!.map((k, i) => [k, r[i] ?? ""])));
const g = (a: string, m: string, k: string) => Number(P.find(p => p.agent === a && p.model === m)![k]);
let bad = 0, n = 0;
// 1e-9 so a value exactly half a rounding step away (0.625 shown as 0.63) is not reported as a mismatch.
const eq = (label: string, actual: number, expected: number, tol: number) => { n++; const ok = Math.abs(actual - expected) <= tol + 1e-9; if (!ok) { bad++; console.log(`MISMATCH ${label}: book says ${expected}, data says ${actual}`); } };
// quality and timing figures quoted in prose
eq("kessler sonnet q", g("kessler","sonnet","quality"), 0.92, .005); eq("kessler opus q", g("kessler","opus","quality"), 0.80, .005);
eq("kessler sonnet rubric", g("kessler","sonnet","rubric"), 0.95, .005); eq("kessler opus rubric", g("kessler","opus","rubric"), 0.75, .005);
eq("kessler sonnet clean", g("kessler","sonnet","clean_quality"), 0.94, .005); eq("kessler opus clean", g("kessler","opus","clean_quality"), 0.63, .005);
eq("inspector opus defect", g("inspector","opus","defect_quality"), 0.97, .005); eq("inspector sonnet defect", g("inspector","sonnet","defect_quality"), 0.85, .005);
eq("inspector sonnet clean", g("inspector","sonnet","clean_quality"), 0.72, .005); eq("inspector opus clean", g("inspector","opus","clean_quality"), 0.50, .005);
eq("inspector sonnet p50", g("inspector","sonnet","p50_ms")/1000, 31.5, .05); eq("inspector opus p50", g("inspector","opus","p50_ms")/1000, 56.7, .05);
eq("inspector haiku p50", g("inspector","haiku","p50_ms")/1000, 11.6, .05); eq("inspector haiku p90", g("inspector","haiku","p90_ms")/1000, 25.2, .05);
eq("inspector sonnet spread", g("inspector","sonnet","spread"), 0.24, .005); eq("inspector opus spread", g("inspector","opus","spread"), 0.01, .005);
eq("kessler opus p90", g("kessler","opus","p90_ms")/1000, 99.4, .05); eq("kessler opus slowest", g("kessler","opus","slowest_ms")/1000, 108.4, .05);
eq("pogo sonnet p50", g("pogo","sonnet","p50_ms")/1000, 52.5, .05); eq("pogo opus p50", g("pogo","opus","p50_ms")/1000, 68.4, .05);
eq("pogo opus rubric", g("pogo","opus","rubric"), 0.12, .005); eq("pogo sonnet rubric", g("pogo","sonnet","rubric"), 0.18, .005); eq("pogo haiku rubric", g("pogo","haiku","rubric"), 0.00, .005);
eq("pogo deepseek q", g("pogo","deepseek-v4p1-flash","quality"), 0.31, .005); eq("pogo minimax q", g("pogo","minimax-m3p1-flash","quality"), 0.42, .005);
eq("haiku golden q", g("golden-record","haiku","quality"), 0.67, .005); eq("haiku kessler q", g("kessler","haiku","quality"), 0.65, .005);
eq("haiku golden cost", g("golden-record","haiku","cost_per_call"), 0.0023, .00005); eq("haiku kessler cost", g("kessler","haiku","cost_per_call"), 0.0036, .00005);
eq("minimax golden q", g("golden-record","minimax-m3p1-flash","quality"), 0.78, .005); eq("minimax golden p50", g("golden-record","minimax-m3p1-flash","p50_ms")/1000, 55.7, .05);
eq("minimax golden cost", g("golden-record","minimax-m3p1-flash","cost_per_call"), 0.0074, .00005); eq("sonnet golden cost", g("golden-record","sonnet","cost_per_call"), 0.0513, .00005);
eq("deepseek ingenuity q", g("ingenuity","deepseek-v4p1-flash","quality"), 0.60, .005); eq("deepseek ingenuity p50", g("ingenuity","deepseek-v4p1-flash","p50_ms")/1000, 30.5, .05);
eq("sonnet ingenuity p50", g("ingenuity","sonnet","p50_ms")/1000, 43.0, .05); eq("sonnet ingenuity rubric", g("ingenuity","sonnet","rubric"), 0.62, .005); eq("haiku ingenuity rubric", g("ingenuity","haiku","rubric"), 0.29, .005);
eq("sonnet ingenuity defect rubric", g("ingenuity","sonnet","defect_rubric"), 0.93, .005); eq("haiku ingenuity defect rubric", g("ingenuity","haiku","defect_rubric"), 0.43, .005);
eq("sonnet ingenuity recall", g("ingenuity","sonnet","recall"), 0.04, .005);
eq("haiku sojourner q", g("sojourner","haiku","quality"), 0.87, .005); eq("haiku sojourner p50", g("sojourner","haiku","p50_ms")/1000, 15.4, .05); eq("sonnet sojourner cost", g("sojourner","sonnet","cost_per_call"), 0.0434, .00005); eq("haiku sojourner cost", g("sojourner","haiku","cost_per_call"), 0.0023, .00005);
eq("qwen inspector cost", g("inspector","qwen4-max","cost_per_call"), 0.0732, .00005); eq("sonnet inspector cost", g("inspector","sonnet","cost_per_call"), 0.0659, .00005);
eq("glm inspector err", g("inspector","glm-5p3-flash","error_rate"), 0.5, .005); eq("qwen golden p50", g("golden-record","qwen4-max","p50_ms")/1000, 113.8, .05);
eq("deepseek kessler err", g("kessler","deepseek-v4p1-flash","error_rate"), 0.33, .005); eq("deepseek golden err", g("golden-record","deepseek-v4p1-flash","error_rate"), 0.08, .005);
eq("opus/sonnet cost kessler", g("kessler","opus","cost_per_call")/g("kessler","sonnet","cost_per_call"), 1.8, .05); eq("opus/sonnet cost inspector", g("inspector","opus","cost_per_call")/g("inspector","sonnet","cost_per_call"), 2.6, .05);
eq("haiku vs opus inspector", g("inspector","opus","cost_per_call")/g("inspector","haiku","cost_per_call"), 67, 1); eq("haiku vs opus kessler", g("kessler","opus","cost_per_call")/g("kessler","haiku","cost_per_call"), 45, 1); eq("haiku vs opus pogo", g("pogo","opus","cost_per_call")/g("pogo","haiku","cost_per_call"), 51, 1);
eq("sojourner sonnet/haiku cost", g("sojourner","sonnet","cost_per_call")/g("sojourner","haiku","cost_per_call"), 19, 0.6); eq("ingenuity sonnet/haiku cost", g("ingenuity","sonnet","cost_per_call")/g("ingenuity","haiku","cost_per_call"), 21, 0.6);
eq("golden sonnet/haiku cost", g("golden-record","sonnet","cost_per_call")/g("golden-record","haiku","cost_per_call"), 22, 0.6);
eq("minimax golden cost ratio", g("golden-record","minimax-m3p1-flash","cost_per_call")/g("golden-record","sonnet","cost_per_call"), 0.14, .005);
eq("minimax golden slower", g("golden-record","minimax-m3p1-flash","p50_ms")/g("golden-record","sonnet","p50_ms"), 1.85, .01);
// row/answer counts
const rows = parse(readFileSync("docs/evals-data/2026-12-18/rows.csv", "utf8")).length - 1;
eq("rows", rows, 486, 0); eq("profiles", P.length, 34, 0);
console.log(`${n - bad}/${n} typed numbers match the snapshot${bad ? `; ${bad} MISMATCH` : ""}`);
