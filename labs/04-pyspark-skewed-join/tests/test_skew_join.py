"""Pytest suite for Lab 04: verifies skew mitigation and exact total equivalence."""

from __future__ import annotations

import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import pytest
from pyspark.sql import SparkSession
from pyspark.sql import functions as F

from solution.skew_join import naive_skewed_join, salted_skewed_join
from starter.skew_join import salted_skewed_join as starter_salted


@pytest.fixture(scope="module")
def spark():
    session = (
        SparkSession.builder.master("local[4]")
        .appName("lab04-skewed-join")
        .config("spark.sql.shuffle.partitions", "8")
        .config("spark.sql.autoBroadcastJoinThreshold", "-1")
        .config("spark.sql.adaptive.enabled", "false")
        .getOrCreate()
    )
    yield session
    session.stop()


def test_starter_salted_not_implemented(spark: SparkSession):
    data_dir = Path(os.environ.get("DATA_DIR", "/data"))
    trips = spark.read.parquet(str(data_dir / "nyc_yellow_taxi.parquet")).limit(50)
    zones = spark.read.parquet(str(data_dir / "nyc_taxi_zones.parquet"))
    with pytest.raises(NotImplementedError):
        starter_salted(spark, trips, zones)


def test_salted_join_reduces_max_partition_skew_and_matches_totals(spark: SparkSession):
    data_dir = Path(os.environ.get("DATA_DIR", "/data"))
    base_trips = spark.read.parquet(str(data_dir / "nyc_yellow_taxi.parquet")).select(
        "pu_location_id", "total_amount"
    )
    zones = spark.read.parquet(str(data_dir / "nyc_taxi_zones.parquet")).select(
        "location_id", "borough"
    )

    # Amplify hot JFK Airport pickup key (location 132) 15x to model severe skew
    hot = base_trips.filter(F.col("pu_location_id") == 132).crossJoin(
        spark.range(15).select(F.col("id").alias("dup_id"))
    ).drop("dup_id")
    skewed_trips = base_trips.unionByName(hot)

    naive_df, naive_max_part = naive_skewed_join(spark, skewed_trips, zones)
    salted_df, salted_max_part = salted_skewed_join(spark, skewed_trips, zones, num_salts=8)

    naive_rows = [(r["borough"], int(r["trip_count"]), float(r["gross_revenue"])) for r in naive_df.collect()]
    salted_rows = [(r["borough"], int(r["trip_count"]), float(r["gross_revenue"])) for r in salted_df.collect()]

    assert salted_rows == naive_rows
    assert salted_max_part < naive_max_part
