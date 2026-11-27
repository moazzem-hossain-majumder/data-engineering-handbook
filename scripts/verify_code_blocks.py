"""Execute every SQL and Python problem solution/test in src/content/problems/."""

from __future__ import annotations

import os
import re
import sys
from pathlib import Path

import duckdb
import yaml

ROOT = Path(__file__).resolve().parent.parent
PROBLEMS_DIR = ROOT / "src" / "content" / "problems"
DATA_DIR = ROOT / "public" / "data"


def parse_mdx_frontmatter(path: Path) -> dict:
    text = path.read_text(encoding="utf-8")
    m = re.match(r"^---\r?\n([\s\S]*?)\r?\n---\r?\n", text)
    if not m:
        raise ValueError(f"{path}: missing YAML frontmatter")
    data = yaml.safe_load(m.group(1))
    if not isinstance(data, dict):
        raise ValueError(f"{path}: frontmatter did not parse to a mapping")
    return data


def register_duckdb_views(con: duckdb.DuckDBPyConnection, datasets: list[str]) -> None:
    for ds in datasets:
        parquet_file = DATA_DIR / f"{ds}.parquet"
        if not parquet_file.exists():
            raise FileNotFoundError(f"Missing Parquet dataset: {parquet_file}")
        con.execute(
            f'CREATE OR REPLACE VIEW "{ds}" AS SELECT * FROM read_parquet(\'{parquet_file.as_posix()}\')'
        )


def verify_sql_problem(path: Path, data: dict) -> None:
    datasets = list(data.get("datasets") or [])
    if data.get("dataset"):
        datasets.append(data["dataset"])

    expected_query = (data.get("expectedQuery") or "").strip()
    solution_query = (data.get("solution") or "").strip()
    if not expected_query or not solution_query:
        raise ValueError(f"{path}: SQL problem missing expectedQuery or solution")

    con = duckdb.connect()
    try:
        register_duckdb_views(con, datasets)
        exp_rel = con.execute(expected_query)
        exp_cols = [desc[0].lower() for desc in exp_rel.description]
        exp_rows = exp_rel.fetchall()

        sol_rel = con.execute(solution_query)
        sol_cols = [desc[0].lower() for desc in sol_rel.description]
        sol_rows = sol_rel.fetchall()

        if set(exp_cols) != set(sol_cols):
            raise AssertionError(
                f"{path}: column mismatch expected={exp_cols}, solution={sol_cols}"
            )
        if len(exp_rows) != len(sol_rows):
            raise AssertionError(
                f"{path}: row count mismatch expected={len(exp_rows)}, solution={len(sol_rows)}"
            )
    finally:
        con.close()


def verify_python_problem(path: Path, data: dict) -> None:
    solution_code = (data.get("solution") or "").strip()
    tests_code = (data.get("tests") or "").strip()
    if not solution_code or not tests_code:
        raise ValueError(f"{path}: Python problem missing solution or tests")

    os.environ["DATA_DIR"] = str(DATA_DIR)
    ns: dict = {"__name__": "__main__"}
    exec(compile(solution_code, f"{path.name}:solution", "exec"), ns, ns)
    exec(compile(tests_code, f"{path.name}:tests", "exec"), ns, ns)

    test_funcs = [fn for name, fn in list(ns.items()) if name.startswith("test_") and callable(fn)]
    if not test_funcs:
        raise AssertionError(f"{path}: no test_* functions found")

    for fn in test_funcs:
        fn()


def main() -> None:
    if not PROBLEMS_DIR.exists():
        print("No problems directory found.")
        return

    mdx_files = sorted(PROBLEMS_DIR.rglob("*.mdx"))
    sql_count = 0
    py_count = 0

    for mdx in mdx_files:
        data = parse_mdx_frontmatter(mdx)
        ptype = data.get("type")
        if ptype == "sql":
            verify_sql_problem(mdx, data)
            sql_count += 1
        elif ptype == "python":
            verify_python_problem(mdx, data)
            py_count += 1

    print(
        f"Verified code execution cleanly: {sql_count} SQL problem(s) in DuckDB, {py_count} Python problem(s) in Python."
    )


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print(f"Verification failed: {exc}", file=sys.stderr)
        sys.exit(1)
