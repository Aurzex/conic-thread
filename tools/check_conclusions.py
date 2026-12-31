#!/usr/bin/env python3
"""结论—证明覆盖检查：编号定理/推论/结论/性质需有紧随证明或明确回引。"""
import argparse, glob, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def book_files():
    out = []
    for f in sorted(glob.glob(os.path.join(ROOT, '[0-9][0-9]-*.md'))):
        n = os.path.basename(f)
        if re.match(r'^(01-|02-|9)', n): continue
        out.append(f)
    return out

def check_file(path):
    lines = open(path, encoding='utf-8').read().splitlines()
    raw=[]
    for i, l in enumerate(lines):
        m = re.match(r'^\*\*(定理|推论|结论|性质)\s*(\d+(?:\.\d+)+[^*\n]*)', l)
        if m:
            raw.append((i + 1, (m.group(1)+' '+m.group(2)).strip()))
        m = re.match(r'^:::\s*conclusion\s+(.*)$', l)
        if m and re.search(r'\d+(?:\.\d+)+', m.group(1)) and re.search(r'定理|推论|结论|性质', m.group(1)):
            raw.append((i + 1, m.group(1).strip()))
    # 去重：相邻 3 行内同主题只留最早一条
    heads=[]
    for ln, title in raw:
        kind=title.split()[0] if title.split() else ''
        if heads and ln - heads[-1][0] <= 3 and heads[-1][1].startswith(kind):
            continue
        heads.append((ln,title))
    res = []
    for idx, (ln, title) in enumerate(heads):
        end = len(lines)
        if idx + 1 < len(heads):
            end = min(end, heads[idx + 1][0] - 1)
        found = None
        for j in range(ln, min(len(lines), end)):
            l = lines[j]
            if re.match(r'^##\s', l):
                break
            if re.search(r'^\*\*证明|^\*\*推导|^:::\s*proof\b|^\s*证明[：:]|^\s*推导[：:]|证明见|详见第\s*\d+\s*章.*证明|见\s*\d+\.\d+.*证明', l):
                found = j + 1
                break
        res.append({'line': ln, 'title': title, 'proof_line': found})
    return res

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--allow-missing', action='store_true')
    args = ap.parse_args()
    total = 0; missing = []
    for f in book_files():
        items = check_file(f)
        if not items: continue
        total += len(items)
        print(f'## {os.path.basename(f)}（{len(items)} 条）')
        for it in items:
            if it['proof_line']:
                print(f"  OK   L{it['line']}  {it['title'][:50]}")
            else:
                print(f"  MISS L{it['line']}  {it['title'][:50]}")
                missing.append((os.path.basename(f), it['line'], it['title']))
    print(f'\n合计 {total} 条编号定理/推论/结论/性质，缺证明/回引 {len(missing)} 条')
    if missing and not args.allow_missing:
        return 1
    return 0

if __name__ == '__main__':
    sys.exit(main())
