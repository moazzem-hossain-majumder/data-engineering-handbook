from __future__ import annotations

import os
import sys
import uuid
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from solution import stream_agg as sol
from starter import stream_agg as starter

BOOTSTRAP = os.environ.get("KAFKA_BOOTSTRAP_SERVERS", "redpanda:9092")
PARQUET = os.environ.get("TAXI_PARQUET", "/data/nyc_yellow_taxi.parquet")


def _expected_on_time_windows(events: list[dict], window_seconds: int = 300, max_lateness: int = 600) -> tuple[dict, int]:
    """Compute exact reference output for the given event arrival sequence."""
    wm = None
    buckets: dict[tuple[int, int], list[float | int]] = {}
    dlq = 0
    for ev in events:
        ts = int(ev["pickup_ts"])
        if wm is not None and ts < wm:
            dlq += 1
            continue
        wm = ts - max_lateness if wm is None else max(wm, ts - max_lateness)
        ws = (ts // window_seconds) * window_seconds
        k = (int(ev["pu_location_id"]), ws)
        if k not in buckets:
            buckets[k] = [0, 0.0]
        buckets[k][0] += 1
        buckets[k][1] += float(ev["total_amount"])
    return {
        f"{z}:{ws}": {"count": c, "revenue": round(r, 2)}
        for (z, ws), (c, r) in sorted(buckets.items())
    }, dlq


def test_solution_keyed_kafka_windowed_agg_and_dlq() -> None:
    run_id = uuid.uuid4().hex[:8]
    topic = f"taxi.pickups.test.{run_id}"
    dlq_topic = f"taxi.pickups.dlq.{run_id}"
    # Single partition ensures deterministic delivery sequence for watermark boundary verification.
    sol.ensure_topics(BOOTSTRAP, [topic, dlq_topic], num_partitions=1)

    base_events = sol.load_taxi_events(PARQUET, limit=150)
    # Append two late events: one wildly past watermark (> 24h old), ensuring DLQ capture.
    max_ts = max(ev["pickup_ts"] for ev in base_events)
    late_event = {
        "event_id": "tx-late-drop",
        "pu_location_id": 161,
        "pickup_ts": max_ts - 86400,
        "total_amount": 42.50,
        "is_synthetic_late": True,
    }
    stream_events = base_events + [late_event]

    delivered = sol.produce_pickups(BOOTSTRAP, topic, stream_events)
    assert delivered == len(stream_events)

    result = sol.consume_and_aggregate(
        BOOTSTRAP,
        topic,
        dlq_topic,
        group_id=f"grp-sol-{run_id}",
        window_seconds=300,
        max_lateness_seconds=600,
        expected_min_messages=delivered,
    )

    expected_windows, expected_dlq = _expected_on_time_windows(stream_events)
    assert expected_dlq >= 1
    assert result["dlq_count"] == expected_dlq
    assert result["windows"] == expected_windows

    # Re-polling in the same consumer group must see zero unconsumed committed offsets.
    replay_empty = sol.consume_and_aggregate(
        BOOTSTRAP,
        topic,
        dlq_topic,
        group_id=f"grp-sol-{run_id}",
        window_seconds=300,
        max_lateness_seconds=600,
        expected_min_messages=0,
    )
    assert replay_empty["processed_count"] == 0


def test_starter_fails_event_time_window_alignment() -> None:
    run_id = uuid.uuid4().hex[:8]
    topic = f"taxi.starter.{run_id}"
    dlq_topic = f"taxi.starter.dlq.{run_id}"
    sol.ensure_topics(BOOTSTRAP, [topic, dlq_topic], num_partitions=2)

    starter.produce_pickups(BOOTSTRAP, topic, PARQUET, limit=40)
    starter_res = starter.consume_and_aggregate(BOOTSTRAP, topic, dlq_topic, group_id=f"grp-start-{run_id}")

    ref_events = sol.load_taxi_events(PARQUET, limit=40)
    expected_windows, _ = _expected_on_time_windows(ref_events)
    assert starter_res["windows"] != expected_windows
