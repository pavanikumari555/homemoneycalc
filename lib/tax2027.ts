// Tax-year 2027 FEDERAL parameters for the salary take-home estimate.
// Verified 13 Dec 2026 against the official documents listed in `sources`.
// State parameters for 2027 are NOT here yet: when 2027 is chosen, states keep
// their lib/tax2026.ts values and the page says so (owner decision 28 Nov 2026).

import { FEDERAL_2026 } from "./tax2026";
import type { Bracket } from "./tax2026";

const br = (rows: Array<[number, number]>): Bracket[] => rows.map(([over, rate]) => ({ over, rate }));

/** OASDI contribution and benefit base for 2027 (SSA notice, Federal Register 26 Oct 2026). */
const SS_WAGE_BASE_2027 = 192_300;

/** 401(k)/403(b) elective deferral limit for 2027 (IRS Notice 2026-66, section 402(g)(1)). */
export const RETIREMENT_LIMIT_2027 = 25_500;

export const FEDERAL_2027: typeof FEDERAL_2026 = {
  taxYear: 2027,
  // Rev. Proc. 2026-35, section .01 Tables 1 and 3; section .15 standard deduction.
  single: br([
    [0, 0.10], [12_800, 0.12], [52_025, 0.22], [109_125, 0.24],
    [208_325, 0.32], [264_550, 0.35], [661_375, 0.37],
  ]),
  married: br([
    [0, 0.10], [25_600, 0.12], [104_050, 0.22], [218_250, 0.24],
    [416_650, 0.32], [529_100, 0.35], [793_650, 0.37],
  ]),
  stdDeduction: { single: 16_600, married: 33_200 },
  socialSecurity: { rate: 0.062, wageBase: SS_WAGE_BASE_2027 },
  // Medicare rates and Additional Medicare thresholds are set in law, not indexed.
  medicare: { rate: 0.0145, additionalRate: 0.009, additionalThreshold: { single: 200_000, married: 250_000 } },
  sources: [
    "https://www.irs.gov/pub/irs-drop/rp-26-35.pdf",
    "https://www.federalregister.gov/documents/2026/10/26/2026-21796/cost-of-living-increase-and-other-determinations-for-2027",
    "https://www.irs.gov/pub/irs-drop/n-26-66.pdf",
    "https://www.irs.gov/taxtopics/tc560",
  ],
};
