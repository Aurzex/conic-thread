#!/usr/bin/env python3
"""导出书稿内容清单（JSON + Markdown），用于 v7 迁移前后知识保全审计。

用法：python3 tools/content_inventory.py [--out 知识库/pre-v7-inventory] [--rev baseline]
"""
import argparse, glob, json, os, re, subprocess, sys, datetime

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def book_files():
    fs = []
    for f in sorted(glob.glob(os.path.join(ROOT, '[0-9][0-9]-*.md'))):
        name = os.path.basename(f)
        if re.match(r'^(01-|02-|9)', name):
            continue
        fs.append(name)
    return fs

def analyze(path):
    s = open(path, encoding='utf-8').read()
    cn = len(re.findall(r'[\u4e00-\u9fff]', s))
    tags = re.findall(r'\\tag\{([^}]+)\}', s)
    nums = re.findall(r'^\*\*(定理|推论|结论|性质|定义)\s*([^*\n]*)', s, re.M)
    examples = re.findall(r'^(?:###\s*例\s*|:::\s*example\s+[^\n]*?例\s*)([^\n（(]+)', s, re.M)
    headings = []
    for line in s.splitlines():
        m = re.match(r'^(#{1,4})\s+(.*)$', line)
        if m:
            headings.append({'level': len(m.group(1)), 'text': m.group(2).strip()})
    # 习题编号：所有 ## 习题 段后的 A/B/C 组
    ex_counts = {}
    ex_nums = []
    in_hw = False; group = None
    for line in s.splitlines():
        if line.startswith('## '):
            in_hw = line.strip().startswith('## 习题'); group = None; continue
        if line.startswith('### '):
            mm = re.match(r'^###\s+([ABC])\s*组', line)
            if in_hw and mm: group = mm.group(1)
            continue
        if in_hw and group:
            mm = re.match(r'^(\d+\.\d+(?:\.\d+)?)(?=[\s（(])', line)
            if mm:
                x = mm.group(1); ex_counts[group] = ex_counts.get(group, 0) + 1
                ex_nums.append(f'{group}:{x}')
    figs = re.findall(r'figures/[^)\s]+', s)
    return {
        'chars': len(s),
        'cn_chars': cn,
        'lines': s.count('\n') + 1,
        'display_math_blocks': len(re.findall(r'\$\$', s)) // 2,
        'formula_tags': tags,
        'numbered_conclusions': [{'kind': k, 'rest': r.strip()} for k, r in nums],
        'examples': [x.strip() for x in examples],
        'exercise_counts': ex_counts,
        'exercise_nums': ex_nums,
        'figure_refs': figs,
        'headings': headings,
    }

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', default='知识库/pre-v7-inventory')
    ap.add_argument('--rev', default='working-tree')
    args = ap.parse_args()
    files = book_files()
    data = {
        'generated_at': datetime.datetime.now().isoformat(timespec='seconds'),
        'git_rev': args.rev,
        'files': {},
        'totals': {},
    }
    tot = {'files': len(files), 'chars': 0, 'cn_chars': 0, 'display_math_blocks': 0,
           'formula_tags': 0, 'numbered_conclusions': 0, 'examples': 0, 'exercises': 0,
           'figures_refs': 0}
    for name in files:
        a = analyze(os.path.join(ROOT, name))
        data['files'][name] = a
        tot['chars'] += a['chars']
        tot['cn_chars'] += a['cn_chars']
        tot['display_math_blocks'] += a['display_math_blocks']
        tot['formula_tags'] += len(a['formula_tags'])
        tot['numbered_conclusions'] += len(a['numbered_conclusions'])
        tot['examples'] += len(a['examples'])
        tot['exercises'] += sum(a['exercise_counts'].values())
        tot['figures_refs'] += len(a['figure_refs'])
    data['totals'] = tot
    outp = os.path.join(ROOT, args.out)
    os.makedirs(os.path.dirname(outp), exist_ok=True)
    with open(outp + '.json', 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
    # Markdown summary
    lines = [
        '# pre-v7 书稿内容清单（基线）',
        '',
        f'- 生成时间：{data["generated_at"]}',
        f'- 基线版本：`{args.rev}`',
        f'- 构建文件：{tot["files"]} 个；总字符 {tot["chars"]}，中文字符 {tot["cn_chars"]}',
        f'- 行间公式块 {tot["display_math_blocks"]}；公式标签 {tot["formula_tags"]} 个；编号结论/定义 {tot["numbered_conclusions"]} 处',
        f'- 例题 {tot["examples"]} 道；习题 {tot["exercises"]} 道；插图引用 {tot["figures_refs"]} 处',
        '',
        '| 文件 | 中文数 | 公式标签 | 编号结论 | 例题 | 习题(A/B/C) | 图引用 |',
        '|---|---:|---:|---:|---:|---|---:|',
    ]
    for name, a in data['files'].items():
        ec = a['exercise_counts']
        ecs = f"{ec.get('A',0)}/{ec.get('B',0)}/{ec.get('C',0)}" if ec else '—'
        lines.append(f"| {name} | {a['cn_chars']} | {len(a['formula_tags'])} | {len(a['numbered_conclusions'])} | {len(a['examples'])} | {ecs} | {len(a['figure_refs'])} |")
    lines += ['', '> JSON 详细清单见同名 `.json`（含标题树、公式标签、结论列表、例题编号、习题编号、图引用）。', '']
    with open(outp + '.md', 'w', encoding='utf-8') as f:
        f.write('\n'.join(lines))
    print(f"wrote {outp}.json / .md")
    print(json.dumps(tot, ensure_ascii=False))

if __name__ == '__main__':
    main()
