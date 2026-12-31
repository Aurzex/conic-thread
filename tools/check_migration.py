#!/usr/bin/env python3
"""迁移审计：对比 pre-v7 清单与当前书稿，检查映射表与内容保全指标。"""
import argparse, json, os, subprocess, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
import content_inventory as ci

def current_totals():
    files = ci.book_files()
    tot = {'files': len(files), 'chars': 0, 'cn_chars': 0, 'display_math_blocks': 0,
           'formula_tags': 0, 'numbered_conclusions': 0, 'examples': 0, 'exercises': 0, 'figures_refs': 0}
    per = {}
    for name in files:
        a = ci.analyze(os.path.join(ROOT, name))
        per[name] = a
        tot['chars'] += a['chars']; tot['cn_chars'] += a['cn_chars']
        tot['display_math_blocks'] += a['display_math_blocks']
        tot['formula_tags'] += len(a['formula_tags'])
        tot['numbered_conclusions'] += len(a['numbered_conclusions'])
        tot['examples'] += len(a['examples'])
        tot['exercises'] += sum(a['exercise_counts'].values())
        tot['figures_refs'] += len(a['figure_refs'])
    return tot, per

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--report', action='store_true')
    args = ap.parse_args()
    base_path = os.path.join(ROOT, '知识库', 'pre-v7-inventory.json')
    if not os.path.exists(base_path):
        print('缺少基线清单：知识库/pre-v7-inventory.json'); return 1
    base = json.load(open(base_path, encoding='utf-8'))
    cur, per = current_totals()
    print('基线 totals:', json.dumps(base['totals'], ensure_ascii=False))
    print('当前 totals:', json.dumps(cur, ensure_ascii=False))
    diffs = {k: cur[k] - base['totals'].get(k, 0) for k in cur if k != 'files'}
    print('差值:', json.dumps(diffs, ensure_ascii=False))
    mapping_path = os.path.join(ROOT, '知识库', '15-迁移映射表.json')
    if not os.path.exists(mapping_path):
        print('映射表尚未建立：知识库/15-迁移映射表.json（阶段 2/3 建立）')
        return 0
    mapping = json.load(open(mapping_path, encoding='utf-8'))
    errs = []
    old_files = set(base['files'].keys())
    entries = mapping.get('files', []) if isinstance(mapping, dict) else mapping
    mapped_old = {e.get('old_file') for e in entries}
    for f in sorted(old_files - mapped_old):
        errs.append(f'旧文件未映射: {f}')
    for e in entries:
        if e.get('status') != 'done':
            continue
        for dest in e.get('targets', []):
            if not os.path.exists(os.path.join(ROOT, dest)):
                errs.append(f'{e.get("old_file")} 的目标不存在: {dest}')
    if errs:
        print('映射问题：')
        for e in errs: print('  -', e)
        if not args.report: return 1
    else:
        print('映射表检查通过：', len(entries), '条')
    return 0

if __name__ == '__main__':
    sys.exit(main())
