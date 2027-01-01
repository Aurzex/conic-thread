// KaTeX 渲染 + 磁盘缓存（build/.cache/katex.json）。
// 键包含 KaTeX 版本号与行内/行间模式；升级 katex 或改动渲染选项时自动失效。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import katex from 'katex';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CACHE_FILE = path.join(__dirname, '.cache', 'katex.json');
const CACHE_SCHEMA = 1;

export function createKatexRenderer({ cache = true } = {}) {
  let entries = {};
  if (cache && fs.existsSync(CACHE_FILE)) {
    try {
      const data = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8'));
      if (data.schema === CACHE_SCHEMA && data.katex === katex.version && data.entries) {
        entries = data.entries;
      }
    } catch {
      // 缓存损坏：忽略并重建
    }
  }

  let hits = 0;
  let misses = 0;
  let dirty = false;

  function render(content, displayMode) {
    const key = (displayMode ? 'D:' : 'I:') + content;
    if (Object.prototype.hasOwnProperty.call(entries, key)) {
      hits++;
      return entries[key];
    }
    misses++;
    let html;
    try {
      html = katex.renderToString(content, {
        displayMode,
        throwOnError: false,
        strict: false,
        output: 'html',
      });
    } catch {
      return null;
    }
    entries[key] = html;
    dirty = true;
    return html;
  }

  function save() {
    if (!cache || !dirty) return;
    fs.mkdirSync(path.dirname(CACHE_FILE), { recursive: true });
    const tmp = `${CACHE_FILE}.tmp`;
    fs.writeFileSync(
      tmp,
      JSON.stringify({ schema: CACHE_SCHEMA, katex: katex.version, entries }),
      'utf8',
    );
    fs.renameSync(tmp, CACHE_FILE);
    dirty = false;
  }

  return {
    render,
    save,
    stats: () => ({ hits, misses }),
  };
}
