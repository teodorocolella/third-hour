import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { createNews } from './news.js';
import { renderManifest, renderPage, renderStory } from './page.js';

const hours = Number(process.env.REFRESH_HOURS) > 0 ? Number(process.env.REFRESH_HOURS) : 3;
const siteName = process.env.SITE_NAME || 'Third Hour';
const news = createNews({ intervalMs: hours * 3600_000 });
const ASSETS = {
  '/style.css': 'text/css; charset=utf-8', '/app.js': 'text/javascript; charset=utf-8',
  '/icon.svg': 'image/svg+xml', '/icon-180.png': 'image/png', '/icon-192.png': 'image/png', '/icon-512.png': 'image/png',
  '/bricolage.woff2': 'font/woff2', '/figtree.woff2': 'font/woff2',
};

const server = http.createServer(async (req, res) => {
  const send = (code, type, body, cache = 'no-store') => {
    res.writeHead(code, {
      'content-type': type, 'cache-control': cache, 'x-content-type-options': 'nosniff', 'referrer-policy': 'strict-origin-when-cross-origin',
      'content-security-policy': "default-src 'self'; img-src 'self' https:; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
    });
    res.end(req.method === 'HEAD' ? undefined : body);
  };
  try {
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(405, 'text/plain', 'Method not allowed');
    const path = req.url.split('?')[0];
    if (path === '/healthz') return send(200, 'text/plain', 'ok');
    if (path === '/api/status') return send(200, 'application/json', JSON.stringify({ updatedAt: news.state.updatedAt, sources: news.state.status }));
    if (path === '/manifest.webmanifest') return send(200, 'application/manifest+json', renderManifest(siteName), 'public, max-age=300');
    if (Object.hasOwn(ASSETS, path)) return send(200, ASSETS[path], await readFile(new URL(`../public${path}`, import.meta.url)), path.endsWith('.woff2') ? 'public, max-age=604800' : 'public, max-age=300');
    const id = path.match(/^\/read\/([\da-f]{16})$/)?.[1];
    if (id) {
      if (!news.find(id)) await news.refreshIfDue();
      const story = news.find(id);
      return send(story ? 200 : 404, 'text/html; charset=utf-8', renderStory(story, siteName));
    }
    if (path !== '/') return send(404, 'text/plain', 'Not found');
    // After the server sleeps or restarts, wait for fresh stories rather than showing old ones.
    await news.refreshIfDue();
    send(200, 'text/html; charset=utf-8', renderPage(news.state, siteName));
  } catch (e) {
    console.error(e);
    if (!res.headersSent) send(500, 'text/plain', 'Something went wrong');
  }
});

const check = () => Promise.resolve(news.refreshIfDue()).catch(console.error);
server.listen(process.env.PORT || 3000, '0.0.0.0', () => console.log(`listening on ${server.address().port}`));
check();
setInterval(check, 60_000);
process.on('SIGTERM', () => { server.close(() => process.exit(0)); server.closeIdleConnections(); });
