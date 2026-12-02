"""Starter skeleton for Lab 01: incremental Postgres ingestion."""

from __future__ import annotations

import hashlib
import os
from datetime import datetime

import pyarrow.parquet as pq


def make_trip_key(vendor_id: int, pickup_at: datetime, pu_location_id: int, do_location_id: int, total_amount: float) -> str:
    # TODO: Build deterministic SHA-256 hex digest from natural trip fields
    raw = f"{vendor_id}:{pickup_at.isoformat()}:{pu_location_id}:{do_location_id}:{total_amount:.2f}"
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


def run_ingestion(
    database_url: str,
    parquet_path: str,
    end_at: datetime,
    lookback_minutes: int = 15,
) -> dict[str, int]:
    """Load rows up to end_at into PostgreSQL. Replace stub with transactional upsert + watermark."""
    _ = pq.read_table(parquet_path)
    raise NotImplementedError("Implement schema init, watermark lookup, ON CONFLICT upsert, and reconciliation.")


if __name__ == "__main__":
    db_url = os.environ["DATABASE_URL"]
    pq_path = os.environ.get("PARQUET_PATH", "/data/nyc_yellow_taxi.parquet")
    run_ingestion(db_url, pq_path, datetime(2024, 1, 3, 0, 0, 0))
