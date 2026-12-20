import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { writeFile } from 'node:fs/promises';

const run = promisify(execFile);
const origin = process.env.STOREFRONT_ORIGIN || 'https://ak-kagaz.vercel.app';

// Fetch only the same public data used by the home page.
for (const locale of ['ru', 'ky']) {
  const entries = [];
  const requests = [
    [['categories', { page: 1, limit: 4, locale, isActive: true }], '/categories', { page: 1, limit: 4, locale, isActive: true }],
    [['products', { page: 1, limit: 30, locale, status: 'ACTIVE' }], '/products', { page: 1, limit: 30, locale }],
    [['recommendations', 'popular', { limit: 20, locale }], '/recommendations/popular', { limit: 20, locale }],
    [['recommendations', 'trending', { limit: 10, locale }], '/recommendations/trending', { limit: 10, locale }],
    [['campaigns', 'active', locale], '/campaigns/active', { locale }],
    [['bundles', { locale, isActive: true }], '/bundles', { locale, isActive: true }],
  ];
  requests.push([['promotions', 'active', 8], '/promotions/active', { take: 8 }]);
  for (const [key, path, params] of requests) {
    const url = `${origin}/api${path}?${new URLSearchParams(params)}`;
    const { stdout } = await run(process.platform === 'win32' ? 'curl.exe' : 'curl', ['-fsSL', '--max-time', '40', url], { maxBuffer: 10_000_000 });
    let data = JSON.parse(stdout);
    if (data && typeof data === 'object' && 'success' in data && 'data' in data) data = data.data;
    if (path === '/bundles') data = data.data;
    if (data == null || typeof data !== 'object') throw new Error(`Invalid public response from ${path}`);
    entries.push({ key, data });
  }
  await writeFile(`frontend/public/storefront-snapshot-${locale}.json`, JSON.stringify({ generatedAt: Date.now(), entries }));
}
