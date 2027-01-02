const fs = require("node:fs");
const assert = require("node:assert/strict");
const { test } = require("node:test");
const ts = require("typescript");

// Run the real TypeScript math with Node's test runner, without another runtime dependency.
require.extensions[".ts"] = (module, filename) => {
  const source = fs.readFileSync(filename, "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  });
  const resolved = outputText.replace(/require\(["']@\/([^"']+)["']\)/g, (_, specifier) => "require(" + JSON.stringify(require("node:path").resolve(__dirname, "..", specifier)) + ")");
  module._compile(resolved, filename);
};

const { calcPaycheck } = require("../lib/paycheck.ts");
const { calcBonusTax } = require("../lib/tools/bonus-tax-calculator.ts");
const { calcMortgage, calcCompoundInterest, calcDebtPayoff, calcAge, parseDate } = require("../lib/calc.ts");

test("overtime deduction uses the selected IRS year/status and only the FLSA premium",()=>{
  const {calcOvertimeDeduction:calc,federalSavings}=require("../lib/tools/no-tax-on-overtime-calculator.ts");
  const defaults={mode:"hours",hourlyRate:25,overtimeHoursPerWeek:5,weeks:50,multiplier:1.5,magi:70000,status:"single",taxYear:2026};
  const result=calc(defaults);
  near(result.totalOvertimePay,9375);near(result.qualifiedOvertime,3125);near(result.taxSaved,687.5);
  near(calc({...defaults,multiplier:2}).qualifiedOvertime,3125);
  near(calc({...defaults,mode:"total",totalOvertimePay:20000,multiplier:2}).qualifiedOvertime,5000);
  const premium={mode:"premium",premium:5000,magi:66500,status:"single"};
  near(calc({...premium,taxYear:2025}).taxSaved,827.5);
  near(calc({...premium,taxYear:2026}).taxSaved,600);
  near(calc({...premium,magi:70000,status:"hoh",taxYear:2026}).taxSaved,600);
  near(calc({...premium,magi:151000}).deduction,4900);
  near(calc({...premium,magi:150999}).deduction,5000);
  near(calc({...premium,premium:20000,magi:320500,status:"mfj"}).deduction,18000);
  near(calc({...premium,premium:20000,magi:275000}).deduction,0);
  near(calc({...premium,status:"mfs"}).taxSaved,0);
  near(federalSavings(100000,5000,"mfs").taxSaved,0);
  near(calc({...premium,premium:0}).taxSaved,0);
});

const paycheck = {
  grossAnnual: 100_000, payPeriodsPerYear: 26, status: "single",
  stateCode: "NJ", retirementPercent: 0, otherPretaxAnnual: 0,
};
const bonus = {
  bonus: 10_000, salary: 200_000, payPeriodsPerYear: 26, status: "single",
  stateCode: "NJ", method: "flat", ytdWages: 0, ytdSupplemental: 0,
};
const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 0.005, `${actual} != ${expected}`);

test("loan schedules conserve principal and interest across rates, balances and terms",()=>{
  const {calcAutoLoan}=require("../lib/calc.ts");
  for(const principal of [1,1000,350000,100000000]) for(const rate of [0,0.000001,6.5,30]) for(const months of [1,12,360,600]) {
    const result=calcMortgage({principal,annualRatePercent:rate,yearsLeft:months/12,extraMonthly:0,extraYearly:0,oneTime:0});
    // Sub-cent residuals are intentionally settled early on very small loans.
    assert.ok(result.base.months<=months,JSON.stringify({principal,rate,months,actual:result.base.months,last:result.monthly.base.slice(-2)}));
    if(principal>=1000) assert.equal(result.base.months,months);
    const rows=result.monthly.base;
    near(rows.reduce((sum,row)=>sum+row.principal,0),principal);
    near(rows.reduce((sum,row)=>sum+row.interest,0),result.base.totalInterest);
    near(rows.reduce((sum,row)=>sum+row.payment,0),principal+result.base.totalInterest);
    assert.ok(rows.every(row=>row.balance>=0&&row.principal>=0&&row.interest>=0));
    assert.ok(rows.every(row=>row.extraPrincipal===0));
  }
  for(const rate of [0,7.2,40]) for(const term of [1,36,120]) {
    const loan=calcAutoLoan({vehiclePrice:35000,downPayment:3000,tradeInValue:8000,amountOwedOnTrade:10000,salesTaxPercent:6.5,fees:600,annualRatePercent:rate,termMonths:term,taxCreditOnTradeIn:true});
    near(loan.monthlyPayment*term,loan.loanAmount+loan.totalInterest);
    near(loan.totalCostOfVehicle,35000+loan.salesTax+600+loan.totalInterest);
  }
});

