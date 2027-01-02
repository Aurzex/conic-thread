#!/usr/bin/env python3
"""题面转录检查：06-待转录题面/ 下每题含题号、来源、题面、状态，题号唯一。"""
import glob
import os
import re
import sys
from collections import Counter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIR = os.path.join(ROOT, '题库', '06-待转录题面')


def main():
    paths = sorted(glob.glob(os.path.join(DIR, '*.md')))
    errs = []
    ids = Counter()
    total = 0
    for path in paths:
        name = os.path.basename(path)
        if name in ('README.md', '00-转录总表.md'):
            continue
        text = open(path, encoding='utf-8').read()
        for part in re.split(r'(?m)^## ', text)[1:]:
            head = part.split('\n', 1)[0].strip()
            m = re.match(r'(Q-[A-Za-z0-9-]+)', head)
            if not m:
                continue
            q = m.group(1)
            total += 1
            ids[q] += 1
            if not re.search(r'- 来源：\S', part):
                errs.append(f'{name}: {q} 缺少来源')
            if not re.search(r'- 题面：\S', part):
                errs.append(f'{name}: {q} 缺少题面')
            if '- 状态：题面已转录' not in part:
                errs.append(f'{name}: {q} 状态不是“题面已转录”')
            if re.search(r'待补|TODO|同思路', part):
                errs.append(f'{name}: {q} 含占位符')
    dups = [q for q, n in ids.items() if n > 1]
    for q in dups:
        errs.append(f'题号重复: {q}')
    by = Counter(q.split('-')[1] for q in ids)
    print(f'题面转录检查：{total} 题（唯一题号 {len(ids)}）；'
          f'一次性破解 {by.get("QLJX", 0)}、大招 {by.get("DZ", 0)}、参考讲义 {by.get("REF", 0)}')
    print(f'待核/扫描裁切标记：{sum(1 for p in paths if "【待核" in open(p, encoding="utf-8").read() or "【扫描裁切" in open(p, encoding="utf-8").read())} 个文件（按文件计）')
    if errs:
        for e in errs:
            print('  -', e)
        return 1
    print('OK')
    return 0


if __name__ == '__main__':
    sys.exit(main())
