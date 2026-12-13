"use client";

import { useMemo, useState } from "react";
import { usd, usd0 } from "@/lib/calc";
import { calcPaycheck, compareStates, FilingStatus, TAX_YEARS } from "@/lib/paycheck";
import { STATES, LOCAL_INCOME_TAX } from "@/lib/tax2026";
import { useToolState, n } from "@/lib/useToolState";
import { NumberField, SelectField, Segmented } from "@/components/calc/Fields";
import { ResultHero, SplitBar, CountUp, Notice } from "@/components/calc/Results";
import { ToolActions, WelcomeBack } from "@/components/calc/ToolActions";
import { CalcShell, PanelTitle } from "@/components/calc/CalcShell";

// sp = spouse's part of household wages (0 = one earner, so old share links work the same)
// hsa = HSA contribution (CA/NJ tax it), lc = Maryland county, lr = typed county rate %
// ty = federal tax year; build date se default (2027 se pehle 2026), user badal sakta hai
const BUILD_YEAR = Number((process.env.BUILD_DATE || "2026").slice(0, 4));
const DEFAULTS = { g: "75000", st: "CA", f: "single", pp: "26", k: "5", o: "1800", sp: "0", hsa: "0", lc: "typical", lr: "", ty: BUILD_YEAR >= 2027 ? "2027" : "2026" };
const MD_COUNTIES = LOCAL_INCOME_TAX.MD.options;
const ALLOWED = {
  st: STATES.map((s) => s.code),
  f: ["single", "married"],
  pp: ["52", "26", "24", "12"],
  lc: [...MD_COUNTIES.map((o) => o.code), "custom"],
  ty: TAX_YEARS.map(String),
};

const PERIODS = [
  { value: "52", label: "Weekly (52 a year)" },
  { value: "26", label: "Every two weeks (26)" },
  { value: "24", label: "Twice a month (24)" },
  { value: "12", label: "Monthly (12)" },
];

const COLORS = {
  net: "#2a6a44",
  federal: "#f7b733",
  state: "#e89b0c",
  ss: "#8bc09e",
  medicare: "#b9dbc3",
  payroll: "#c47c00",
  local: "#d9822b",
  retirement: "#5aa074",
  other: "#97a89e",
};

