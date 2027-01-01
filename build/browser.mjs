// 统一的 Chromium 启动器：默认使用 build/.puppeteer 内的浏览器，
// 不需要每次手动 export PUPPETEER_CACHE_DIR。
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

if (!process.env.PUPPETEER_CACHE_DIR) {
  process.env.PUPPETEER_CACHE_DIR = path.join(__dirname, '.puppeteer');
}

export const BROWSER_ARGS = [
  '--no-sandbox',
  '--disable-dev-shm-usage',
  '--allow-file-access-from-files',
  '--disable-gpu',
  '--font-render-hinting=none',
  '--enable-low-end-device-mode',
  '--disable-features=IsolateOrigins,site-per-process',
];

export async function launchBrowser(overrides = {}) {
  const { default: puppeteer } = await import('puppeteer');
  const { args, ...rest } = overrides;
  return puppeteer.launch({
    timeout: 300000,
    protocolTimeout: 900000,
    ...rest,
    args: args ?? BROWSER_ARGS,
  });
}
