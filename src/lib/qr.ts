// QR codes for a link or a Wi-Fi network. Everything is made on the phone; nothing is sent anywhere.
import QRCode from 'qrcode';

/** WPA covers WPA, WPA2 and routers that offer WPA2 and WPA3 together; WPA3 is for WPA3-only networks. */
export type WifiSecurity = 'WPA' | 'WPA3' | 'nopass';
export interface Wifi { ssid: string; password: string; security: WifiSecurity; hidden: boolean }

/** empty: nothing typed yet · the rest are mistakes to point out. */
export type QrProblem = 'empty' | 'badLink' | 'longLink' | 'longSsid' | 'shortPassword' | 'longPassword';
export type QrText = { text: string; problem?: undefined } | { text?: undefined; problem: QrProblem };

const SCHEMES = new Set(['http:', 'https:', 'mailto:', 'tel:', 'tg:']);

/** Adds https:// when it is missing ("facebook.com/shop" → "https://facebook.com/shop") and checks the link. */
export function linkText(raw: string): QrText {
  const s = raw.trim();
  if (!s) return { problem: 'empty' };
  if (/\s/.test(s)) return { problem: 'badLink' };
  // "host:8080/…" is an address with a port, not a scheme.
  const hasScheme = /^[a-z][a-z0-9+.-]*:/i.test(s) && !/^[^/:]+:\d+(?:[/?#]|$)/.test(s);
  const text = hasScheme ? s : `https://${s}`;
  let u: URL;
  try { u = new URL(text); } catch { return { problem: 'badLink' }; }
  if (!SCHEMES.has(u.protocol)) return { problem: 'badLink' };
  if (u.protocol.startsWith('http')) {
    if (!/^https?:\/\//i.test(text) || !(u.hostname.includes('.') || u.hostname === 'localhost' || u.hostname.startsWith('['))) return { problem: 'badLink' };
  } else if (!(u.pathname || u.host || u.search)) return { problem: 'badLink' };
  if (new TextEncoder().encode(text).length > 1000) return { problem: 'longLink' };
  return { text };
}

/** \ ; , : and " have a meaning in the Wi-Fi format, so they are written with a backslash. */
const esc = (s: string) => s.replace(/([\\;,:"])/g, '\\$1');

/**
 * The standard Wi-Fi text that phone cameras understand: WIFI:T:WPA;S:name;P:password;;
 * WPA3 is also written T:WPA, plus R:1 ("WPA3 only") as in the Wi-Fi Alliance WPA3 specification.
 * T:SAE and T:WPA3 are not understood by many phones.
 */
export function wifiText(w: Wifi): QrText {
  if (!w.ssid) return { problem: 'empty' };
  if (new TextEncoder().encode(w.ssid).length > 32) return { problem: 'longSsid' };
  if (w.security !== 'nopass') {
    if (!w.password) return { problem: 'empty' };
    if (w.password.length < 8) return { problem: 'shortPassword' };
    if (w.password.length > 63 && !/^[0-9a-f]{64}$/i.test(w.password)) return { problem: 'longPassword' };
  }
  const type = { WPA: 'T:WPA;', WPA3: 'T:WPA;R:1;', nopass: 'T:nopass;' }[w.security];
  const pass = w.security !== 'nopass' ? `P:${esc(w.password)};` : '';
  return { text: `WIFI:${type}S:${esc(w.ssid)};${pass}${w.hidden ? 'H:true;' : ''};` };
}

export interface Matrix { size: number; dark: (x: number, y: number) => boolean }

export function qrMatrix(text: string): Matrix {
  const { modules } = QRCode.create(text, { errorCorrectionLevel: 'M' });
  return { size: modules.size, dark: (x, y) => !!modules.get(y, x) };
}

const W = 1000; // image width in pixels, large enough to print
const PAD = 60;

/** Cuts text into lines that fit, at spaces where possible (long links and Khmer have none). */
function wrap(c: CanvasRenderingContext2D, text: string, max: number, maxLines: number): string[] {
  const parts = typeof Intl !== 'undefined' && 'Segmenter' in Intl
    ? [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text)].map((s) => s.segment)
    : [...text];
  const lines: string[] = [];
  let line = '';
  for (const ch of parts) {
    if (line && c.measureText(line + ch).width > max) {
      const sp = line.lastIndexOf(' ');
      const cut = sp > 0 && ch !== ' ' ? sp : line.length;
      lines.push(line.slice(0, cut));
      line = line.slice(cut).trimStart();
    }
    line += ch;
  }
  if (line.trim()) lines.push(line);
  if (lines.length > maxLines) {
    lines.length = maxLines;
    lines[maxLines - 1] = `${lines[maxLines - 1].slice(0, -1)}…`;
  }
  return lines;
}

/** Draws the code (always black on white, with the quiet border scanners need) and the text under it. */
export function drawQr(canvas: HTMLCanvasElement, text: string, title: string, lines: string[], font: string) {
  const m = qrMatrix(text);
  const c = canvas.getContext('2d')!;
  const cell = Math.floor((W - PAD) / (m.size + 8)); // whole pixels stay sharp; 4 cells of border on each side
  const qr = cell * m.size;
  const top = Math.max(PAD, cell * 4);
  const titleFont = `700 52px ${font}`, lineFont = `400 36px ${font}`;

  c.font = titleFont;
  const titles = title ? wrap(c, title, W - PAD * 2, 2) : [];
  c.font = lineFont;
  const rest = lines.filter(Boolean).flatMap((l) => wrap(c, l, W - PAD * 2, 3));

  canvas.width = W;
  canvas.height = top + qr + cell * 4 + titles.length * 76 + rest.length * 56 + (titles.length + rest.length ? 34 : 0);
  c.fillStyle = '#fff';
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.fillStyle = '#000';
  const left = Math.floor((W - qr) / 2);
  for (let y = 0; y < m.size; y++) for (let x = 0; x < m.size; x++) if (m.dark(x, y)) c.fillRect(left + x * cell, top + y * cell, cell, cell);

  c.textAlign = 'center';
  c.textBaseline = 'middle';
  let y = top + qr + cell * 4;
  c.font = titleFont;
  for (const l of titles) { c.fillText(l, W / 2, y + 38); y += 76; }
  c.font = lineFont;
  c.fillStyle = '#333';
  for (const l of rest) { c.fillText(l, W / 2, y + 28); y += 56; }
}
