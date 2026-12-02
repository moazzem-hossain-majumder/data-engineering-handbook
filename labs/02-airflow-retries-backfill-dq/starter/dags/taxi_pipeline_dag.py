"""Starter skeleton for Lab 02: Airflow TaskFlow DAG."""

from __future__ import annotations

from datetime import datetime, timedelta


def validate_records_dq(records: list[dict[str, object]]) -> dict[str, int]:
    """TODO: Validate non-empty records, non-null IDs/fares, and unique trip keys."""
    raise NotImplementedError("Implement fail-fast data quality checks.")


DEFAULT_ARGS = {
    "owner": "data-eng",
    # TODO: Set retries >= 2, retry_delay, and retry_exponential_backoff=True
    "retries": 0,
    "retry_delay": timedelta(seconds=10),
}
