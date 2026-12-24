# Third Hour

A news site for AI, gadgets, robotics and science. It reads publishers' RSS feeds and Hacker News every 3 hours, and every story links to the original article. Stories whose feed includes the article text can also be read on the site; pages are never scraped and paywalls are left alone. No API keys or database needed.

    npm install
    npm start          # http://localhost:3000
    npm run check-feeds
    npm test

- Change news sources: `src/sources.js`
- Change the name or timing: `SITE_NAME` and `REFRESH_HOURS` environment variables
- See which sources worked at the last refresh: `/api/status`

## Deploy on Render

1. Push this folder to a GitHub repository, with `package.json` and `render.yaml` at its top level.
2. In Render choose New, then Blueprint, and select the repository.
3. Apply. Render reads `render.yaml` and gives you a URL.

On the free plan the server sleeps when nobody visits. The first visit after that is slow, and it fetches the latest stories as it wakes. A paid plan stays awake and refreshes every 3 hours by itself.
