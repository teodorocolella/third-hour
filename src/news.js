import { createHash } from 'node:crypto';
import { XMLParser } from 'fast-xml-parser';
import { FEEDS, SECTIONS, HN_URL } from './sources.js';

const HOUR = 3600_000;
const MAX_AGE = 14 * 24 * HOUR;
const MAX_BYTES = 8_000_000;
const LISTS = new Set(['item', 'entry', 'link', 'media:content', 'media:thumbnail', 'enclosure']);
const xml = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@',
  parseTagValue: false,
  processEntities: false, // decoded below, so feeds cannot use entity expansion
  isArray: (name) => LISTS.has(name),
});

const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', hellip: '…', mdash: '—', ndash: '–', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”' };
export function decode(s) {
  return s.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (all, e) => {
    if (e[0] !== '#') return NAMED[e.toLowerCase()] ?? all;
    const n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
    return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '';
  });
}

const raw = (v) => (Array.isArray(v) ? raw(v[0]) : v && typeof v === 'object' ? String(v['#text'] ?? '') : String(v ?? ''));
export function plain(v) {
  // Twice: many feeds escape their HTML, and entities inside that HTML.
  const strip = (s) => s.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<\/?[a-z!][^>]*>/gi, ' ');
  return decode(strip(decode(strip(raw(v))))).replace(/\s+/g, ' ').trim();
}

export function safeUrl(v, base) {
  try {
    const u = new URL(decode(String(v ?? '').trim()), base);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : null;
  } catch {
    return null;
  }
}

/** Turn feed HTML into plain text blocks. No publisher markup ever reaches the page. */
export function toBlocks(v) {
  let html = raw(v).slice(0, 200_000);
  if (!/<[a-z]/i.test(html)) html = decode(html);
  html = html.replace(/<(script|style|figure|figcaption|iframe|svg)\b[\s\S]*?<\/\1>/gi, ' ');
  const parts = html.split(/<(\/?(?:p|div|h[1-6]|li|ul|ol|blockquote|br|pre|section|table|tr))\b[^>]*>/i);
  const out = [];
  let kind = 'p';
  parts.forEach((part, n) => {
    if (n % 2) {
      const tag = part.toLowerCase();
      if (/^h\d/.test(tag)) kind = 'h2';
      else if (tag === 'li' || tag === 'blockquote') kind = tag;
      else if (/^\/(h\d|li|blockquote)/.test(tag)) kind = 'p';
      return;
    }
    const text = decode(part.replace(/<\/?[a-z!][^>]*>/gi, '')).replace(/\s+/g, ' ').trim();
    if (text && !/^The post .* appeared first on /i.test(text)) out.push({ kind, text });
  });
  return out;
}
const READABLE = 600; // characters of text a feed must share before we offer a reading page
export const storyId = (url) => createHash('sha256').update(url).digest('hex').slice(0, 16);

function shorten(s, max = 220) {
  s = s.replace(/\s*(The post .* appeared first on .*|Continue reading.*|Read (the )?full (story|article).*|Read more.*)$/i, '').trim();
  if (s.length <= max) return s;
  return s.slice(0, max).replace(/\s+\S*$/, '').replace(/[,;:.\s]+$/, '') + '…';
}

function findImage(item, body, base) {
  const media = [...(item['media:content'] ?? []), ...(item['media:group']?.['media:content'] ?? []),
    ...(item['media:thumbnail'] ?? []), ...(item.enclosure ?? [])];
  for (const m of media) {
    const type = m?.['@type'] ?? m?.['@medium'] ?? 'image';
    if (m?.['@url'] && type.startsWith('image')) return httpsOnly(safeUrl(m['@url'], base));
  }
  const inBody = decode(body).match(/<img[^>]+src=["']([^"']+)["']/i);
  return inBody ? httpsOnly(safeUrl(inBody[1], base)) : null;
}
const httpsOnly = (u) => (u?.startsWith('https:') ? u : null);

