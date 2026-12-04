// Room air conditioner sizing (BTU/h) for a hot, humid climate such as Cambodia.
//
// Rule-of-thumb heat-load estimate, the way installers in South-East Asia size split units:
//   room       = floor area (m²) × base BTU/h per m² for the room use, × sun factor, × ceiling factor
//   + people   = 600 BTU/h per person (sensible + latent heat of an adult at rest)
//   + kitchen  = 4,000 BTU/h when cooking happens in the room (ENERGY STAR guidance)
//   + devices  = electrical watts × 3.412 (every watt used in the room ends up as heat)
// The unit is the smallest standard size that covers the load; very large rooms get several units.

export type RoomUse = 'bedroom' | 'living' | 'office' | 'shop';
export type SunLevel = 'shaded' | 'normal' | 'sunny';
export type AcType = 'inverter' | 'standard';

export interface BtuInput {
  length: number; // m
  width: number; // m
  height: number; // m, floor to ceiling
  use: RoomUse;
  sun: SunLevel;
  people: number;
  kitchen: boolean;
  devicesW: number; // TV, computers, lights… in the room (W)
  acType: AcType;
  hours: number; // hours a day the air conditioner runs
}

export const DEFAULT_BTU: BtuInput = {
  length: 4, width: 3, height: 3, use: 'bedroom', sun: 'normal', people: 2, kitchen: false, devicesW: 100, acType: 'inverter', hours: 8,
};

/** BTU/h per m² of floor at a 3 m ceiling, before sun and people. */
export const BASE_PER_M2: Record<RoomUse, number> = { bedroom: 600, living: 650, office: 650, shop: 750 };
/** Shaded (trees, buildings, floors above) · normal · sunny (west windows, roof directly above, large glass). */
export const SUN_FACTOR: Record<SunLevel, number> = { shaded: 0.9, normal: 1, sunny: 1.2 };
export const PER_PERSON = 600;
export const KITCHEN = 4000;
export const W_TO_BTU = 3.412;
/** Typical coefficient of performance (cooling out / electricity in) at Cambodian outdoor temperatures. */
export const COP: Record<AcType, number> = { inverter: 3.6, standard: 2.8 };
/** Inverter units slow down once the room is cool; fixed-speed units cycle on and off. Share of the time at full power. */
const DUTY: Record<AcType, number> = { inverter: 0.6, standard: 0.75 };

/** Common split-unit sizes and the horsepower name used in shops. */
export const SIZES: { btu: number; hp: string }[] = [
  { btu: 9000, hp: '1' },
  { btu: 12000, hp: '1.5' },
  { btu: 18000, hp: '2' },
  { btu: 24000, hp: '2.5' },
  { btu: 30000, hp: '3' },
  { btu: 36000, hp: '4' },
];

export interface BtuResult {
  area: number; // m²
  volume: number; // m³
  parts: { room: number; people: number; kitchen: number; devices: number };
  load: number; // BTU/h needed
  kw: number; // cooling kW needed
  units: number; // how many air conditioners
  size: { btu: number; hp: string }; // each unit
  inputW: number; // electricity while running at full power, all units
  dayKwh: number; // estimated electricity per day
}

const pos = (v: number) => (Number.isFinite(v) && v > 0 ? v : 0);

export function sizeRoom(i: BtuInput): BtuResult {
  const area = pos(i.length) * pos(i.width);
  const height = pos(i.height) || 3;
  const ceiling = Math.min(1.5, Math.max(0.9, height / 3)); // higher rooms hold more air to cool
  const room = area * BASE_PER_M2[i.use] * SUN_FACTOR[i.sun] * ceiling;
  const people = Math.round(pos(i.people)) * PER_PERSON;
  const kitchen = i.kitchen ? KITCHEN : 0;
  const devices = pos(i.devicesW) * W_TO_BTU;
  const load = Math.round(room + people + kitchen + devices);

  // One unit up to the largest size; beyond that, split the load over several units of the same size.
  const largest = SIZES[SIZES.length - 1].btu;
  const units = load > largest ? Math.ceil(load / SIZES[3].btu) : 1;
  const each = load / units;
  const size = SIZES.find((s) => s.btu >= each) ?? SIZES[SIZES.length - 1];

  const inputW = (load / W_TO_BTU) / COP[i.acType];
  const dayKwh = (inputW * DUTY[i.acType] * Math.min(24, pos(i.hours))) / 1000;

  return {
    area, volume: area * height, parts: { room: Math.round(room), people, kitchen, devices: Math.round(devices) },
    load, kw: load / 3412, units, size, inputW, dayKwh,
  };
}
