#!/usr/bin/env python
"""Frozen-baseline gate for mypy.

Why a baseline
--------------
The codebase predates type-checking, so it carries findings the gate accepts.
Rather than block every pull request until all of them are gone, the gate holds
the current set still and refuses anything NEW.

``mypy-baseline.txt`` records exactly the findings accepted at the last
``freeze``; ``baseline_gate.py`` holds the ratchet that ``check`` and ``freeze``
run against it.

Usage
-----
    poetry run python scripts/mypy_baseline.py check    # CI gate
    poetry run python scripts/mypy_baseline.py freeze   # after fixing findings
"""

from __future__ import annotations

import os
import re
import subprocess
import sys
from collections import Counter

from baseline_gate import ROOT, BaselineGate, Findings

# mypy needs the Django settings module importable to load its plugin, and
# ``config.settings`` refuses to import with production-shaped defaults unless
# DEBUG is on (the boot guards). Static analysis is not a deploy, and manage.py
# does the same for local CLI use, so default it on here too — an explicitly set
# DEBUG still wins.
os.environ.setdefault("DEBUG", "True")
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")

TARGETS = ["apps", "config", "core", "scripts"]

# "apps/x/y.py:123: error: message  [code]" -> drop the line number, which is the
# only part that moves when unrelated code above it changes.
ERROR_LINE = re.compile(r"^(?P<path>[^:]+):(?P<line>\d+): error: (?P<message>.*)$")


def run_mypy() -> list[str]:
    """Return mypy's raw stdout lines. Exits non-zero only on a mypy crash."""
    proc = subprocess.run(
        [sys.executable, "-m", "mypy", *TARGETS],
        cwd=ROOT,
        capture_output=True,
        text=True,
    )
    if proc.returncode not in (0, 1):  # 0 = clean, 1 = findings, 2 = crash/usage
        sys.stderr.write(proc.stdout)
        sys.stderr.write(proc.stderr)
        raise SystemExit(f"mypy failed to run (exit {proc.returncode}).")
    return proc.stdout.splitlines()


def parse(lines: list[str]) -> Findings:
    """Split mypy output into a countable key set plus the original locations.

    A key is ``path: message``; notes, summaries and blank lines are skipped.
    """
    counts: Counter[str] = Counter()
    locations: dict[str, list[str]] = {}
    for line in lines:
        match = ERROR_LINE.match(line)
        if not match:  # notes, summaries, blank lines
            continue
        key = f"{match['path']}: {match['message']}"
        counts[key] += 1
        locations.setdefault(key, []).append(f"{match['path']}:{match['line']}")
    return counts, locations


GATE = BaselineGate(
    tool="mypy",
    description="mypy baseline — findings that predate the type-check gate.",
    findings=lambda: parse(run_mypy()),
    new_findings_heading="New type errors (not in the baseline):",
    new_findings_advice=(
        "Fix them, or — if a finding is a stub gap\nrather than a real defect — "
        "narrow the type at the source the way\ncore/tenant_db.py and "
        "apps/shared/request_utils.py do."
    ),
)


if __name__ == "__main__":
    raise SystemExit(GATE.main(__doc__))
