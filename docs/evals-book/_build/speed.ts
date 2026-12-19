import { readFileSync } from "node:fs";
const text = readFileSync("docs/evals-data/2026-12-18/rows.csv", "utf8");
function parse(t: string): string[][] { const rows: string[][] = []; let row: string[] = [], c = "", q = false; for (let i = 0; i < t.length; i++) { const ch = t[i]; if (q) { if (ch === '"' && t[i+1] === '"') { c += '"'; i++; } else if (ch === '"') q = false; else c += ch; } else if (ch === '"') q = true; else if (ch === ",") { row.push(c); c = ""; } else if (ch === "\n") { row.push(c); rows.push(row); row = []; c = ""; } else c += ch; } return rows.filter(r => r.length > 1); }
const [h, ...d] = parse(text); const ix = (n: string) => h!.indexOf(n);
const byModel = new Map<string, Array<{ lat: number; out: number }>>();
for (const r of d) { if (r[ix("error")]) continue; const lat = Number(r[ix("latency_ms")]) / 1000, out = Number(r[ix("out_tok")]); if (!(lat > 0 && out > 0)) continue; byModel.set(r[ix("model")]!, [...(byModel.get(r[ix("model")]!) ?? []), { lat, out }]); }
const pearson = (xs: number[], ys: number[]) => { const n = xs.length, mx = xs.reduce((a,b)=>a+b)/n, my = ys.reduce((a,b)=>a+b)/n; let sxy=0,sxx=0,syy=0; for (let i=0;i<n;i++){const dx=xs[i]!-mx,dy=ys[i]!-my; sxy+=dx*dy; sxx+=dx*dx; syy+=dy*dy;} return sxy/Math.sqrt(sxx*syy); };
const med = (a: number[]) => { const s=[...a].sort((x,y)=>x-y); const m=Math.floor(s.length/2); return s.length%2? s[m]! : (s[m-1]!+s[m]!)/2; };
console.log("model | n | r(out tokens, latency) | median tokens/s | median out tok | median latency s");
for (const [m, v] of [...byModel].sort()) console.log(`${m} | ${v.length} | ${pearson(v.map(x=>x.out), v.map(x=>x.lat)).toFixed(2)} | ${med(v.map(x=>x.out/x.lat)).toFixed(0)} | ${med(v.map(x=>x.out)).toFixed(0)} | ${med(v.map(x=>x.lat)).toFixed(1)}`);
const all = [...byModel.values()].flat(); console.log(`ALL | ${all.length} | ${pearson(all.map(x=>x.out), all.map(x=>x.lat)).toFixed(2)}`);