export default function PaycheckCalculator() {
  const state = useToolState("paycheck-calculator", DEFAULTS, ALLOWED);
  const v = state.values;
  const [view, setView] = useState<"period" | "year">("period");
  const [showAll, setShowAll] = useState(false);

  const married = v.f === "married";
  const hasLocal = v.st in LOCAL_INCOME_TAX; // MD, IN: county tax for every resident
  const typedRate = v.st === "IN" || (v.st === "MD" && v.lc === "custom");
  const input = useMemo(
    () => ({
      grossAnnual: n(v.g),
      payPeriodsPerYear: n(v.pp, 26),
      status: (married ? "married" : "single") as FilingStatus,
      stateCode: v.st,
      retirementPercent: n(v.k),
      otherPretaxAnnual: n(v.o) + n(v.hsa),
      hsaAnnual: n(v.hsa),
      spouseWages: married ? n(v.sp) : 0,
      localCode: v.st === "MD" && v.lc !== "custom" ? v.lc : undefined,
      localRatePercent: hasLocal && typedRate ? n(v.lr) : undefined,
      taxYear: v.ty === "2027" ? (2027 as const) : (2026 as const),
    }),
    [v, married, hasLocal, typedRate]
  );
  const res = useMemo(() => calcPaycheck(input), [input]);
  const ranking = useMemo(() => compareStates(input), [input]);

  const periods = n(v.pp, 26);
  const div = view === "period" ? periods : 1;
  const per = (x: number) => usd(x / div);
  const myRank = ranking.findIndex((r) => r.code === res.state.code) + 1;
  const best = ranking[0];

  const rows = [
    { label: "Federal income tax", value: res.federalTax, color: COLORS.federal },
    { label: `${res.state.name} income tax`, value: res.stateTax, color: COLORS.state },
    { label: res.local ? `${res.local.label}${res.localName ? ` (${res.localName})` : ""}` : "County tax", value: res.localTax, color: COLORS.local },
    { label: "Social Security (6.2%)", value: res.socialSecurity, color: COLORS.ss },
    { label: "Medicare", value: res.medicare, color: COLORS.medicare },
    ...res.statePayroll.map((p) => ({ label: p.name, value: p.amount, color: COLORS.payroll })),
    { label: "401(k) / retirement", value: res.retirement, color: COLORS.retirement },
    { label: "Health, HSA & other pre-tax", value: res.otherPretax, color: COLORS.other },
  ].filter((r) => r.value > 0.004);

  return (
    <CalcShell
      summary={{ label: view === "period" ? "Take-home per paycheck" : "Take-home per year", value: usd(res.net / div) }}
      top={<WelcomeBack state={state} />}
      inputs={
        <>
          <PanelTitle>Your pay</PanelTitle>
          <Segmented
            label="Tax year"
            value={v.ty === "2027" ? "2027" : "2026"}
            onChange={(x) => state.set("ty", x)}
            options={TAX_YEARS.map((y) => ({ value: String(y), label: String(y) }))}
          />
          <NumberField
            label={married ? "Household wages (gross, per year)" : "Annual salary (gross)"}
            prefix="$"
            value={v.g}
            onChange={(x) => state.set("g", x)}
            slider={{ min: 15000, max: 300000, step: 1000 }}
            hint={married ? "Both spouses' wages added together." : undefined}
          />
          <SelectField
            label="State you work in"
            value={v.st}
            onChange={(x) => state.set("st", x)}
            options={STATES.map((s) => ({ value: s.code, label: `${s.name}${s.type === "none" ? " (no income tax)" : ""}` }))}
          />
          <Segmented
            label="Filing status"
            value={v.f === "married" ? "married" : "single"}
            onChange={(x) => state.set("f", x)}
            options={[
              { value: "single", label: "Single" },
              { value: "married", label: "Married, jointly" },
            ]}
          />
          {married && (
            <NumberField
              label="Of that, your spouse earns"
              prefix="$"
              suffix="/yr"
              value={v.sp}
              onChange={(x) => state.set("sp", x)}
              hint={
                n(v.sp) > n(v.g)
                  ? "This is more than the household total above, so we treat all the wages as your spouse's."
                  : "Leave 0 if only one of you works. Social Security's wage cap and the 401(k) limit apply to each of you separately."
              }
            />
          )}
          {v.st === "MD" && (
            <SelectField
              label="Maryland county you live in"
              value={v.lc}
              onChange={(x) => state.set("lc", x)}
              options={[
                ...MD_COUNTIES.map((o) => ({ value: o.code, label: o.name })),
                { value: "custom", label: "Other / type my rate" },
              ]}
              hint="Every Maryland resident pays county (or Baltimore City) income tax of 2.25%-3.30%."
            />
          )}
          {hasLocal && typedRate && (
            <NumberField
              label={v.st === "IN" ? "Your Indiana county's income tax rate" : "Your county's income tax rate"}
              suffix="%"
              value={v.lr}
              onChange={(x) => state.set("lr", x)}
              step={0.01}
              hint={
                v.st === "IN"
                  ? "Every Indiana county charges one, based on where you lived on January 1. Look up your county in the state's Departmental Notice #1."
                  : "Leave empty to use 3.20%, the rate most Maryland counties charge."
              }
            />
          )}
          <SelectField label="How often you're paid" value={v.pp} onChange={(x) => state.set("pp", x)} options={PERIODS} />
          <PanelTitle>Pre-tax deductions</PanelTitle>
          <NumberField
            label="401(k) contribution"
            suffix="% of pay"
            value={v.k}
            onChange={(x) => state.set("k", x)}
            slider={{ min: 0, max: 30, step: 1 }}
            hint={res.retirementCapped ? `Capped at the ${res.taxYear} IRS limit of ${usd0(res.retirementLimit)} per person${res.earners > 1 ? " (each spouse has their own limit)" : ""}. Age 50+ can add catch-up contributions.` : undefined}
          />
          <NumberField label="Health, dental & other pre-tax" prefix="$" suffix="/yr" value={v.o} onChange={(x) => state.set("o", x)} hint="Your share of premiums, FSA" />
          <NumberField
            label="HSA contribution (through payroll)"
            prefix="$"
            suffix="/yr"
            value={v.hsa}
            onChange={(x) => state.set("hsa", x)}
            hint={v.st === "CA" || v.st === "NJ" ? `${res.state.name} taxes HSA contributions, so they only lower your federal tax and FICA here.` : "Skips federal tax, FICA and (in most states) state tax."}
          />
        </>
      }
      results={
        <>
          <Notice tone="info"><strong>{res.taxYear} salary-only estimate.</strong> This estimates annual taxes spread across your paychecks, not your employer&apos;s exact W-4 withholding. Dependents, credits and some local/state rules are excluded. {res.taxYear === 2027 ? <strong>Federal tax, Social Security and the 401(k) limit use official 2027 figures. State and local taxes still use 2026 rates until 2027 state rates are published and checked.</strong> : BUILD_YEAR > 2026 && <strong>You picked 2026 rates. Switch to 2027 for this year&apos;s federal figures.</strong>}</Notice>
          <ResultHero
            eyebrow={view === "period" ? `Take-home per paycheck (${periods}×/yr)` : "Take-home per year"}
            sub={
              <>
                That&apos;s <strong>{usd0(res.net)}</strong> a year — <strong>{Math.round((res.net / (res.gross || 1)) * 100)}%</strong> of your
                salary. Your taxes total {(res.effectiveRate * 100).toFixed(1)}% and your federal bracket is {Math.round(res.marginalFederal * 100)}%.
              </>
            }
          >
            <CountUp value={res.net / div} format={usd} />
          </ResultHero>

          <div className="flex items-center justify-between gap-3">
            <Segmented
              ariaLabel="Show amounts per paycheck or per year"
              value={view}
              onChange={(x) => setView(x as "period" | "year")}
              options={[
                { value: "period", label: "Per paycheck" },
                { value: "year", label: "Per year" },
              ]}
            />
          </div>

          <div className="rounded-2xl border border-line p-4">
            <div className="mb-3 text-sm font-semibold text-ink">Where your paycheck goes</div>
            <SplitBar parts={[{ label: "Take-home", value: res.net, color: COLORS.net }, ...rows]} />
            <div className="mt-4 overflow-hidden rounded-xl border border-line">
              <table className="w-full text-sm tabular-nums">
                <tbody className="divide-y divide-line">
                  <tr className="text-ink/80">
                    <td className="px-4 py-2.5">Gross pay</td>
                    <td className="px-4 py-2.5 text-right">{per(res.gross)}</td>
                  </tr>
                  {rows.map((r) => (
                    <tr key={r.label} className="text-ink/80">
                      <td className="px-4 py-2.5">
                        <span className="flex items-center gap-2">
                          <span className="h-2.5 w-2.5 rounded-full" style={{ background: r.color }} />
                          {r.label}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-right">−{per(r.value)}</td>
                    </tr>
                  ))}
                  <tr className="bg-ivy-50 font-semibold text-ivy-800 dark:bg-ivy-900/30 dark:text-ivy-200">
                    <td className="px-4 py-2.5">Take-home pay</td>
                    <td className="px-4 py-2.5 text-right">{per(res.net)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {res.localMissing && (
            <Notice>
              <strong>Indiana county tax is not included yet.</strong> Every Indiana county charges an income tax, so your real take-home is
              lower than shown. Enter your county&apos;s rate above (from the Indiana Department of Revenue&apos;s{" "}
              <a href={res.local?.source} target="_blank" rel="noopener noreferrer" className="link">
                Departmental Notice #1
              </a>
              ).
            </Notice>
          )}
          {res.localNote && <Notice tone="info">{res.localNote}</Notice>}
          {res.state.taxYear !== 2026 && (
            <p className="rounded-xl bg-sun-100/60 px-4 py-2 text-xs text-[#6b4300] dark:bg-sun-600/10 dark:text-sun-300">
              {res.state.name}: this estimate uses {res.state.taxYear} state income-tax parameters. Updated 2026 indexing has not been independently verified here. Confirm this result with the official state source.
            </p>
          )}
          {res.state.notes && (
            <details className="group rounded-xl border border-line bg-surface-2 px-4 py-3 text-sm">
              <summary className="cursor-pointer list-none font-medium text-ink marker:content-none [&::-webkit-details-marker]:hidden">
                What&apos;s included for {res.state.name} <span className="text-muted group-open:hidden">(tap to see)</span>
              </summary>
              <p className="mt-2 text-ink/80">
                {res.state.notes}{" "}
                <a href={res.state.source} target="_blank" rel="noopener noreferrer" className="link">
                  Official source
                </a>
              </p>
            </details>
          )}

          <div className="rounded-2xl border border-line p-4">
            <div className="mb-1 text-sm font-semibold text-ink">Same salary, other states</div>
            <p className="mb-3 text-xs text-muted">
              Approximate comparison: state-specific exclusions, credits and local taxes can change the order. {" "}
              {res.state.name} ranks <strong className="text-ink">#{myRank} of {ranking.length}</strong> for take-home pay on this salary.
              {best && best.code !== res.state.code && <> In {best.name} you&apos;d keep {usd0(best.net - res.net)} more a year.</>}
            </p>
            <ol className="space-y-1.5">
              {(showAll ? ranking : ranking.slice(0, 5)).map((r, i) => {
                const width = (r.net / (ranking[0]?.net || 1)) * 100;
                const mine = r.code === res.state.code;
                return (
                  <li key={r.code}>
                    <button type="button" onClick={() => state.set("st", r.code)} className="group flex w-full items-center gap-3 text-left text-sm">
                      <span className="w-6 text-right text-xs text-muted">{showAll ? i + 1 : ranking.indexOf(r) + 1}</span>
                      <span className={`flex-1 truncate sm:w-28 sm:flex-none ${mine ? "font-bold text-ivy-700 dark:text-ivy-300" : "text-ink/80 group-hover:text-ink"}`}>{r.name}</span>
                      <span className="relative hidden h-2 flex-1 overflow-hidden rounded-full bg-surface-2 sm:block">
                        <span className={`absolute inset-y-0 left-0 rounded-full ${mine ? "bg-ivy-600" : "bg-ivy-300 dark:bg-ivy-700"}`} style={{ width: `${width}%` }} />
                      </span>
                      <span className="w-20 text-right tabular-nums text-ink">{usd0(r.net)}</span>
                    </button>
                  </li>
                );
              })}
            </ol>
            {!showAll && myRank > 5 && (
              <div className="mt-1.5 flex items-center gap-3 text-sm">
                <span className="w-6 text-right text-xs text-muted">{myRank}</span>
                <span className="flex-1 truncate font-bold sm:w-28 sm:flex-none text-ivy-700 dark:text-ivy-300">{res.state.name}</span>
                <span className="flex-1" />
                <span className="w-20 text-right tabular-nums text-ink">{usd0(res.net)}</span>
              </div>
            )}
            <button type="button" onClick={() => setShowAll((s) => !s)} className="mt-3 text-sm font-semibold text-ivy-600 hover:underline dark:text-ivy-400">
              {showAll ? "Show top 5" : "Show all states"}
            </button>
          </div>

          <ToolActions state={state} shareText={`My take-home pay in ${res.state.name}: ${usd0(res.net)}/yr`} />
        </>
      }
    />
  );
}
