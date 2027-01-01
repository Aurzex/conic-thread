#!/usr/bin/env python3
"""并行运行全部书稿校验，汇总 PASS/FAIL 与耗时。

用法:
  python3 tools/check_all.py
  python3 tools/check_all.py --only refs,figures -v
  python3 tools/check_all.py --list
"""
import argparse
import os
import subprocess
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TOOLS = ROOT / "tools"


def root_md_files():
    return [str(p) for p in sorted(ROOT.glob("*.md"))]


CHECKS = [
    ("mdcheck", "Markdown 结构 / 表格 / 公式闭合 / 容器",
     lambda: [sys.executable, str(TOOLS / "mdcheck.py"), *root_md_files()]),
    ("refs", "编号引用 / 答案 / 附录索引",
     lambda: [sys.executable, str(TOOLS / "check_refs.py")]),
    ("conclusions", "结论—证明覆盖",
     lambda: [sys.executable, str(TOOLS / "check_conclusions.py")]),
    ("bank", "题库结构与题号",
     lambda: [sys.executable, str(TOOLS / "check_bank.py")]),
    ("figures", "插图引用与规范",
     lambda: [sys.executable, str(TOOLS / "check_figures.py"), "--require-all-html"]),
    ("migration", "迁移映射",
     lambda: [sys.executable, str(TOOLS / "check_migration.py"), "--report"]),
]


def run_check(name, desc, cmd_fn):
    cmd = cmd_fn()
    t0 = time.perf_counter()
    proc = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True)
    return {
        "name": name,
        "desc": desc,
        "code": proc.returncode,
        "stdout": proc.stdout,
        "stderr": proc.stderr,
        "elapsed": time.perf_counter() - t0,
    }


def main():
    parser = argparse.ArgumentParser(
        description="并行运行全部书稿校验",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="可用检查: " + ", ".join(c[0] for c in CHECKS),
    )
    parser.add_argument("--only", metavar="NAMES", help="只运行指定检查，逗号分隔（如 refs,figures）")
    parser.add_argument("--list", action="store_true", help="列出全部检查并退出")
    parser.add_argument("--verbose", "-v", action="store_true", help="显示每项检查的完整输出")
    parser.add_argument("--jobs", type=int, default=0, help="并行数（默认 min(检查数, CPU 数)）")
    args = parser.parse_args()

    names = [c[0] for c in CHECKS]
    if args.list:
        for name, desc, _ in CHECKS:
            print(f"{name:<12} {desc}")
        return 0

    selected = CHECKS
    if args.only:
        wanted = [s.strip() for s in args.only.split(",") if s.strip()]
        unknown = [w for w in wanted if w not in names]
        if unknown:
            print(f"未知检查: {', '.join(unknown)}（可用: {', '.join(names)}）", file=sys.stderr)
            return 2
        selected = [c for c in CHECKS if c[0] in wanted]

    jobs = args.jobs if args.jobs > 0 else min(len(selected), os.cpu_count() or 1)
    jobs = max(1, min(jobs, len(selected)))
    print(f"运行 {len(selected)} 项检查（并行 {jobs}）…")
    started = time.perf_counter()
    with ThreadPoolExecutor(max_workers=jobs) as pool:
        results = list(pool.map(lambda c: run_check(*c), selected))

    failed = 0
    for r in results:
        ok = r["code"] == 0
        failed += not ok
        print(f"[{'PASS' if ok else 'FAIL'}] {r['name']:<12} {r['elapsed']:5.2f}s  {r['desc']}")
        if args.verbose or not ok:
            text = (r["stdout"] + ("\n" + r["stderr"] if r["stderr"].strip() else "")).rstrip()
            for line in text.splitlines():
                print("    " + line)
        else:
            lines = [line for line in r["stdout"].splitlines() if line.strip()]
            if lines:
                print("    " + lines[-1].strip())
            if r["stderr"].strip():
                print("    [stderr] " + r["stderr"].strip())

    total = time.perf_counter() - started
    if failed:
        print(f"\n{failed} 项失败（总耗时 {total:.2f}s）")
        return 1
    print(f"\n全部通过（总耗时 {total:.2f}s）")
    return 0


if __name__ == "__main__":
    sys.exit(main())
