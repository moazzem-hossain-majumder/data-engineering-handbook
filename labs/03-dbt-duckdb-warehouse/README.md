# Lab 03: dbt Warehouse Project Running on DuckDB

Run a complete staging -> mart dbt project locally on DuckDB (`dbt-duckdb`) backed by our real Chinook retail Parquet tables.

## Prerequisites

- Docker and Docker Compose v2

## Project Layout

- `starter/`: Minimal dbt layout with incomplete `fct_orders.sql` (missing `is_incremental()` guard) and missing relationships tests
- `solution/`: Full `dbt_project.yml`, `profiles.yml`, `models/staging/`, `models/marts/`, `snapshots/`, and `tests/`
- `tests/test_dbt_lab.py`: Runs `dbt build` inside `solution/` and asserts idempotent incremental row counts and DuckDB mart schemas

## Run Locally

```bash
cd labs/03-dbt-duckdb-warehouse
docker compose run --rm dbt bash -lc "cd solution && dbt build --profiles-dir ."
docker compose run --rm dbt pytest -q tests/test_dbt_lab.py
docker compose down -v
```
