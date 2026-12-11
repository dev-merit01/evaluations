const assert = require("node:assert/strict");
const { evaluate, card, workbook } = require("../web/reporting.js");
const one = (a, overrides = {}) => ({
  id: "TEST",
  title: "Fictional measure",
  direction: "Higher",
  aggregation: "Sum",
  annualTarget: 400,
  targets: [100, 100, 100, 100],
  actuals: [a, null, null, null],
  alv: 40,
  weights: { CEO: 10 },
  ...overrides,
});
const fixtures = [
  ["Zero actual", one(0), "Q1", 1],
  ["Beyond tolerance", one(89), "Q1", 2],
  ["At tolerance", one(90), "Q1", 3],
  ["At target", one(100), "Q1", 4],
  ["Below 110%", one(109.99), "Q1", 4],
  ["At 110%", one(110), "Q1", 5],
  ["Below 130%", one(129.99), "Q1", 5],
  ["At 130%", one(130), "Q1", 6],
  ["Lower first", one(90, { direction: "Lower" }), "Q1", 5],
  ["Lower top", one(70, { direction: "Lower" }), "Q1", 6],
  ["Lower tolerance", one(110, { direction: "Lower" }), "Q1", 3],
  ["Lower outside", one(111, { direction: "Lower" }), "Q1", 2],
  ["Fallback ALV", one(90, { alv: null }), "Q1", 3],
  ["Zero target", one(0, { annualTarget: 0, targets: [0, 0, 0, 0] }), "Q1", 4],
  ["Absent actual", one(null), "Q1", null],
  ["Half year sum", one(0, { actuals: [95, 85, null, null] }), "H1", 3],
  ["Missing targeted quarter", one(100), "H1", null],
  [
    "Latest closing value",
    one(0, {
      aggregation: "Latest",
      annualTarget: 100,
      targets: [60, 100, 100, 100],
      actuals: [60, 75, null, null],
    }),
    "H1",
    3,
  ],
  [
    "Latest closing missing",
    one(60, {
      aggregation: "Latest",
      annualTarget: 100,
      targets: [60, 100, 100, 100],
    }),
    "H1",
    null,
  ],
  ["FY reporting gap", one(0, { actuals: [100, null, 100, 100] }), "FY", 2],
];
for (const [name, indicator, period, expected] of fixtures) {
  const result = evaluate(indicator, period);
  assert.equal(result.score, expected, name);
  assert.ok(result.trace.length >= 5, name + " trace");
}
assert.match(evaluate(fixtures[19][1], "FY").warning, /missing \(Q2\)/);
assert.equal(
  evaluate(one(0, { actuals: [100, 100, 100, null] }), "FY").complete,
  false,
);
assert.equal(
  evaluate(one(100, { actuals: [100, null, 100, 100] }), "YTD-Q4").score,
  null,
);
assert.equal(
  evaluate(one(100, { targets: [null, 100, 100, 100] }), "Q1").score,
  null,
);
assert.equal(
  evaluate(one(0.3, { targets: [0.2, 0.2, 0.2, 0.2], annualTarget: 0.8 }), "Q1")
    .score,
  6,
);
assert.equal(
  evaluate(one(110), "Q1", {
    version: "CUSTOM",
    firstThreshold: 1.2,
    topThreshold: 1.5,
  }).score,
  4,
);
const result = card(
  [one(110, { weights: { CEO: 60 } }), one(null, { weights: { CEO: 40 } })],
  "CEO",
  "Q1",
);
assert.equal(result.coverage, 60);
assert.equal(result.score, 5);
assert.equal(result.totalWeight, 100);
const exported = workbook([
  {
    name: "Summary",
    rows: [
      ["Measure", "Score"],
      ["Demo", 4],
      ["=text", "🟢"],
    ],
  },
  { name: "summary", rows: [["Audit"]] },
]);
assert.equal(new DataView(exported.buffer).getUint32(0, true), 0x04034b50);
console.log(
  "Passed all 20 fictional scoring cases, period guards, precision, coverage and workbook smoke checks.",
);
