# Lab 04: PySpark Batch Job with a Skewed Join Fix

Diagnose and fix Spark shuffle skew using deterministic two-phase key salting (`0..num_salts-1`) over NYC Yellow Taxi + Taxi Zone Parquet datasets inside a Dockerized PySpark 3.5 runner.

## Prerequisites

- Docker and Docker Compose v2

## Project Layout

- `starter/skew_join.py`: Baseline naive shuffle join (`autoBroadcastJoinThreshold=-1`, `adaptive.enabled=false`) exhibiting hot-key partition skew
- `solution/skew_join.py`: Deterministic key-salted join with replicated dimension keys and second-stage aggregation
- `tests/test_skew_join.py`: Verifies hot-partition skew reduction AND exact cell-for-cell equivalence with baseline totals

## Run Locally

```bash
cd labs/04-pyspark-skewed-join
docker compose run --rm spark pytest -q tests/test_skew_join.py
docker compose down -v
```
