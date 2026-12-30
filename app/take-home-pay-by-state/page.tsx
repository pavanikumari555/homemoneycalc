import type { Metadata } from "next";
import { safeJson } from "@/components/StructuredData";
import Link from "next/link";
import { buildMetadata } from "@/lib/seo";
import { rows, comparisons, SALARIES, UPDATED } from "@/lib/state-study";
import { STATES, FEDERAL_2026 } from "@/lib/tax2026";
import { usd0 } from "@/lib/calc";
import { SITE } from "@/lib/site";

export const metadata: Metadata = buildMetadata({
  title: "Take-Home Pay by State 2026: $50k, $75k, $100k, $150k",
  description:
    "How much of a $50k, $75k, $100k or $150k salary you actually keep in each of the 50 states and DC in 2026, after federal, state and payroll taxes.",
  path: "/take-home-pay-by-state/",
});

const noTax = rows.filter((r) => r.type === "none").map((r) => r.name);
const benchmark = comparisons[1];
const gap75 = benchmark.high - benchmark.low;
const csvPath = "/take-home-pay-by-state/estimates-2026.csv";
// States whose 2026 tables aren't published yet (e.g. California) -> disclose on page + in schema
const olderTables = STATES.filter((s) => s.taxYear !== 2026);
const olderNote = olderTables.length
  ? `${olderTables.map((s) => `${s.name} uses its ${s.taxYear} tax tables`).join("; ")} in this estimate.`
  : "";

