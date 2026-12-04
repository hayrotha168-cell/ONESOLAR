'use client';
import { useMemo } from 'react';
import { AcType, BtuInput, DEFAULT_BTU, RoomUse, SunLevel, sizeRoom } from '@/lib/btu';
import { DEFAULT_PRICE, PRICE_KEY, Price, fmtMoney } from '@/lib/energy';
import { useStored } from '@/lib/useStored';
import { useT } from '@/lib/i18n';
import { Stat } from './Stat';
import { NumField } from './NumField';

const n0 = (v: number) => Math.round(v).toLocaleString('en-US');
const n1 = (v: number) => v.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** Room air conditioner size (BTU) from the room, sun, people and devices. */
export function AirCon() {
  const { t } = useT();
  const [p, setP] = useStored<BtuInput>('onesolar.btu', DEFAULT_BTU);
  const [price] = useStored<Price>(PRICE_KEY, DEFAULT_PRICE); // set on the Settings tab
  const set = <K extends keyof BtuInput>(k: K, v: BtuInput[K]) => setP((prev) => ({ ...prev, [k]: v }));
  const num = (k: keyof BtuInput) => (v: number) => set(k, v as never);
  const r = useMemo(() => sizeRoom(p), [p]);

  const uses: [RoomUse, string][] = [['bedroom', t.acBedroom], ['living', t.acLiving], ['office', t.acOffice], ['shop', t.acShop]];
  const suns: [SunLevel, string][] = [['shaded', t.acShaded], ['normal', t.acNormal], ['sunny', t.acSunny]];
  const types: [AcType, string][] = [['inverter', t.acInverter], ['standard', t.acStandard]];
  const sunHelp = { shaded: t.acShadedHelp, normal: t.acNormalHelp, sunny: t.acSunnyHelp }[p.sun];

  const monthCost = r.dayKwh * 30 * price.value;
  const reset = () => { if (confirm(t.confirmReset)) setP(DEFAULT_BTU); };

  return (
    <section>
      <h1>{t.acTitle}</h1>
      <p className="muted">{t.acIntro}</p>

      <form className="card grid" onSubmit={(e) => e.preventDefault()} autoComplete="off">
        <h2 className="full">{t.acRoom}</h2>
        <label>{t.acLength}<NumField inputMode="decimal" step="any" min={0} value={p.length} onValue={num('length')} /></label>
        <label>{t.acWidth}<NumField inputMode="decimal" step="any" min={0} value={p.width} onValue={num('width')} /></label>
        <label>{t.acHeight}<NumField inputMode="decimal" step={0.1} min={0} value={p.height} onValue={num('height')} /></label>
        <label>{t.acPeople}<NumField inputMode="numeric" step={1} min={0} int value={p.people} onValue={num('people')} /></label>

        <span className="full field-label">{t.acUse}</span>
        <div className="full seg seg-4" role="radiogroup" aria-label={t.acUse}>
          {uses.map(([k, label]) => (
            <button key={k} type="button" role="radio" aria-checked={p.use === k} className={p.use === k ? 'on' : ''} onClick={() => set('use', k)}>{label}</button>
          ))}
        </div>

        <span className="full field-label">{t.acSun}</span>
        <div className="full seg seg-3" role="radiogroup" aria-label={t.acSun}>
          {suns.map(([k, label]) => (
            <button key={k} type="button" role="radio" aria-checked={p.sun === k} className={p.sun === k ? 'on' : ''} onClick={() => set('sun', k)}>{label}</button>
          ))}
        </div>
        <p className="small muted full" style={{ margin: 0 }}>{sunHelp}</p>

        <label>{t.acDevices}<NumField inputMode="decimal" step="any" min={0} value={p.devicesW} onValue={num('devicesW')} /></label>
        <label className="check">
          <input type="checkbox" checked={p.kitchen} onChange={(e) => set('kitchen', e.target.checked)} />
          {t.acKitchen}
        </label>
      </form>

      <div className="card ac-result">
        <div className="small muted">{t.acNeed}</div>
        <div className="big">{n0(r.load)} <span className="unit">BTU/h</span></div>
        {r.load > 0 ? (
          <p className="ac-pick">
            {t.acPick(r.units, n0(r.size.btu), r.size.hp)}
          </p>
        ) : (
          <p className="muted">{t.acEnterRoom}</p>
        )}
        <div className="stats stats-inline">
          <Stat k={t.acArea} v={`${n1(r.area)} m²`} />
          <Stat k={t.acCooling} v={`${n1(r.kw)} kW`} />
          <Stat k={t.acPartRoom} v={n0(r.parts.room)} />
          <Stat k={t.acPartPeople} v={n0(r.parts.people)} />
          <Stat k={t.acPartDevices} v={n0(r.parts.devices)} />
          {r.parts.kitchen > 0 && <Stat k={t.acPartKitchen} v={n0(r.parts.kitchen)} />}
        </div>
      </div>

      <div className="card grid">
        <h2 className="full">{t.acPowerTitle}</h2>
        <div className="full seg" role="radiogroup" aria-label={t.acPowerTitle}>
          {types.map(([k, label]) => (
            <button key={k} type="button" role="radio" aria-checked={p.acType === k} className={p.acType === k ? 'on' : ''} onClick={() => set('acType', k)}>{label}</button>
          ))}
        </div>
        <label className="full">{t.acHours}<NumField inputMode="decimal" step={1} min={0} max={24} value={p.hours} onValue={num('hours')} /></label>
        <div className="stats full" style={{ margin: 0 }}>
          <Stat k={t.acInput} v={`${n0(r.inputW)} W`} />
          <Stat k={t.acDay} v={`${n1(r.dayKwh)} kWh`} />
          <Stat k={t.acMonth} v={fmtMoney(monthCost, price.currency)} />
        </div>
        <p className="small muted full" style={{ margin: 0 }}>{t.acPowerNote(fmtMoney(price.value, price.currency))}</p>
      </div>

      <div className="row">
        <button className="btn btn-ghost" type="button" onClick={reset}>↺ {t.resetInputs}</button>
      </div>
      <p className="small muted">{t.acMethod}</p>
    </section>
  );
}