test("South Carolina SCIAD follows official 2026 single and joint phase-out boundaries", () => {
  const base={...paycheck,stateCode:"SC"};
  for(const [income,tax] of [[40000,497.5],[67500,2160],[95000,3983.5],[100000,4244]]) near(calcPaycheck({...base,grossAnnual:income}).stateTax,tax);
  for(const [income,tax] of [[80000,1639],[135000,5286],[190000,8933]]) near(calcPaycheck({...base,status:"married",grossAnnual:income}).stateTax,tax);
  // Contributions reduce the AGI used for phase-out as well as the taxable base.
  near(calcPaycheck({...base,grossAnnual:100000,retirementPercent:10}).stateTax,3651.95454545);
});

test("Utah statutory CPI credit phases out instead of always subtracting the full credit", () => {
  const {UTAH_CREDIT_BASE_2026}=require("../lib/paycheck.ts");
  assert.equal(UTAH_CREDIT_BASE_2026,18696);
  near(calcPaycheck({...paycheck,stateCode:"UT",grossAnnual:30000}).stateTax,515.952);
  near(calcPaycheck({...paycheck,stateCode:"UT",grossAnnual:100000}).stateTax,4450);
  near(calcPaycheck({...paycheck,stateCode:"UT",status:"married",grossAnnual:200000}).stateTax,8900);
});

test("California uses 2026 brackets and phases out the personal credit on federal AGI", () => {
  const { statePersonalCredit } = require("../lib/paycheck.ts");
  const { STATES } = require("../lib/tax2026.ts");
  const state = STATES.find(({ code }) => code === "CA");
  const base = { ...paycheck, stateCode: "CA" };
  near(calcPaycheck({ ...base, grossAnnual: 17_356 }).stateTax, 0);
  near(calcPaycheck({ ...base, grossAnnual: 33_057 }).stateTax, 270.58);
  near(calcPaycheck({ ...base, status: "married", grossAnnual: 66_114 }).stateTax, 541.16);
  assert.equal(statePersonalCredit(state, "single", 260_778), 158);
  assert.equal(statePersonalCredit(state, "single", 260_779), 152);
  assert.equal(statePersonalCredit(state, "married", 521_562), 304);
  assert.equal(statePersonalCredit(state, "married", 1_000_000), 0);
  const hsa = { ...base, grossAnnual: 261_778, otherPretaxAnnual: 1_000, hsaAnnual: 1_000 };
  near(calcPaycheck(hsa).stateTax, calcPaycheck({ ...base, grossAnnual: 261_778 }).stateTax - 6);
});

test("all state engines remain finite across zero, ordinary and high wages",()=>{
  const {STATES}=require("../lib/tax2026.ts");
  for(const s of STATES) for(const grossAnnual of [0,15000,40000,100000,1000000]) for(const status of ["single","married"]){
    const r=calcPaycheck({...paycheck,stateCode:s.code,grossAnnual,status});
    assert.ok(Number.isFinite(r.net)&&r.net>=0&&r.net<=grossAnnual,`${s.code}/${grossAnnual}/${status}`);
    assert.ok(Number.isFinite(r.stateTax)&&r.stateTax>=0);
  }
});

