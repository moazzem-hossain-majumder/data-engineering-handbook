# Lab 05: Kafka Producer and Consumer with Windowed Aggregation

Run a live Redpanda (Kafka API-compatible) broker and build a keyed Python producer + stateful consumer that computes 5-minute tumbling event-time aggregations over real NYC Yellow Taxi pickups with bounded out-of-orderness watermarks, dead-letter routing (`taxi.pickups.dlq`), manual offset commits, and DuckDB verification.

## Prerequisites

- Docker and Docker Compose v2
- `public/data/nyc_yellow_taxi.parquet` present in the repository root

## Project Layout

- `docker-compose.yml`: Single-node KRaft-compatible Redpanda broker (`redpandadata/redpanda:v24.2.8`) + Python 3.11 worker (`worker`)
- `Dockerfile` & `requirements.txt`: Python 3.11 with `confluent-kafka`, `pyarrow`, `duckdb`, and `pytest`
- `starter/stream_agg.py`: Broken baseline using unkeyed messages, `enable.auto.commit=True`, and wall-clock processing time
- `solution/stream_agg.py`: Keyed producer + manual-commit consumer enforcing event-time watermarks, dead-letter routing, and idempotent window aggregation
- `tests/test_kafka_lab.py`: End-to-end integration test against live Kafka comparing windowed totals to an independent DuckDB calculation

## Run Locally

```bash
cd labs/05-kafka-windowed-aggregation
docker compose up -d redpanda
docker compose run --rm worker pytest -q tests/test_kafka_lab.py
docker compose down -v
```
