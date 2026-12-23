const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const time = (d) => `<time datetime="${new Date(d).toISOString()}">${new Date(d).toISOString().slice(0, 10)}</time>`;
const link = (url, html, cls = '') => `<a${cls ? ` class="${cls}"` : ''} href="${esc(url)}" target="_blank" rel="noopener noreferrer">${html}</a>`;
const image = (i, eager) => (i.image ? `<img src="${esc(i.image)}" alt="" referrerpolicy="no-referrer" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'}>` : '');

function story(i, { cls, tag = 'h3', summary = true, img = true, eager = false }) {
  return `<article class="${cls}">
${img && i.image ? `<div class="pic">${image(i, eager)}</div>` : ''}
<${tag}>${link(i.url, esc(i.title))}</${tag}>
${summary && i.summary ? `<p>${esc(i.summary)}</p>` : ''}
<div class="meta"><b>${esc(i.source)}</b> ${time(i.date)}</div>
${i.also?.length ? `<div class="also">Also at ${i.also.map((a) => link(a.url, esc(a.source))).join(', ')}</div>` : ''}
</article>`;
}

export const renderManifest = (siteName) => JSON.stringify({
  name: siteName, short_name: siteName, start_url: '/', display: 'standalone',
  background_color: '#2438d6', theme_color: '#2438d6',
  icons: [192, 512].flatMap((n) => ['any', 'maskable'].map((purpose) => ({
    src: `/icon-${n}.png`, sizes: `${n}x${n}`, type: 'image/png', purpose,
  }))),
});

export function renderPage({ edition, updatedAt, intervalMs }, siteName) {
  const hours = intervalMs / 3600_000;
  const every = hours === 1 ? 'hour' : `${hours} hours`;
  const nav = edition ? [...edition.sections.map((s) => [s.id, s.title]), ...(edition.hn.length ? [['builders', 'Hacker News']] : [])] : [];
  const main = !edition
    ? `<section class="empty"><h2>No stories yet</h2><p>None of the news sources answered. The site will try again in a few minutes.</p></section>`
    : `${edition.top.length ? `<section class="top" aria-label="Top stories">
${story(edition.top[0], { cls: 'lead', tag: 'h2', eager: true })}
<div class="side">${edition.top.slice(1).map((i) => story(i, { cls: 'brief', summary: false, img: false })).join('')}</div>
</section>` : ''}
${edition.sections.map((s) => `<section class="sec ${s.id}" id="${s.id}"><h2>${esc(s.title)}</h2><div class="grid">
${s.items.map((i) => story(i, { cls: 'card' })).join('')}</div></section>`).join('')}
${edition.hn.length ? `<section class="sec builders" id="builders"><h2>Popular on Hacker News</h2><ul class="hn">
${edition.hn.map((h) => `<li>${link(h.url, esc(h.title), 'hn-title')}<span>${h.points} points, ${link(h.discussion, `${h.comments} comments`)}</span></li>`).join('')}</ul></section>` : ''}`;

  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(siteName)}: AI and new technology</title>
<meta name="description" content="The latest AI, gadget, robotics and science stories, refreshed every ${every}.">
<link rel="icon" href="/icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/icon-180.png"><link rel="manifest" href="/manifest.webmanifest">
<meta name="apple-mobile-web-app-title" content="${esc(siteName)}"><meta name="theme-color" content="#2438d6">
<link rel="preload" href="/bricolage.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/style.css"><script src="/app.js" defer></script></head>
<body data-updated="${updatedAt}" data-interval="${intervalMs}">
<header><div class="wrap bar"><h1><a href="/">${esc(siteName)}</a></h1>
<div class="clock"><div id="status">Refreshed every ${every}</div><div class="track"><i id="progress"></i></div></div></div>
${nav.length ? `<nav aria-label="Sections"><div class="wrap">${nav.map(([id, t]) => `<a href="#${id}" class="${id}">${esc(t)}</a>`).join('')}</div></nav>` : ''}
</header>
<main class="wrap">${main}</main>
<footer class="wrap">Headlines, summaries and images belong to their publishers. Every headline opens the original article.</footer>
</body></html>`;
}
