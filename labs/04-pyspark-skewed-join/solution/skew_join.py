"""Reference solution for Lab 04: deterministic two-phase salted join fixing hot-key skew."""

from __future__ import annotations

from pyspark.sql import DataFrame, SparkSession
from pyspark.sql import functions as F


def naive_skewed_join(spark: SparkSession, trips_df: DataFrame, zones_df: DataFrame) -> tuple[DataFrame, int]:
    """Baseline un-salted shuffle join measuring maximum rows routed to a single shuffle partition."""
    _ = spark
    joined = trips_df.repartition(8, F.col("pu_location_id")).join(
        zones_df.repartition(8, F.col("location_id")),
        F.col("pu_location_id") == F.col("location_id"),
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
    """Distribute hot keys evenly across num_salts shuffle partitions and re-aggregate accurately."""
    _ = spark
    if num_salts < 2:
        raise ValueError("num_salts must be >= 2")

    salted_trips = trips_df.withColumn(
        "salt",
        (F.monotonically_increasing_id() % F.lit(num_salts)).cast("int"),
    )
    salted_zones = zones_df.withColumn(
        "salt",
        F.explode(F.sequence(F.lit(0), F.lit(num_salts - 1))),
    )

    joined = salted_trips.repartition(8, F.col("pu_location_id"), F.col("salt")).join(
        salted_zones.repartition(8, F.col("location_id"), F.col("salt")),
        (F.col("pu_location_id") == F.col("location_id")) & (salted_trips["salt"] == salted_zones["salt"]),
        "inner",
    )
    partition_counts = joined.groupBy(F.spark_partition_id().alias("pid")).count().collect()
    max_part = max((int(r["count"]) for r in partition_counts), default=0)

    partial = joined.groupBy("borough", salted_trips["salt"]).agg(
        F.count("*").alias("partial_count"),
        F.sum("total_amount").alias("partial_revenue"),
    )
    summary = (
        partial.groupBy("borough")
        .agg(
            F.sum("partial_count").alias("trip_count"),
            F.round(F.sum("partial_revenue"), 2).alias("gross_revenue"),
        )
        .orderBy(F.desc("gross_revenue"), F.asc("borough"))
    )
    return summary, max_part
