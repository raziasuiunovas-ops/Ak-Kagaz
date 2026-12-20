import { createServer } from 'node:http';
import { readFile, readdir, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from '@playwright/test';

const directory = path.resolve('frontend/public/products');
const output = path.join(directory, 'optimized');
await mkdir(output, { recursive: true });
const files = (await readdir(directory)).filter((file) => /\.png$/i.test(file));
const server = createServer(async (request, response) => {
  if (request.url === '/') { response.end('<!doctype html><title>Image optimizer</title>'); return; }
  const index = Number(request.url?.slice(1));
  if (!Number.isInteger(index) || !files[index]) { response.writeHead(404).end(); return; }
  try { response.writeHead(200, { 'Content-Type': 'image/png' }).end(await readFile(path.join(directory, files[index]))); }
  catch { response.writeHead(500).end(); }
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
try {
  const page = await browser.newPage();
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  for (let index = 0; index < files.length; index++) {
    const encoded = await page.evaluate(async (i) => {
      const image = await createImageBitmap(await (await fetch(`/${i}`)).blob());
      const scale = Math.min(1, 720 / Math.max(image.width, image.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(image.width * scale);
      canvas.height = Math.round(image.height * scale);
      canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
      image.close();
      return canvas.toDataURL('image/webp', 0.83).split(',')[1];
    }, index);
    await writeFile(path.join(output, files[index].replace(/\.png$/i, '.webp')), Buffer.from(encoded, 'base64'));
  }
  await writeFile('frontend/src/config/optimizedProductImages.json', JSON.stringify(files, null, 2) + '\n');
  console.log(`Optimized ${files.length} product thumbnails`);
} finally { await browser.close(); server.close(); }
