#!/usr/bin/env python3
"""插图检查：引用存在、figure 容器/旧 img 均可解析、新 html 图无硬编码颜色、无未引用残留（报告）。"""
import argparse, glob, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def book_files():
    out = []
    for f in sorted(glob.glob(os.path.join(ROOT, '[0-9][0-9]-*.md'))):
        n = os.path.basename(f)
        if re.match(r'^(01-|02-|9)', n): continue
        out.append(f)
    return out

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--require-all-html', action='store_true')
    args = ap.parse_args()
    refs = []  # (file, id/ref, kind)
    for f in book_files():
        s = open(f, encoding='utf-8').read()
        for m in re.finditer(r':::\s*figure\s+([\w.-]+)', s):
            refs.append((os.path.basename(f), m.group(1), 'container'))
        for m in re.finditer(r'!\[[^\]]*\]\((figures/[^)\s]+)\)', s):
            refs.append((os.path.basename(f), m.group(1), 'img'))
    errs = []
    referenced = set()
    for f, rid, kind in refs:
        if kind == 'container':
            hp = os.path.join(ROOT, 'figures', rid + '.html')
            sp = os.path.join(ROOT, 'figures', rid + '.svg')
            if os.path.exists(hp): referenced.add(rid + '.html')
            elif os.path.exists(sp): referenced.add(rid + '.svg')
            else: errs.append(f'{f}: 缺图 {rid} (figures/{rid}.html 或 .svg)')
            if args.require_all_html and not os.path.exists(hp):
                errs.append(f'{f}: 容器图 {rid} 尚未替换为 figures/{rid}.html')
        else:
            p = os.path.join(ROOT, rid)
            if os.path.exists(p): referenced.add(os.path.basename(rid))
            else: errs.append(f'{f}: 缺图 {rid}')
    html_files = sorted(glob.glob(os.path.join(ROOT, 'figures', '*.html')))
    for hp in html_files:
        s = open(hp, encoding='utf-8').read()
        if '<figure' not in s or 'aria-label' not in s or '<figcaption' not in s:
            errs.append(f'{os.path.basename(hp)}: 缺少 figure/aria-label/figcaption')
        if re.search(r'(?<!var\()#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(', s):
            errs.append(f'{os.path.basename(hp)}: 存在硬编码颜色')
    allfigs = {os.path.basename(p) for p in glob.glob(os.path.join(ROOT, 'figures', '*'))
               if not p.endswith('README.md')}
    unreferenced = sorted(allfigs - referenced)
    print(f'正文引用插图 {len(refs)} 处；figures 目录文件 {len(allfigs)} 个')
    if errs:
        print('错误：')
        for e in errs: print('  -', e)
    if unreferenced:
        print('未被正文引用的文件：', ', '.join(unreferenced))
    return 1 if errs else 0

if __name__ == '__main__':
    sys.exit(main())
