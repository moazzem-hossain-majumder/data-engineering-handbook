# Lab 01: Postgres Ingestion Pipeline with Python

Build an idempotent incremental Python pipeline that reads real NYC Yellow Taxi Parquet batches and loads them into PostgreSQL 16 with `ON CONFLICT DO UPDATE` upserts, transactional watermark state, and post-load reconciliation checks.

## Prerequisites

- Docker and Docker Compose v2
- `public/data/nyc_yellow_taxi.parquet` present in the repository root

## Project Layout

- `docker-compose.yml`: PostgreSQL 16 service (`postgres:16-alpine`) + Python 3.11 runner service (`ingestor`)
- `starter/ingest.py`: Skeleton with `TODO` items implementing naive append-only loading (fails idempotency checks)
- `solution/ingest.py`: Complete incremental loader with deterministic keys, batched `executemany` upserts, atomic watermark updates, and reconciliation checks
- `tests/test_ingestion.py`: End-to-end integration tests running against the live `postgres` container

## Run Locally

```bash
cd labs/01-postgres-python-ingestion
docker compose up -d postgres
docker compose run --rm ingestor python solution/ingest.py --end-at 2024-01-03T00:00:00
docker compose run --rm ingestor python solution/ingest.py --end-at 2024-01-03T00:00:00
docker compose run --rm ingestor pytest -q tests/test_ingestion.py
docker compose down -v
```

Running `--end-at 2024-01-03T00:00:00` twice demonstrates zero duplicate rows and an identical row count after replay.
