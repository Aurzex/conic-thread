#!/usr/bin/env python3
"""结论—证明覆盖检查：每个编号结论/定理/推论/性质需有紧随证明或明确回引。"""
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
    heads = []
    for i, l in enumerate(lines):
        m = re.match(r'^\*\*(定理|推论|结论|性质|公式)\s*([^*\n]*)', l)
        if m:
            heads.append((i + 1, m.group(1) + ' ' + m.group(2).strip(), 'bold'))
        m = re.match(r'^:::\s*conclusion\s+(.*)$', l)
        if m:
            heads.append((i + 1, m.group(1).strip(), 'container'))
    res = []
    for idx, (ln, title, kind) in enumerate(heads):
        # search next 80 lines, stop at next conclusion heading or top-level chapter heading
        end = len(lines)
        if idx + 1 < len(heads):
            end = min(end, heads[idx + 1][0] - 1)
        found = None
        for j in range(ln, min(len(lines), end)):
            l = lines[j]
            if re.match(r'^(#{1,2})\s', l):
                break
            if re.search(r'\*\*证明\*\*|^:::\s*proof\b|^\*\*证明\s', l) or re.search(r'证明见|证明回引|详见第\s*\d+\s*章.*证明', l):
                found = j + 1
                break
        res.append({'line': ln, 'title': title, 'kind': kind, 'proof_line': found})
    return res

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--allow-missing', action='store_true')
    ap.add_argument('--only', default='')
    args = ap.parse_args()
    total = 0; missing = []
    for f in book_files():
        if args.only and args.only not in os.path.basename(f): continue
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
    print(f'\n合计 {total} 条编号结论，缺证明/回引 {len(missing)} 条')
    if missing and not args.allow_missing:
        return 1
    return 0

if __name__ == '__main__':
    sys.exit(main())
