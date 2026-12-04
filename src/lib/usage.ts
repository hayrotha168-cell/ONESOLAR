// The customer's electricity use, taken from their electricity bill, compared with what the panels make.
//
// Solar covers the use month by month: the house uses up to its own consumption; anything above that is
// surplus (in Cambodia rooftop surplus is not paid for). This assumes the solar energy is used when it is
// made (daytime loads, or batteries); homes that use most power at night will cover less without batteries.

import type { Price } from './energy';

export type UsageMode = 'avg' | 'monthly';
export type UsageUnit = 'kwh' | 'bill';

export interface Usage {
  mode: UsageMode; // one average month, or each month from the bills
  unit: UsageUnit; // kWh, or the bill amount in the price currency
  avg: number;
  months: number[]; // 12 values, January first
}

export const USAGE_KEY = 'onesolar.usage';
export const DEFAULT_USAGE: Usage = { mode: 'avg', unit: 'kwh', avg: 0, months: Array(12).fill(0) };

const pos = (v: number) => (Number.isFinite(v) && v > 0 ? v : 0);

/** kWh used in each month (12 values). Bill amounts are turned into kWh with the electricity price. */
export function usageKwh(u: Usage, price: Price): number[] {
  const perKwh = pos(price.value);
  const toKwh = (v: number) => (u.unit === 'bill' ? (perKwh ? pos(v) / perKwh : 0) : pos(v));
  return Array.from({ length: 12 }, (_, i) => toKwh(u.mode === 'avg' ? u.avg : (u.months?.[i] ?? 0)));
}

export const hasUsage = (u: Usage | undefined, price: Price) => !!u && usageKwh(u, price).some((v) => v > 0);

export interface UsageMatch {
  use: number[]; // kWh used per month
  solar: number[]; // kWh made per month
  covered: number[]; // kWh of the use that solar covers
  grid: number[]; // kWh still bought from the grid
  surplus: number[]; // kWh made but not needed
  yearUse: number;
  yearSolar: number;
  yearCovered: number;
  coverage: number; // 0…1 of the yearly use
  billBefore: number; // per year, in the price currency
  billAfter: number;
  saving: number;
  /** System size that would make as much as the yearly use (for this site, tilt and shade). */
  neededKwp: number;
  neededPanels: number; // with the current panel rating
}

const sum = (a: number[]) => a.reduce((s, v) => s + v, 0);

export function matchUsage(useKwh: number[], solarKwh: number[], kWp: number, panelW: number, price: Price): UsageMatch {
  const use = useKwh.map(pos);
  const solar = Array.from({ length: 12 }, (_, i) => pos(solarKwh[i] ?? 0));
  const covered = use.map((u, i) => Math.min(u, solar[i]));
  const grid = use.map((u, i) => u - covered[i]);
  const surplus = solar.map((s, i) => s - covered[i]);
  const yearUse = sum(use), yearSolar = sum(solar), yearCovered = sum(covered);
  const perKwh = pos(price.value);
  const perKwp = kWp > 0 ? yearSolar / kWp : 0; // kWh a year from each kWp here
  const neededKwp = perKwp > 0 ? yearUse / perKwp : 0;
  return {
    use, solar, covered, grid, surplus, yearUse, yearSolar, yearCovered,
    coverage: yearUse > 0 ? yearCovered / yearUse : 0,
    billBefore: yearUse * perKwh,
    billAfter: sum(grid) * perKwh,
    saving: yearCovered * perKwh,
    neededKwp,
    neededPanels: panelW > 0 ? Math.ceil((neededKwp * 1000) / panelW) : 0,
  };
}
