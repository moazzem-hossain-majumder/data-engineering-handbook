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
LESSONS_DIR = ROOT / "src" / "content" / "lessons"
DATA_DIR = ROOT / "public" / "data"
DATASETS = [
    "nyc_yellow_taxi",
    "nyc_taxi_zones",
    "usgs_earthquakes",
    "open_meteo_weather",
    "github_events",
    "wikimedia_pageviews",
    "world_bank_indicators",
    "telco_customer_churn",
    "retail_customers",
    "retail_orders",
    "retail_order_items",
    "retail_tracks",
]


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


def normalize_cell(val: object) -> tuple:
    """Normalize DuckDB values into comparable canonical keys matching sqlGrader tolerance."""
    if val is None:
        return ("null", "")
    if isinstance(val, bool):
        return ("bool", val)
    if isinstance(val, (int, float)):
        return ("num", round(float(val), 6))
    return ("str", str(val).strip())


def canonical_rows(cols: list[str], rows: list[tuple], order_matters: bool) -> list[tuple]:
    col_order = sorted(range(len(cols)), key=lambda i: cols[i])
    projected = [tuple(normalize_cell(row[i]) for i in col_order) for row in rows]
    return projected if order_matters else sorted(projected)


def verify_sql_problem(path: Path, data: dict) -> None:
    datasets = list(data.get("datasets") or [])
    if data.get("dataset"):
        datasets.append(data["dataset"])

    expected_query = (data.get("expectedQuery") or "").strip()
    solution_query = (data.get("solution") or "").strip()
    if not expected_query or not solution_query:
        raise ValueError(f"{path}: SQL problem missing expectedQuery or solution")

    order_matters = bool(data.get("orderByMatters", False))
    con = duckdb.connect()
    try:
        register_duckdb_views(con, datasets)
        exp_rel = con.execute(expected_query)
        exp_cols = [desc[0].lower() for desc in exp_rel.description]
        exp_rows = exp_rel.fetchall()

        sol_rel = con.execute(solution_query)
        sol_cols = [desc[0].lower() for desc in sol_rel.description]
        sol_rows = sol_rel.fetchall()

        if len(exp_rows) == 0:
            raise AssertionError(f"{path}: expectedQuery returned 0 rows")
        if sorted(exp_cols) != sorted(sol_cols):
            raise AssertionError(
                f"{path}: column mismatch expected={exp_cols}, solution={sol_cols}"
            )
        if canonical_rows(exp_cols, exp_rows, order_matters) != canonical_rows(
            sol_cols, sol_rows, order_matters
        ):
            raise AssertionError(
                f"{path}: row values differ between expectedQuery ({len(exp_rows)} rows) and solution ({len(sol_rows)} rows)"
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


def verify_lesson_worked_examples() -> tuple[int, int]:
    """Execute runnable SQL and Python blocks in lesson Worked example sections."""
    sql_blocks = 0
    py_blocks = 0
    os.environ["DATA_DIR"] = str(DATA_DIR)
    target_sql_modules = {
        "sql-in-depth",
        "databases",
        "data-modeling",
        "warehouses-and-lakehouses",
        "file-formats-and-storage",
        "ingestion",
        "transformation-with-dbt",
        "batch-processing",
        "orchestration",
        "streaming",
        "data-quality-and-testing",
        "infrastructure-and-cloud",
        "dataops",
        "governance-and-security",
        "serving-and-analytics-engineering",
        "data-engineering-system-design",
        "interview-prep",
    }
    target_py_modules = {
        "python-for-data",
        "file-formats-and-storage",
        "databases",
        "data-modeling",
        "warehouses-and-lakehouses",
        "ingestion",
        "transformation-with-dbt",
        "batch-processing",
        "orchestration",
        "streaming",
        "data-quality-and-testing",
        "infrastructure-and-cloud",
        "dataops",
        "governance-and-security",
        "serving-and-analytics-engineering",
        "data-engineering-system-design",
        "interview-prep",
    }

    for lp in sorted(LESSONS_DIR.rglob("*.mdx")):
        txt = lp.read_text(encoding="utf-8")
        m = re.search(
            r"## Worked example\r?\n([\s\S]*?)\r?\n## Common mistakes", txt
        )
        if not m:
            continue
        blocks = re.findall(r"```(\w+)\r?\n([\s\S]*?)\r?\n```", m.group(1))
        mod = lp.parent.name
        if mod in target_sql_modules:
            con = duckdb.connect()
            try:
                register_duckdb_views(con, DATASETS)
                for lang, code in blocks:
                    if lang == "sql":
                        rows = con.execute(code).fetchall()
                        if len(rows) == 0:
                            raise AssertionError(
                                f"{lp}: worked example SQL block returned 0 rows"
                            )
                        sql_blocks += 1
            finally:
                con.close()
        if mod in target_py_modules:
            for lang, code in blocks:
                if lang == "python":
                    ns: dict = {"__name__": "__main__"}
                    exec(compile(code, lp.name, "exec"), ns, ns)
                    py_blocks += 1

    return sql_blocks, py_blocks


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

    lesson_sql, lesson_py = verify_lesson_worked_examples()
    print(
        f"Verified code execution cleanly: {sql_count} SQL problem(s), "
        f"{py_count} Python problem(s), {lesson_sql} lesson SQL block(s), "
        f"{lesson_py} lesson Python block(s)."
    )


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print(f"Verification failed: {exc}", file=sys.stderr)
        sys.exit(1)