test("NJ excludes traditional 401(k) deferrals from state wages; PA does not", () => {
  const before = calcPaycheck(paycheck);
  const after = calcPaycheck({ ...paycheck, retirementPercent: 10 });
  // Both wage amounts remain in NJ's 6.37% bracket: $10,000 x 6.37%.
  near(before.stateTax - after.stateTax, 637);
  near(before.socialSecurity, after.socialSecurity);
  const pa = { ...paycheck, stateCode: "PA" };
  near(calcPaycheck(pa).stateTax, calcPaycheck({ ...pa, retirementPercent: 10 }).stateTax);
});

test("NJ HSA contributions still receive no state exclusion", () => {
  near(calcPaycheck(paycheck).stateTax,
    calcPaycheck({ ...paycheck, otherPretaxAnnual: 4_000, hsaAnnual: 4_000 }).stateTax);
});

test("bonus state payroll caps use wages already paid, not full-year salary", () => {
  // NJ UI/WF/SWF .425%, TDI .19%, FLI .23%; all caps have room at the start of the year.
  near(calcBonusTax(bonus).statePayroll, 84.5);
  near(calcBonusTax({ ...bonus, salary: 30_000, ytdWages: 200_000 }).statePayroll, 0);
  // $4,800 UI room and full $10,000 TDI/FLI room at $40,000 YTD.
  near(calcBonusTax({ ...bonus, ytdWages: 40_000 }).statePayroll, 62.4);
});

test("bonus Social Security cap and supplemental million-dollar threshold", () => {
  const r = calcBonusTax({ ...bonus, stateCode: "TX", ytdWages: 180_000, ytdSupplemental: 995_000 });
  near(r.socialSecurity, 279);
  near(r.federal, 2_950);
});

test("Social Security caps apply per spouse, not once per household", () => {
  const r = calcPaycheck({ ...paycheck, stateCode: "TX", grossAnnual: 300_000, status: "married", spouseWages: 150_000 });
  near(r.socialSecurity, 18_600);
});

test("zero-interest mortgage pays off in the requested term and extra payments shorten it", () => {
  const r = calcMortgage({ principal: 120_000, annualRatePercent: 0, yearsLeft: 10, extraMonthly: 1_000, extraYearly: 0, oneTime: 0 });
  near(r.monthlyPayment, 1_000);
  assert.equal(r.base.months, 120);
  assert.equal(r.withExtra.months, 60);
  near(r.interestSaved, 0);
});

test("monthly mortgage schedule accounts for upfront, recurring and capped final extra payments", () => {
  const input = { principal: 300_000, annualRatePercent: 6.5, yearsLeft: 30, extraMonthly: 200, extraYearly: 2400, oneTime: 10_000 };
  const r = calcMortgage(input);
  const rows = r.monthly.withExtra;
  assert.deepEqual(rows[0], { month: 0, payment: 10_000, principal: 10_000, extraPrincipal: 10_000, interest: 0, balance: 290_000 });
  near(rows[1].interest, 290_000 * .065 / 12);
  near(rows[1].extraPrincipal, 200);
  near(rows[12].extraPrincipal, 2600);
  assert.equal(rows.length, r.withExtra.months + 1);
  near(rows.reduce((total, row) => total + row.interest, 0), r.withExtra.totalInterest);
  near(rows.reduce((total, row) => total + row.principal, 0), input.principal);
  near(rows.at(-1).balance, 0);
  assert.ok(rows.at(-1).extraPrincipal <= input.extraMonthly);
  assert.ok(r.monthly.base.every((row) => row.extraPrincipal === 0));

  const paid = calcMortgage({ ...input, oneTime: 350_000 });
  assert.equal(paid.withExtra.months, 0);
  assert.deepEqual(paid.monthly.withExtra, [{ month: 0, payment: 300_000, principal: 300_000, extraPrincipal: 300_000, interest: 0, balance: 0 }]);
});

test("compound interest agrees with the closed form for monthly end-of-period deposits", () => {
  const r = calcCompoundInterest({ principal: 10_000, monthlyContribution: 300, annualRatePercent: 6, years: 10, compoundsPerYear: 12, annualIncreasePercent: 0 });
  const growth = (1 + .06 / 12) ** 120;
  near(r.futureValue, 10_000 * growth + 300 * (growth - 1) / (.06 / 12));
});

