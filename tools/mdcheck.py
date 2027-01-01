#!/usr/bin/env python3
"""书稿 Markdown 结构校验：表格列数、分隔行、公式闭合、代码围栏、标题层级。

用法： python3 tools/mdcheck.py *.md
退出码：0 全部通过；1 存在错误。
"""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FIG_DIR = ROOT / "figures"


def cells(line):
    """按未转义、且不在行内公式内的 | 切分表格行。"""
    out, buf, inmath, i = [], "", False, 0
    while i < len(line):
        ch = line[i]
        if ch == "\\" and i + 1 < len(line):
            buf += line[i:i + 2]
            i += 2
            continue
        if ch == "$":
            inmath = not inmath
        if ch == "|" and not inmath:
            out.append(buf)
            buf = ""
        else:
            buf += ch
        i += 1
    out.append(buf)
    s = line.strip()
    if s.startswith("|"):
        out = out[1:]
    if s.endswith("|"):
        out = out[:-1]
    return [c.strip() for c in out]


def check(path):
    errs = []
    lines = Path(path).read_text(encoding="utf-8").split("\n")

    fences = [i for i, l in enumerate(lines, 1) if l.strip().startswith("```")]
    if len(fences) % 2:
        errs.append(f"代码围栏未闭合（共 {len(fences)} 个）")

    infence = False
    dd = sing = 0
    for l in lines:
        if l.strip().startswith("```"):
            infence = not infence
            continue
        if infence:
            continue
        dd += l.count("$$")
        sing += l.count("$")
    if dd % 2:
        errs.append(f"$$ 数量为奇数（{dd}）")
    if sing % 2:
        errs.append(f"$ 总数为奇数（{sing}），存在未闭合的行内公式")

    i = 0
    while i < len(lines):
        if lines[i].strip().startswith("|"):
            blk, j = [], i
            while j < len(lines) and lines[j].strip().startswith("|"):
                blk.append((j + 1, lines[j]))
                j += 1
            widths = {}
            for ln, txt in blk:
                widths.setdefault(len(cells(txt)), []).append(ln)
            if len(widths) > 1:
                detail = ", ".join(f"{k}列(行{v[0]})" for k, v in sorted(widths.items()))
                errs.append(f"表 {blk[0][0]}–{blk[-1][0]} 行列数不一致：{detail}")
            if len(blk) >= 2 and not re.match(r"^\|[\s:\-|]+\|$", blk[1][1].strip()):
                errs.append(f"第 {blk[1][0]} 行缺少或不合法的分隔行")
            for ln, txt in blk:
                for k, cl in enumerate(cells(txt), 1):
                    if cl.count("$") % 2:
                        errs.append(f"第 {ln} 行第 {k} 列：行内公式 $ 未闭合")
            i = j
        else:
            i += 1

    prev, infence = 0, False
    box_depth = 0
    box_open_line = None
    for n, l in enumerate(lines, 1):
        if l.strip().startswith("```"):
            infence = not infence
        if infence:
            continue
        m = re.match(r"^(#{1,6})\s", l)
        if m:
            lv = len(m.group(1))
            if prev and lv > prev + 1:
                errs.append(f"第 {n} 行标题跳级 H{prev} → H{lv}")
            prev = lv
        # ::: 容器检查
        if re.match(r"^:::\s*$", l):
            if box_depth == 0:
                errs.append(f"第 {n} 行出现多余的 ::: 关闭")
            else:
                box_depth -= 1
        else:
            mo = re.match(r"^:::\s*([a-zA-Z][\w-]*)(?:\s+(.*))?$", l)
            if mo:
                if box_depth == 0:
                    box_open_line = n
                box_depth += 1
                kind = mo.group(1).lower()
                title = (mo.group(2) or "").strip()
                if kind == "figure":
                    fid = title.split()[0] if title else ""
                    if not fid:
                        errs.append(f"第 {n} 行 figure 容器缺少 id")
                    else:
                        if not ((FIG_DIR / f"{fid}.html").exists() or (FIG_DIR / f"{fid}.svg").exists()):
                            errs.append(f"第 {n} 行 figure 缺少文件 figures/{fid}.html 或 .svg")
    if box_depth != 0:
        errs.append(f"::: 容器未闭合（最后打开行 {box_open_line}，剩余深度 {box_depth}）")
    return errs


def main():
    files = sys.argv[1:] or [str(p) for p in sorted(ROOT.glob("*.md"))]
    if not files:
        print("未找到 Markdown 文件")
        return 1
    bad = 0
    for f in files:
        if not Path(f).exists():
            print("FAIL " + f)
            print("     [ERR ] 文件不存在")
            bad += 1
            continue
        e = check(f)
        print(("OK   " if not e else "FAIL ") + f)
        for x in e:
            print("     [ERR ]", x)
        bad += bool(e)
    print(f"共 {len(files)} 个文件，{bad} 个失败")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
