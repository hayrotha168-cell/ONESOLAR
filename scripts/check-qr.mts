// Checks the QR codes: the text inside them, and that a separate QR reader gets the same text back.
// Run: node scripts/check-qr.mts
import jsQRmod from 'jsqr';
import { linkText, qrMatrix, wifiText } from '../src/lib/qr.ts';

const jsQR = ((jsQRmod as unknown as { default?: unknown }).default ?? jsQRmod) as (d: Uint8ClampedArray, w: number, h: number) => { data: string } | null;
let fail = 0;
const ok = (name: string, cond: boolean, got?: unknown) => {
  if (!cond) fail++;
  console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}${cond || got === undefined ? '' : `  (got ${JSON.stringify(got)})`}`);
};
function read(text: string) {
  const m = qrMatrix(text), s = 4, n = (m.size + 8) * s;
  const px = new Uint8ClampedArray(n * n * 4).fill(255);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const mx = Math.floor(x / s) - 4, my = Math.floor(y / s) - 4;
    if (mx >= 0 && my >= 0 && mx < m.size && my < m.size && m.dark(mx, my)) px.fill(0, (y * n + x) * 4, (y * n + x) * 4 + 3);
  }
  return jsQR(px, n, n)?.data;
}
const link = (s: string) => linkText(s).text ?? linkText(s).problem;
const base = { ssid: 'ONE SOLAR', password: 'sunny2026', security: 'WPA' as const, hidden: false };
const wifi = (o: object) => { const r = wifiText({ ...base, ...o }); return r.text ?? r.problem; };

ok('https:// is added', link(' facebook.com/onesolar ') === 'https://facebook.com/onesolar', link('facebook.com/onesolar'));
ok('a full link is kept as typed', link('http://a.com/x?y=1&z=ខ្មែរ#k') === 'http://a.com/x?y=1&z=ខ្មែរ#k');
ok('an address with a port', link('192.168.1.10:8080/app') === 'https://192.168.1.10:8080/app', link('192.168.1.10:8080/app'));
ok('phone, email and Telegram links', link('tel:+85512345678') === 'tel:+85512345678' && link('mailto:a@b.com') === 'mailto:a@b.com' && link('tg://resolve?domain=x') === 'tg://resolve?domain=x');
ok('nothing typed', link('  ') === 'empty');
ok('not a link', ['hello', 'hello world.com', 'javascript:alert(1)', 'https:', 'https://', 'tel:'].every((s) => link(s) === 'badLink'), ['hello', 'hello world.com', 'javascript:alert(1)', 'https:', 'https://', 'tel:'].map(link));
ok('a very long link is refused', link(`a.com/${'x'.repeat(1100)}`) === 'longLink');

ok('Wi-Fi with a password', wifi({}) === 'WIFI:T:WPA;S:ONE SOLAR;P:sunny2026;;', wifi({}));
ok('Wi-Fi without a password leaves it out', wifi({ security: 'nopass' }) === 'WIFI:T:nopass;S:ONE SOLAR;;', wifi({ security: 'nopass' }));
ok('WPA3-only Wi-Fi', wifi({ security: 'WPA3' }) === 'WIFI:T:WPA;R:1;S:ONE SOLAR;P:sunny2026;;', wifi({ security: 'WPA3' }));
ok('WPA3 needs a password too', wifi({ security: 'WPA3', password: '' }) === 'empty' && wifi({ security: 'WPA3', password: 'short' }) === 'shortPassword');
ok('hidden Wi-Fi', wifi({ hidden: true }) === 'WIFI:T:WPA;S:ONE SOLAR;P:sunny2026;H:true;;');
ok('special characters are escaped', wifi({ ssid: 'a;b,c', password: 'p\\a:s"s;w' }) === 'WIFI:T:WPA;S:a\\;b\\,c;P:p\\\\a\\:s\\"s\\;w;;', wifi({ ssid: 'a;b,c', password: 'p\\a:s"s;w' }));
ok('password length is checked', wifi({ password: 'short' }) === 'shortPassword' && wifi({ password: 'x'.repeat(64) }) === 'longPassword' && wifi({ password: '' }) === 'empty');
ok('Wi-Fi name length is checked', wifi({ ssid: 'x'.repeat(33) }) === 'longSsid' && wifi({ ssid: '' }) === 'empty');

for (const s of [link('onesolar.1dev.biz')!, link('http://a.com/ខ្មែរ')!, wifi({})!, wifi({ security: 'WPA3' })!, wifi({ ssid: 'ផ្ទះ;1', password: 'p\\a:s"s;w', hidden: true })!, `https://a.com/${'x1'.repeat(480)}`])
  ok(`a QR reader reads back ${s.slice(0, 40)}`, read(s) === s, read(s));

if (fail) { console.log(`\n${fail} QR check(s) failed`); process.exit(1); }
console.log('\nAll QR checks passed');
