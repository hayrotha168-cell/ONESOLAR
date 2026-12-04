// Checks the air conditioner sizing against typical installer choices in Cambodia.
// Run: node scripts/check-btu.mts
import { DEFAULT_BTU, sizeRoom, type BtuInput } from '../src/lib/btu.ts';

let fail = 0;
const ok = (name: string, cond: boolean, got?: unknown) => {
  if (!cond) fail++;
  console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}${cond || got === undefined ? '' : `  (got ${JSON.stringify(got)})`}`);
};
const room = (o: Partial<BtuInput>) => sizeRoom({ ...DEFAULT_BTU, ...o });

const bed = room({});
ok('3×4 m bedroom, 2 people → 9,000 BTU (1 HP)', bed.size.btu === 9000 && bed.size.hp === '1' && bed.units === 1, bed);
ok('3×4 m bedroom load is 8,000–9,000', bed.load >= 8000 && bed.load <= 9000, bed.load);
ok('4×3.5 m sunny bedroom → 12,000 BTU', room({ width: 3.5, sun: 'sunny' }).size.btu === 12000, room({ width: 3.5, sun: 'sunny' }).load);
const liv = room({ length: 5, width: 4, use: 'living', people: 4, devicesW: 300 });
ok('5×4 m living room, 4 people, TV → 18,000 BTU', liv.size.btu === 18000, liv.load);
ok('shaded room needs less than sunny', room({ sun: 'shaded' }).load < room({ sun: 'sunny' }).load);
ok('higher ceiling needs more', room({ height: 4 }).load > room({ height: 3 }).load);
ok('kitchen adds 4,000', room({ kitchen: true }).load - bed.load === 4000);
ok('each person adds 600', room({ people: 3 }).load - bed.load === 600);
ok('100 W of devices adds 341', room({ devicesW: 200 }).load - bed.load === 341);
const big = room({ length: 12, width: 8, use: 'shop', people: 15, devicesW: 1500 });
ok('large shop gets several units that cover the load', big.units > 1 && big.units * big.size.btu >= big.load, big);
ok('cooling kW = BTU / 3412', Math.abs(bed.kw - bed.load / 3412) < 1e-9);
ok('inverter uses less electricity than standard', room({ acType: 'inverter' }).dayKwh < room({ acType: 'standard' }).dayKwh);
ok('9,000 BTU inverter draws about 600–800 W', bed.inputW > 600 && bed.inputW < 800, Math.round(bed.inputW));
ok('empty room → no load, no crash', room({ length: 0, width: 0, people: 0, devicesW: 0 }).load === 0);
ok('bad numbers ignored', Number.isFinite(room({ length: NaN, people: -3, hours: 99 }).dayKwh));

if (fail) { console.log(`\n${fail} air conditioner check(s) failed`); process.exit(1); }
console.log('\nAll air conditioner checks passed');
