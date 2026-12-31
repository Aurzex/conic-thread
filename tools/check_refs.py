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
    if len(files) != 34:
        warnings.append(f"构建文件数为 {len(files)}，期望 34")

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

    # 解析答案文件
    answers = collections.defaultdict(dict)  # pref -> chapter -> list of q
    for pref, level, label in (("64", "###", "E"), ("65", "##", "F"), ("66", "##", "G")):
        path = [f for f in files if Path(f).name.startswith(pref + "-")][0]
        text = Path(path).read_text(encoding="utf-8")
        if pref == "66":
            text = text.split("\n## 答案索引")[0] + "\n"
        ms = list(re.finditer(rf"(?m)^{level} 第 (\d+) 章\s*$", text))
        seen = set()
        for i, m in enumerate(ms):
            ch = int(m.group(1))
            end = ms[i + 1].start() if i + 1 < len(ms) else len(text)
            entries = re.findall(r"(?m)^\*\*(\d+(?:\.\d+)+)\*\*", text[m.end():end])
            for q in entries:
                if q in seen:
                    errors.append(f"附录{label}重复答案 {q}")
                seen.add(q)
                answers[pref][ch] = answers[pref].get(ch, [])
                answers[pref][ch].append(q)

    # 题号-答案组别映射：E=A, F=B, G=C
    expected_keys = {"64": "A", "65": "B", "66": "C"}
    for pref, group in expected_keys.items():
        for ch in range(1, 17):
            body = body_groups.get(ch, {}).get(group, set())
            got = set(answers[pref].get(ch, []))
            if got != body:
                errors.append(
                    f"附录{ {'64':'E','65':'F','66':'G'}[pref] } 第{ch}章 {group}组不匹配: "
                    f"多 {sorted(got - body)} 少 {sorted(body - got)}"
                )

    # 附录 G 答案索引 = C 组全部习题
    gpath = [f for f in files if Path(f).name.startswith("66-")][0]
    gtext = Path(gpath).read_text(encoding="utf-8")
    idx_part = gtext.split("## 答案索引", 1)[1]
    if gtext.count("## 答案索引") != 1:
        errors.append(f"附录 G 的“## 答案索引”应恰有 1 个，实际 {gtext.count('## 答案索引')}")
    gidx = re.findall(r"^\|\s*(\d+(?:\.\d+)+)\s*\|", idx_part, re.M)
    all_c = set()
    for ch in range(1, 17):
        all_c |= body_groups.get(ch, {}).get("C", set())
    if set(gidx) != all_c:
        errors.append(f"附录 G 答案索引与 C 组习题不一致: 多 {sorted(set(gidx)-all_c)} 少 {sorted(all_c-set(gidx))}")
    if gidx != sorted(gidx, key=numkey):
        errors.append("附录 G 答案索引未按题号升序排列")

    # 附录 H 逐题索引
    hpath = [f for f in files if Path(f).name.startswith("67-")][0]
    htext = Path(hpath).read_text(encoding="utf-8")
    h3 = htext.split("## H.3 逐题索引", 1)[1].split("## H.4", 1)[0]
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
    print(f"答案：E {sum(len(v) for v in answers['64'].values())}，"
          f"F {sum(len(v) for v in answers['65'].values())}，"
          f"G {sum(len(v) for v in answers['66'].values())}（C 组索引 {len(gidx)} 行）")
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
