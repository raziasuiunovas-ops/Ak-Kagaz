import { build } from 'vite';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const frontend = path.join(root, 'frontend');
const result = await build({
  configFile: false,
  root: frontend,
  resolve: { alias: { '@': path.join(frontend, 'src') } },
  define: { 'process.env.NODE_ENV': '"production"' },
  esbuild: { jsx: 'automatic' },
  build: {
    write: false,
    minify: true,
    assetsInlineLimit: Number.MAX_SAFE_INTEGER,
    lib: { entry: path.join(frontend, 'src/pages/admin/FinancePage/preview-entry.tsx'), name: 'FinancePreview', formats: ['iife'] },
  },
});
const outputs = (Array.isArray(result) ? result : [result]).flatMap((bundle) => bundle.output);
const javascript = outputs.filter((item) => item.type === 'chunk').map((item) => item.code).join('\n').replace(/<\/script/gi, '<\\/script');
const css = outputs.filter((item) => item.type === 'asset' && item.fileName.endsWith('.css')).map((item) => String(item.source)).join('\n');
if (!javascript || !css) throw new Error('Preview bundle is incomplete');
const html = '<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Финансы KANS OPTOM · демонстрация</title><style>' + css + '</style></head><body><div id="root"></div><script>' + javascript + '</script></body></html>';
await mkdir(path.join(root, 'previews'), { recursive: true });
await writeFile(path.join(root, 'previews', 'finance-preview.html'), html, 'utf8');
console.log('Created previews/finance-preview.html');
