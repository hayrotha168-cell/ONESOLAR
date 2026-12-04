// Reads the usage history from a screenshot of the EDC app (Electricité du Cambodge): lines such as
// "06/10/2026   1,227 kWh". The text comes from OCR, so common misreads are tidied first.
// Each reading is filed under the month of its reading date, the same way the EDC app's own chart does.

export interface Reading {
  day: number;
  month: number; // 1–12
  year: number;
  kwh: number;
}

/** OCR often reads 0 as O/o and 1 as l/I/| inside numbers. */
function tidy(text: string) {
  return text
    .replace(/[Oo](?=[\d/.,])|(?<=[\d/.,])[Oo]/g, '0')
    .replace(/[lI|](?=[\d/.,])|(?<=[\d/.,])[lI|]/g, '1')
    .replace(/[‚،]/g, ',');
}

/** "1,227" → 1227 · "1.227" → 1227 · "1 227" → 1227 · "85.5" → 85.5 */
function parseKwh(raw: string) {
  const s = raw.replace(/\s/g, '');
  if (/^\d{1,3}([.,]\d{3})+$/.test(s)) return Number(s.replace(/[.,]/g, ''));
  return Number(s.replace(',', '.'));
}

const READING = /(\d{1,2})\s*[/\-.]\s*(\d{1,2})\s*[/\-.]\s*(20\d{2})\s+(\d[\d.,\s]{0,9}?)\s*k\s*w\s*h/gi;

export function parseEdcText(text: string): Reading[] {
  const out: Reading[] = [];
  for (const m of tidy(text).matchAll(READING)) {
    const day = Number(m[1]), month = Number(m[2]), year = Number(m[3]), kwh = parseKwh(m[4]);
    if (day < 1 || day > 31 || month < 1 || month > 12 || !(kwh >= 0) || kwh > 1_000_000) continue;
    out.push({ day, month, year, kwh });
  }
  return out;
}

export interface MonthFill {
  months: (number | null)[]; // 12 values, January first; null where no reading was found
  used: Reading[]; // the readings placed, newest first
}

/** One value per calendar month: the newest reading for that month (so the last 12 months win). */
export function readingsToMonths(readings: Reading[]): MonthFill {
  const newestFirst = [...readings].sort((a, b) => b.year - a.year || b.month - a.month || b.day - a.day);
  const months: (number | null)[] = Array(12).fill(null);
  const used: Reading[] = [];
  const seen = new Set<string>();
  for (const r of newestFirst) {
    const key = `${r.year}-${r.month}-${r.day}`;
    if (seen.has(key)) continue; // the same line read twice (two screenshots)
    seen.add(key);
    if (months[r.month - 1] != null) continue;
    months[r.month - 1] = r.kwh;
    used.push(r);
  }
  return { months, used };
}

/** Runs OCR on the screenshots in the browser (nothing is uploaded) and returns the text. */
export async function ocrImages(files: File[], onProgress?: (share: number) => void): Promise<string> {
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker('eng', 1, {
    logger: (m: { status: string; progress: number }) => {
      if (m.status === 'recognizing text') onProgress?.(m.progress);
    },
  });
  try {
    let text = '';
    for (const f of files) text += `${(await worker.recognize(f)).data.text}\n`;
    return text;
  } finally {
    await worker.terminate();
  }
}
