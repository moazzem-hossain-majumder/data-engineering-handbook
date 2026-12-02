"""Integration test verifying starter gaps and full dbt-duckdb solution build."""

from __future__ import annotations

import os
import subprocess
from pathlib import Path

import duckdb

LAB_ROOT = Path(__file__).resolve().parent.parent
SOLUTION_DIR = LAB_ROOT / "solution"
STARTER_DIR = LAB_ROOT / "starter"


def test_starter_lacks_incremental_config():
    starter_sql = (STARTER_DIR / "models" / "marts" / "fct_orders.sql").read_text(encoding="utf-8")
    assert "is_incremental()" not in starter_sql


def test_solution_dbt_build_is_idempotent(tmp_path: Path):
    db_file = tmp_path / "retail_test.duckdb"
    env = dict(os.environ)
    env["DUCKDB_PATH"] = str(db_file)
    if "DATA_DIR" not in env:
        env["DATA_DIR"] = str((LAB_ROOT.parent.parent / "public" / "data").resolve())

    # First build creates staging views, marts tables, and SCD2 snapshots
    first = subprocess.run(
        ["dbt", "build", "--profiles-dir", "."],
        cwd=SOLUTION_DIR,
        env=env,
        capture_output=True,
        text=True,
        check=False,
    )
    assert first.returncode == 0, f"First dbt build failed:\n{first.stdout}\n{first.stderr}"

    # Second build exercises incremental delete+insert lookback without duplicating invoice_id rows
    second = subprocess.run(
        ["dbt", "build", "--profiles-dir", "."],
        cwd=SOLUTION_DIR,
        env=env,
        capture_output=True,
        text=True,
        check=False,
    )
    assert second.returncode == 0, f"Second dbt build failed:\n{second.stdout}\n{second.stderr}"

    con = duckdb.connect(str(db_file), read_only=True)
    try:
        fct_cnt = con.execute("SELECT COUNT(*), COUNT(DISTINCT invoice_id) FROM fct_orders").fetchone()
        dim_cnt = con.execute("SELECT COUNT(*) FROM dim_customers").fetchone()
        snap_cnt = con.execute("SELECT COUNT(*) FROM snapshots.snap_customers").fetchone()
        assert fct_cnt == (412, 412)
        assert dim_cnt[0] == 59
        assert snap_cnt[0] == 59
    finally:
        con.close()
