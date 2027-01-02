# US search intent and safe link earning — 8 November 2026

## What the evidence says

The saved 8 November Search Console report covers search data through 5 November: 1,078 impressions, two clicks, average position about 32. These are historical search metrics, not today's visits or proof of future ranking. The site's young age and small sample make strong CTR conclusions premature.

The full report's title-test candidates include percentage (299 impressions, average position 9.09) and tip (115, position 7.90) pages with no recorded clicks. Its truncated top-page list omitted them because equal-click rows were cut before an impression tie-break. The adapter now requests a bounded 1,000 rows and sorts click ties by impressions before the 15-row display cut. It still does not claim complete Search Console row coverage.

| US question / intent | Evidence | Implemented response |
|---|---|---|
| Is all my overtime tax-free? Is the deduction my refund? | Repeated wording in public user discussions; not keyword-volume research | New tool separates gross overtime, qualified premium, deduction and estimated tax saving; refund FAQ explains the difference |
| W-2 code TT is missing; 2025 versus 2026 | IRS FS-2026-13 updates reporting rules; older forum advice may be outdated | Year selector, 2025 records versus required 2026 employer reporting, corrected W-2c guidance |
| What does 110 × 1.06 mean? What is a 6% increase? | Existing GSC arithmetic queries such as `110*1.06` and `50000*1.06` | Percentage page explains multiplier versus increase, with computed examples and a working prefilled scenario |
| Can I use a calculator in a lesson? | Existing embeds plus actual financial-education resource collections | `/methodology/#classroom-examples` offers reproducible scenarios, teaching questions and optional embeds without requiring a link |

Tax facts are checked against IRS sources, not forum answers. Search-result observations show possible needs, not search volume or a promise of demand. Keep the existing useful title wording; do not change many titles weekly from tiny samples. Compare the same page/query/country/device across comparable 28-day periods and record the change date. Ranking, clicks and revenue can still fall or remain unchanged.

## The daily workflow: at most two relevant prospects reviewed

**Applied in the existing system:** the protected admin's Zaroori kaam view now has “Safe growth: resource review.” Existing daily reporting stores the bounded queue, gaps and inquiry drafts from the central CSV. This does not automatically research new websites or create/send backlinks. See [OWNER-DASHBOARD.md](OWNER-DASHBOARD.md) for status and duplicate-suppression behavior.

This is a review cap, not a promise of two backlinks per day. A day with no suitable contact should produce zero outreach. Existing calculator examples, embeds, daily report and the CSV tracker are sufficient; no paid outreach tool, credit card, new subscription or automated posting is needed.

1. Read one current US educational page and identify an actual gap our scenario fills. Record its URL, intended learners and the precise benefit. Reject unrelated directories, article farms, paid dofollow offers and exchange requests.
2. Check that page's published suggestion/contact policy. Verify the resource works on a phone, its sources and limitations, and whether ads/affiliate promotion affect eligibility. Check the tracker to avoid contacting the same organization twice.
3. Write a short individual suggestion only when useful: identify ourselves as the tool's creator; refer to the actual lesson; offer the specific scenario and method. Do not request a keyword-rich anchor, dofollow treatment or reciprocal link. Publisher inclusion and wording are optional.
4. The owner reviews and sends through a verified public channel. No messages, submissions or accounts were created by this audit. Record date and response. Do not chase a non-response; reopen only if invited or there is a substantive new reason, and honor opt-outs.
5. Record any voluntarily published reference and relevant referral traffic. Search Console's Links report is delayed and incomplete; it is not an instant backlink counter. Count useful readers and teaching feedback alongside links. No blanket disavow, fabricated reviews or traffic generation.

Google identifies automated link creation, buying ranking links, excessive exchanges, low-quality directories and optimized widget/comment links as link spam. Two such links per day are not made safe by low volume. Our embeds remain optional and link use is not a condition of reuse; publishers control attributes. This is risk reduction, not a no-penalty guarantee.

## Researched starting points — no acceptance or backlink promised

