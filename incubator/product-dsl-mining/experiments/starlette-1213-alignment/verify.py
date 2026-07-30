#!/usr/bin/env python3
import argparse
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile


BASE = "d222b87cb4601ecda5d642ab504a14974d364db4"
HISTORICAL_HEAD = "7560e6ffac9e4eb24033dd9880a4905c4d70468c"
HERE = Path(__file__).resolve().parent
TEST = HERE / "integration" / "test_context_affinity.py"
CANDIDATE = HERE / "generated" / "candidate.patch"


def run(command, **kwargs):
    return subprocess.run(command, text=True, check=True, **kwargs)


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def failure_summary(output):
    nonempty = [line.strip() for line in output.splitlines() if line.strip()]
    lines = [
        line.strip()
        for line in output.splitlines()
        if line.startswith("FAILED ") or line.startswith("E   ")
    ]
    if lines:
        summary = lines[-1]
        if summary.startswith("FAILED ") and "::" in summary:
            return f"FAILED {summary.split('::', 1)[1]}"
        return summary
    return nonempty[-1] if nonempty else None


def verify_variant(repository, python, temporary, variant):
    worktree = temporary / variant["id"]
    run(
        [
            "git",
            "-C",
            str(repository),
            "worktree",
            "add",
            "--detach",
            str(worktree),
            variant["commit"],
        ],
        stdout=subprocess.DEVNULL,
    )
    try:
        for patch in variant["patches"]:
            run(
                [
                    "git",
                    "-C",
                    str(worktree),
                    "apply",
                    "--unidiff-zero",
                    str(patch),
                ]
            )

        environment = dict(os.environ)
        environment["PYTHONPATH"] = str(worktree)
        checks = []
        for name, command in [
            ("alignment-adapter", [str(python), "-m", "pytest", "-q", str(TEST)]),
            (
                "repository-testclient-asyncio",
                [
                    str(python),
                    "-m",
                    "pytest",
                    "-q",
                    "tests/test_testclient.py",
                    "-k",
                    "asyncio",
                ],
            ),
        ]:
            completed = subprocess.run(
                command,
                text=True,
                stdout=subprocess.PIPE,
                stderr=subprocess.STDOUT,
                env=environment,
                cwd=worktree,
            )
            checks.append(
                {
                    "name": name,
                    "exitCode": completed.returncode,
                    "summary": failure_summary(completed.stdout),
                }
            )

        if all(check["exitCode"] == 0 for check in checks):
            verdict = "valid"
        elif all(check["exitCode"] in {0, 1} for check in checks):
            verdict = "invalid"
        else:
            verdict = "unknown"
        return {
            "id": variant["id"],
            "verdict": verdict,
            "expectedVerdict": variant["expected"],
            "sourceCommit": variant["commit"],
            "patches": [
                {"name": patch.name, "sha256": digest(patch)}
                for patch in variant["patches"]
            ],
            "checks": checks,
        }
    finally:
        subprocess.run(
            [
                "git",
                "-C",
                str(repository),
                "worktree",
                "remove",
                "--force",
                str(worktree),
            ],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--repository", type=Path, required=True)
    parser.add_argument("--python", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()

    repository = args.repository.resolve()
    python = args.python.absolute()
    for commit in [BASE, HISTORICAL_HEAD]:
        run(
            ["git", "-C", str(repository), "cat-file", "-e", f"{commit}^{{commit}}"]
        )

    variants = [
        {"id": "base", "commit": BASE, "patches": [], "expected": "invalid"},
        {
            "id": "generated-candidate",
            "commit": BASE,
            "patches": [CANDIDATE],
            "expected": "valid",
        },
        {
            "id": "historical-alternative",
            "commit": HISTORICAL_HEAD,
            "patches": [],
            "expected": "valid",
        },
        {
            "id": "mutant-new-portal-per-request",
            "commit": BASE,
            "patches": [
                CANDIDATE,
                HERE / "mutants" / "new-portal-per-request.patch",
            ],
            "expected": "invalid",
        },
        {
            "id": "mutant-retain-closed-portal",
            "commit": BASE,
            "patches": [
                CANDIDATE,
                HERE / "mutants" / "retain-closed-portal.patch",
            ],
            "expected": "invalid",
        },
    ]

    temporary = Path(tempfile.mkdtemp(prefix="starlette-1213-verify."))
    try:
        results = [
            verify_variant(repository, python, temporary, variant)
            for variant in variants
        ]
    finally:
        shutil.rmtree(temporary, ignore_errors=True)

    receipt = {
        "schemaVersion": 1,
        "repository": "https://github.com/Kludex/starlette",
        "baseCommit": BASE,
        "historicalHead": HISTORICAL_HEAD,
        "publicSeam": "Starlette TestClient context and request interface",
        "test": str(TEST.relative_to(HERE)),
        "repositoryRegression": "tests/test_testclient.py -k asyncio",
        "results": results,
    }
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(receipt, indent=2) + "\n")

    mismatches = [
        result
        for result in results
        if result["verdict"] != result["expectedVerdict"]
    ]
    print(json.dumps(receipt, indent=2))
    if mismatches:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
