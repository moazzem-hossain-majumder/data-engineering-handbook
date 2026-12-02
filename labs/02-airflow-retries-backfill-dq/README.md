# Lab 02: Airflow DAG with Retries, Backfill, and Data Quality Checks

Practice TaskFlow orchestration, exponential retry backoff, interval-scoped backfills, URI-only XCom handoffs, and fail-fast data quality gates inside an official Apache Airflow 2.9 container.

## Prerequisites

- Docker and Docker Compose v2

## Project Layout

- `docker-compose.yml`: Runs `apache/airflow:2.9.3-python3.11` with local SQLite metadata for fast local DAG execution and `pytest`
- `starter/dags/taxi_pipeline_dag.py`: Skeleton with `TODO` markers (missing retry policy, XCom URI pattern, and DQ checks)
- `solution/dags/taxi_pipeline_dag.py`: Production-ready TaskFlow DAG with exponential backoff, interval partitioning, atomic writes, and fail-fast DQ assertions
- `tests/test_dag.py`: Unit tests + `DagBag` structure and task-execution validation

## Run Locally

```bash
cd labs/02-airflow-retries-backfill-dq
docker compose run --rm airflow bash -lc "airflow db migrate && pytest -q /opt/airflow/lab/tests/test_dag.py && airflow dags test pipeline_daily_ingestion_dq 2024-01-15"
docker compose down -v
```
