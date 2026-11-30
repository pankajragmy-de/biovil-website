const assert = require('node:assert/strict');
const { MODEL, generateProjectData, fmt, breakdownChartConfig, breakdownSummary } = require('../BioViL - India/dashboard/data.js');
const near = (got, want, tol, msg) => assert.ok(Math.abs(got - want) <= tol, `${msg}: got ${got}, want ${want}`);
const at = day => new Date(day + 'T12:00');

for (const [day, weeks, want] of [
  ['2026-02-28', 6,  { dung: 828,  gas: 14,  wood: 85,   woodCO2: 57,  heap: 23,  leak: 47,  net: 34 }],
  ['2026-11-13', 43, { dung: 5934, gas: 172, wood: 1025, woodCO2: 684, heap: 167, leak: 335, net: 517 }],
  ['2026-12-31', 50, { dung: 6900, gas: 191, wood: 1137, woodCO2: 759, heap: 195, leak: 389, net: 564 }],
]) {
  const r = generateProjectData(at(day));
  assert.equal(r.weeks, weeks, `${day} weeks`);
  for (const k in want) near(r.totals[k], want[k], 1, `${day} ${k}`);
  near(r.totals.net, r.totals.woodCO2 + r.totals.heap - r.totals.leak, 1e-9, `${day} net identity`);
  assert.ok(r.totals.wood <= r.weeks * MODEL.WOOD_KG_MONTH * 12 / 52.1775 + 1e-9, `${day} wood within demand`);
}
near(generateProjectData(at('2026-11-13'), 0.07).totals.net, 105, 1, 'fNRB 0.07 sensitivity');

const nov = generateProjectData(at('2026-11-13')).totals;
assert.deepEqual(breakdownChartConfig(nov).data.datasets[0].data, [nov.woodCO2, nov.heap, -nov.leak], 'breakdown chart data');
assert.ok(breakdownSummary(nov).includes(fmt(nov.net)), 'breakdown summary names the net');

const start = MODEL.START.getTime(), day = 864e5;
assert.equal(generateProjectData(new Date(start + 7 * day)).weeks, 1, 'week counts when it ends');
assert.equal(generateProjectData(new Date(start + 7 * day - 1)).weeks, 0, 'not a moment before');
assert.equal(generateProjectData(new Date(start + 10 * day)).weeks, 1, 'no partial week');

const early = generateProjectData(at('2025-12-01'));
assert.equal(early.weeks, 0);
assert.equal(early.daysActive, 0);
for (const k in early.totals) assert.equal(early.totals[k], 0, `before start ${k}`);

const later = generateProjectData(at('2027-03-01'));
assert.equal(new Set(later.labels).size, later.labels.length, 'labels unique across years');
assert.match(later.labels.at(-1), /^W\d+ [A-Z][a-z]{2} '27$/, 'label format');
assert.equal(later.months.at(-1), 1, 'last completed week starts in February');
assert.ok(Number.isFinite(later.totals.net), 'net is finite');

assert.equal(generateProjectData(new Date('nonsense')).weeks, 0, 'Invalid Date ends the loop');

assert.equal(fmt(-0), '0');
assert.equal(fmt(-0.4), '0');
assert.equal(fmt(-335), '−335');
assert.equal(fmt(1025), '1,025');

console.log('model checks passed');
