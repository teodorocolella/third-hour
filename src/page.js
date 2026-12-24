const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const time = (d) => `<time datetime="${new Date(d).toISOString()}">${new Date(d).toISOString().slice(0, 10)}</time>`;
const link = (url, html, cls = '') => `<a${cls ? ` class="${cls}"` : ''} href="${esc(url)}" target="_blank" rel="noopener noreferrer">${html}</a>`;
const image = (i, eager) => (i.image ? `<img src="${esc(i.image)}" alt="" referrerpolicy="no-referrer" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'}>` : '');

function story(i, { cls, tag = 'h3', summary = true, img = true, eager = false }) {
  return `<article class="${cls}">
${img && i.image ? `<div class="pic">${image(i, eager)}</div>` : ''}
<${tag}>${i.blocks ? `<a href="/read/${i.id}">${esc(i.title)}</a>` : link(i.url, esc(i.title))}</${tag}>
${summary && i.summary ? `<p>${esc(i.summary)}</p>` : ''}
<div class="meta"><b>${esc(i.source)}</b> ${time(i.date)}${i.paywall ? ' <span class="pay">May need a subscription</span>' : ''}</div>
${i.blocks ? `<div class="go"><a href="/read/${i.id}">Read here</a> ${link(i.url, 'Original article')}</div>` : ''}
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
<footer class="wrap">Headlines, summaries and images belong to their publishers. Every story links to the original article.</footer>
</body></html>`;
}

/** Reading page: only the text the publisher put in its own feed, credited and linked. */
export function renderStory(i, siteName) {
  let list = false;
  const body = (i?.blocks ?? []).map((b) => {
    const open = b.kind === 'li' && !list ? '<ul>' : b.kind !== 'li' && list ? '</ul>' : '';
    list = b.kind === 'li';
    return `${open}<${b.kind}>${esc(b.text)}</${b.kind}>`;
  }).join('\n') + (list ? '</ul>' : '');
  const main = i ? `<article class="story"><h2 class="title">${esc(i.title)}</h2>
<div class="meta"><b>${esc(i.source)}</b> ${time(i.date)}</div>
${link(i.url, `Open the original at ${esc(i.source)}`, 'button')}
${i.image ? `<div class="pic">${image(i, true)}</div>` : ''}
<div class="text">${body || `<p>${esc(i.summary)}</p>`}</div>
<p class="note">This is the text ${esc(i.source)} shares in its news feed. The original may be longer.</p>
${link(i.url, `Open the original at ${esc(i.source)}`, 'button')}</article>`
    : '<section class="empty"><h2>This story is no longer here</h2><p>Stories leave the site as newer ones arrive. <a href="/">See the latest stories</a></p></section>';
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(i?.title ?? 'Story not found')} | ${esc(siteName)}</title><meta name="robots" content="noindex">
${i ? `<link rel="canonical" href="${esc(i.url)}">` : ''}
<link rel="icon" href="/icon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/icon-180.png"><link rel="manifest" href="/manifest.webmanifest"><meta name="theme-color" content="#2438d6">
<link rel="stylesheet" href="/style.css"><script src="/app.js" defer></script></head>
<body><header><div class="wrap bar small"><h1><a href="/">${esc(siteName)}</a></h1><a href="/">All stories</a></div></header>
<main class="wrap">${main}</main></body></html>`;
}
