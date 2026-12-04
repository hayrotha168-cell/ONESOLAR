// Checks reading the EDC app's usage list (OCR text) into months.
// Run: node scripts/check-edc.mts
import { parseEdcText, readingsToMonths } from '../src/lib/edcScan.ts';

let fail = 0;
const ok = (name: string, cond: boolean, got?: unknown) => {
  if (!cond) fail++;
  console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}${cond || got === undefined ? '' : `  (got ${JSON.stringify(got)})`}`);
};

// The list as the EDC app shows it (two readings per row), with Khmer text around it.
const screen = `
ប្រវត្តិប្រើប្រាស់ ១២ខែចុងក្រោយ
4.3K 4K 3K 2K 1K 0  1 2 3 4 5 6 7 8 9 10 11 12  2025 2026
06/10/2026 1,227 kWh 05/09/2026 1,726 kWh
06/08/2026 2,699 kWh 06/07/2026 2,793 kWh
05/06/2026 2,585 kWh 06/05/2026 2,569 kWh
06/04/2026 2,582 kWh 06/03/2026 2,261 kWh
06/02/2026 1,459 kWh 07/01/2026 2,073 kWh
05/12/2025 1,761 kWh 06/11/2025 1,986 kWh
`;
const r = parseEdcText(screen);
ok('finds all 12 readings', r.length === 12, r.length);
const m = readingsToMonths(r).months;
ok('October 2026 → Oct', m[9] === 1227, m[9]);
ok('January 2026 → Jan', m[0] === 2073, m[0]);
ok('December 2025 → Dec', m[11] === 1761, m[11]);
ok('every month filled', m.every((v) => v != null && v > 0), m);
ok('matches the EDC list', m.join() === '2073,1459,2261,2582,2569,2585,2793,2699,1726,1227,1986,1761', m.join());

// OCR slips.
const messy = parseEdcText('O6/1O/2026  1.227 kWh   O5/O9/2O26 1 726kWh  06/08/2026 2,699 KWH  06/07/2026 85.5 kwh');
ok('reads O as 0 and 1.227 as 1227', messy[0]?.kwh === 1227 && messy[0]?.month === 10, messy[0]);
ok('reads "1 726kWh"', messy[1]?.kwh === 1726, messy[1]);
ok('KWH in capitals', messy[2]?.kwh === 2699);
ok('small decimal use', messy[3]?.kwh === 85.5, messy[3]);
ok('impossible dates ignored', parseEdcText('45/13/2026 100 kWh').length === 0);
ok('no kWh → nothing', parseEdcText('06/10/2026 854,830 ៛').length === 0);

// Two screenshots overlapping, and an older year for the same month.
const twice = readingsToMonths(parseEdcText(screen + screen + '06/10/2025 900 kWh'));
ok('same line twice counted once', twice.used.length === 12, twice.used.length);
ok('newest year wins for a month', twice.months[9] === 1227);
ok('missing months stay empty', readingsToMonths(parseEdcText('06/10/2026 1,227 kWh')).months.filter((v) => v == null).length === 11);

if (fail) { console.log(`\n${fail} EDC scan check(s) failed`); process.exit(1); }
console.log('\nAll EDC scan checks passed');
