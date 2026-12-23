// npm run check-feeds: shows which sources work right now.
import { createNews } from './news.js';
const news = createNews({ intervalMs: 1, log: () => {} });
await news.refresh();
for (const s of news.state.status) console.log(s.ok ? `ok    ${s.name} (${s.count}) ${s.newest ?? ''}` : `FAIL  ${s.name} ${s.url}: ${s.error}`);
