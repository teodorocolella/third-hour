// paywall: true marks sources that may ask readers to subscribe.
// Add, remove or swap feeds here. Each needs a name, a section id and an RSS/Atom URL.
export const SECTIONS = [
  { id: 'ai', title: 'AI' },
  { id: 'gadgets', title: 'Gadgets' },
  { id: 'robotics', title: 'Robotics' },
  { id: 'science', title: 'Science & space' },
];

export const FEEDS = [
  { name: 'TechCrunch', section: 'ai', url: 'https://techcrunch.com/category/artificial-intelligence/feed/' },
  { name: 'The Verge', paywall: true, section: 'ai', url: 'https://www.theverge.com/rss/ai-artificial-intelligence/index.xml' },
  { name: 'MIT Technology Review', paywall: true, section: 'ai', url: 'https://www.technologyreview.com/feed/' },
  { name: 'OpenAI', section: 'ai', url: 'https://openai.com/news/rss.xml' },
  { name: 'Google DeepMind', section: 'ai', url: 'https://deepmind.google/blog/rss.xml' },
  { name: 'Hugging Face', section: 'ai', url: 'https://huggingface.co/blog/feed.xml' },
  { name: 'Engadget', section: 'gadgets', url: 'https://www.engadget.com/rss.xml' },
  { name: 'The Verge', paywall: true, section: 'gadgets', url: 'https://www.theverge.com/rss/index.xml' },
  { name: 'WIRED', paywall: true, section: 'gadgets', url: 'https://www.wired.com/feed/category/gear/latest/rss' },
  { name: 'IEEE Spectrum', section: 'robotics', url: 'https://spectrum.ieee.org/feeds/topic/robotics.rss' },
  { name: 'The Robot Report', section: 'robotics', url: 'https://www.therobotreport.com/feed/' },
  { name: 'TechCrunch', section: 'robotics', url: 'https://techcrunch.com/category/robotics/feed/' },
  { name: 'Ars Technica', section: 'science', url: 'https://feeds.arstechnica.com/arstechnica/science' },
  { name: 'ScienceDaily', section: 'science', url: 'https://www.sciencedaily.com/rss/top/technology.xml' },
  { name: 'NASA', section: 'science', url: 'https://www.nasa.gov/feed/' },
];

export const HN_URL = 'https://hn.algolia.com/api/v1/search?tags=front_page&hitsPerPage=30';