test("debt payoff rolls freed minimum payments into the next debt", () => {
  const r = calcDebtPayoff([
    { name: "Small", balance: 100, annualRatePercent: 0, minPayment: 100 },
    { name: "Large", balance: 300, annualRatePercent: 0, minPayment: 100 },
  ], 0);
  assert.equal(r.snowball.months, 2);
  assert.equal(r.minimumOnly.months, 3);
});

test("age calculation rejects impossible dates and handles leap-day birthdays", () => {
  assert.equal(parseDate("2026-02-31"), null);
  const r = calcAge(new Date(2000, 1, 29), new Date(2026, 1, 28));
  assert.equal(r.years, 26);
  assert.equal(r.daysToBirthday, 0);
});


const { calcCreditCard, amortize } = require("../lib/calc.ts");
const { encodeDebtRows, decodeDebtRows, MAX_DEBT_STATE_LENGTH } = require("../lib/debt-state.ts");
const { sanitizeToolValues } = require("../lib/tool-state-values.ts");
const { searchTools } = require("../lib/tool-search.ts");
const { TOOLS } = require("../lib/site.ts");

test("temporary first-year debt growth can still repay after priorities change", () => {
  const r = calcDebtPayoff([
    { name: "High APR", balance: 10000, annualRatePercent: 60, minPayment: 100 },
    { name: "Lower APR", balance: 1000, annualRatePercent: 12, minPayment: 1 },
  ], 404).avalanche;
  assert.equal(r.months, 105);
  near(r.totalInterest, 41650.051158721646);
  assert.equal(r.timeline.at(-1).y, 0);
});

test("annual extra payments are considered before declaring a loan unpayable", () => {
  const r=amortize({principal:1200,annualRatePercent:12,payment:0,extraYearly:2000});
  assert.equal(r.months,12);
  near(r.totalInterest,1200*(1.01**12-1));
  assert.equal(r.balances.at(-1).y,0);
});

test("payoff on the final permitted month is not mistaken for a simulation timeout", () => {
  assert.equal(amortize({principal:1200,annualRatePercent:0,payment:1}).months,1200);
  assert.equal(calcDebtPayoff([{name:"Long",balance:1200,annualRatePercent:0,minPayment:1}],0).avalanche.months,1200);
  assert.equal(calcDebtPayoff([{name:"Unpaid",balance:1200,annualRatePercent:12,minPayment:0}],0).avalanche.months,Infinity);
});

test("invalid card goals never turn silently into a different repayment duration", () => {
  for(const goalMonths of [0,-1,.5,601,NaN,Infinity]) {
    const r=calcCreditCard({balance:1200,aprPercent:0,mode:"goal",monthlyPayment:0,goalMonths});
    assert.match(r.inputError,/whole number/);
    assert.ok(Number.isNaN(r.plan.months));
  }
  const valid=calcCreditCard({balance:1200,aprPercent:0,mode:"goal",monthlyPayment:0,goalMonths:12});
  assert.equal(valid.inputError,undefined); near(valid.payment,100); assert.equal(valid.plan.months,12);
});

test("card inputs reject invalid balances and APR rather than hiding a clamp", () => {
  const base={balance:1200,aprPercent:0,mode:"payment",monthlyPayment:100,goalMonths:12};
  for(const patch of [{balance:-1},{balance:NaN},{aprPercent:81},{aprPercent:-1},{monthlyPayment:NaN}]) {
    assert.ok(calcCreditCard({...base,...patch}).inputError);
  }
});

