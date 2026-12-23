'use client';
// QR tab: a code for a link (website, Facebook page, map…) or for joining a Wi-Fi network.
import { useEffect, useMemo, useRef, useState } from 'react';
import { QrProblem, WifiSecurity, drawQr, linkText, wifiText } from '@/lib/qr';
import { sharePdf as shareFile } from '@/lib/report';
import { useStored } from '@/lib/useStored';
import { useT } from '@/lib/i18n';

type Kind = 'link' | 'wifi';
interface Saved { kind: Kind; link: string; ssid: string; security: WifiSecurity; hidden: boolean; caption: string; showPass: boolean }
const DEFAULT: Saved = { kind: 'link', link: '', ssid: '', security: 'WPA', hidden: false, caption: '', showPass: false };

export function QrMaker() {
  const { t } = useT();
  const [p, setP] = useStored<Saved>('onesolar.qr', DEFAULT);
  const [password, setPassword] = useState(''); // never stored on the phone
  const [msg, setMsg] = useState('');
  const canvas = useRef<HTMLCanvasElement>(null);
  const set = <K extends keyof Saved>(k: K, v: Saved[K]) => { setMsg(''); setP((prev) => ({ ...prev, [k]: v })); };

  const wifi = p.kind === 'wifi';
  const qr = useMemo(
    () => (p.kind === 'wifi' ? wifiText({ ssid: p.ssid, password, security: p.security, hidden: p.hidden }) : linkText(p.link)),
    [p.kind, p.link, p.ssid, p.security, p.hidden, password],
  );
  const passLine = wifi && p.security !== 'nopass' && p.showPass ? t.qrPassLine(password) : '';
  const wifiLine = wifi ? t.qrWifiLine(p.ssid) : '';

  useEffect(() => {
    const el = canvas.current;
    if (!el || !qr.text) return;
    const caption = p.caption.trim();
    const draw = () => drawQr(el, qr.text, caption, [wifi ? wifiLine : caption ? '' : qr.text, passLine], getComputedStyle(document.body).fontFamily);
    draw();
    // Draw again once the Khmer font has loaded.
    let live = true;
    document.fonts?.ready.then(() => { if (live) draw(); });
    return () => { live = false; };
  }, [qr.text, p.caption, wifi, wifiLine, passLine]);

  const toFile = () =>
    new Promise<File>((resolve, reject) =>
      canvas.current!.toBlob((b) => (b ? resolve(new File([b], `qr-${p.kind}.png`, { type: 'image/png' })) : reject(new Error('PNG'))), 'image/png'));

  const save = async () => {
    try {
      const url = URL.createObjectURL(await toFile());
      const a = document.createElement('a');
      a.href = url;
      a.download = `qr-${p.kind}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      setMsg(t.qrSaved);
    } catch (e) { setMsg((e as Error).message); }
  };
  const share = async () => {
    try { if ((await shareFile(await toFile(), t.qrTitle)) === 'downloaded') setMsg(t.qrSaved); } catch (e) { setMsg((e as Error).message); }
  };

  const problems: Record<QrProblem, string> = {
    empty: wifi ? t.qrEnterWifi : t.qrEnterLink,
    badLink: t.qrBadLink, longLink: t.qrLongLink, longSsid: t.qrLongSsid, shortPassword: t.qrShortPass, longPassword: t.qrLongPass,
  };
  const kinds: [Kind, string][] = [['link', `🔗 ${t.qrLink}`], ['wifi', `📶 ${t.qrWifi}`]];
  const securities: [WifiSecurity, string][] = [['WPA', 'WPA/WPA2'], ['WPA3', 'WPA3'], ['nopass', t.qrNoPass]];

  return (
    <section>
      <h1>{t.qrTitle}</h1>
      <p className="muted">{t.qrIntro}</p>

      <form className="card grid" onSubmit={(e) => e.preventDefault()} autoComplete="off">
        <div className="full seg" role="radiogroup" aria-label={t.qrTitle}>
          {kinds.map(([k, label]) => (
            <button key={k} type="button" role="radio" aria-checked={p.kind === k} className={p.kind === k ? 'on' : ''} onClick={() => set('kind', k)}>{label}</button>
          ))}
        </div>

        {!wifi ? (
          <label className="full">{t.qrLinkLabel}
            <input type="text" inputMode="url" autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="https://…" value={p.link} onChange={(e) => set('link', e.target.value)} />
          </label>
        ) : (
          <>
            <label className="full">{t.qrSsid}
              <input type="text" autoCapitalize="none" autoCorrect="off" spellCheck={false} value={p.ssid} onChange={(e) => set('ssid', e.target.value)} />
            </label>
            <span className="full field-label">{t.qrSecurity}</span>
            <div className="full seg seg-3" role="radiogroup" aria-label={t.qrSecurity}>
              {securities.map(([k, label]) => (
                <button key={k} type="button" role="radio" aria-checked={p.security === k} className={p.security === k ? 'on' : ''} onClick={() => set('security', k)}>{label}</button>
              ))}
            </div>
            <p className="small muted full" style={{ margin: 0 }}>{{ WPA: t.qrWpaHelp, WPA3: t.qrWpa3Help, nopass: t.qrOpenHelp }[p.security]}</p>
            {p.security !== 'nopass' && (
              <>
                <label className="full">{t.qrPassword}
                  <input type="text" autoCapitalize="none" autoCorrect="off" autoComplete="off" spellCheck={false} value={password} onChange={(e) => { setMsg(''); setPassword(e.target.value); }} />
                </label>
                <label className="check full">
                  <input type="checkbox" checked={p.showPass} onChange={(e) => set('showPass', e.target.checked)} />{t.qrShowPass}
                </label>
              </>
            )}
            <label className="check full">
              <input type="checkbox" checked={p.hidden} onChange={(e) => set('hidden', e.target.checked)} />{t.qrHidden}
            </label>
          </>
        )}
        <label className="full">{t.qrCaption}
          <input type="text" maxLength={80} value={p.caption} onChange={(e) => set('caption', e.target.value)} />
        </label>
      </form>

      <div className="card qr-result">
        {qr.problem === undefined ? (
          <>
            <canvas ref={canvas} role="img" aria-label={wifi ? wifiLine : qr.text} />
            <div className="row">
              <button className="btn" type="button" onClick={save}>⬇ {t.qrSave}</button>
              <button className="btn btn-ghost" type="button" onClick={share}>{t.share}</button>
            </div>
            {msg && <p className="small v-ok" role="status">{msg}</p>}
          </>
        ) : (
          <p className={qr.problem === 'empty' ? 'muted' : 'bad-text'}>{problems[qr.problem]}</p>
        )}
      </div>
      <p className="small muted">{wifi ? t.qrWifiNote : t.qrLinkNote}</p>
    </section>
  );
}