export function parseFeed(text, feed, now = Date.now()) {
  const doc = xml.parse(text);
  const items = doc.rss?.channel?.item ?? doc.feed?.entry ?? doc['rdf:RDF']?.item;
  if (!items) throw new Error('not an RSS or Atom feed');
  const out = [];
  for (const it of items) {
    const links = it.link ?? [];
    const pick = links.find((l) => l?.['@rel'] === 'alternate') ?? links.find((l) => !l?.['@rel']) ?? links[0];
    const url = safeUrl(pick?.['@href'] ?? raw(pick), feed.url);
    const title = plain(it.title);
    const date = Date.parse(raw(it.pubDate ?? it.published ?? it['dc:date'] ?? it.updated));
    if (!url || !title || !Number.isFinite(date) || now - date > MAX_AGE) continue;
    const body = raw(it['content:encoded'] ?? it.content);
    const summary = raw(it.description ?? it.summary) || body;
    const blocks = toBlocks(body || summary);
    const readable = blocks.reduce((n, b) => n + b.text.length, 0) >= READABLE;
    out.push({
      id: storyId(url), blocks: readable ? blocks : null, paywall: Boolean(feed.paywall),
      title, url, source: feed.name, section: feed.section,
      date: Math.min(date, now),
      summary: shorten(plain(summary)),
      image: findImage(it, body || summary, feed.url) ?? findImage({}, summary, feed.url),
    });
  }
  return out;
}

export function parseHN(json) {
  return (json.hits ?? []).map((h) => ({
    title: String(h.title ?? ''),
    discussion: `https://news.ycombinator.com/item?id=${encodeURIComponent(h.objectID)}`,
    url: safeUrl(h.url) ?? `https://news.ycombinator.com/item?id=${encodeURIComponent(h.objectID)}`,
    points: Number(h.points) || 0,
    comments: Number(h.num_comments) || 0,
  })).filter((h) => h.title).sort((a, b) => b.points - a.points).slice(0, 10);
}

const STOP = new Set('a an the and or of to in on for with is are its it at by from as how why what new this that your you has have will can be after'.split(' '));
const words = (t) => new Set(t.toLowerCase().match(/[\p{L}\p{N}]+/gu)?.filter((w) => w.length > 2 && !STOP.has(w)) ?? []);
function overlap(a, b) {
  let n = 0;
  for (const w of a) if (b.has(w)) n++;
  return n < 3 ? 0 : n / Math.min(a.size, b.size);
}

const DULL = /\b(deals?|coupons?|promo codes?|discounts?|% off|\$\d+ off|gift guide|gift ideas|best .* (to buy|of 20\d\d)|on sale|black friday|cyber monday|sponsored|webinar|podcast)\b/i;
const EXCITING = /\b(launch\w*|unveil\w*|breakthrough|first|robots?|humanoids?|open.source|introduc\w+|discover\w*|prototype|record|releas\w+|quantum|chips?|agents?|models?)\b/i;

