// Checks the customer use (electricity bill) against solar production.
// Run: node scripts/check-usage.mts
import { DEFAULT_USAGE, hasUsage, matchUsage, usageKwh } from '../src/lib/usage.ts';

let fail = 0;
const ok = (name: string, cond: boolean, got?: unknown) => {
  if (!cond) fail++;
  console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}${cond || got === undefined ? '' : `  (got ${JSON.stringify(got)})`}`);
};
const near = (a: number, b: number, e = 1e-6) => Math.abs(a - b) < e;
const usd = { value: 0.2, currency: 'USD' as const };
const riel = { value: 800, currency: 'KHR' as const };

ok('nothing entered → no use', !hasUsage(DEFAULT_USAGE, usd));
ok('average kWh fills all 12 months', usageKwh({ ...DEFAULT_USAGE, avg: 300 }, usd).every((v) => v === 300));
ok('bill amount in $ → kWh', near(usageKwh({ ...DEFAULT_USAGE, unit: 'bill', avg: 60 }, usd)[0], 300));
ok('bill amount in riel → kWh', near(usageKwh({ ...DEFAULT_USAGE, unit: 'bill', avg: 240000 }, riel)[5], 300));
const months = [200, 210, 260, 320, 330, 300, 280, 270, 250, 230, 210, 200];
ok('month by month keeps each bill', usageKwh({ ...DEFAULT_USAGE, mode: 'monthly', months }, usd).join() === months.join());
ok('negative or empty months count as 0', usageKwh({ ...DEFAULT_USAGE, mode: 'monthly', months: [-5, NaN] }, usd).slice(0, 3).join() === '0,0,0');
ok('bill mode with no price → 0, no crash', usageKwh({ ...DEFAULT_USAGE, unit: 'bill', avg: 50 }, { value: 0, currency: 'USD' })[0] === 0);

// 5 kWp making 600 kWh every month for a house using 300 kWh.
const big = matchUsage(Array(12).fill(300), Array(12).fill(600), 5, 550, usd);
ok('solar above use covers 100 %', near(big.coverage, 1) && near(big.billAfter, 0));
ok('surplus is what is not needed', near(big.surplus[0], 300));
ok('saving = bill before when fully covered', near(big.saving, 300 * 12 * 0.2) && near(big.billBefore, big.saving));

const small = matchUsage(Array(12).fill(300), Array(12).fill(150), 1.1, 550, usd);
ok('half the use → 50 % covered', near(small.coverage, 0.5));
ok('grid buys the rest', near(small.grid[0], 150) && near(small.billAfter, 150 * 12 * 0.2));
ok('system size to cover the use', near(small.neededKwp, 2.2) && small.neededPanels === 4, [small.neededKwp, small.neededPanels]);

const mixed = matchUsage([100, 400, ...Array(10).fill(0)], [300, 300, ...Array(10).fill(0)], 1, 500, usd);
ok('covered month by month, not over the year', near(mixed.yearCovered, 400) && near(mixed.coverage, 0.8));
ok('no panels → no size advice, no crash', matchUsage(Array(12).fill(100), Array(12).fill(0), 0, 550, usd).neededPanels === 0);

if (fail) { console.log(`\n${fail} customer use check(s) failed`); process.exit(1); }
console.log('\nAll customer use checks passed');
