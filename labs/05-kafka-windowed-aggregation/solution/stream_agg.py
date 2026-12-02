from __future__ import annotations

import json
import os
from datetime import timezone

import pyarrow.parquet as pq
from confluent_kafka import Consumer, KafkaException, Producer
from confluent_kafka.admin import AdminClient, NewTopic


def ensure_topics(bootstrap: str, topics: list[str], num_partitions: int = 4) -> None:
    admin = AdminClient({"bootstrap.servers": bootstrap})
    existing = set(admin.list_topics(timeout=10).topics.keys())
    missing = [NewTopic(t, num_partitions=num_partitions, replication_factor=1) for t in topics if t not in existing]
    if missing:
        futures = admin.create_topics(missing)
        for fut in futures.values():
            try:
                fut.result(timeout=10)
            except KafkaException:
                pass


def load_taxi_events(parquet_path: str, limit: int = 500) -> list[dict]:
    table = pq.read_table(parquet_path, columns=["pu_location_id", "pickup_at", "total_amount"])
    rows = table.slice(0, limit).to_pylist()
    events = []
    for idx, row in enumerate(rows):
        ts = int(row["pickup_at"].replace(tzinfo=timezone.utc).timestamp())
        events.append(
            {
                "event_id": f"tx-{idx}",
                "pu_location_id": int(row["pu_location_id"]),
                "pickup_ts": ts,
                "total_amount": round(float(row["total_amount"]), 2),
                "is_synthetic_late": False,
            }
        )
    return events


def produce_pickups(bootstrap: str, topic: str, events: list[dict]) -> int:
    producer = Producer({"bootstrap.servers": bootstrap, "acks": "all", "enable.idempotence": True})
    delivered = 0

    def _cb(err, _msg) -> None:
        nonlocal delivered
        if err is not None:
            raise RuntimeError(f"Kafka delivery failed: {err}")
        delivered += 1

    for ev in events:
        key_bytes = str(ev["pu_location_id"]).encode("utf-8")
        val_bytes = json.dumps(ev).encode("utf-8")
        producer.produce(topic, key=key_bytes, value=val_bytes, on_delivery=_cb)
        producer.poll(0)
    producer.flush(15.0)
    return delivered


def consume_and_aggregate(
    bootstrap: str,
    topic: str,
    dlq_topic: str,
    group_id: str,
    window_seconds: int = 300,
    max_lateness_seconds: int = 600,
    expected_min_messages: int = 1,
) -> dict:
    consumer = Consumer(
        {
            "bootstrap.servers": bootstrap,
            "group.id": group_id,
            "auto.offset.reset": "earliest",
            "enable.auto.commit": False,
        }
    )
    dlq_producer = Producer({"bootstrap.servers": bootstrap, "acks": "all"})
    consumer.subscribe([topic])

    watermark: int | None = None
    buckets: dict[tuple[int, int], list[float | int]] = {}
    seen_ids: set[str] = set()
    dlq_count = 0
    empty_polls = 0
    raw_consumed = 0

    try:
        while raw_consumed < expected_min_messages or empty_polls < 6:
            msg = consumer.poll(0.4)
            if msg is None:
                empty_polls += 1
                if empty_polls >= 15 and raw_consumed == 0:
                    break
                continue
            empty_polls = 0
            if msg.error():
                continue

            raw_consumed += 1
            ev = json.loads(msg.value().decode("utf-8"))
            eid = str(ev["event_id"])
            if eid in seen_ids:
                continue
            seen_ids.add(eid)

            ts = int(ev["pickup_ts"])
            if watermark is not None and ts < watermark:
                dlq_producer.produce(
                    dlq_topic,
                    key=msg.key(),
                    value=json.dumps({"reason": "past_watermark", "watermark": watermark, "event": ev}).encode("utf-8"),
                )
                dlq_count += 1
                continue

            candidate_wm = ts - max_lateness_seconds
            watermark = candidate_wm if watermark is None else max(watermark, candidate_wm)

            ws = (ts // window_seconds) * window_seconds
            zone = int(ev["pu_location_id"])
            bkey = (zone, ws)
            if bkey not in buckets:
                buckets[bkey] = [0, 0.0]
            buckets[bkey][0] = int(buckets[bkey][0]) + 1
            buckets[bkey][1] = float(buckets[bkey][1]) + float(ev["total_amount"])

        dlq_producer.flush(10.0)
        if raw_consumed > 0:
            consumer.commit(asynchronous=False)
    finally:
        consumer.close()

    return {
        "windows": {
            f"{z}:{ws}": {"count": int(c), "revenue": round(float(r), 2)}
            for (z, ws), (c, r) in sorted(buckets.items())
        },
        "dlq_count": dlq_count,
        "processed_count": sum(int(v[0]) for v in buckets.values()),
        "final_watermark": watermark,
    }


if __name__ == "__main__":
    bootstrap = os.environ.get("KAFKA_BOOTSTRAP_SERVERS", "redpanda:9092")
    parquet_path = os.environ.get("TAXI_PARQUET", "/data/nyc_yellow_taxi.parquet")
    ensure_topics(bootstrap, ["taxi.pickups.v1", "taxi.pickups.dlq"])
    evs = load_taxi_events(parquet_path, limit=500)
    sent = produce_pickups(bootstrap, "taxi.pickups.v1", evs)
    res = consume_and_aggregate(bootstrap, "taxi.pickups.v1", "taxi.pickups.dlq", "lab05-cli", expected_min_messages=sent)
    print(f"Produced={sent}, Processed={res['processed_count']}, Windows={len(res['windows'])}, DLQ={res['dlq_count']}")
