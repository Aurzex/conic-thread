// 样章主题系统：六套可选主题 = 当前样章（forest-ink）+ 五种新样章。
// token 数值抄录自 设计参考/dsh-guizang-design/package/skills/guizang-page-skill/assets/
// gz-magazine.css 与 gz-swiss.css（dsh-guizang-design v0.1.4，AGPL-3.0；仅取配色 token，
// 不复制插件代码）。改主题时与上游 themes.md 对照。
//
// 用法（build_sample.mjs）：
//   node build_sample.mjs --list
//   node build_sample.mjs --theme ikb
//   node build_sample.mjs --all
// 或在代码里：import { THEMES, resolveTheme, listThemes } from './sample-themes.mjs'

export const STYLES = {
  magazine: { label: '杂志风' },
  swiss: { label: '瑞士风' },
};

export const THEMES = {
  'forest-ink': {
    id: 'forest-ink',
    style: 'magazine',
    name: '森林墨',
    en: 'FOREST INK',
    accentName: '森林墨',
    tokens: {
      paper: '#f5f1e8', 'paper-2': '#ece7da', ink: '#1a2e1f', muted: '#5d665d',
      accent: '#2e6b4f', 'accent-soft': '#d4dfd2', 'accent-on': '#f5f1e8', 'accent-ink': '#2e6b4f',
      'text-body': '#3d4d3e', 'text-secondary': '#515f51',
      'line-strong': '#8b9386', line: '#c0c2b7', 'line-subtle': '#d8d7cd',
    },
  },
  'ink-classic': {
    id: 'ink-classic',
    style: 'magazine',
    name: '墨色经典',
    en: 'INK CLASSIC',
    accentName: '墨色',
    tokens: {
      paper: '#f1efea', 'paper-2': '#e8e5de', ink: '#0a0a0b', muted: '#68625a',
      accent: '#111111', 'accent-soft': '#d8d2c6', 'accent-on': '#f1efea', 'accent-ink': '#111111',
      'text-body': '#2c2b2c', 'text-secondary': '#404040',
      'line-strong': '#7e7d7b', line: '#b7b5b2', 'line-subtle': '#d1cfcb',
    },
  },
  'kraft-paper': {
    id: 'kraft-paper',
    style: 'magazine',
    name: '牛皮纸',
    en: 'KRAFT PAPER',
    accentName: '赭石',
    tokens: {
      paper: '#eedfc7', 'paper-2': '#e0d0b6', ink: '#2a1e13', muted: '#755f49',
      accent: '#9b5a2e', 'accent-soft': '#d5b58f', 'accent-on': '#eedfc7', 'accent-ink': '#804212',
      'text-body': '#493c2f', 'text-secondary': '#5b4e3f',
      'line-strong': '#8f816f', line: '#bfb09b', 'line-subtle': '#d4c5af',
    },
  },
  'midnight-ink': {
    id: 'midnight-ink',
    style: 'magazine',
    name: '午夜墨',
    en: 'MIDNIGHT INK',
    accentName: '琥珀金',
    tokens: {
      paper: '#0e0d0c', 'paper-2': '#1a1714', ink: '#ece2cf', muted: '#9a8c75',
      accent: '#d4a04a', 'accent-soft': '#3a2a14', 'accent-on': '#0e0d0c', 'accent-ink': '#e0ab56',
      'text-body': '#d5ccbb', 'text-secondary': '#b9b2a3',
      'line-strong': '#67635b', line: '#373430', 'line-subtle': '#23211f',
    },
  },
  ikb: {
    id: 'ikb',
    style: 'swiss',
    name: '克莱因蓝',
    en: 'IKB',
    accentName: '克莱因蓝',
    tokens: {
      paper: '#fafaf8', 'paper-2': '#f0f0ee', ink: '#0a0a0a', muted: '#737373',
      'grey-1': '#f0f0ee', 'grey-2': '#d4d4d2', 'grey-3': '#737373',
      'text-body': '#252524', 'text-secondary': '#525252', 'text-helper': '#737373',
      'line-strong': '#a3a3a3', line: '#d4d4d2', 'line-subtle': '#e0e0e0',
      accent: '#002FA7', 'accent-on': '#ffffff', 'accent-ink': '#002FA7',
      'accent-soft': '#d5deef', 'accent-bright': '#5B7BFF', 'accent-deep': '#001d6b',
      'accent-on-text': '#ffffff',
    },
  },
  'safety-orange': {
    id: 'safety-orange',
    style: 'swiss',
    name: '安全橙',
    en: 'SAFETY ORANGE',
    accentName: '安全橙',
    tokens: {
      paper: '#fafaf8', 'paper-2': '#f0f0ee', ink: '#0a0a0a', muted: '#737373',
      'grey-1': '#f0f0ee', 'grey-2': '#d4d4d2', 'grey-3': '#737373',
      'text-body': '#252524', 'text-secondary': '#525252', 'text-helper': '#737373',
      'line-strong': '#a3a3a3', line: '#d4d4d2', 'line-subtle': '#e0e0e0',
      accent: '#FF6B35', 'accent-on': '#ffffff', 'accent-ink': '#c2410c',
      'accent-soft': '#fee8de', 'accent-bright': '#FF9A6C', 'accent-deep': '#9a3409',
      'accent-on-text': '#0a0a0a',
    },
  },
};

export const THEME_IDS = Object.keys(THEMES);

// 支持 id（forest-ink）、中文名（森林墨）、英文名（FOREST INK）、完整显示名（杂志风-森林墨）。
export function resolveTheme(input) {
  const raw = String(input ?? '').trim();
  if (!raw) throw new Error(`主题名不能为空。可选：${THEME_IDS.join(', ')}`);
  const lower = raw.toLowerCase();
  for (const t of Object.values(THEMES)) {
    if (t.id === lower || t.en.toLowerCase() === lower || t.name === raw || `${STYLES[t.style].label}-${t.name}` === raw) {
      return t;
    }
  }
  throw new Error(`未知主题「${input}」。可选：${THEME_IDS.join(', ')}`);
}

export function listThemes() {
  return Object.values(THEMES).map(t => ({
    id: t.id,
    style: t.style,
    styleLabel: STYLES[t.style].label,
    name: t.name,
    en: t.en,
    accent: t.tokens.accent,
    paper: t.tokens.paper,
    accentName: t.accentName,
  }));
}