| Organization / page | Verified fact | Decision |
|---|---|---|
| [Jump$tart Clearinghouse provider form](https://jumpstartclearinghouse.org/resource/for-providers/) and [listing criteria](https://jumpstartclearinghouse.org/static/src/assets/criteria.pdf) | Has an editorial resource submission route. New providers may need a reference letter; resources must meet educational standards and restrictions on promotional/paid-ad content. | Conditional research prospect. First map an actual lesson to the standards and confirm provider eligibility, advertising rules and submission cost with the publisher. No fee is assumed verified. Do not buy membership/donate to obtain a link or remove site monetization merely for a listing. Skip if unsuitable. Use the production site, not its `next`/staging copies. |
| [University of Minnesota Extension: teaching personal finance](https://extension.umn.edu/courses-and-events/for-professionals/teaching-personal-finance) | Publishes educator resources, including financial-capability materials. | Relevance research prospect, not an open listing claim. Read a specific lesson first; use a published relevant contact only if external-resource suggestions are welcomed. No outreach, fee or acceptance verified. Do not enroll in paid training to seek links. |
| [FDIC Money Smart](https://www.fdic.gov/consumer-resource-center/money-smart) | Official financial-education curricula and instructor resources exist. | Quality benchmark and topic research, not a promised government backlink or endorsement. No blanket government outreach. |

Tracker: [link-outreach-tracker.csv](../data/link-outreach-tracker.csv). Nothing is marked contacted or linked. The owner need not perform all channels; one relevant educational relationship is preferable to filling a quota.

## Sources and scope

- [Google link-spam policy](https://developers.google.com/search/docs/essentials/spam-policies#link-spam)
- [Google people-first content guidance](https://developers.google.com/search/docs/fundamentals/creating-helpful-content)
- [Search Analytics API sorting and row limits](https://developers.google.com/webmaster-tools/v1/searchanalytics/query)
- [IRS August 2026 overtime FAQs](https://www.irs.gov/pub/taxpros/fs-2026-13.pdf), [2025 brackets](https://www.irs.gov/pub/irs-drop/rp-24-40.pdf), [2026 tables and amended 2025 deductions](https://www.irs.gov/pub/irs-drop/rp-25-32.pdf)

Known limits: no US keyword-volume subscription, competitor traffic estimates, manual-action inspection, publisher approval or authenticated live admin operation was verified. No automated backlinks, outreach messages, paid service or AdSense activation was performed.

## 30 December 2026 research and release checklist

Run `node scripts/agent/research-links.mjs` to read the public Markdown from
[Backlink Skills](https://github.com/flaqai/backlink_skills/blob/HEAD/Free-backlink-list.md)
and [Awesome Submitlist](https://github.com/alvinunreal/awesome-submitlist).
For an offline repeat, pass the two Markdown files in that order. The script reads
links without executing third-party code, visiting destinations or submitting forms.
It groups by host, preserving individual Reddit community paths, and checks the tracker.

The local snapshot yielded 743 and 2,019 parseable entries, or 2,551 distinct keys.
The second project's advertised catalog count exceeds the links parsed from its README.
The narrow matching rules found six candidates. Show HN is in the tracker. Hold DEV
for a technical article and Product Hunt for a product launch. Skip the EU and India
communities for this US study. Use r/personalfinance only for audience research.
These counts do not measure editorial approval, search authority or referral traffic.

1. After deployment, verify that [the comparison](https://homemoneycalc.com/take-home-pay-by-state/#salary-75000)
   opens at the correct section and the CSV download returns 51 rows plus a header.
2. Review [Personal Finance Awesome](https://github.com/ashishb/personal-finance-awesome#calculators)
   and [pending submissions](https://github.com/ashishb/personal-finance-awesome/pulls?q=is%3Apr+homemoneycalc)
   for duplicates. Similar listings were merged in [PR 203](https://github.com/ashishb/personal-finance-awesome/pull/203)
   and [PR 129](https://github.com/ashishb/personal-finance-awesome/pull/129).
   Use one entry and disclose affiliation in the PR body. The admin panel contains the draft.
3. For [Jump$tart](https://jumpstartclearinghouse.org/static/src/assets/criteria.pdf),
   confirm provider eligibility, references and costs before proposing the classroom examples.
   For [Show HN](https://news.ycombinator.com/showhn.html), the maker should participate
   and explain the model. Only proceed with approval for that specific destination and text.
4. Record real submission dates and responses in the tracker. Only record a published
   reference after checking the public page. Keep personal correspondence out of this
   public repository. Compare referral sessions and Search Console clicks for the study
   over equal 28-day periods after release. Record missing data as unknown.

### Data note for an editor

At $75,000 gross pay, seven states tie at an estimated $61,592.50 take-home pay
in the 2026 model. Oregon comes in at $55,341.63. The difference is $6,250.87 a
year, or about $521 a month. This comparison assumes a single filer taking the
standard deduction, no pre-tax contributions and 26 pay periods. Most local taxes
and differences in living costs are excluded. The CSV includes all four salaries
and the state table years. Recheck the numbers if the payroll model changes.

## 2 January 2027 update

[PR 258](https://github.com/ashishb/personal-finance-awesome/pull/258) proposes one state comparison listing. The tracker records the submission and keeps the published reference empty until confirmed. A fork, an open PR and a published listing have different meanings.

The existing daily report now runs the directory scan and checks the upstream Calculators list on its first run and every seven days after a successful check. Partial results retry on the next daily run. In Share & Promotion, the weekly check reports the presence of the study URL in the upstream README. It does not measure every inbound link on the web. No outreach is sent by this check.

On 1 January the Search Console performance series ended on 29 December, before the 30 December deployment. The index snapshot counted 24 of 30 pages. Bonus tax and senior deduction had moved from unknown to discovered. Neither was indexed. Compare Google performance for 31 December through 6 January against 23–29 December once both windows are complete. Keep the deployment day out of both windows.
