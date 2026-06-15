#!/usr/bin/env node

import https from 'https';
import readline from 'readline';
import { exec } from 'child_process';
import { URL } from 'url';

const RESET = '\x1b[0m';
const BOLD = '\x1b[1m';
const RED = '\x1b[31m';
const GREEN = '\x1b[32m';
const YELLOW = '\x1b[33m';
const BLUE = '\x1b[34m';
const MAGENTA = '\x1b[35m';
const CYAN = '\x1b[36m';
const WHITE = '\x1b[37m';
const GRAY = '\x1b[90m';

const TOPICS = {
  world: 'WORLD',
  nation: 'NATION',
  business: 'BUSINESS',
  technology: 'TECHNOLOGY',
  entertainment: 'ENTERTAINMENT',
  sports: 'SPORTS',
  science: 'SCIENCE',
  health: 'HEALTH',
};

const LOGO = `${BOLD}${BLUE}G${RED}o${YELLOW}o${BLUE}g${GREEN}l${RED}e${WHITE} News${RESET}`;

function decodeXml(str) {
  if (!str) return '';
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');
}

function getRelativeTime(pubDate) {
  if (!pubDate || isNaN(pubDate.getTime())) return 'unknown time';
  const diffMs = new Date() - pubDate;
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHour = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHour / 24);

  if (diffSec < 60) return 'just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  if (diffHour < 24) return `${diffHour}h ago`;
  if (diffDay === 1) return 'yesterday';
  return `${diffDay}d ago`;
}

function fetchFeed(feedUrl) {
  return new Promise((resolve, reject) => {
    function get(currentUrl, redirects = 0) {
      if (redirects > 5) {
        return reject(new Error('Too many redirects'));
      }

      const req = https.get(currentUrl, (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          const nextUrl = new URL(res.headers.location, currentUrl).href;
          get(nextUrl, redirects + 1);
        } else if (res.statusCode === 200) {
          let data = '';
          res.on('data', chunk => data += chunk);
          res.on('end', () => resolve(data));
        } else {
          reject(new Error(`HTTP ${res.statusCode}: ${res.statusMessage}`));
        }
      });

      req.on('error', reject);
      req.setTimeout(10000, () => {
        req.destroy();
        reject(new Error('Request timed out'));
      });
    }

    get(feedUrl);
  });
}

function parseFeed(xml) {
  const items = [];
  const itemRegex = /<item[^>]*>([\s\S]*?)<\/item>/g;
  let match;

  while ((match = itemRegex.exec(xml)) !== null) {
    const content = match[1];

    const titleMatch = content.match(/<title[^>]*>([\s\S]*?)<\/title>/);
    const linkMatch = content.match(/<link[^>]*>([\s\S]*?)<\/link>/);
    const pubDateMatch = content.match(/<pubDate[^>]*>([\s\S]*?)<\/pubDate>/);
    const sourceMatch = content.match(/<source[^>]*>([\s\S]*?)<\/source>/);

    let title = titleMatch ? decodeXml(titleMatch[1].trim()) : 'No Title';
    const source = sourceMatch ? decodeXml(sourceMatch[1].trim()) : 'Unknown';

    // Clean up source suffix from title (e.g. "Title - Source" -> "Title")
    if (source && title.endsWith(` - ${source}`)) {
      title = title.substring(0, title.length - (source.length + 3)).trim();
    }

    const link = linkMatch ? decodeXml(linkMatch[1].trim()) : '';
    const pubDate = pubDateMatch ? new Date(pubDateMatch[1].trim()) : null;

    items.push({ title, link, pubDate, source });
  }

  return items;
}

function openBrowser(url) {
  if (!url) return;
  const startCmd = process.platform === 'darwin' 
    ? 'open' 
    : process.platform === 'win32' 
      ? 'start' 
      : 'xdg-open';
  
  // Windows 'start' cmd has a quirk where the first quoted arg is treated as the window title,
  // so we pass an empty title string first to make sure it opens the URL correctly.
  const command = process.platform === 'win32' 
    ? `start "" "${url.replace(/"/g, '\\"')}"` 
    : `${startCmd} "${url.replace(/"/g, '\\"')}"`;

  exec(command, (err) => {
    if (err) {
      console.log(`${RED}Failed to open browser: ${err.message}${RESET}`);
    } else {
      console.log(`${GREEN}Opening in browser...${RESET}`);
    }
  });
}

