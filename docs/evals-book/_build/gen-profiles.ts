import { readFileSync, writeFileSync } from "node:fs";
const t = readFileSync("docs/evals-data/2026-12-18/profiles.csv", "utf8");
function parse(t: string): string[][] { const rows: string[][] = []; let row: string[] = [], c = "", q = false; for (let i = 0; i < t.length; i++) { const ch = t[i]; if (q) { if (ch === '"' && t[i+1] === '"') { c += '"'; i++; } else if (ch === '"') q = false; else c += ch; } else if (ch === '"') q = true; else if (ch === ",") { row.push(c); c = ""; } else if (ch === "\n") { row.push(c); rows.push(row); row = []; c = ""; } else c += ch; } return rows.filter(r => r.length > 1); }
const [h, ...d] = parse(t);
const col = (r: string[], n: string) => r[h!.indexOf(n)] ?? "";
const f = (s: string, n = 2) => (s === "" ? "-" : Number(s).toFixed(n));
const rows = d.map((r) => `| ${col(r,"agent")} | ${col(r,"model")} | ${col(r,"provider")} | ${col(r,"source")}${col(r,"graded")==="true"?"":" (unrated)"} | ${col(r,"calls")} | ${f(col(r,"quality"))} | ${f(col(r,"format"))} | ${f(col(r,"recall"))} | ${f(col(r,"rubric"))} | ${f(col(r,"defect_quality"))} | ${f(col(r,"clean_quality"))} | ${f(col(r,"defect_rubric"))} | ${f(col(r,"clean_rubric"))} | ${Math.round(Number(col(r,"error_rate"))*100)}% | ${(Number(col(r,"p50_ms"))/1000).toFixed(1)} | ${(Number(col(r,"p90_ms"))/1000).toFixed(1)} | ${(Number(col(r,"slowest_ms"))/1000).toFixed(1)} | ${f(col(r,"spread"))} | $${Number(col(r,"cost_per_call")).toFixed(4)} | ${Number(col(r,"mean_out_tok")).toLocaleString("en-US")} |`);
const head = ["agent","model","provider","data","calls","quality","format","recall","rubric","defect q","clean q","defect rubric","clean rubric","errors","p50 s","p90 s","slowest s","spread","$/call","mean out tok"];
writeFileSync("/tmp/book-parts/profiles-table.md", [`| ${head.join(" | ")} |`, `|${head.map(()=>"---").join("|")}|`, ...rows].join("\n") + "\n");
console.log(rows.length, "profile rows");
