"""The ratchet behind the frozen-baseline gates, ``mypy_baseline.py`` and
``ruff_baseline.py``.

A baseline file records exactly the findings accepted at the last ``freeze``.
``check`` re-runs the tool and compares:

* a finding that is **not** in the baseline fails the build — that is a
  regression the change under review introduced;
* a baseline entry the tool **no longer** reports also fails the build, asking
  for a re-freeze — otherwise the file silently keeps room for a finding to slip
  back in unnoticed. The ratchet only turns one way.

Entries are compared without line numbers, so moving code around does not churn
the file; they ARE compared by count per (file, message), so making the same
mistake a second time in the same file is caught.

``freeze`` rewrites the baseline from the current run. Run it whenever ``check``
reports the baseline is out of date, and commit the result — a shrinking file is
the point.
"""

from __future__ import annotations

import argparse
from collections import Counter
from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

# Countable ``path: message`` keys, and the real ``path:line`` locations of each
# key, so a failure can point at the actual code rather than at a de-numbered key.
Findings = tuple[Counter[str], dict[str, list[str]]]


@dataclass(frozen=True)
class BaselineGate:
    """One tool's gate: ``scripts/<tool>_baseline.py`` over ``<tool>-baseline.txt``.

    ``findings`` runs the tool. ``description`` heads the baseline file;
    ``new_findings_heading`` and ``new_findings_advice`` frame the findings a
    change introduced.
    """

    tool: str
    description: str
    findings: Callable[[], Findings]
    new_findings_heading: str
    new_findings_advice: str

    @property
    def baseline(self) -> Path:
        return ROOT / f"{self.tool}-baseline.txt"

    @property
    def freeze_command(self) -> str:
        return f"poetry run python scripts/{self.tool}_baseline.py freeze"

    def read_baseline(self) -> Counter[str]:
        if not self.baseline.exists():
            raise SystemExit(
                f"No baseline at {self.baseline.relative_to(ROOT)} — create one "
                f"with:\n    {self.freeze_command}"
            )
        counts: Counter[str] = Counter()
        for line in self.baseline.read_text().splitlines():
            line = line.rstrip()
            if not line or line.startswith("#"):
                continue
            counts[line] += 1
        return counts

    def write_baseline(self, counts: Counter[str]) -> None:
        total = sum(counts.values())
        header = [
            f"# {self.description}",
            f"# Managed by scripts/{self.tool}_baseline.py; do not hand-edit.",
            "# Regenerate after fixing findings:",
            f"#     {self.freeze_command}",
            f"# {total} finding(s).",
            "",
        ]
        body: list[str] = []
        for key in sorted(counts):
            body.extend([key] * counts[key])
        self.baseline.write_text("\n".join(header + body) + "\n")

    def freeze(self) -> int:
        current, _ = self.findings()
        previous = (
            sum(self.read_baseline().values()) if self.baseline.exists() else None
        )
        self.write_baseline(current)
        total = sum(current.values())
        name = self.baseline.relative_to(ROOT)
        if previous is None:
            print(f"Wrote {name} with {total} finding(s).")
        else:
            print(
                f"Wrote {name}: {previous} -> {total} finding(s) "
                f"({previous - total:+d})."
            )
        return 0

    def check(self) -> int:
        current, locations = self.findings()
        baseline = self.read_baseline()

        added = current - baseline
        removed = baseline - current

        if added:
            print(f"{self.new_findings_heading}\n")
            for key in sorted(added):
                _, message = key.split(": ", 1)
                places = locations[key]
                # When the same finding already existed elsewhere in the file,
                # the baseline cannot say WHICH occurrence is the new one — list
                # them all and name how many are new rather than picking one
                # arbitrarily.
                if added[key] < len(places):
                    print(f"  {added[key]} new of {len(places)}: {message}")
                    for where in places:
                        print(f"      {where}")
                else:
                    for where in places:
                        print(f"  {where}: {message}")
            print(f"\n{sum(added.values())} new finding(s). {self.new_findings_advice}")

        if removed:
            if added:
                print()
            print("Baseline is out of date — these findings are gone:\n")
            for key in sorted(removed):
                print(f"  ({removed[key]}x) {key}")
            print(
                f"\n{sum(removed.values())} finding(s) fixed. Re-freeze and commit:\n"
                f"    {self.freeze_command}"
            )

        if added or removed:
            return 1

        print(f"{self.tool}: no new findings ({sum(current.values())} baselined).")
        return 0

    def main(self, description: str | None) -> int:
        parser = argparse.ArgumentParser(description=description)
        parser.add_argument("command", choices=("check", "freeze"))
        args = parser.parse_args()
        return self.check() if args.command == "check" else self.freeze()