function displayArticles(articles, limit) {
  const count = Math.min(articles.length, limit);
  if (count === 0) {
    console.log(`\n${YELLOW}No articles found.${RESET}`);
    return;
  }

  console.log(`\nShowing ${BOLD}${count}${RESET} stories:\n`);
  for (let i = 0; i < count; i++) {
    const item = articles[i];
    console.log(`${CYAN}[${i + 1}]${RESET} ${BOLD}${WHITE}${item.title}${RESET}`);
    console.log(`    Source: ${MAGENTA}${item.source}${RESET} ${GRAY}(${getRelativeTime(item.pubDate)})${RESET}`);
    console.log(`    Link:   ${GRAY}${item.link}${RESET}\n`);
  }
}

function showHelp() {
  console.log(`
${LOGO} CLI Tool

Usage:
  node news.js                 Interactive mode
  node news.js [options]      Direct options

Options:
  -s, --search <query>     Search query
  -t, --topic <topic>      Topic category (world, nation, business, technology, entertainment, sports, science, health)
  -l, --limit <number>     Limit results (default: 10, max: 30)
  -h, --help               Show help

Examples:
  node news.js --search "open source"
  node news.js --topic technology --limit 5
  `);
}

function navigateArticles(rl, articles, limit, backToMenu) {
  const maxRange = Math.min(articles.length, limit);
  rl.question(
    `Enter ${CYAN}number (1-${maxRange})${RESET} to open, ${CYAN}'m'${RESET} for menu, or ${CYAN}'q'${RESET} to quit: `,
    (input) => {
      const choice = input.trim().toLowerCase();
      if (choice === 'q' || choice === 'exit') {
        rl.close();
        process.exit(0);
      } else if (choice === 'm' || choice === 'menu') {
        backToMenu();
      } else {
        const num = parseInt(choice, 10);
        if (!isNaN(num) && num >= 1 && num <= maxRange) {
          openBrowser(articles[num - 1].link);
          navigateArticles(rl, articles, limit, backToMenu);
        } else {
          console.log(`${RED}Invalid option. Use a number 1-${maxRange}, 'm', or 'q'.${RESET}`);
          navigateArticles(rl, articles, limit, backToMenu);
        }
      }
    }
  );
}

function startInteractive() {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  const limit = 10;

  function showMenu() {
    console.clear();
    console.log(`
=========================================
          ${LOGO} CLI
=========================================
  1. Top Stories
  2. Search News
  3. Technology
  4. Business
  5. Science
  6. Sports
  7. Entertainment
  8. Health
  9. Exit
=========================================
    `);

    rl.question(`Choose an option (1-9): `, async (choice) => {
      const selected = choice.trim();
      let url = '';
      let title = '';

      switch (selected) {
        case '1':
          url = 'https://news.google.com/rss?hl=en-US&gl=US&ceid=US:en';
          title = 'Top Stories';
          break;
        case '2':
          rl.question(`\nEnter search query: `, async (query) => {
            const trimmed = query.trim();
            if (!trimmed) {
              console.log(`${RED}Query cannot be empty!${RESET}`);
              rl.question('\nPress Enter to return...', showMenu);
              return;
            }
            url = `https://news.google.com/rss/search?q=${encodeURIComponent(trimmed)}&hl=en-US&gl=US&ceid=US:en`;
            title = `Search: "${trimmed}"`;
            await loadAndShow(url, title);
          });
          return;
        case '3':
          url = `https://news.google.com/rss/sections/topic/${TOPICS.technology}?hl=en-US&gl=US&ceid=US:en`;
          title = 'Technology';
          break;
        case '4':
          url = `https://news.google.com/rss/sections/topic/${TOPICS.business}?hl=en-US&gl=US&ceid=US:en`;
          title = 'Business';
          break;
        case '5':
          url = `https://news.google.com/rss/sections/topic/${TOPICS.science}?hl=en-US&gl=US&ceid=US:en`;
          title = 'Science';
          break;
        case '6':
          url = `https://news.google.com/rss/sections/topic/${TOPICS.sports}?hl=en-US&gl=US&ceid=US:en`;
          title = 'Sports';
          break;
        case '7':
          url = `https://news.google.com/rss/sections/topic/${TOPICS.entertainment}?hl=en-US&gl=US&ceid=US:en`;
          title = 'Entertainment';
          break;
        case '8':
          url = `https://news.google.com/rss/sections/topic/${TOPICS.health}?hl=en-US&gl=US&ceid=US:en`;
          title = 'Health';
          break;
        case '9':
          rl.close();
          process.exit(0);
        default:
          console.log(`${RED}Invalid selection.${RESET}`);
          setTimeout(showMenu, 1000);
          return;
      }

      await loadAndShow(url, title);
    });
  }

  async function loadAndShow(url, title) {
    console.log(`\n${YELLOW}Loading...${RESET}`);
    try {
      const xml = await fetchFeed(url);
      const articles = parseFeed(xml);

      console.clear();
      console.log(`\n=== ${LOGO} | ${title} ===`);
      displayArticles(articles, limit);

      if (articles.length > 0) {
        navigateArticles(rl, articles, limit, showMenu);
      } else {
        rl.question('\nPress Enter to return...', showMenu);
      }
    } catch (err) {
      console.log(`\n${RED}Error: ${err.message}${RESET}`);
      rl.question('\nPress Enter to return...', showMenu);
    }
  }

  showMenu();
}

