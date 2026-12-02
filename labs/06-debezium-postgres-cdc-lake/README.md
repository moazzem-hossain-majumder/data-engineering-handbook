# Lab 06: Debezium Postgres CDC into a Delta Lake Folder

Capture real PostgreSQL 16 write-ahead log (`wal_level=logical`) `INSERT`, `UPDATE`, and `DELETE` events with Debezium Connect, stream envelopes through Redpanda, and apply deterministic LSN-ordered `MERGE` upserts and deletes into a local Delta Lake table folder (`_delta_log/` + Parquet).

## Prerequisites

- Docker and Docker Compose v2
- `public/data/retail_customers.parquet` present in the repository root

## Project Layout

- `docker-compose.yml`: PostgreSQL 16 (`wal_level=logical`), Redpanda broker, Debezium Connect 2.7, and Python 3.11 `cdc_sink` worker
- `Dockerfile` & `requirements.txt`: Python 3.11 with `psycopg`, `confluent-kafka`, `deltalake`, `pyarrow`, and `pytest`
- `starter/cdc_lake.py`: Naive append-only CDC consumer that ignores updates (`u`), deletes (`d`), and Kafka null tombstones
- `solution/cdc_lake.py`: Deduplicated LSN-ordered envelope parser + idempotent Delta Lake `MERGE` sink preserving current Postgres table state cleanly
- `tests/test_cdc_lake.py`: Live end-to-end integration test registering the Debezium Postgres connector, mutating Postgres rows, and verifying Delta Lake folder parity

## Run Locally

```bash
cd labs/06-debezium-postgres-cdc-lake
docker compose up -d postgres redpanda connect
docker compose run --rm cdc_sink pytest -q tests/test_cdc_lake.py
docker compose down -v
```
