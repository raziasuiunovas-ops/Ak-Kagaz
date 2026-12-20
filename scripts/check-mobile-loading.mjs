import { chromium, devices } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';

let server;
let target = process.env.TEST_URL || 'https://ak-kagaz.vercel.app/';
if (process.env.LOCAL_PREVIEW === '1') {
  const root = path.resolve('frontend/dist');
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
  server = createServer(async (request, response) => {
    const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    let file = path.resolve(root, '.' + pathname);
    if (file !== root && !file.startsWith(root + path.sep)) { response.writeHead(403).end(); return; }
    if (pathname === '/') file = path.join(root, 'index.html');
    try {
      const body = await readFile(file);
      response.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' }).end(body);
    }
    catch { response.writeHead(404).end(); }
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  target = `http://127.0.0.1:${server.address().port}/`;
}

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
});
const context = await browser.newContext({ ...devices['iPhone 13'], defaultBrowserType: undefined });
const page = await context.newPage();
if (process.env.MOCK_PUBLIC_API === '1') {
  const snapshot = JSON.parse(await readFile('frontend/public/storefront-snapshot-ru.json', 'utf8'));
  await page.route('**/api/**', async (route) => {
    const pathname = new URL(route.request().url()).pathname.replace('/api/', '');
    const key = pathname === 'recommendations/popular' ? ['recommendations', 'popular']
      : pathname === 'recommendations/trending' ? ['recommendations', 'trending']
      : pathname === 'campaigns/active' ? ['campaigns', 'active']
      : pathname === 'promotions/active' ? ['promotions', 'active'] : [pathname];
    const entry = snapshot.entries.find((item) => key.every((part, i) => item.key[i] === part));
    const data = pathname === 'bundles' ? { data: entry?.data ?? [], meta: { total: entry?.data?.length ?? 0 } } : entry?.data ?? [];
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await route.fulfill({ json: data });
  });
}
const cdp = await context.newCDPSession(page);
if (process.env.PROFILE === '1') {
  await cdp.send('Profiler.enable');
  await cdp.send('Profiler.start');
}
await cdp.send('Network.enable');
await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 200000, uploadThroughput: 93750 });
await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
await page.addInitScript(() => {
  window.mobileMetrics = { longTasks: [], lcp: 0, sectionTimes: {} };
  const scan = setInterval(() => {
    for (const heading of document.querySelectorAll('main section h2')) {
      const title = heading.textContent?.trim();
      if (title && !(title in window.mobileMetrics.sectionTimes)) window.mobileMetrics.sectionTimes[title] = Math.round(performance.now());
    }
    if (performance.now() > 15000) clearInterval(scan);
  }, 250);
  try {
    new PerformanceObserver((list) => { for (const item of list.getEntries()) window.mobileMetrics.longTasks.push(Math.round(item.duration)); }).observe({ type: 'longtask', buffered: true });
    new PerformanceObserver((list) => { for (const item of list.getEntries()) window.mobileMetrics.lcp = Math.round(item.startTime); }).observe({ type: 'largest-contentful-paint', buffered: true });
  } catch {}
});
page.on('pageerror', (error) => console.log('PAGE ERROR', error.message));
try {
  const navigationStart = Date.now();
  await page.goto(target, { waitUntil: 'commit', timeout: 60000 });
  const menu = page.locator('#boot-menu-toggle:visible, button[aria-label]:has(svg.lucide-menu):visible').first();
  await menu.waitFor({ state: 'visible', timeout: 30000 });
  console.log('Menu available from navigation (ms)', Date.now() - navigationStart);
  const start = Date.now();
  await menu.click({ timeout: 30000 });
  await page.locator('.boot-nav:visible, aside:visible').first().waitFor({ state: 'visible', timeout: 10000 });
  console.log('Menu visible after click started (ms)', Date.now() - start);
  await page.waitForTimeout(1000);
  await page.locator('#boot-menu-close:visible, aside button:visible').first().click();
  await page.waitForTimeout(8000);
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(300);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(300);
  console.log(await page.evaluate(() => ({
    ...window.mobileMetrics,
    navigation: Math.round(performance.getEntriesByType('navigation')[0]?.domInteractive ?? 0),
    resources: performance.getEntriesByType('resource').length,
    sections: [...document.querySelectorAll('main section')].map((s) => s.querySelector('h2')?.textContent?.trim()).filter(Boolean),
    images: [...document.images].filter((i) => !i.complete).length,
    pngRequests: performance.getEntriesByType('resource').filter((item) => /\.png(?:\?|$)/i.test(item.name)).length,
    webpRequests: performance.getEntriesByType('resource').filter((item) => /\.webp(?:\?|$)/i.test(item.name)).length,
    slowResources: performance.getEntriesByType('resource').sort((a, b) => b.duration - a.duration).slice(0, 5)
      .map((item) => ({ name: new URL(item.name).pathname.slice(0, 80), ms: Math.round(item.duration) })),
  })));
  if (process.env.PROFILE === '1') {
    const { profile } = await cdp.send('Profiler.stop');
    console.log('CPU samples', profile.nodes.filter((node) => node.hitCount > 20)
      .sort((a, b) => b.hitCount - a.hitCount).slice(0, 25)
      .map(({ hitCount, callFrame: f }) => ({ hits: hitCount, fn: f.functionName, file: f.url.split('/').pop()?.slice(0, 45), line: f.lineNumber, col: f.columnNumber })));
  }
} finally { await browser.close(); server?.close(); }