async function main() {
  const args = process.argv.slice(2);
  
  if (args.length === 0) {
    startInteractive();
    return;
  }

  let searchQuery = null;
  let topic = null;
  let limit = 10;

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '-h' || arg === '--help') {
      showHelp();
      return;
    } else if (arg === '-s' || arg === '--search') {
      searchQuery = args[++i];
      if (!searchQuery) {
        console.error(`${RED}Error: Missing search query${RESET}`);
        process.exit(1);
      }
    } else if (arg === '-t' || arg === '--topic') {
      const rawTopic = args[++i];
      if (!rawTopic) {
        console.error(`${RED}Error: Missing topic name${RESET}`);
        process.exit(1);
      }
      const lower = rawTopic.toLowerCase();
      if (!TOPICS[lower]) {
        console.error(`${RED}Error: Invalid topic. Choose from: ${Object.keys(TOPICS).join(', ')}${RESET}`);
        process.exit(1);
      }
      topic = TOPICS[lower];
    } else if (arg === '-l' || arg === '--limit') {
      const rawLimit = args[++i];
      const parsed = parseInt(rawLimit, 10);
      if (isNaN(parsed) || parsed < 1) {
        console.error(`${RED}Error: Limit must be a positive number${RESET}`);
        process.exit(1);
      }
      limit = Math.min(parsed, 30);
    } else {
      console.error(`${RED}Error: Unknown argument "${arg}"${RESET}`);
      showHelp();
      process.exit(1);
    }
  }

  let url = 'https://news.google.com/rss?hl=en-US&gl=US&ceid=US:en';
  let title = 'Top Stories';

  if (searchQuery) {
    url = `https://news.google.com/rss/search?q=${encodeURIComponent(searchQuery)}&hl=en-US&gl=US&ceid=US:en`;
    title = `Search: "${searchQuery}"`;
  } else if (topic) {
    url = `https://news.google.com/rss/sections/topic/${topic}?hl=en-US&gl=US&ceid=US:en`;
    const key = Object.keys(TOPICS).find(k => TOPICS[k] === topic);
    title = key.charAt(0).toUpperCase() + key.slice(1);
  }

  console.log(`${YELLOW}Loading...${RESET}`);
  try {
    const xml = await fetchFeed(url);
    const articles = parseFeed(xml);
    console.log(`\n=== ${LOGO} | ${title} ===`);
    displayArticles(articles, limit);
  } catch (err) {
    console.error(`${RED}Error: ${err.message}${RESET}`);
    process.exit(1);
  }
}

main();