test("all 15 debt rows survive shared URLs, stored sessions and saved plans", () => {
  const rows=Array.from({length:15},(_,i)=>({name:"Debt "+i+" & long name",balance:String(1234+i),rate:"17.25",min:"42.50"}));
  const d=encodeDebtRows(rows);
  assert.ok(d.length>200 && d.length<MAX_DEBT_STATE_LENGTH);
  const defaults={d:"Default~100~5~10",x:"250",s:"avalanche"};
  const allowed={s:["snowball","avalanche"]};
  const rules={d:{maxLength:MAX_DEBT_STATE_LENGTH,valid:s=>decodeDebtRows(s)!==null}};
  const values={d,x:"404",s:"snowball"};
  for(const source of [Object.fromEntries(new URLSearchParams(new URLSearchParams(values).toString())),JSON.parse(JSON.stringify(values))]) {
    const clean=sanitizeToolValues(defaults,source,allowed,rules);
    assert.deepEqual(clean.rejected,[]);
    assert.deepEqual(decodeDebtRows(clean.values.d),rows);
    assert.equal(clean.values.x,"404");
  }
});

test("invalid shared fields are reported, not silently accepted or truncated", () => {
  const defaults={d:"Default~100~5~10",x:"250",s:"avalanche"};
  const rules={d:{maxLength:MAX_DEBT_STATE_LENGTH,valid:s=>decodeDebtRows(s)!==null}};
  for(const d of ["broken",Array(16).fill("A~1~2~3").join("|"),"A~NaN~2~3","A".repeat(5000)]) {
    const result=sanitizeToolValues(defaults,{d,s:"invalid",unknown:"ignored"},{s:["avalanche"]},rules);
    assert.deepEqual(result.rejected,["d","s"]);
    assert.deepEqual(result.values,{});
  }
  assert.equal(sanitizeToolValues({x:"1"},{x:"9".repeat(201)}).rejected[0],"x");
});

test("homepage and global search match multiword queries and letters s consistently", () => {
  for(const query of ["car loan"," CAR   LOAN ","car\tloan"]) assert.ok(searchTools(TOOLS,query).some(t=>t.slug==="auto-loan-calculator"));
  assert.ok(searchTools(TOOLS,"salary").some(t=>t.slug==="salary-to-hourly-calculator"));
  assert.equal(searchTools(TOOLS,"a completely unknown calculator phrase").length,0);
  assert.equal(searchTools(TOOLS,"").length,Math.min(8,TOOLS.length));
});


test("fractional-year mortgage and savings plans use their actual month count", () => {
  const mortgage=calcMortgage({principal:1200,annualRatePercent:0,yearsLeft:.5,extraMonthly:0,extraYearly:0,oneTime:0});
  near(mortgage.monthlyPayment,200); assert.equal(mortgage.base.months,6);
  const savings=calcCompoundInterest({principal:1200,monthlyContribution:100,annualRatePercent:0,years:.5,compoundsPerYear:12,annualIncreasePercent:0});
  near(savings.futureValue,1800); assert.equal(savings.yearly.at(-1).x,.5);
});

test("gift lists restore beyond 200 characters and numeric input keeps its meaning", () => {
  const {encodeGiftRows,cleanGiftAmount,validGiftState,MAX_GIFT_STATE_LENGTH}=require("../lib/gift-state.ts");
  const g=encodeGiftRows(Array.from({length:10},()=>({name:"Long name 12",amount:"9999999.99"})));
  assert.ok(g.length>200);
  const result=sanitizeToolValues({g:""},{g},undefined,{g:{maxLength:MAX_GIFT_STATE_LENGTH,valid:validGiftState}});
  assert.deepEqual(result.rejected,[]); assert.equal(result.values.g,g);
  assert.equal(cleanGiftAmount("1e3"),"1000"); assert.equal(cleanGiftAmount("-12"),"0");
  assert.equal(cleanGiftAmount("1234.56"),"1234.56"); assert.equal(validGiftState("A~not-a-number"),false);
});

test("IRS Schedule 1-A rounds tips/overtime phaseouts down and car-interest phaseouts up", () => {
  // Final IRS 2025 Schedule 1-A lines 11,19,28; do not share the wrong rounding helper.
  const {applyCapAndPhaseOut}=require("../lib/tools/no-tax-on-overtime-calculator.ts");
  const {carLoanPhaseOut}=require("../lib/tools/car-loan-interest-deduction-calculator.ts");
  assert.equal(applyCapAndPhaseOut(1000,12500,150001,150000).deduction,1000);
  assert.equal(applyCapAndPhaseOut(1000,12500,151000,150000).deduction,900);
  assert.equal(carLoanPhaseOut(1000,100001,"single").deduction,800);
});

