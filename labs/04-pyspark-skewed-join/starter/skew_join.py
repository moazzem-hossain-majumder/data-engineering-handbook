"""Starter skeleton for Lab 04: baseline naive PySpark join without skew mitigation."""

from __future__ import annotations

from pyspark.sql import DataFrame, SparkSession
from pyspark.sql import functions as F


def naive_skewed_join(spark: SparkSession, trips_df: DataFrame, zones_df: DataFrame) -> tuple[DataFrame, int]:
    """Run a raw sort-merge shuffle join and return (borough_agg_df, max_partition_rows)."""
    joined = trips_df.join(
        zones_df,
        trips_df["pu_location_id"] == zones_df["location_id"],
        "inner",
    )
    partition_counts = joined.groupBy(F.spark_partition_id().alias("pid")).count().collect()
    max_part = max((int(r["count"]) for r in partition_counts), default=0)

    summary = (
        joined.groupBy("borough")
        .agg(
            F.count("*").alias("trip_count"),
            F.round(F.sum("total_amount"), 2).alias("gross_revenue"),
        )
        .orderBy(F.desc("gross_revenue"), F.asc("borough"))
    )
    return summary, max_part


def salted_skewed_join(
    spark: SparkSession,
    trips_df: DataFrame,
    zones_df: DataFrame,
    num_salts: int = 8,
) -> tuple[DataFrame, int]:
    """TODO: Salt pu_location_id across 0..num_salts-1, replicate zones_df, join, and reduce cleanly."""
    raise NotImplementedError("Implement two-phase key salting for skewed join.")