/** Merge duplicate coverage, then rank by freshness, coverage and how newsy it looks. */
export function rank(items, now = Date.now()) {
  const kept = [];
  const urls = new Set();
  for (const item of [...items].sort((a, b) => b.date - a.date)) {
    const key = item.url.replace(/[?#].*$/, '').replace(/\/$/, '');
    if (urls.has(key)) continue;
    urls.add(key);
    const w = words(item.title);
    const twin = kept.find((k) => overlap(k.w, w) >= 0.6);
    if (twin) {
      if (twin.paywall && !item.paywall) {
        // Lead with the version everyone can open.
        const { w: _, also, ...old } = twin;
        Object.assign(twin, item, { also: [...also.filter((a) => a.source !== item.source), { source: old.source, url: old.url }] });
      } else if (twin.source !== item.source && !twin.also.some((a) => a.source === item.source)) twin.also.push({ source: item.source, url: item.url });
      continue;
    }
    kept.push({ ...item, w, also: [] });
  }
  return kept.map(({ w, ...k }) => ({
    ...k,
    score: Math.exp(-(now - k.date) / (36 * HOUR)) + 0.35 * Math.min(k.also.length, 3)
      + (EXCITING.test(k.title) ? 0.2 : 0) + (k.image ? 0.1 : 0) - (DULL.test(k.title) ? 1.5 : 0),
  })).sort((a, b) => b.score - a.score);
}

/** Take the best stories while limiting how many come from one source. */
export function choose(items, count, perSource) {
  const seen = {};
  return items.filter((i) => i.score > -1 && (seen[i.source] = (seen[i.source] ?? 0) + 1) <= perSource).slice(0, count);
}

export function buildEdition(items, hn, now = Date.now()) {
  const ranked = rank(items, now);
  const top = choose(ranked, 5, 2);
  const lead = top.findIndex((i) => i.image);
  if (lead > 0) top.unshift(...top.splice(lead, 1));
  const used = new Set(top.map((i) => i.url));
  const sections = SECTIONS.map((s) => ({
    ...s, items: choose(ranked.filter((i) => i.section === s.id && !used.has(i.url)), 6, 3),
  })).filter((s) => s.items.length);
  return { top, sections, hn };
}

async function get(url) {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(15_000),
    headers: { 'user-agent': 'Mozilla/5.0 (compatible; NewsReader/1.0)', accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml, application/json;q=0.9, */*;q=0.5' },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const chunks = [];
  let size = 0;
  for await (const c of res.body) {
    if ((size += c.length) > MAX_BYTES) throw new Error('response too large');
    chunks.push(c);
  }
  return Buffer.concat(chunks).toString('utf8');
}

export function createNews({ intervalMs, fetchText = get, feeds = FEEDS, log = console.log }) {
  const cache = new Map(); // a failing feed keeps its last good stories
  let hn = [];
  let running = null;
  const state = { edition: null, updatedAt: 0, attemptedAt: 0, intervalMs, status: [] };

  async function run() {
    state.attemptedAt = Date.now();
    const status = await Promise.all(feeds.map(async (f) => {
      try {
        const items = parseFeed(await fetchText(f.url), f);
        cache.set(f.url, items);
        return { name: f.name, url: f.url, ok: true, count: items.length, newest: items[0]?.title };
      } catch (e) {
        return { name: f.name, url: f.url, ok: false, error: e.cause?.code ?? e.message };
      }
    }).concat((async () => {
      try {
        hn = parseHN(JSON.parse(await fetchText(HN_URL)));
        return { name: 'Hacker News', url: HN_URL, ok: true, count: hn.length, newest: hn[0]?.title };
      } catch (e) {
        return { name: 'Hacker News', url: HN_URL, ok: false, error: e.cause?.code ?? e.message };
      }
    })()));
    state.status = status;
    const good = status.filter((s) => s.ok).length;
    if (good) {
      const now = Date.now();
      state.edition = buildEdition([...cache.values()].flat().filter((i) => now - i.date <= MAX_AGE), hn, now);
      state.updatedAt = now;
    }
    log(`refresh: ${good}/${status.length} sources ok`);
    for (const s of status) if (!s.ok) log(`  failed: ${s.name} ${s.url} (${s.error})`);
  }

  const refresh = () => (running ??= run().finally(() => { running = null; }));
  // Every source down: try again after 5 minutes instead of waiting a whole interval.
  const due = () => Date.now() - state.updatedAt >= intervalMs && (!state.attemptedAt || Date.now() - state.attemptedAt >= Math.min(intervalMs, 300_000));
  const find = (id) => [...cache.values()].flat().find((i) => i.id === id);
  return { state, find, refresh, refreshIfDue: () => (running ?? (due() ? refresh() : null)) };
}
