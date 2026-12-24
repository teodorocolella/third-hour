import test from 'node:test';
import assert from 'node:assert/strict';
import { createNews, parseFeed, parseHN, rank, toBlocks } from '../src/news.js';
import { renderPage, renderStory } from '../src/page.js';

const feed = { name: 'Test', section: 'ai', url: 'https://example.com/feed' };
const d = new Date(Date.now() - 3600_000).toUTCString();
const rss = (items) => `<?xml version="1.0"?><rss><channel>${items}</channel></rss>`;
const item = (t, u, extra = '') => `<item><title>${t}</title><link>${u}</link><pubDate>${d}</pubDate>${extra}</item>`;

test('RSS: links, entities and images', () => {
  const [i] = parseFeed(rss(item('A &amp;#8217;quote', 'https://example.com/a?x=1&amp;y=2', '<description><![CDATA[<p>Hello <b>you</b></p><img src="https://i.example.com/p.jpg">]]></description>')), feed);
  assert.equal(i.title, 'A ’quote');
  assert.equal(i.url, 'https://example.com/a?x=1&y=2');
  assert.equal(i.summary, 'Hello you');
  assert.equal(i.image, 'https://i.example.com/p.jpg');
});
test('Atom: uses the alternate link', () => {
  const [i] = parseFeed(`<feed><entry><title type="html">T</title><link rel="self" href="https://example.com/self"/><link rel="alternate" href="https://example.com/real"/><published>${new Date().toISOString()}</published><content type="html">&lt;p&gt;Body&lt;/p&gt;</content></entry></feed>`, feed);
  assert.equal(i.url, 'https://example.com/real');
  assert.equal(i.summary, 'Body');
});
test('unsafe links are dropped and markup is escaped', () => {
  assert.equal(parseFeed(rss(item('x', 'javascript:alert(1)')), feed).length, 0);
  const html = renderPage({ edition: { top: [{ title: '<script>x</script>', url: 'https://a.com/"onclick="x', source: 's', date: 1 }], sections: [], hn: [] }, updatedAt: 1, intervalMs: 10800000 }, 'N');
  assert.ok(!html.includes('<script>x') && !html.includes('"onclick="'));
});
test('same story from two sources is merged, deals sink', () => {
  const b = { date: Date.now(), section: 'ai' };
  const r = rank([
    { ...b, title: 'Best robot vacuum deals today', url: 'https://a.com/1', source: 'A' },
    { ...b, title: 'Acme unveils tiny humanoid robot', url: 'https://a.com/2', source: 'A' },
    { ...b, title: 'Tiny humanoid robot from Acme unveiled', url: 'https://b.com/2', source: 'B' },
  ]);
  assert.equal(r.length, 2);
  assert.equal(r[0].also[0].source, 'B');
});
test('refreshes on schedule and keeps stories when a feed fails', async () => {
  let calls = 0, down = false;
  const news = createNews({ intervalMs: 3 * 3600_000, feeds: [feed], log() {}, fetchText: async (u) => {
    if (u !== feed.url) return '{"hits":[{"title":"HN","objectID":"1","points":5}]}';
    calls++;
    if (down) throw new Error('down');
    return rss(item('Story', 'https://example.com/s'));
  } });
  await news.refreshIfDue();
  assert.equal(news.refreshIfDue(), null);
  down = true;
  news.state.updatedAt -= 3 * 3600_000; news.state.attemptedAt -= 3 * 3600_000;
  await news.refreshIfDue();
  assert.equal(calls, 2);
  assert.equal(news.state.edition.top[0].title, 'Story');
});
test('Hacker News text posts link to the discussion', () => {
  assert.match(parseHN({ hits: [{ title: 'Ask', objectID: '9' }] })[0].url, /item\?id=9$/);
});
test('reading page shows feed text safely, and only when there is enough', () => {
  const long = 'Word '.repeat(200);
  const [i] = parseFeed(rss(item('Long', 'https://example.com/l', `<content:encoded><![CDATA[<h2>Head</h2><p onclick="x">${long}&lt;img onerror=1&gt;</p><script>bad()</script><ul><li>One</li></ul>]]></content:encoded>`)), feed);
  const html = renderStory(i, 'N');
  assert.ok(html.includes('<h2>Head</h2>') && html.includes('<ul><li>One</li></ul>') && html.includes('href="https://example.com/l"'));
  assert.ok(!html.includes('bad()') && !html.includes('<img onerror') && !html.includes('onclick'));
  assert.equal(parseFeed(rss(item('Short', 'https://example.com/s', '<description>Brief</description>')), feed)[0].blocks, null);
  assert.deepEqual(toBlocks('&lt;p&gt;A&lt;/p&gt;'), [{ kind: 'p', text: 'A' }]);
});
test('a free source leads over a paid one', () => {
  const b = { date: Date.now(), section: 'ai' };
  const [r] = rank([
    { ...b, title: 'Acme unveils tiny humanoid robot', url: 'https://p.com/1', source: 'Paid', paywall: true },
    { ...b, title: 'Tiny humanoid robot from Acme unveiled', url: 'https://f.com/1', source: 'Free', paywall: false },
  ]);
  assert.equal(r.source, 'Free');
  assert.deepEqual(r.also, [{ source: 'Paid', url: 'https://p.com/1' }]);
});
