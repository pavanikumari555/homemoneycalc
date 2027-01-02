import { calcPaycheck } from "./paycheck";
import { STATES } from "./tax2026";

export const SALARIES = [50_000, 75_000, 100_000, 150_000];
export const UPDATED = "2026-12-30";

function netFor(code: string, gross: number) {
  return calcPaycheck({ taxYear: 2026, grossAnnual: gross, payPeriodsPerYear: 26, status: "single", stateCode: code, retirementPercent: 0, otherPretaxAnnual: 0 }).net;
}

export const rows = STATES.map((s) => ({ code: s.code, name: s.name, type: s.type, taxYear: s.taxYear, nets: SALARIES.map((g) => netFor(s.code, g)) })).sort(
  (a, b) => b.nets[1] - a.nets[1] || a.name.localeCompare(b.name)
);

export const comparisons = SALARIES.map((salary, i) => {
  const values = rows.map(row => row.nets[i]);
  const high = Math.max(...values);
  const low = Math.min(...values);
  const names = (value: number) => rows.filter(row => row.nets[i] === value).map(row => row.name).join(", ");
  return { salary, high, low, highest: names(high), lowest: names(low) };
});

export function studyCsv() {
  const header = ["state_code", "state", "state_table_year", ...SALARIES.map(g => `net_usd_2026_single_gross_${g}`)];
  const data = rows.map(row => [row.code, row.name, row.taxYear, ...row.nets.map(n => n.toFixed(2))]);
  return [header, ...data].map(fields => fields.join(",")).join("\r\n") + "\r\n";
}