test("remaining calculator engines retain their normal examples and eligibility boundaries", () => {
  const c=require("../lib/calc.ts");
  near(c.calcAutoLoan({vehiclePrice:12000,downPayment:0,tradeInValue:0,amountOwedOnTrade:0,salesTaxPercent:0,fees:0,annualRatePercent:0,termMonths:12,taxCreditOnTradeIn:false}).monthlyPayment,1000);
  near(c.calcSalary({mode:"salary",amount:65000,hoursPerWeek:40,weeksPerYear:52,overtimeHoursPerWeek:0}).hourly,31.25);
  near(c.calcTip({bill:86.4,tipPercent:20,people:3,roundUp:false}).perPerson,34.56);
  near(c.percentOf(20,150),30); assert.ok(Number.isNaN(c.whatPercent(10,0)));
  const {calcOvertime}=require("../lib/tools/overtime-calculator.ts");
  const overtime=calcOvertime({hourlyRate:25,hoursPerWeek:50,multiplier:1.5,weeks:52,status:"single",stateCode:"TX"});
  near(overtime.weeklyGross,1375); near(overtime.premiumPerWeek,125);
  const {calcOvertimeDeduction}=require("../lib/tools/no-tax-on-overtime-calculator.ts");
  near(calcOvertimeDeduction({mode:"premium",premium:5000,magi:75000,status:"single"}).deduction,5000);
  const {calcTipsDeduction}=require("../lib/tools/no-tax-on-tips-calculator.ts");
  near(calcTipsDeduction({tips:10000,listedOccupation:true,selfEmployed:true,netProfit:5000,magi:75000,status:"single"}).deduction,5000);
  near(calcTipsDeduction({tips:10000,listedOccupation:false,selfEmployed:false,magi:75000,status:"single"}).deduction,0);
  const {calcSeniorDeduction}=require("../lib/tools/senior-deduction-calculator.ts");
  near(calcSeniorDeduction({status:"mfj",magi:150000,you65:true,spouse65:true}).total,12000);
  const {calcCola}=require("../lib/tools/social-security-cola-calculator.ts");
  near(calcCola({benefit:1000,colaPercent:3.6,partBNow:0,partBNext:0,holdHarmless:false}).newBenefit,1036);
  const {calcHsa}=require("../lib/tools/hsa-calculator.ts");
  const hsa=calcHsa({year:2026,coverage:"self",age55:false,yourContribution:4000,employerContribution:500,viaPayroll:true,income:75000,status:"single",stateCode:"CA",startBalance:0,years:0,returnPercent:0});
  near(hsa.excess,100); near(hsa.stateSaved,0); assert.ok(hsa.federalSaved>0);
  const {calcHolidayBudget}=require("../lib/tools/holiday-budget-calculator.ts");
  const holiday=calcHolidayBudget({gifts:[{name:"A",amount:100}],travel:200,food:100,decorations:50,other:0,budget:500,alreadySaved:100,today:new Date(2026,9,30),target:new Date(2026,11,25),paychecksPerYear:26});
  near(holiday.total,450); near(holiday.stillToSave,350);
});
test("near-zero loan rates retain the zero-interest limit without Infinity", () => {
  const { amortizedPayment, calcAutoLoan } = require("../lib/calc.ts");
  for (const rate of [0, 1e-14, 1e-10, 0.000001]) {
    near(amortizedPayment(300000, rate, 360), 300000 / 360);
    const r = calcMortgage({principal:300000, annualRatePercent:rate, yearsLeft:30, extraMonthly:0, extraYearly:0, oneTime:0});
    assert.equal(r.base.months, 360);
    assert.ok(Number.isFinite(r.base.totalInterest));
    const auto = calcAutoLoan({vehiclePrice:30000,downPayment:0,tradeInValue:0,amountOwedOnTrade:0,salesTaxPercent:0,fees:0,annualRatePercent:rate,termMonths:60,taxCreditOnTradeIn:false});
    near(auto.monthlyPayment, 500);
    const card = calcCreditCard({balance:6000,aprPercent:rate,mode:"goal",monthlyPayment:0,goalMonths:60});
    near(card.payment, 100);
    assert.equal(card.plan.months, 60);
  }
});

