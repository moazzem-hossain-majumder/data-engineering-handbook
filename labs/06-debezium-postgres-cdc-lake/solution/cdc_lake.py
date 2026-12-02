from __future__ import annotations

import json
import os
import time
from pathlib import Path

import psycopg
import pyarrow as pa
import pyarrow.parquet as pq
import requests
from confluent_kafka import Consumer
from deltalake import DeltaTable, write_deltalake


CUSTOMER_ARROW_SCHEMA = pa.schema(
    [
        pa.field("customer_id", pa.int64()),
        pa.field("first_name", pa.string()),
        pa.field("last_name", pa.string()),
        pa.field("city", pa.string()),
        pa.field("country", pa.string()),
        pa.field("cdc_lsn", pa.int64()),
    ]
)


def seed_postgres_customers(pg_dsn: str, parquet_path: str, limit: int = 20) -> int:
    rows = pq.read_table(
        parquet_path,
        columns=["customer_id", "first_name", "last_name", "city", "country"],
    ).slice(0, limit).to_pylist()
    with psycopg.connect(pg_dsn) as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS public.retail_customers (
                    customer_id BIGINT PRIMARY KEY,
                    first_name TEXT NOT NULL,
                    last_name TEXT NOT NULL,
                    city TEXT NOT NULL,
                    country TEXT NOT NULL
                );
                ALTER TABLE public.retail_customers REPLICA IDENTITY FULL;
                TRUNCATE TABLE public.retail_customers;
                """
            )
            cur.executemany(
                """
                INSERT INTO public.retail_customers (customer_id, first_name, last_name, city, country)
                VALUES (%s, %s, %s, %s, %s)
                """,
                [
                    (
                        int(r["customer_id"]),
                        str(r["first_name"]),
                        str(r["last_name"]),
                        str(r["city"] or "Unknown"),
                        str(r["country"]),
                    )
                    for r in rows
                ],
            )
        conn.commit()
    return len(rows)


def register_debezium_connector(connect_url: str, connector_name: str, topic_prefix: str) -> None:
    cfg = {
        "name": connector_name,
        "config": {
            "connector.class": "io.debezium.connector.postgresql.PostgresConnector",
            "plugin.name": "pgoutput",
            "database.hostname": "postgres",
            "database.port": "5432",
            "database.user": "de_user",
            "database.password": "de_password",
            "database.dbname": "warehouse",
            "topic.prefix": topic_prefix,
            "table.include.list": "public.retail_customers",
            "slot.name": connector_name.replace("-", "_"),
            "publication.autocreate.mode": "filtered",
            "tombstones.on.delete": "true",
            "key.converter": "org.apache.kafka.connect.json.JsonConverter",
            "key.converter.schemas.enable": "false",
            "value.converter": "org.apache.kafka.connect.json.JsonConverter",
            "value.converter.schemas.enable": "false",
        },
    }
    requests.delete(f"{connect_url}/connectors/{connector_name}", timeout=10)
    resp = requests.post(f"{connect_url}/connectors", json=cfg, timeout=15)
    resp.raise_for_status()

    deadline = time.time() + 45
    while time.time() < deadline:
        st = requests.get(f"{connect_url}/connectors/{connector_name}/status", timeout=10).json()
        tasks = st.get("tasks", [])
        if st.get("connector", {}).get("state") == "RUNNING" and tasks and tasks[0].get("state") == "RUNNING":
            return
        time.sleep(1.0)
    raise TimeoutError(f"Debezium connector {connector_name} did not reach RUNNING state")


def _extract_envelope(raw_msg: bytes) -> dict | None:
    parsed = json.loads(raw_msg.decode("utf-8"))
    payload = parsed.get("payload", parsed) if isinstance(parsed, dict) else None
    if not isinstance(payload, dict) or "op" not in payload:
        return None
    op = payload["op"]
    source = payload.get("source") or {}
    lsn = int(source.get("lsn") or 0)
    ts_ms = int(payload.get("ts_ms") or source.get("ts_ms") or 0)
    row = payload.get("before") if op == "d" else payload.get("after")
    if not row or "customer_id" not in row:
        return None
    return {
        "op": op,
        "lsn": lsn,
        "ts_ms": ts_ms,
        "customer_id": int(row["customer_id"]),
        "first_name": str(row["first_name"]),
        "last_name": str(row["last_name"]),
        "city": str(row["city"] or "Unknown"),
        "country": str(row["country"]),
    }


def apply_cdc_to_delta_lake(
    bootstrap: str,
    topic: str,
    lake_dir: str,
    group_id: str,
    min_events: int = 1,
    timeout_seconds: float = 35.0,
) -> dict[str, int]:
    consumer = Consumer(
        {
            "bootstrap.servers": bootstrap,
            "group.id": group_id,
            "auto.offset.reset": "earliest",
            "enable.auto.commit": False,
        }
    )
    consumer.subscribe([topic])

    latest_by_key: dict[int, dict] = {}
    envelopes_seen = 0
    tombstones_skipped = 0
    deadline = time.time() + timeout_seconds
    quiet_polls = 0

    try:
        while time.time() < deadline:
            msg = consumer.poll(0.5)
            if msg is None:
                quiet_polls += 1
                if envelopes_seen >= min_events and quiet_polls >= 4:
                    break
                continue
            quiet_polls = 0
            if msg.error():
                continue
            if msg.value() is None:
                tombstones_skipped += 1
                continue
            env = _extract_envelope(msg.value())
            if env is None:
                continue
            envelopes_seen += 1
            cid = env["customer_id"]
            prev = latest_by_key.get(cid)
            if prev is None or (env["lsn"], env["ts_ms"]) >= (prev["lsn"], prev["ts_ms"]):
                latest_by_key[cid] = env
    finally:
        if envelopes_seen > 0:
            consumer.commit(asynchronous=False)
        consumer.close()

    if not latest_by_key:
        return {"envelopes": envelopes_seen, "upserts": 0, "deletes": 0, "tombstones": tombstones_skipped}

    staged_rows = []
    for cid, env in sorted(latest_by_key.items()):
        staged_rows.append(
            {
                "customer_id": cid,
                "first_name": env["first_name"],
                "last_name": env["last_name"],
                "city": env["city"],
                "country": env["country"],
                "cdc_lsn": env["lsn"],
                "_is_delete": env["op"] == "d",
            }
        )

    src_table = pa.Table.from_pylist(staged_rows)
    lake_path = Path(lake_dir)
    if not (lake_path / "_delta_log").exists():
        initial_active = src_table.filter(pa.compute.invert(src_table["_is_delete"])).drop(["_is_delete"])
        write_deltalake(lake_dir, initial_active, mode="overwrite")
        upserts = initial_active.num_rows
        deletes = src_table.num_rows - upserts
    else:
        dt = DeltaTable(lake_dir)
        (
            dt.merge(
                source=src_table,
                predicate="target.customer_id = source.customer_id",
                source_alias="source",
                target_alias="target",
            )
            .when_matched_delete(predicate="source._is_delete = true")
            .when_matched_update(
                predicate="source._is_delete = false",
                updates={
                    "first_name": "source.first_name",
                    "last_name": "source.last_name",
                    "city": "source.city",
                    "country": "source.country",
                    "cdc_lsn": "source.cdc_lsn",
                },
            )
            .when_not_matched_insert(
                predicate="source._is_delete = false",
                updates={
                    "customer_id": "source.customer_id",
                    "first_name": "source.first_name",
                    "last_name": "source.last_name",
                    "city": "source.city",
                    "country": "source.country",
                    "cdc_lsn": "source.cdc_lsn",
                },
            )
            .execute()
        )
        deletes = sum(1 for r in staged_rows if r["_is_delete"])
        upserts = len(staged_rows) - deletes

    return {"envelopes": envelopes_seen, "upserts": upserts, "deletes": deletes, "tombstones": tombstones_skipped}
