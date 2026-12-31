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

    # 解析答案文件（附录 E：## 第 N 章 + **N.k**）
    answers = collections.defaultdict(dict)
    epath = [f for f in files if Path(f).name.startswith("64-")]
    if epath:
        etext = Path(epath[0]).read_text(encoding="utf-8")
        ms = list(re.finditer(r"(?m)^## 第 (\d+) 章\s*$", etext))
        for j, m in enumerate(ms):
            ch = int(m.group(1))
            endp = ms[j + 1].start() if j + 1 < len(ms) else len(etext)
            body = etext[m.end():endp]
            entries = re.findall(r"(?m)^\*\*(\d+(?:\.\d+)+)\*\*", body)
            for q in entries:
                answers["C"][ch] = answers["C"].get(ch, [])
                answers["C"][ch].append(q)
    # 核对 C 组习题与答案
    for ch in sorted(set(list(body_groups.keys()) + list(answers["C"].keys()))):
        body = body_groups.get(ch, {}).get("C", set())
        got = set(answers["C"].get(ch, []))
        if got != body:
            errors.append(f"附录E 第{ch}章 C组不匹配: 多 {sorted(got - body)} 少 {sorted(body - got)}")
    for ch in answers["C"]:
        if answers["C"][ch] != sorted(answers["C"][ch], key=numkey):
            errors.append(f"附录E 第{ch}章答案未按题号升序排列")

    # 附录 F 逐题索引（## F.3 逐题索引 下 ### 第 N 章）
    fpath = [f for f in files if Path(f).name.startswith("65-")]
    if fpath:
        ftext = Path(fpath[0]).read_text(encoding="utf-8")
        f3 = ftext.split("## F.3 逐题索引", 1)[1] if "## F.3 逐题索引" in ftext else ""
        f3 = f3.split("## F.4", 1)[0]
        chunks = re.split(r"(?m)^### 第 (\d+) 章\s*$", f3)
        hrows = {}
        for i in range(1, len(chunks), 2):
            ch = int(chunks[i])
            rows = []
            for line in chunks[i + 1].split("\n"):
                m = re.match(r"^\|\s*([\d.]+)\s*\|", line)
                if m:
                    rows.append(m.group(1))
            hrows[ch] = rows
        for ch in range(1, 16):
            rows = hrows.get(ch, [])
            ex = [e for e in examples if e.startswith(f"{ch}.")]
            hw_all = set().union(*body_groups.get(ch, {}).values()) if body_groups.get(ch) else set()
            hw_all = {q for q in hw_all if q.startswith(f"{ch}.")}
            if len(rows) != len(ex) + len(hw_all):
                errors.append(f"附录 F 第{ch}章行数 {len(rows)} != 例题 {len(ex)} + 习题 {len(hw_all)}")
                continue
            ex_rows, hw_rows = rows[:len(ex)], rows[len(ex):]
            if sorted(ex_rows, key=numkey) != sorted(ex, key=numkey):
                errors.append(f"附录 F 第{ch}章例题行不匹配: {ex_rows} vs {sorted(ex, key=numkey)}")
            if set(hw_rows) != hw_all:
                errors.append(f"附录 F 第{ch}章习题行不匹配: {sorted(set(hw_rows)-hw_all)} / {sorted(hw_all-set(hw_rows))}")
        # F.4 题库索引核对
        if "## F.4" in ftext:
            f4 = ftext.split("## F.4", 1)[1]
            fids = set(re.findall(r"(?m)^\|\s*(Q-[A-Z0-9]+-[A-Z0-9-]+)\s*\|", f4))
            btxt = ""
            bank_idx = Path(ROOT) / "题库" / "00-总索引.md"
            if bank_idx.exists():
                btxt = bank_idx.read_text(encoding="utf-8")
            bids = set(re.findall(r"(?m)^\|\s*(Q-[A-Z0-9]+-[A-Z0-9-]+)\s*\|", btxt))
            if bids and fids != bids:
                errors.append(f"附录 F 题库索引与 题库/00-总索引.md 不一致: 多 {sorted(fids-bids)} 少 {sorted(bids-fids)}")

    print(f"构建文件 {len(files)} 个；例题 {len(examples)}；习题 {len(exercises)}；"
          f"带编号定理/定义/推论 {len(thms)}；公式标签 {sum(tags.values())} 个")
    print(f"答案：C {sum(len(v) for v in answers['C'].values())} 条")
    for w in warnings:
        print("WARN:", w)
    if errors:
        for e in errors:
            print("ERROR:", e)
        print(f"失败：{len(errors)} 项")
        return 1
    print("OK: 所有引用、答案覆盖、附录 F 索引与题库索引一致")
    return 0


if __name__ == "__main__":
    sys.exit(main())
