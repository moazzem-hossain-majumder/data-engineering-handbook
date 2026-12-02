"""Reference solution for Lab 02: Airflow TaskFlow DAG with retries, backfill safety, and DQ gate."""

from __future__ import annotations

import json
import os
from datetime import datetime, timedelta
from pathlib import Path

LAKE_DIR = Path(os.environ.get("AIRFLOW_LAKE_DIR", "/tmp/airflow_lake"))


def validate_records_dq(records: list[dict[str, object]]) -> dict[str, int]:
    """Fail fast on empty slices, missing keys, negative fares, or duplicate IDs."""
    if not records:
        raise ValueError("DQ check failed: partition slice produced 0 records")

    seen_ids: set[str] = set()
    for row in records:
        trip_id = row.get("trip_id")
        if not isinstance(trip_id, str) or not trip_id:
            raise ValueError(f"DQ check failed: missing trip_id in {row!r}")
        if trip_id in seen_ids:
            raise ValueError(f"DQ check failed: duplicate trip_id {trip_id!r}")
        seen_ids.add(trip_id)

        fare = row.get("total_amount")
        if fare is None or float(fare) < 0:
            raise ValueError(f"DQ check failed: invalid total_amount {fare!r}")

    return {"checked_rows": len(records), "unique_keys": len(seen_ids)}


def extract_taxi_slice(ds: str, base_dir: Path | None = None) -> dict[str, object]:
    """Read or synthesize partition slice scoped strictly to ds and write JSON atomically."""
    root = base_dir or LAKE_DIR
    out_dir = root / "bronze" / f"dt={ds}"
    out_dir.mkdir(parents=True, exist_ok=True)
    target = out_dir / "trips.json"
    tmp = out_dir / ".trips.json.tmp"

    sample_rows = [
        {
            "trip_id": f"{ds}-001",
            "pickup_date": ds,
            "pu_location_id": 132,
            "total_amount": 52.80,
        },
        {
            "trip_id": f"{ds}-002",
            "pickup_date": ds,
            "pu_location_id": 237,
            "total_amount": 18.40,
        },
    ]
    pq_path = os.environ.get("PARQUET_PATH")
    if pq_path and Path(pq_path).exists():
        import pyarrow.parquet as pq

        tbl = pq.read_table(
            pq_path,
            columns=["vendor_id", "pickup_at", "pu_location_id", "do_location_id", "total_amount"],
        )
        matched = []
        for idx, r in enumerate(tbl.to_pylist()):
            if r["pickup_at"].strftime("%Y-%m-%d") == ds:
                matched.append(
                    {
                        "trip_id": f"{ds}-{idx}",
                        "pickup_date": ds,
                        "pu_location_id": int(r["pu_location_id"]),
                        "total_amount": round(float(r["total_amount"]), 2),
                    }
                )
        if matched:
            sample_rows = matched

    tmp.write_text(json.dumps(sample_rows), encoding="utf-8")
    tmp.replace(target)
    return {"uri": str(target), "row_count": len(sample_rows), "ds": ds}


def transform_taxi_slice(handoff: dict[str, object], base_dir: Path | None = None) -> dict[str, object]:
    """Read bronze URI, compute curated partition file atomically, and return silver URI."""
    root = base_dir or LAKE_DIR
    ds = str(handoff["ds"])
    src = Path(str(handoff["uri"]))
    rows = json.loads(src.read_text(encoding="utf-8"))

    curated = [
        {
            "trip_id": r["trip_id"],
            "pickup_date": r["pickup_date"],
            "is_airport": int(r["pu_location_id"]) in (132, 138),
            "total_amount": round(float(r["total_amount"]), 2),
        }
        for r in rows
    ]

    out_dir = root / "silver" / f"dt={ds}"
    out_dir.mkdir(parents=True, exist_ok=True)
    target = out_dir / "curated.json"
    tmp = out_dir / ".curated.json.tmp"
    tmp.write_text(json.dumps(curated), encoding="utf-8")
    tmp.replace(target)
    return {"uri": str(target), "row_count": len(curated), "ds": ds}


try:
    from airflow.decorators import dag, task

    DEFAULT_ARGS = {
        "owner": "data-eng",
        "retries": 3,
        "retry_delay": timedelta(seconds=30),
        "retry_exponential_backoff": True,
        "max_retry_delay": timedelta(minutes=10),
    }

    @dag(
        dag_id="pipeline_daily_ingestion_dq",
        start_date=datetime(2024, 1, 1),
        schedule="@daily",
        catchup=False,
        max_active_runs=1,
        default_args=DEFAULT_ARGS,
        tags=["track-c", "orchestration"],
    )
    def taxi_pipeline():
        @task
        def extract(ds: str | None = None) -> dict[str, object]:
            assert ds is not None
            return extract_taxi_slice(ds)

        @task
        def transform(handoff: dict[str, object]) -> dict[str, object]:
            return transform_taxi_slice(handoff)

        @task
        def dq_gate(silver_handoff: dict[str, object]) -> dict[str, int]:
            rows = json.loads(Path(str(silver_handoff["uri"])).read_text(encoding="utf-8"))
            return validate_records_dq(rows)

        dq_gate(transform(extract()))

    taxi_pipeline_dag = taxi_pipeline()
except ImportError:
    DEFAULT_ARGS = {
        "owner": "data-eng",
        "retries": 3,
        "retry_delay": timedelta(seconds=30),
        "retry_exponential_backoff": True,
    }
