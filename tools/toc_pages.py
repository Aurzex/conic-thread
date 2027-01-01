#!/usr/bin/env python3
"""根据已生成的 PDF，把目录标题映射到页码，写入 build/toc-pages.json。

优先读取 PDF 书签（qpdf --json=2 --json-key=outlines，毫秒级）；
只有书签里找不到的标题才退回整本 pdftotext 文本搜索。
"""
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


def outline_entries():
    """返回 [(规范化标题, 页码), ...]；qpdf 输出的页码从 1 开始。"""
    raw = subprocess.check_output(
        ["qpdf", "--json=2", "--json-key=outlines", str(PDF)], text=True
    )
    entries = []
    for n in json.loads(raw).get("outlines", []):
        title = norm(n.get("title") or "")
        page = n.get("destpageposfrom1")
        if title and isinstance(page, int):
            entries.append((title, page))
    return entries


def text_pages():
    """整本 pdftotext 一次取出，按换页符分页。"""
    raw = subprocess.check_output(["pdftotext", str(PDF), "-"], text=True)
    return {
        i: [line.strip() for line in chunk.splitlines() if line.strip()]
        for i, chunk in enumerate(raw.split("\f"), 1)
        if chunk.strip()
    }


def locate_from_outlines(toc, entries):
    index = {}
    for title, page in entries:
        index.setdefault(title, page)
    mapping, missing = {}, []
    for item in toc:
        text = item["text"].strip()
        target = norm(text)
        page = index.get(target)
        if page is None:
            # Chromium 会把 h1 的书签标题重复写两遍，如“第一篇…第一篇…”
            page = index.get(target * 2)
        if page is not None:
            mapping[text] = page
        else:
            missing.append(text)
    return mapping, missing


def locate_from_text(toc, pages):
    n = max(pages) if pages else 0
    mapping = {}
    cursor = 2
    for item in toc:
        text = item["text"].strip()
        target = norm(text)
        found = None
        for i in range(cursor, n + 1):
            for line in pages.get(i, []):
                if norm(line) == target:
                    found = i
                    break
            if found:
                break
        if not found:
            # 退一步：允许行以标题开头（标题后面误粘了正文）
            for i in range(cursor, n + 1):
                for line in pages.get(i, []):
                    if norm(line).startswith(target):
                        found = i
                        break
                if found:
                    break
        if found:
            mapping[text] = found
            cursor = found
    return mapping


def main():
    if not TOC.exists():
        sys.exit("缺少 build/toc.json，先运行 node build.mjs")
    if not PDF.exists():
        sys.exit("缺少 圆锥曲线教程.pdf，先运行 node print.mjs 或 node make.mjs")
    toc = json.loads(TOC.read_text(encoding="utf-8"))

    try:
        mapping, missing = locate_from_outlines(toc, outline_entries())
    except Exception as exc:
        print(f"读取 PDF 书签失败（{exc}），回退到 pdftotext …")
        mapping, missing = {}, [item["text"].strip() for item in toc]

    if missing:
        fallback = locate_from_text(toc, text_pages())
        for text, page in fallback.items():
            mapping.setdefault(text, page)
        missing = [item["text"].strip() for item in toc if item["text"].strip() not in mapping]

    ordered = {item["text"].strip(): mapping[item["text"].strip()]
               for item in toc if item["text"].strip() in mapping}
    OUT.write_text(json.dumps(ordered, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"写入 {OUT}，{len(ordered)}/{len(toc)} 条")
    for text, page in ordered.items():
        print(f"{page:>3}  {text}")
    if missing:
        for text in missing:
            print(f"未定位: {text}")
        sys.exit(f"{len(missing)} 条标题未定位，检查标题是否被拆行或改写")


if __name__ == "__main__":
    main()
