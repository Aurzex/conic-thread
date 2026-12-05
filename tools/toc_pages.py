#!/usr/bin/env python3
"""根据已生成的 PDF，把目录标题映射到页码，写入 build/toc-pages.json。"""
import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PDF = ROOT / "圆锥曲线教程.pdf"
TOC = ROOT / "build" / "toc.json"
OUT = ROOT / "build" / "toc-pages.json"


def norm(s: str) -> str:
    return re.sub(r"\s+", "", s)


def page_count() -> int:
    out = subprocess.check_output(["pdfinfo", str(PDF)], text=True)
    m = re.search(r"^Pages:\s+(\d+)", out, re.M)
    if not m:
        sys.exit("读不到 PDF 页数")
    return int(m.group(1))


def page_lines(n: int):
    out = subprocess.check_output(
        ["pdftotext", "-f", str(n), "-l", str(n), str(PDF), "-"], text=True
    )
    return [line.strip() for line in out.splitlines() if line.strip()]


def main():
    if not TOC.exists():
        sys.exit("缺少 build/toc.json，先运行 build.mjs")
    toc = json.loads(TOC.read_text(encoding="utf-8"))
    n = page_count()
    pages = {i: page_lines(i) for i in range(2, n + 1)}
    mapping = {}
    missing = []
    cursor = 2
    for item in toc:
        text = item["text"].strip()
        target = norm(text)
        found = None
        for i in range(cursor, n + 1):
            for line in pages[i]:
                if norm(line) == target:
                    found = i
                    break
            if found:
                break
        if found:
            mapping[text] = found
            cursor = found
        else:
            # 退一步：允许行以标题开头（标题后面误粘了正文）
            for i in range(cursor, n + 1):
                for line in pages[i]:
                    if norm(line).startswith(target):
                        found = i
                        break
                if found:
                    break
            if found:
                mapping[text] = found
                cursor = found
            else:
                print(f"未定位: {text}")
                missing.append(text)
    OUT.write_text(json.dumps(mapping, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"写入 {OUT}，{len(mapping)}/{len(toc)} 条")
    for k, v in mapping.items():
        print(f"{v:>3}  {k}")
    if missing:
        sys.exit(f"{len(missing)} 条标题未定位，检查标题是否被拆行或改写")


if __name__ == "__main__":
    main()
