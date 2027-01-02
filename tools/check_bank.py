#!/usr/bin/env python3
"""题库检查：结构、字段、题号唯一、方法编号存在、全量题录计数与索引一致。"""
import argparse, os, re, sys, glob
from collections import Counter
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BANK = os.path.join(ROOT, '题库')

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--require', action='store_true')
    args = ap.parse_args()
    if not os.path.isdir(BANK):
        print('题库目录尚未建立：题库/')
        return 1 if args.require else 0
    required = ['README.md', '00-总索引.md', '90-覆盖审计.md', '91-排除清单.md', '04-全量题录/README.md', '05-高三考试题汇总/README.md', '05-高三考试题汇总/00-索引.md', '06-待转录题面/00-转录总表.md']
    errs = []
    for f in required:
        if not os.path.exists(os.path.join(BANK, f)):
            errs.append(f'缺少 {f}')
    # 精编题定义（## Q-...）
    full = set()
    for path in glob.glob(os.path.join(BANK, '**', '*.md'), recursive=True):
        if '04-全量题录' in path or '05-高三考试题汇总' in path or '06-待转录题面' in path or os.path.basename(path) in ('00-总索引.md','README.md'):
            continue
        for m in re.finditer(r'(?m)^##\s+(Q-[A-Za-z0-9]+-[A-Za-z0-9-]+)', open(path, encoding='utf-8').read()):
            if m.group(1) in full:
                errs.append(f'精编题号重复: {m.group(1)}')
            full.add(m.group(1))
    # 考试题（05 目录下的完整题面）
    exam = set(); exam_rows = 0
    for path in sorted(glob.glob(os.path.join(BANK, '05-高三考试题汇总', '0[1-9]-*.md'))):
        text = open(path, encoding='utf-8').read()
        found = re.findall(r'(?m)^##\s+(Q-EX-[A-Za-z0-9-]+)', text)
        exam_rows += len(found)
        if len(found) != len(set(found)):
            errs.append(f'{os.path.basename(path)} 考试题题号重复')
        exam |= set(found)
        # 每道考试题必须含答案与解题过程，且标记后不能为空
        sections = re.split(r'(?m)^(?=##\s+Q-EX-)', text)
        for sec in sections:
            qm = re.match(r'##\s+(Q-EX-[A-Za-z0-9-]+)', sec)
            if not qm:
                continue
            qid = qm.group(1)
            for label in ('答案', '解答'):
                mm = re.search(r'(?m)^\*\*' + label + r'(?:[：:])?\*\*[：:]?', sec)
                if not mm:
                    errs.append(f'{qid} 缺少 **{label}**')
                    continue
                tail = sec[mm.end():]
                nxt = re.search(r'(?m)^(?:\*\*|##\s)', tail)
                body = (tail[:nxt.start()] if nxt else tail).strip()
                if len(body) < 2:
                    errs.append(f'{qid} 的 **{label}** 为空')
                if re.search(r'待补|TODO|（略）|\(略\)', body):
                    errs.append(f'{qid} 的 **{label}** 含占位符')
    exam_idx = os.path.join(BANK, '05-高三考试题汇总', '00-索引.md')
    if os.path.exists(exam_idx):
        eids = re.findall(r'(?m)^\|\s*(Q-EX-[A-Za-z0-9-]+)\s*\|', open(exam_idx, encoding='utf-8').read())
        if len(eids) != len(set(eids)):
            errs.append('考试题索引题号重复')
        if set(eids) != exam:
            errs.append(f'考试题索引与题面文件不一致: 多 {sorted(set(eids)-exam)} 少 {sorted(exam-set(eids))}')
    # 全量题录行

    cat = set(); cat_rows = 0
    for path in sorted(glob.glob(os.path.join(BANK, '04-全量题录', '0*.md'))):
        ids = re.findall(r'(?m)^\|\s*(Q-[A-Za-z0-9]+-[A-Za-z0-9-]+)\s*\|', open(path, encoding='utf-8').read())
        cat_rows += len(ids)
        if len(ids) != len(set(ids)):
            errs.append(f'{os.path.basename(path)} 题录编号重复')
        cat |= set(ids)
    # 总索引行（精编表）
    idx = os.path.join(BANK, '00-总索引.md')
    ids = []
    if os.path.exists(idx):
        s = open(idx, encoding='utf-8').read()
        ids = re.findall(r'(?m)^\|\s*(Q-[A-Za-z0-9]+-[A-Za-z0-9-]+)\s*\|', s)
        dup = {x for x, n in Counter(ids).items() if n > 1}
        if dup: errs.append('总索引题号重复: ' + ', '.join(sorted(dup)))
        # 总索引中的精编行应与精编定义一致
        if set(ids) != full:
            errs.append(f'总索引精编题号与各题文件不一致: 多 {sorted(set(ids)-full)} 少 {sorted(full-set(ids))}')
    # 方法编号合法性（知识库 13 的 M 目录）
    catfile = os.path.join(ROOT, '知识库', '13-v7全篇排布方案.md')
    valid = set()
    if os.path.exists(catfile):
        valid = set(re.findall(r'\bM\d{2}\b', open(catfile, encoding='utf-8').read()))
    if valid:
        used = set()
        for path in [idx, exam_idx] + sorted(glob.glob(os.path.join(BANK, '04-全量题录', '0*.md'))):
            if os.path.exists(path):
                used |= set(re.findall(r'\bM\d{2}\b', open(path, encoding='utf-8').read()))
        bad = used - valid
        if bad: errs.append('题号索引出现未知方法编号: ' + ', '.join(sorted(bad)))
    transcripts = 0
    tdir = os.path.join(BANK, '06-待转录题面')
    for path in glob.glob(os.path.join(tdir, '*.md')):
        if os.path.basename(path) in ('README.md', '00-转录总表.md'):
            continue
        transcripts += len(re.findall(r'(?m)^##\s+(Q-[A-Za-z0-9]+-[A-Za-z0-9-]+)', open(path, encoding='utf-8').read()))
    total = len(full | cat | exam)
    overlap = len(full & cat)
    print(f'题库检查：精编 {len(full)} 道 + 题录行 {cat_rows} 行（新增 {len(cat-full)} 道，重合 {overlap} 道）+ 考试题 {exam_rows} 道 = 原题录口径唯一题号 {total} 道（完整题 {len(full) + len(exam)} 道）；另已转录题面 {transcripts} 道；方法目录 {len(valid)} 个 M 编号')
    if errs:
        for e in errs: print('  -', e)
        return 1
    print('OK')
    return 0

if __name__ == '__main__':
    sys.exit(main())