test("bonus state estimate includes county tax and warns when the county rate is unknown", () => {
  const b={bonus:10_000,salary:80_000,payPeriodsPerYear:26,status:"single",method:"flat",ytdWages:0,ytdSupplemental:0};
  const md=calcBonusTax({...b,stateCode:"MD"});
  near(md.state,795);
  assert.match(md.stateNote,/including county income tax/);
  const ind=calcBonusTax({...b,stateCode:"IN"});
  near(ind.state,295);
  assert.match(ind.stateNote,/county income tax is not included/);
  assert.doesNotMatch(calcBonusTax({...b,stateCode:"IL"}).stateNote,/county/);
});

test("card goal mode pays off on schedule even at very high APRs", () => {
  for(const aprPercent of [60,70,80]) {
    const r=calcCreditCard({balance:5000,aprPercent,mode:"goal",monthlyPayment:0,goalMonths:600});
    assert.equal(r.plan.months,600);
    near(r.plan.totalInterest,r.payment*600-5000);
    assert.equal(r.plan.balances.at(-1).y,0);
  }
  assert.equal(calcCreditCard({balance:5000,aprPercent:70,mode:"payment",monthlyPayment:291,goalMonths:12}).plan.months,Infinity);
});

test("paycheck registry example matches the page defaults", () => {
  const r=calcPaycheck({grossAnnual:75_000,payPeriodsPerYear:26,status:"single",stateCode:"CA",retirementPercent:5,otherPretaxAnnual:1800});
  const ex=TOOLS.find((t)=>t.slug==="paycheck-calculator").example.output;
  assert.equal(ex,`$${Math.round(r.net/26).toLocaleString("en-US")} per paycheck`);
});

test("2027 federal paycheck uses Rev. Proc. 2026-35, SSA 2027 wage base and the 2027 401(k) limit",()=>{
  const base={payPeriodsPerYear:26,status:"single",stateCode:"TX",retirementPercent:0,otherPretaxAnnual:0,taxYear:2027};
  // Rev. Proc. 2026-35 Table 3: taxable 83,400 -> 5,987 + 22% x (83,400 - 52,025) = 12,889.50
  const r=calcPaycheck({...base,grossAnnual:100_000});
  near(r.federalTaxable,83_400); near(r.federalTax,12_889.5); assert.equal(r.taxYear,2027);
  // Table 1 (married): taxable 166,800 -> 11,974 + 22% x (166,800 - 104,050) = 25,779
  near(calcPaycheck({...base,status:"married",grossAnnual:200_000}).federalTax,25_779);
  // Social Security stops at $192,300 in 2027 (184,500 in 2026)
  near(calcPaycheck({...base,grossAnnual:250_000}).socialSecurity,192_300*0.062);
  near(calcPaycheck({...base,taxYear:2026,grossAnnual:250_000}).socialSecurity,184_500*0.062);
  // 401(k) limit 25,500 in 2027
  const k=calcPaycheck({...base,grossAnnual:300_000,retirementPercent:20});
  near(k.retirement,25_500); assert.equal(k.retirementCapped,true); near(k.retirementLimit,25_500);
  // No taxYear = 2026, same as before
  near(calcPaycheck({...base,taxYear:undefined,grossAnnual:100_000}).federalTax,calcPaycheck({...base,taxYear:2026,grossAnnual:100_000}).federalTax);
  // State tax does not change with the federal year
  near(calcPaycheck({...base,stateCode:"CA",grossAnnual:90_000}).stateTax,calcPaycheck({...base,stateCode:"CA",taxYear:2026,grossAnnual:90_000}).stateTax);
});

