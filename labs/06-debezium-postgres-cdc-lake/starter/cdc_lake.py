from __future__ import annotations

import json
import pyarrow as pa
from confluent_kafka import Consumer
from deltalake import write_deltalake


def apply_cdc_batch_naive(bootstrap: str, topic: str, lake_dir: str, group_id: str) -> int:
    # TODO: Handle null tombstone messages, collapse updates/deletes by latest LSN,
    #       and execute idempotent Delta Lake MERGE rather than blind append.
    consumer = Consumer(
        {
            "bootstrap.servers": bootstrap,
            "group.id": group_id,
            "auto.offset.reset": "earliest",
            "enable.auto.commit": True,
        }
    )
    consumer.subscribe([topic])
    rows = []
    empty_polls = 0
    try:
        while empty_polls < 5:
            msg = consumer.poll(0.5)
            if msg is None:
                empty_polls += 1
                continue
            empty_polls = 0
            if msg.error() or msg.value() is None:
                continue
            raw = json.loads(msg.value().decode("utf-8"))
            payload = raw.get("payload", raw)
            after = payload.get("after")
            if after:
                rows.append(
                    {
                        "customer_id": int(after["customer_id"]),
                        "first_name": str(after["first_name"]),
                        "country": str(after["country"]),
                    }
                )
    finally:
        consumer.close()

    if rows:
        write_deltalake(lake_dir, pa.Table.from_pylist(rows), mode="append")
    return len(rows)
