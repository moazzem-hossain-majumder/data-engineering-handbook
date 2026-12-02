"""Reference solution for Lab 01: idempotent incremental Postgres ingestion."""

from __future__ import annotations

import argparse
import hashlib
import os
from datetime import datetime, timedelta

import psycopg
import pyarrow.parquet as pq

DDL = """
CREATE TABLE IF NOT EXISTS public.taxi_trips (
    trip_key CHAR(64) PRIMARY KEY,
    vendor_id INTEGER NOT NULL,
    pickup_at TIMESTAMP NOT NULL,
    dropoff_at TIMESTAMP NOT NULL,
    pu_location_id INTEGER NOT NULL,
    do_location_id INTEGER NOT NULL,
    fare_amount DOUBLE PRECISION NOT NULL,
    total_amount DOUBLE PRECISION NOT NULL,
    ingested_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.ingest_watermarks (
    pipeline_name TEXT PRIMARY KEY,
    last_pickup_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);
"""

PIPELINE_NAME = "nyc_yellow_taxi"


def make_trip_key(
    vendor_id: int,
    pickup_at: datetime,
    dropoff_at: datetime,
    pu_location_id: int,
    do_location_id: int,
    total_amount: float,
) -> str:
    raw = (
        f"{vendor_id}|{pickup_at.isoformat()}|{dropoff_at.isoformat()}|"
        f"{pu_location_id}|{do_location_id}|{total_amount:.2f}"
    )
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


def extract_eligible_rows(
    parquet_path: str,
    watermark: datetime | None,
    end_at: datetime,
    lookback_minutes: int,
) -> list[tuple]:
    table = pq.read_table(
        parquet_path,
        columns=[
            "vendor_id",
            "pickup_at",
            "dropoff_at",
            "pu_location_id",
            "do_location_id",
            "fare_amount",
            "total_amount",
        ],
    )
    lower_bound = (
        watermark - timedelta(minutes=lookback_minutes) if watermark is not None else None
    )

    dedup: dict[str, tuple] = {}
    for row in table.to_pylist():
        pickup_at: datetime = row["pickup_at"]
        if pickup_at >= end_at:
            continue
        if lower_bound is not None and pickup_at < lower_bound:
            continue

        key = make_trip_key(
            int(row["vendor_id"]),
            pickup_at,
            row["dropoff_at"],
            int(row["pu_location_id"]),
            int(row["do_location_id"]),
            float(row["total_amount"]),
        )
        dedup[key] = (
            key,
            int(row["vendor_id"]),
            pickup_at,
            row["dropoff_at"],
            int(row["pu_location_id"]),
            int(row["do_location_id"]),
            float(row["fare_amount"]),
            float(row["total_amount"]),
        )
    return list(dedup.values())


def run_ingestion(
    database_url: str,
    parquet_path: str,
    end_at: datetime,
    lookback_minutes: int = 15,
) -> dict[str, int]:
    with psycopg.connect(database_url) as conn:
        with conn.cursor() as cur:
            cur.execute(DDL)
            cur.execute(
                "SELECT last_pickup_at FROM public.ingest_watermarks WHERE pipeline_name = %s",
                (PIPELINE_NAME,),
            )
            wm_row = cur.fetchone()
            current_wm: datetime | None = wm_row[0] if wm_row else None

            rows = extract_eligible_rows(parquet_path, current_wm, end_at, lookback_minutes)
            if not rows:
                conn.commit()
                cur.execute("SELECT COUNT(*) FROM public.taxi_trips")
                total_count = int(cur.fetchone()[0])
                return {"batch_rows": 0, "table_rows": total_count}

            cur.executemany(
                """
                INSERT INTO public.taxi_trips (
                    trip_key, vendor_id, pickup_at, dropoff_at,
                    pu_location_id, do_location_id, fare_amount, total_amount
                ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
                ON CONFLICT (trip_key) DO UPDATE SET
                    fare_amount = EXCLUDED.fare_amount,
                    total_amount = EXCLUDED.total_amount
                """,
                rows,
            )

            max_pickup = max(r[2] for r in rows)
            new_wm = max(current_wm, max_pickup) if current_wm is not None else max_pickup
            cur.execute(
                """
                INSERT INTO public.ingest_watermarks (pipeline_name, last_pickup_at)
                VALUES (%s, %s)
                ON CONFLICT (pipeline_name) DO UPDATE SET
                    last_pickup_at = GREATEST(public.ingest_watermarks.last_pickup_at, EXCLUDED.last_pickup_at),
                    updated_at = NOW()
                """,
                (PIPELINE_NAME, new_wm),
            )
        conn.commit()

        with conn.cursor() as cur:
            cur.execute("SELECT COUNT(*) FROM public.taxi_trips")
            total_count = int(cur.fetchone()[0])
    return {"batch_rows": len(rows), "table_rows": total_count}


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--end-at", default="2024-01-03T00:00:00")
    parser.add_argument("--lookback-minutes", type=int, default=15)
    args = parser.parse_args()

    stats = run_ingestion(
        os.environ["DATABASE_URL"],
        os.environ.get("PARQUET_PATH", "/data/nyc_yellow_taxi.parquet"),
        datetime.fromisoformat(args.end_at),
        args.lookback_minutes,
    )
    print(f"Ingestion complete: batch_rows={stats['batch_rows']} table_rows={stats['table_rows']}")


if __name__ == "__main__":
    main()
