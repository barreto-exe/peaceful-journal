import { htmlToPreviewHtml } from '../utils/text.js';
import { formatTime } from '../utils/datetime.js';

/**
 * @typedef {{
 *  notice: string,
 *  untitled: string,
 *  mood: string,
 *  tags: string,
 *  moods: Record<string, string>,
 * }} ExportLabels
 */

/**
 * @typedef {{
 *  month: string,
 *  name: string,
 *  html: string,
 *  hash: string,
 * }} MonthlyDoc
 */

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/u;

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatDay(dateKey, locale, options) {
  const [year, month, day] = dateKey.split('-').map(Number);
  // Noon UTC formatted as UTC: the label never shifts with the device timezone.
  const date = new Date(Date.UTC(year, month - 1, day, 12));
  return new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' }).format(date);
}

function cleanTags(tags) {
  if (!Array.isArray(tags)) return [];
  return tags.map((tag) => String(tag || '').trim().replace(/^#\s*/u, '')).filter(Boolean);
}

async function sha256Hex(text) {
  const digest = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

/**
 * Entries of a day that were actually saved.
 * `draft` and `autosaves` are ignored on purpose: unfinished text never leaves the app.
 */
function savedEntries(dayBucket) {
  if (!dayBucket || typeof dayBucket !== 'object') return [];
  return Object.values(dayBucket)
    .filter((entry) => entry && typeof entry === 'object')
    .map((entry) => ({
      title: String(entry.title || '').trim(),
      // Imported entries keep raw line breaks inside paragraphs; Docs would collapse them.
      bodyHtml: htmlToPreviewHtml(entry.body).replace(/\r?\n/gu, '<br />'),
      tags: cleanTags(entry.tags),
      mood: String(entry.mood || ''),
      createdAt: Number(entry.createdAt) || 0,
    }))
    .filter((entry) => entry.title || entry.bodyHtml)
    .sort((a, b) => a.createdAt - b.createdAt);
}

function renderEntry(entry, locale, labels) {
  const time = formatTime(entry.createdAt, locale);
  const title = entry.title || labels.untitled;
  const meta = [];
  if (entry.mood) meta.push(`${labels.mood}: ${labels.moods[entry.mood] || entry.mood}`);
  if (entry.tags.length) meta.push(`${labels.tags}: ${entry.tags.join(', ')}`);

  return [
    `<h3>${escapeHtml(time ? `${time} · ${title}` : title)}</h3>`,
    meta.length ? `<p><em>${escapeHtml(meta.join(' · '))}</em></p>` : '',
    entry.bodyHtml ? `<p>${entry.bodyHtml}</p>` : '',
  ].join('');
}

/**
 * Turns the entries tree of a user into one HTML document per month.
 *
 * @param {any | null} entriesTree entries/{uid}
 * @param {{ locale: string, labels: ExportLabels }} options
 * @returns {Promise<MonthlyDoc[]>}
 */
export async function buildMonthlyDocs(entriesTree, { locale, labels }) {
  /** @type {Map<string, string[]>} */
  const months = new Map();

  for (const dateKey of Object.keys(entriesTree || {}).filter((key) => DATE_KEY.test(key)).sort()) {
    const entries = savedEntries(entriesTree[dateKey]);
    if (entries.length === 0) continue;

    const day = formatDay(dateKey, locale, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
    const section = [
      `<h2>${escapeHtml(`${dateKey} · ${day}`)}</h2>`,
      ...entries.map((entry) => renderEntry(entry, locale, labels)),
    ].join('');

    const month = dateKey.slice(0, 7);
    if (!months.has(month)) months.set(month, []);
    months.get(month).push(section);
  }

  return Promise.all(Array.from(months, async ([month, sections]) => {
    const heading = formatDay(`${month}-01`, locale, { year: 'numeric', month: 'long' });
    const html = [
      '<html><head><meta charset="utf-8"></head><body>',
      `<h1>${escapeHtml(`Peaceful Journal · ${heading}`)}</h1>`,
      `<p><em>${escapeHtml(labels.notice)}</em></p>`,
      ...sections,
      '</body></html>',
    ].join('');
    return { month, name: `Peaceful Journal ${month}`, html, hash: await sha256Hex(html) };
  }));
}

/**
 * Single fingerprint for the whole export: tells whether anything changed since the last copy
 * without asking Google.
 *
 * @param {MonthlyDoc[]} docs
 * @returns {Promise<string>}
 */
export function signatureOf(docs) {
  return sha256Hex(docs.map((doc) => `${doc.month}:${doc.hash}`).join('\n'));
}
