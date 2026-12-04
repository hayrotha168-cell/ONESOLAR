'use client';
// Solar survey → the customer's monthly electricity use from their bill, compared with what the panels make.
import { useRef, useState } from 'react';
import { useT } from '@/lib/i18n';
import { Price, fmtMoney, monthName } from '@/lib/energy';
import { ocrImages, parseEdcText, readingsToMonths } from '@/lib/edcScan';
import { Usage, UsageMatch, UsageMode, UsageUnit } from '@/lib/usage';
import { NumField } from './NumField';
import { Stat } from './Stat';

const n0 = (v: number) => Math.round(v).toLocaleString('en-US');

interface Props {
  usage: Usage;
  setUsage: (fn: (u: Usage) => Usage) => void;
  match: UsageMatch | null; // null until something is entered
  price: Price;
  panelW: number;
  panelCount: number;
  onUsePanels: (count: number) => void;
}

export function CustomerUse({ usage, setUsage, match, price, panelW, panelCount, onUsePanels }: Props) {
  const { t, lang } = useT();
  const cur = price.currency === 'KHR' ? '៛' : '$';
  const unitLabel = usage.unit === 'kwh' ? 'kWh' : cur;
  const money = (v: number) => fmtMoney(v, price.currency);
  const noPrice = usage.unit === 'bill' && !(price.value > 0);

  const modes: [UsageMode, string][] = [['avg', t.useSame], ['monthly', t.useMonthly]];
  const units: [UsageUnit, string][] = [['kwh', 'kWh'], ['bill', t.useBillAmount(cur)]];

  const setMonth = (i: number) => (v: number) =>
    setUsage((u) => {
      const months = Array.from({ length: 12 }, (_, k) => u.months?.[k] ?? 0);
      months[i] = v;
      return { ...u, months };
    });

  // Switching to month by month starts from the average, so nothing has to be typed twice.
  const setMode = (mode: UsageMode) =>
    setUsage((u) => ({
      ...u, mode,
      months: mode === 'monthly' && !(u.months ?? []).some((v) => v > 0) && u.avg > 0 ? Array(12).fill(u.avg) : u.months,
    }));

  // Scan a screenshot of the EDC app's usage list and fill the months from it.
  const fileRef = useRef<HTMLInputElement>(null);
  const [scan, setScan] = useState<{ busy: boolean; pct: number; msg: string; bad?: boolean }>({ busy: false, pct: 0, msg: '' });
  const onScan = async (files: File[]) => {
    if (!files.length) return;
    setScan({ busy: true, pct: 0, msg: t.scanReading });
    try {
      const text = await ocrImages(files, (p) => setScan((s) => ({ ...s, pct: p })));
      const { months, used } = readingsToMonths(parseEdcText(text));
      if (!used.length) { setScan({ busy: false, pct: 0, msg: t.scanNone, bad: true }); return; }
      setUsage((u) => ({
        ...u, unit: 'kwh', mode: 'monthly',
        months: months.map((v, i) => v ?? u.months?.[i] ?? 0),
      }));
      const first = used[used.length - 1], last = used[0];
      const span = `${monthName(first.month - 1, lang)} ${first.year} – ${monthName(last.month - 1, lang)} ${last.year}`;
      setScan({ busy: false, pct: 1, msg: t.scanDone(used.length, span) });
    } catch (e) {
      setScan({ busy: false, pct: 0, msg: t.scanErr((e as Error).message), bad: true });
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <div className="card grid">
      <h2 className="full">🧾 {t.useTitle}</h2>
      <p className="small muted full" style={{ margin: 0 }}>{t.useHelp}</p>

      <input ref={fileRef} type="file" accept="image/*" multiple hidden
        onChange={(e) => onScan(Array.from(e.target.files ?? []))} />
      <button className="btn full" type="button" disabled={scan.busy} onClick={() => fileRef.current?.click()}>
        {scan.busy ? `${t.scanReading} ${Math.round(scan.pct * 100)} %` : `📷 ${t.scanBtn}`}
      </button>
      {scan.msg && !scan.busy && (
        <p className={`small full ${scan.bad ? 'bad-text' : 'v-ok'}`} style={{ margin: 0 }}>{scan.msg}</p>
      )}
      {!scan.msg && <p className="small muted full" style={{ margin: 0 }}>{t.scanHelp}</p>}

      <div className="full seg" role="radiogroup" aria-label={t.useEnterAs}>
        {units.map(([k, label]) => (
          <button key={k} type="button" role="radio" aria-checked={usage.unit === k} className={usage.unit === k ? 'on' : ''}
            onClick={() => setUsage((u) => ({ ...u, unit: k }))}>{label}</button>
        ))}
      </div>
      <div className="full seg" role="radiogroup" aria-label={t.useTitle}>
        {modes.map(([k, label]) => (
          <button key={k} type="button" role="radio" aria-checked={usage.mode === k} className={usage.mode === k ? 'on' : ''}
            onClick={() => setMode(k)}>{label}</button>
        ))}
      </div>

      {usage.mode === 'avg' ? (
        <label className="full">{t.usePerMonth(unitLabel)}
          <NumField inputMode="decimal" step="any" min={0} value={usage.avg} onValue={(v) => setUsage((u) => ({ ...u, avg: v }))} />
        </label>
      ) : (
        <div className="full month-grid">
          {t.months.map((_, i) => (
            <label key={i}>{monthName(i, lang)} ({unitLabel})
              <NumField inputMode="decimal" step="any" min={0} value={usage.months?.[i] ?? 0} onValue={setMonth(i)} />
            </label>
          ))}
        </div>
      )}
      {noPrice && <p className="small bad-text full" style={{ margin: 0 }}>{t.useNeedPrice}</p>}

      {match && (
        <>
          <div className="full coverage">
            <div className="coverage-head">
              <span>{t.useCovered}</span>
              <b>{Math.round(match.coverage * 100)} %</b>
            </div>
            <div className="coverage-bar" role="img" aria-label={`${Math.round(match.coverage * 100)} %`}>
              <span style={{ width: `${Math.min(100, match.coverage * 100)}%` }} />
            </div>
          </div>
          <div className="full stats stats-inline">
            <Stat k={t.useAvgMonth} v={`${n0(match.yearUse / 12)} kWh`} />
            <Stat k={t.useSolarMonth} v={`${n0(match.yearSolar / 12)} kWh`} />
            <Stat k={t.useGridMonth} v={`${n0((match.yearUse - match.yearCovered) / 12)} kWh`} />
            {price.value > 0 && (
              <>
                <Stat k={t.useBillBefore} v={money(match.billBefore / 12)} />
                <Stat k={t.useBillAfter} v={money(match.billAfter / 12)} />
                <Stat k={t.saveMonth} v={money(match.saving / 12)} />
                <Stat k={t.saveYear} v={money(match.saving)} />
              </>
            )}
          </div>
          <UseChart use={match.use} solar={match.solar} labels={t.months} caption={t.useChart} useLabel={t.useLegendUse} solarLabel={t.useLegendSolar} />

          {match.neededPanels > 0 && (
            <div className="full size-advice">
              <div>
                <div className="small muted">{t.useNeeded}</div>
                <b>{t.panelsLine(match.neededPanels, panelW)} · {match.neededKwp.toFixed(2)} kWp</b>
              </div>
              {match.neededPanels !== panelCount && (
                <button className="btn btn-small" type="button" onClick={() => onUsePanels(match.neededPanels)}>{t.useApply(match.neededPanels)}</button>
              )}
            </div>
          )}
          <p className="small muted full" style={{ margin: 0 }}>{t.useNote}</p>
        </>
      )}
    </div>
  );
}

/** Bars per month: customer use (grey) next to solar production (green). */
function UseChart({ use, solar, labels, caption, useLabel, solarLabel }: {
  use: number[]; solar: number[]; labels: string[]; caption: string; useLabel: string; solarLabel: string;
}) {
  const max = Math.max(...use, ...solar, 1);
  const W = 360, H = 150, top = 10, bottom = 18, gap = 6;
  const gw = (W - gap * 11) / 12; // group width
  const bw = gw / 2 - 1;
  return (
    <figure className="full" style={{ margin: '4px 0 0' }}>
      <figcaption className="small muted chart-legend">
        {caption}
        <span><i className="dot dot-use" />{useLabel}</span>
        <span><i className="dot dot-solar" />{solarLabel}</span>
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={caption} style={{ width: '100%', height: 'auto', display: 'block' }}>
        {labels.map((m, i) => {
          const x = i * (gw + gap);
          const hu = ((H - top - bottom) * use[i]) / max;
          const hs = ((H - top - bottom) * solar[i]) / max;
          return (
            <g key={i}>
              <rect x={x} y={H - bottom - hu} width={bw} height={hu} rx={2} fill="var(--muted)" opacity={0.55}>
                <title>{`${useLabel}: ${Math.round(use[i])} kWh`}</title>
              </rect>
              <rect x={x + bw + 2} y={H - bottom - hs} width={bw} height={hs} rx={2} fill="var(--accent)">
                <title>{`${solarLabel}: ${Math.round(solar[i])} kWh`}</title>
              </rect>
              <text x={x + gw / 2} y={H - 4} textAnchor="middle" fontSize="10" fill="var(--muted)">{m}</text>
            </g>
          );
        })}
      </svg>
    </figure>
  );
}
