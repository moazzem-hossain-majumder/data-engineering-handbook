from __future__ import annotations

import os
import shutil
import sys
import tempfile
import time
import uuid
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import psycopg
from deltalake import DeltaTable

from solution import cdc_lake as sol
from starter import cdc_lake as starter

PG_DSN = os.environ.get("PG_DSN", "postgresql://de_user:de_password@postgres:5432/warehouse")
KAFKA_BOOTSTRAP = os.environ.get("KAFKA_BOOTSTRAP", "redpanda:9092")
CONNECT_URL = os.environ.get("CONNECT_URL", "http://connect:8083")
PARQUET_PATH = os.environ.get("CUSTOMERS_PARQUET", "/data/retail_customers.parquet")


def _fetch_pg_truth(pg_dsn: str) -> list[dict]:
    with psycopg.connect(pg_dsn) as conn:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT customer_id, first_name, last_name, city, country FROM public.retail_customers ORDER BY customer_id"
            )
            return [
                {
                    "customer_id": int(r[0]),
                    "first_name": str(r[1]),
                    "last_name": str(r[2]),
                    "city": str(r[3]),
                    "country": str(r[4]),
                }
                for r in cur.fetchall()
            ]


def test_end_to_end_debezium_cdc_to_delta_lake() -> None:
    run_id = uuid.uuid4().hex[:8]
    topic_prefix = f"cdc_{run_id}"
    connector_name = f"pg-cdc-{run_id}"
    topic = f"{topic_prefix}.public.retail_customers"

    seeded = sol.seed_postgres_customers(PG_DSN, PARQUET_PATH, limit=15)
    assert seeded == 15

    sol.register_debezium_connector(CONNECT_URL, connector_name, topic_prefix)

    with tempfile.TemporaryDirectory() as tmp:
        lake_dir = str(Path(tmp) / "customers_delta")
        group_id = f"cdc-sol-{run_id}"

        # Phase 1: Initial snapshot + first commit into Delta Lake folder
        stats1 = sol.apply_cdc_to_delta_lake(
            KAFKA_BOOTSTRAP, topic, lake_dir, group_id, min_events=15, timeout_seconds=40.0
        )
        assert stats1["upserts"] == 15
        assert Path(lake_dir, "_delta_log").exists()

        # Phase 2: Perform live INSERT, UPDATE, and DELETE inside Postgres
        with psycopg.connect(PG_DSN) as conn:
            with conn.cursor() as cur:
                cur.execute(
                    "UPDATE public.retail_customers SET city = 'Berlin-CDC-Updated' WHERE customer_id = 1"
                )
                cur.execute("DELETE FROM public.retail_customers WHERE customer_id = 2")
                cur.execute(
                    """
                    INSERT INTO public.retail_customers (customer_id, first_name, last_name, city, country)
                    VALUES (9001, 'Ada', 'Lovelace', 'London', 'United Kingdom')
                    """
                )
            conn.commit()

        stats2 = sol.apply_cdc_to_delta_lake(
            KAFKA_BOOTSTRAP, topic, lake_dir, group_id, min_events=3, timeout_seconds=30.0
        )
        assert stats2["envelopes"] >= 3
        assert stats2["deletes"] >= 1

        # Phase 3: Reconcile Delta Lake active snapshot cell-for-cell against live Postgres
        dt = DeltaTable(lake_dir)
        delta_rows = sorted(
            [
                {
                    "customer_id": int(r["customer_id"]),
                    "first_name": r["first_name"],
                    "last_name": r["last_name"],
                    "city": r["city"],
                    "country": r["country"],
                }
                for r in dt.to_pyarrow_table().to_pylist()
            ],
            key=lambda x: x["customer_id"],
        )
        assert delta_rows == _fetch_pg_truth(PG_DSN)

        # Starter naive append-only lake diverges (retains deleted ID 2 & duplicate ID 1)
        starter_dir = str(Path(tmp) / "starter_delta")
        starter.apply_cdc_batch_naive(KAFKA_BOOTSTRAP, topic, starter_dir, group_id=f"cdc-start-{run_id}")
        starter_ids = [int(r["customer_id"]) for r in DeltaTable(starter_dir).to_pyarrow_table().to_pylist()]
        assert 2 in starter_ids or len(starter_ids) > len(delta_rows)