export default function Page() {
  return (
    <div className="container-page py-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: safeJson({
            "@context": "https://schema.org",
            "@type": "Dataset",
            name: "Take-home pay by US state, 2026",
            description: `Estimated annual take-home pay for single filers at four salary levels in all 50 states and DC, 2026 tax year.${olderNote ? ` ${olderNote}` : ""}`,
            url: `${SITE.url}/take-home-pay-by-state/`,
            dateModified: UPDATED,
            distribution: { "@type": "DataDownload", encodingFormat: "text/csv", contentUrl: SITE.url + csvPath },
            creator: { "@type": "Organization", name: SITE.name, url: SITE.url },
            license: "https://creativecommons.org/licenses/by/4.0/",
          }),
        }}
      />
      <nav aria-label="Breadcrumb" className="mb-4 text-sm text-muted">
        <Link href="/" className="hover:text-ivy-600">Home</Link>
        <span className="mx-2">/</span>
        <Link href="/paycheck-calculator/" className="hover:text-ivy-600">Paycheck</Link>
        <span className="mx-2">/</span>
        <span className="text-ink">Take-home pay by state</span>
      </nav>

      <h1 className="text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">Take-home pay by state, 2026</h1>
      <p className="mt-2 max-w-3xl text-lg text-muted">
        The same salary buys a very different paycheck depending on where you work. Here&apos;s what a single filer keeps in every
        state after federal, state and payroll taxes.
      </p>
      <p className="mt-2 text-xs text-muted">
        Updated {new Date(`${UPDATED}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })} · Dataset licensed under <a className="underline" href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <a href={csvPath} download className="btn-primary">Download all 204 estimates (CSV)</a>
        <a href="#methods" className="text-sm underline">Methods and limitations</a>
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl bg-gradient-to-br from-ivy-600 to-ivy-800 p-5 text-white shadow-lift">
          <div className="text-xs font-medium uppercase tracking-wider text-white/75">Keeps the most on $75k</div>
          <div className="mt-1 text-2xl font-extrabold">{benchmark.highest}</div>
          <div className="text-white/90">{usd0(benchmark.high)} a year</div>
        </div>
        <div className="rounded-2xl border border-line bg-surface p-5">
          <div className="text-xs font-medium uppercase tracking-wider text-muted">Keeps the least on $75k</div>
          <div className="mt-1 text-2xl font-extrabold text-ink">{benchmark.lowest}</div>
          <div className="text-muted">{usd0(benchmark.low)} a year</div>
        </div>
        <div className="rounded-2xl border border-line bg-surface p-5">
          <div className="text-xs font-medium uppercase tracking-wider text-muted">Gap on the same $75k</div>
          <div className="mt-1 text-2xl font-extrabold text-sun-700 dark:text-sun-300">{usd0(gap75)}</div>
          <div className="text-muted">≈ {usd0(gap75 / 12)} a month</div>
        </div>
      </div>

      <div id="state-table" className="scroll-mt-24 mt-8 overflow-x-auto rounded-2xl border border-line bg-surface">
        <table className="w-full min-w-[640px] text-sm tabular-nums">
          <caption className="px-4 pt-4 text-left text-sm text-muted">
            Annual take-home pay, single filer, standard deduction, no pre-tax deductions. Sorted by the $75,000 column.
            {olderNote && <> Note: {olderNote}</>}
          </caption>
          <thead className="text-left text-xs uppercase tracking-wide text-muted">
            <tr className="border-b border-line">
              <th className="px-4 py-3">#</th>
              <th className="px-4 py-3">State</th>
              {SALARIES.map((g) => (
                <th key={g} className="px-4 py-3 text-right">
                  {usd0(g)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((r, i) => (
              <tr key={r.code} className="hover:bg-surface-2">
                <td className="px-4 py-2 text-muted">{i + 1}</td>
                <td className="px-4 py-2 font-medium text-ink">
                  {r.name}
                  {olderTables.some((s) => s.code === r.code) && <span className="ml-1 text-xs text-muted">*</span>}
                  {r.type === "none" && <span className="ml-2 rounded-full bg-ivy-50 px-2 py-0.5 text-[10px] font-semibold text-ivy-700 dark:bg-ivy-900/40 dark:text-ivy-300">no income tax</span>}
                </td>
                {r.nets.map((n, j) => (
                  <td key={j} className={`px-4 py-2 text-right ${j === 1 ? "font-semibold text-ink" : "text-ink/80"}`}>
                    {usd0(n)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-6">
        <Link href="/paycheck-calculator/" className="btn-primary">
          Calculate your own take-home pay →
        </Link>
      </div>

      <article className="prose-content mt-12">
        <h2>How much does take-home pay vary by state?</h2>
        <p>The {noTax.length} states without a wage income tax ({noTax.join(", ")}) can still have payroll deductions for programs such as paid leave. These figures exclude living costs.</p>
        {comparisons.map(({ salary, high, low, highest, lowest }) => (
          <section key={salary} id={`salary-${salary}`} className="scroll-mt-24 rounded-lg p-3 target:ring-2 target:ring-ivy-500">
            <h3>{usd0(salary)} salary after taxes</h3>
            <p>
              Estimated annual take-home pay ranges from {usd0(low)} ({lowest}) to {usd0(high)} ({highest}).
              That is a difference of <strong>{usd0(high - low)} per year</strong>, or about {usd0((high - low) / 12)} per month.
            </p>
            <a href="#state-table">Compare all states and DC</a>
          </section>
        ))}

        <h2 id="methods" className="scroll-mt-24">How we calculated this</h2>
        <p>
          Each figure is gross salary minus 2026 federal income tax (standard deduction of {usd0(FEDERAL_2026.stdDeduction.single)}{" "}
          for single filers), Social Security (6.2% up to {usd0(FEDERAL_2026.socialSecurity.wageBase)}), Medicare (1.45%), the
          state&apos;s income tax using its published brackets, deductions and credits, and employee-paid state payroll taxes such as
          disability and paid-leave insurance. Maryland figures include a 3.20% county income tax, the rate most Maryland counties
          charge in 2026. Other local and city income taxes are not included, which matters most in Indiana (every county taxes
          income), New York City, Pennsylvania, Ohio and Michigan cities. {olderNote && <>* {olderNote} </>}Full details are on our{" "}
          <Link href="/methodology/">methodology page</Link>.
        </p>

        <h2>Using this data</h2>
        <p>
          The CSV includes the state tax table year and annual net pay in US dollars to the cent. The table above rounds to whole dollars.
          Suggested citation: HomeMoney Calc, <cite>Take-home pay by state, 2026</cite>, <a href={SITE.url + "/take-home-pay-by-state/"}>source data</a>,
          <a href="https://creativecommons.org/licenses/by/4.0/"> CC BY 4.0</a>. Indicate any changes when reusing the data. Need a different salary or filing status? Use the <Link href="/paycheck-calculator/">paycheck calculator</Link> and
          its &ldquo;Same salary, other states&rdquo; ranking.
        </p>
      </article>
    </div>
  );
}
