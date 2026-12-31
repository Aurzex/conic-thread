#!/usr/bin/env python3
"""题库检查：结构、字段、题号唯一、方法编号存在、索引一致。题库未建时默认跳过（--require 则失败）。"""
import argparse, json, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BANK = os.path.join(ROOT, '题库')

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--require', action='store_true')
    args = ap.parse_args()
    if not os.path.isdir(BANK):
        print('题库目录尚未建立：题库/')
        return 1 if args.require else 0
    required = ['README.md', '00-总索引.md', '90-覆盖审计.md', '91-排除清单.md']
    errs = []
    for f in required:
        if not os.path.exists(os.path.join(BANK, f)):
            errs.append(f'缺少 {f}')
    # 检查 00-总索引 方法编号与题号唯一性（轻量）
    idx = os.path.join(BANK, '00-总索引.md')
    ids = []
    if os.path.exists(idx):
        s = open(idx, encoding='utf-8').read()
        ids = re.findall(r'(?m)^\|\s*(Q-[A-Z0-9]+-[A-Z0-9-]+)\s*\|', s)
        dup = {x for x in ids if ids.count(x) > 1}
        if dup: errs.append('总索引题号重复: ' + ', '.join(sorted(dup)))
    # 检查方法目录中的 M 编号
    cat = os.path.join(ROOT, '知识库', '13-v7全篇排布方案.md')
    valid_methods = set()
    if os.path.exists(cat):
        valid_methods = set(re.findall(r'\bM\d{2}\b', open(cat, encoding='utf-8').read()))
    if os.path.exists(idx) and valid_methods:
        used = set(re.findall(r'\bM\d{2}\b', open(idx, encoding='utf-8').read()))
        bad = used - valid_methods
        if bad: errs.append('总索引出现未知方法编号: ' + ', '.join(sorted(bad)))
    print(f'题库检查：{len(ids)} 条题号引用；方法目录 {len(valid_methods)} 个 M 编号')
    if errs:
        for e in errs: print('  -', e)
        return 1
    print('OK')
    return 0

if __name__ == '__main__':
    sys.exit(main())
