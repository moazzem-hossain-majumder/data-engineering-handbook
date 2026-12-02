"""Integration tests for Lab 01 Postgres ingestion."""

from __future__ import annotations

import os
import sys
from datetime import datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import psycopg
import pytest

from solution.ingest import run_ingestion
from starter.ingest import run_ingestion as starter_run


def test_starter_not_implemented():
    db_url = os.environ["DATABASE_URL"]
    pq_path = os.environ.get("PARQUET_PATH", "/data/nyc_yellow_taxi.parquet")
    with pytest.raises(NotImplementedError):
        starter_run(db_url, pq_path, datetime(2024, 1, 2, 0, 0, 0))


def test_incremental_watermark_and_idempotent_replay():
    db_url = os.environ["DATABASE_URL"]
    pq_path = os.environ.get("PARQUET_PATH", "/data/nyc_yellow_taxi.parquet")

    with psycopg.connect(db_url) as conn:
        with conn.cursor() as cur:
            cur.execute("DROP TABLE IF EXISTS public.taxi_trips, public.ingest_watermarks")
        conn.commit()

    first = run_ingestion(db_url, pq_path, datetime(2024, 1, 2, 0, 0, 0))
    assert first["batch_rows"] > 0
    assert first["table_rows"] == first["batch_rows"]

    # Replay same cutoff -> idempotent, table_rows unchanged
    replay = run_ingestion(db_url, pq_path, datetime(2024, 1, 2, 0, 0, 0))
    assert replay["table_rows"] == first["table_rows"]

    # Advance window -> monotonic growth
    second = run_ingestion(db_url, pq_path, datetime(2024, 1, 3, 0, 0, 0))
    assert second["table_rows"] > first["table_rows"]

    # Empty earlier window -> watermark must not regress
    empty = run_ingestion(db_url, pq_path, datetime(2024, 1, 1, 0, 0, 0))
    assert empty["batch_rows"] == 0
    assert empty["table_rows"] == second["table_rows"]
