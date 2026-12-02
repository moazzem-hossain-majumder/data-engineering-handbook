from __future__ import annotations

import json
import os
import time
from datetime import datetime, timezone

import pyarrow.parquet as pq
from confluent_kafka import Consumer, Producer


def produce_pickups(bootstrap: str, topic: str, parquet_path: str, limit: int = 500) -> int:
    table = pq.read_table(parquet_path, columns=["pu_location_id", "pickup_at", "total_amount"])
    rows = table.slice(0, limit).to_pylist()
    producer = Producer({"bootstrap.servers": bootstrap})
    sent = 0
    for row in rows:
        payload = {
            "pu_location_id": int(row["pu_location_id"]),
            "pickup_ts": int(row["pickup_at"].replace(tzinfo=timezone.utc).timestamp()),
            "total_amount": float(row["total_amount"]),
        }
        # BUG: omits key=str(pu_location_id) so events for the same zone scatter across partitions!
        producer.produce(topic, value=json.dumps(payload).encode("utf-8"))
        sent += 1
    producer.flush(10.0)
    return sent


def consume_and_aggregate(bootstrap: str, topic: str, dlq_topic: str, group_id: str) -> dict:
    # TODO: Switch to enable.auto.commit=False, use event time (pickup_ts), enforce bounded watermark,
    #       and forward expired events to dlq_topic.
    consumer = Consumer(
        {
            "bootstrap.servers": bootstrap,
            "group.id": group_id,
            "auto.offset.reset": "earliest",
            "enable.auto.commit": True,
        }
    )
    consumer.subscribe([topic])
    buckets: dict[tuple[int, int], list[float | int]] = {}
    empty_polls = 0
    try:
        while empty_polls < 5:
            msg = consumer.poll(0.4)
            if msg is None:
                empty_polls += 1
                continue
            empty_polls = 0
            if msg.error():
                continue
            ev = json.loads(msg.value().decode("utf-8"))
            # BUG: aggregates by current processing clock instead of event timestamp!
            proc_ws = (int(time.time()) // 300) * 300
            key = (int(ev["pu_location_id"]), proc_ws)
            buckets.setdefault(key, [0, 0.0])
            buckets[key][0] = int(buckets[key][0]) + 1
            buckets[key][1] = float(buckets[key][1]) + float(ev["total_amount"])
    finally:
        consumer.close()

    return {
        "windows": {f"{z}:{ws}": {"count": c, "revenue": round(r, 2)} for (z, ws), (c, r) in buckets.items()},
        "dlq_count": 0,
        "processed_count": sum(int(v[0]) for v in buckets.values()),
    }
