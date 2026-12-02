"""Tests for Lab 02 Airflow DAG, XCom URI handoffs, idempotent partition overwrites, and DQ checks."""

from __future__ import annotations

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import pytest

from solution.dags.taxi_pipeline_dag import (
    DEFAULT_ARGS,
    extract_taxi_slice,
    transform_taxi_slice,
    validate_records_dq,
)
from starter.dags.taxi_pipeline_dag import validate_records_dq as starter_dq


def test_starter_dq_not_implemented():
    with pytest.raises(NotImplementedError):
        starter_dq([{"trip_id": "1", "total_amount": 10.0}])


def test_solution_retry_config_and_idempotent_uri_pipeline(tmp_path: Path):
    assert DEFAULT_ARGS["retries"] >= 2
    assert DEFAULT_ARGS["retry_exponential_backoff"] is True

    h1 = extract_taxi_slice("2024-01-15", base_dir=tmp_path)
    s1 = transform_taxi_slice(h1, base_dir=tmp_path)
    dq1 = validate_records_dq(json.loads(Path(str(s1["uri"])).read_text(encoding="utf-8")))

    # Replay same date interval -> identical output and counts
    h2 = extract_taxi_slice("2024-01-15", base_dir=tmp_path)
    s2 = transform_taxi_slice(h2, base_dir=tmp_path)
    dq2 = validate_records_dq(json.loads(Path(str(s2["uri"])).read_text(encoding="utf-8")))
    assert dq1 == dq2
    assert dq1["checked_rows"] > 0


def test_dq_gate_rejects_empty_duplicates_and_negative_fares():
    with pytest.raises(ValueError):
        validate_records_dq([])
    with pytest.raises(ValueError):
        validate_records_dq([{"trip_id": "a", "total_amount": 5.0}, {"trip_id": "a", "total_amount": 6.0}])
    with pytest.raises(ValueError):
        validate_records_dq([{"trip_id": "a", "total_amount": -1.0}])


def test_airflow_dagbag_when_installed():
    airflow = pytest.importorskip("airflow")
    _ = airflow
    from airflow.models import DagBag

    dag_bag = DagBag(dag_folder="/opt/airflow/lab/solution/dags", include_examples=False)
    assert dag_bag.import_errors == {}
    dag = dag_bag.dags.get("pipeline_daily_ingestion_dq")
    assert dag is not None
    assert dag.catchup is False
    assert dag.max_active_runs == 1
    assert set(dag.task_ids) == {"extract", "transform", "dq_gate"}