test("public calculator dates start at release and retain later edits", () => {
  const { publicUpdated, ALL_TOOLS } = require("../lib/site.ts");
  const tool = { ...ALL_TOOLS[0], added: "2026-11-16", updated: "2026-10-30" };
  assert.equal(publicUpdated(tool), "2026-11-16");
  assert.equal(publicUpdated({ ...tool, updated: "2026-12-01" }), "2026-12-01");
});

test("state CSV includes all 204 single-filer estimates and ties in the summaries", () => {
  const { studyCsv, SALARIES, comparisons } = require("../lib/state-study.ts");
  const [header, ...lines] = studyCsv().trim().split("\r\n");
  assert.equal(lines.length, 51);
  assert.equal(new Set(lines.map(line => line.split(",")[0])).size, 51);
  assert.deepEqual(SALARIES, [50000, 75000, 100000, 150000]);
  assert.ok(header.endsWith("net_usd_2026_single_gross_150000"));
  for (const line of lines) {
    const [stateCode, name, year, ...nets] = line.split(",");
    assert.ok(name);
    assert.match(year, /^20\d\d$/);
    assert.deepEqual(nets, SALARIES.map(grossAnnual => calcPaycheck({
      stateCode, grossAnnual, payPeriodsPerYear: 26, status: "single",
      retirementPercent: 0, otherPretaxAnnual: 0,
    }).net.toFixed(2)));
  }
  assert.match(comparisons[1].highest, /Florida/);
  assert.match(comparisons[1].highest, /Nevada/);
});

test("mortgage target chooses the minimum whole cents with the same loan schedule", () => {
  const { mortgageGoalExtra } = require("../lib/calc.ts");
  const loan = { principal: 300000, yearsLeft: 30, annualRatePercent: 6.5, oneTime: 0, extraMonthly: 200, extraYearly: 0 };
  for (const years of [10, 15, 20]) {
    for (const input of [loan, {...loan, annualRatePercent: 0}, {...loan, extraYearly: 3750, oneTime: 15000}]) {
      const extra = mortgageGoalExtra(input, years);
      assert.ok(extra !== null && extra >= 0);
      assert.ok(calcMortgage({...input, extraMonthly: extra}).withExtra.months <= years * 12);
      if (extra > 0) assert.ok(calcMortgage({...input, extraMonthly: extra - 0.01}).withExtra.months > years * 12);
    }
  }
  assert.equal(mortgageGoalExtra({...loan, oneTime: 300000}, 15), 0);
  assert.equal(mortgageGoalExtra({...loan, extraYearly: 100000}, 15), 0);
  assert.equal(mortgageGoalExtra({...loan, principal: -1}, 15), null);
  assert.equal(mortgageGoalExtra(loan, 0), null);
});

test("split checks allocate leftover cents without changing the tip", () => {
  const {calcTip} = require("../lib/calc.ts");
  const check = {bill: 50, tipPercent: 18, people: 3, roundUp: false};
  const split = calcTip(check);
  assert.deepEqual([split.total, split.lowerShare, split.higherShare, split.higherCount], [59, 19.66, 19.67, 2]);
  assert.equal(calcTip({...check, roundUp: true}).tip, 10);
  assert.equal(calcTip({...check, bill: 1.25, tipPercent: 10}).tip, 0.13);
  for (let people = 1; people <= 100; people++) {
    const r = calcTip({...check, bill: 86.4, people});
    near(r.total, r.lowerShare * (people - r.higherCount) + r.higherShare * r.higherCount);
    near(r.total, 101.95);
  }
});

test("reverse discount rejects unrecoverable prices", () => {
  const {beforeDiscount} = require("../lib/calc.ts");
  assert.equal(beforeDiscount(80, 20), 100);
  assert.equal(beforeDiscount(15, 0), 15);
  assert.equal(beforeDiscount(0, 100), null);
  assert.equal(beforeDiscount(-5, 20), null);
});
