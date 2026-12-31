#!/usr/bin/env python3
"""检查全书编号引用、答案覆盖、附录 H 索引与附录 G 索引的一致性。"""
import collections
import glob
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def build_files():
    return sorted(
        f for f in glob.glob(str(ROOT / "*.md"))
        if not re.match(r"^(01-|02-|9)", Path(f).name) and Path(f).name != "README.md"
    )


def strip_math(s):
    s = re.sub(r"\$\$.*?\$\$", " ", s, flags=re.S)
    s = re.sub(r"\$[^$\n]*\$", " ", s)
    return s


def numkey(s):
    return tuple(int(x) for x in s.split("."))


def main():
    errors = []
    warnings = []
    files = build_files()
    # 构建文件数随迁移变化，不再固定

    sections = set()
    thms = set()
    examples = set()
    exercises = set()
    body_groups = collections.defaultdict(dict)
    tags = collections.Counter()
    formula_refs = collections.defaultdict(list)

    for path in files:
        name = Path(path).name
        text = Path(path).read_text(encoding="utf-8")
        for m in re.finditer(r"^#{2,4}\s+(\d+(?:\.\d+)+)\b", text, re.M):
            sections.add(m.group(1))
        for m in re.finditer(r"\*\*(定理|定义|推论|引理)\s*(\d+(?:\.\d+)+)", text):
            thms.add(f"{m.group(1)} {m.group(2)}")
        for m in re.finditer(r"^(?:#{2,4}[^\n]*?|:::\s*example\s+[^\n]*?)例\s*(\d+(?:\.\d+)+)", text, re.M):
            examples.add(m.group(1))
        for m in re.finditer(r"\\tag\{([^}]+)\}", text):
            tags[m.group(1)] += 1

        if name[:2] not in ("64", "65", "66", "67"):
            in_hw = False
            group = None
            for line in text.split("\n"):
                if line.startswith("## "):
                    in_hw = line.startswith("## 习题")
                    group = None
                    continue
                if line.startswith("### "):
                    mg = re.match(r"^###\s+([ABC])\s*组", line)
                    if in_hw and mg:
                        group = mg.group(1)
                    continue
                if in_hw and group:
                    m = re.match(r"^(\d+(?:\.\d+)+)(?=[\s（(])", line)
                    if m:
                        q = m.group(1)
                        exercises.add(q)
                        ch = int(q.split(".")[0])
                        body_groups[ch].setdefault(group, set()).add(q)

    # 第二遍再检查引用，确保后出现的定义也能被前面的正文引用到
    for path in files:
        name = Path(path).name
        text = Path(path).read_text(encoding="utf-8")
        for lineno, line in enumerate(text.split("\n"), 1):
            bare = strip_math(line)
            for m in re.finditer(r"(定理|定义|推论|引理)\s*(\d+(?:\.\d+)+)", bare):
                if f"{m.group(1)} {m.group(2)}" not in thms:
                    errors.append(f"{name}:{lineno}: 未定义的编号 {m.group(0)}")
            for m in re.finditer(r"例\s*(\d+(?:\.\d+)+)", bare):
                if m.group(1) not in examples:
                    errors.append(f"{name}:{lineno}: 未定义的例题 {m.group(0)}")
            for m in re.finditer(r"习题\s*(\d+(?:\.\d+)+)", bare):
                if m.group(1) not in exercises:
                    errors.append(f"{name}:{lineno}: 未定义的习题 {m.group(0)}")
            # 公式括号引用：只检查不含“定理/定义/例/习题”前缀的文本
            cleaned = re.sub(r"(定理|定义|推论|引理|例|习题)\s*\d+(?:\.\d+)+", " ", bare)
            for m in re.finditer(r"(?<![\\\w])\((\d+(?:\.\d+)+|[1-9])\)", cleaned):
                formula_refs[m.group(1)].append(f"{name}:{lineno}")

    for ref, where in sorted(formula_refs.items()):
        if ref not in tags:
            errors.append(f"{where[0]}: 公式引用 ({ref}) 没有对应标签")

    # 解析答案文件（合并后的附录 E：E.1=A 组，E.2=B 组，E.3=C 组）
    answers = collections.defaultdict(dict)  # group -> chapter -> list q
    epath = [f for f in files if Path(f).name.startswith("64-")]
    gidx = []
    if epath:
        etext = Path(epath[0]).read_text(encoding="utf-8")
        # split by ## E.n
        segs = re.split(r"(?m)^## E\.([123])[^\n]*$", etext)
        for i in range(1, len(segs) - 1, 2):
            grp = {"1": "A", "2": "B", "3": "C"}[segs[i]]
            body = segs[i + 1]
            # G answer index at end of E.3
            if grp == "C" and "## 答案索引" in body:
                idx_part = body.split("## 答案索引", 1)[1]
                gidx = re.findall(r"^\|\s*(\d+(?:\.\d+)+)\s*\|", idx_part, re.M)
                body = body.split("## 答案索引", 1)[0]
            ms = list(re.finditer(r"(?m)^#{2,3} 第 (\d+) 章\s*$", body))
            seen = set()
            for j, m in enumerate(ms):
                ch = int(m.group(1))
                endp = ms[j + 1].start() if j + 1 < len(ms) else len(body)
                entries = re.findall(r"(?m)^\*\*(\d+(?:\.\d+)+)\*\*", body[m.end():endp])
                for q in entries:
                    if q in seen:
                        errors.append(f"附录E重复答案 {q}")
                    seen.add(q)
                    answers[grp][ch] = answers[grp].get(ch, [])
                    answers[grp][ch].append(q)
                body = body[:endp] + body[endp:]
            for ch in set(list(body_groups.keys())):
                pass
    # 题号-答案组别核对（只检查有答案记录的章节；迁移期允许缺少）
    for grp in ("A", "B", "C"):
        for ch in sorted(set(list(body_groups.keys()) + list(answers[grp].keys()))):
            body = body_groups.get(ch, {}).get(grp, set())
            got = set(answers[grp].get(ch, []))
            if got != body:
                # 仅在两者都有记录时报告，便于迁移过程定位
                errors.append(f"附录E 第{ch}章 {grp}组不匹配: 多 {sorted(got - body)} 少 {sorted(body - got)}")
    # 答案索引（若存在）与 C 组核对
    all_c = set()
    for ch in body_groups:
        all_c |= body_groups[ch].get("C", set())
    if gidx and set(gidx) != all_c:
        errors.append(f"附录 E 答案索引与 C 组习题不一致: 多 {sorted(set(gidx)-all_c)} 少 {sorted(all_c-set(gidx))}")
    if gidx and gidx != sorted(gidx, key=numkey):
        errors.append("附录 E 答案索引未按题号升序排列")

    # 附录 H 逐题索引
    hpath = [f for f in files if Path(f).name.startswith("65-")][0]
    htext = Path(hpath).read_text(encoding="utf-8")
    h3 = htext.split("## H.3 逐题索引", 1)[1] if "## H.3 逐题索引" in htext else htext
    h3 = h3.split("## H.4", 1)[0] if "## H.4" in h3 else h3
    chunks = re.split(r"(?m)^### 第 (\d+) 章\s*$", h3)
    hrows = {}
    for i in range(1, len(chunks), 2):
        ch = int(chunks[i])
        rows = []
        for line in chunks[i + 1].split("\n"):
            m = re.match(r"^\|\s*([\d.]+)\s*\|", line)
            if m:
                rows.append(m.group(1))
        hrows[ch] = rows
    for ch in range(1, 17):
        rows = hrows.get(ch, [])
        ex = [e for e in examples if e.startswith(f"{ch}.")]
        hw = body_groups.get(ch, {})
        hw_all = set().union(*hw.values()) if hw else set()
        if len(rows) != len(ex) + len(hw_all):
            errors.append(f"附录 H 第{ch}章行数 {len(rows)} != 例题 {len(ex)} + 习题 {len(hw_all)}")
            continue
        ex_rows, hw_rows = rows[:len(ex)], rows[len(ex):]
        if sorted(ex_rows, key=numkey) != sorted(ex, key=numkey):
            errors.append(f"附录 H 第{ch}章例题行不匹配: {ex_rows} vs {sorted(ex, key=numkey)}")
        if hw_rows != sorted(hw_rows, key=numkey) or set(hw_rows) != hw_all:
            errors.append(f"附录 H 第{ch}章习题行不匹配或未排序: {hw_rows}")

    print(f"构建文件 {len(files)} 个；例题 {len(examples)}；习题 {len(exercises)}；"
          f"带编号定理/定义/推论 {len(thms)}；公式标签 {sum(tags.values())} 个")
    print(f"答案：A {sum(len(v) for v in answers['A'].values())}，B {sum(len(v) for v in answers['B'].values())}，C {sum(len(v) for v in answers['C'].values())}（C 组索引 {len(gidx)} 行）")
    for w in warnings:
        print("WARN:", w)
    if errors:
        for e in errors:
            print("ERROR:", e)
        print(f"失败：{len(errors)} 项")
        return 1
    print("OK: 所有引用、答案覆盖、附录 H 索引与附录 G 索引一致")
    return 0


if __name__ == "__main__":
    sys.exit(main())
