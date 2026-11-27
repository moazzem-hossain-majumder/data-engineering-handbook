"""Reproducible fetcher for real, permissively licensed datasets in public/data/.

Every committed Parquet file stays well under 10 MB so browser DuckDB WASM
and Pyodide load quickly over GitHub Pages.
"""

from __future__ import annotations

import datetime as dt
import io
from pathlib import Path

import duckdb
import pyarrow as pa
import pyarrow.parquet as pq
import requests

DATA_DIR = Path(__file__).resolve().parent.parent / "public" / "data"
CACHE_DIR = Path(__file__).resolve().parent.parent / ".raw_data_cache"

USER_AGENT = "DataEngineeringHandbook-DatasetBuilder/1.0"
MAX_BYTES = 10 * 1024 * 1024


def download_bytes(url: str, timeout: int = 120) -> bytes:
    resp = requests.get(url, headers={"User-Agent": USER_AGENT}, timeout=timeout)
    resp.raise_for_status()
    return resp.content


def verify_size(path: Path) -> str:
    size = path.stat().st_size
    if size > MAX_BYTES:
        raise RuntimeError(f"{path.name} is {size} bytes (> {MAX_BYTES} limit)")
    return f"{size / 1024:.1f} KiB" if size < 1024 * 1024 else f"{size / (1024 * 1024):.2f} MiB"


def build_nyc_taxi_datasets() -> list[dict[str, str]]:
    zones_url = "https://d37ci6vzurychx.cloudfront.net/misc/taxi_zone_lookup.csv"
    trips_url = "https://d37ci6vzurychx.cloudfront.net/trip-data/yellow_tripdata_2024-01.parquet"

    zones_raw = CACHE_DIR / "taxi_zone_lookup.csv"
    trips_raw = CACHE_DIR / "yellow_tripdata_2024-01.parquet"

    if not zones_raw.exists():
        zones_raw.write_bytes(download_bytes(zones_url))
    if not trips_raw.exists():
        trips_raw.write_bytes(download_bytes(trips_url, timeout=180))

    zones_out = DATA_DIR / "nyc_taxi_zones.parquet"
    trips_out = DATA_DIR / "nyc_yellow_taxi.parquet"

    con = duckdb.connect()
    con.execute(
        f"""
        COPY (
            SELECT
                CAST(LocationID AS INTEGER) AS location_id,
                Borough AS borough,
                Zone AS zone,
                service_zone
            FROM read_csv_auto('{zones_raw.as_posix()}', header=true)
            ORDER BY location_id
        ) TO '{zones_out.as_posix()}' (FORMAT PARQUET, COMPRESSION ZSTD)
        """
    )

    # Deterministic ~40k row sample spread across all days of January 2024
    con.execute(
        f"""
        COPY (
            SELECT
                CAST(VendorID AS INTEGER) AS vendor_id,
                tpep_pickup_datetime AS pickup_at,
                tpep_dropoff_datetime AS dropoff_at,
                CAST(passenger_count AS INTEGER) AS passenger_count,
                ROUND(CAST(trip_distance AS DOUBLE), 2) AS trip_distance,
                CAST(RatecodeID AS INTEGER) AS ratecode_id,
                CAST(PULocationID AS INTEGER) AS pu_location_id,
                CAST(DOLocationID AS INTEGER) AS do_location_id,
                CAST(payment_type AS INTEGER) AS payment_type,
                ROUND(CAST(fare_amount AS DOUBLE), 2) AS fare_amount,
                ROUND(CAST(tip_amount AS DOUBLE), 2) AS tip_amount,
                ROUND(CAST(tolls_amount AS DOUBLE), 2) AS tolls_amount,
                ROUND(CAST(total_amount AS DOUBLE), 2) AS total_amount
            FROM read_parquet('{trips_raw.as_posix()}')
            WHERE tpep_pickup_datetime >= TIMESTAMP '2024-01-01 00:00:00'
              AND tpep_pickup_datetime < TIMESTAMP '2024-02-01 00:00:00'
              AND trip_distance >= 0
              AND total_amount >= 0
              AND hash(tpep_pickup_datetime, PULocationID, DOLocationID, total_amount) % 74 = 0
            ORDER BY tpep_pickup_datetime, PULocationID, DOLocationID
            LIMIT 40000
        ) TO '{trips_out.as_posix()}' (FORMAT PARQUET, COMPRESSION ZSTD)
        """
    )

    zone_rows = con.execute(f"SELECT COUNT(*) FROM read_parquet('{zones_out.as_posix()}')").fetchone()[0]
    trip_rows = con.execute(f"SELECT COUNT(*) FROM read_parquet('{trips_out.as_posix()}')").fetchone()[0]
    con.close()

    return [
        {
            "file": zones_out.name,
            "url": zones_url,
            "license": "City of New York Terms of Use / NYC TLC Public Data",
            "rows": str(zone_rows),
            "size": verify_size(zones_out),
            "trimming": "Full 265-zone lookup table converted from CSV to ZSTD Parquet with snake_case columns.",
        },
        {
            "file": trips_out.name,
            "url": trips_url,
            "license": "City of New York Terms of Use / NYC TLC Public Data",
            "rows": str(trip_rows),
            "size": verify_size(trips_out),
            "trimming": "Filtered to January 2024 valid trips (trip_distance >= 0, total_amount >= 0) and deterministically sampled (hash mod 74, limit 40,000 rows).",
        },
    ]


def build_usgs_earthquakes() -> dict[str, str]:
    url = (
        "https://earthquake.usgs.gov/fdsnws/event/1/query"
        "?format=csv&starttime=2024-01-01&endtime=2024-04-01&minmagnitude=2.5"
    )
    raw_path = CACHE_DIR / "usgs_earthquakes_2024q1.csv"
    if not raw_path.exists():
        raw_path.write_bytes(download_bytes(url))

    out_path = DATA_DIR / "usgs_earthquakes.parquet"
    con = duckdb.connect()
    con.execute(
        f"""
        COPY (
            SELECT
                id,
                CAST(time AS TIMESTAMP) AS occurred_at,
                ROUND(CAST(latitude AS DOUBLE), 4) AS latitude,
                ROUND(CAST(longitude AS DOUBLE), 4) AS longitude,
                ROUND(CAST(depth AS DOUBLE), 2) AS depth_km,
                ROUND(CAST(mag AS DOUBLE), 2) AS magnitude,
                magType AS mag_type,
                place,
                type AS event_type,
                status
            FROM read_csv_auto('{raw_path.as_posix()}', header=true)
            ORDER BY occurred_at, id
        ) TO '{out_path.as_posix()}' (FORMAT PARQUET, COMPRESSION ZSTD)
        """
    )
    rows = con.execute(f"SELECT COUNT(*) FROM read_parquet('{out_path.as_posix()}')").fetchone()[0]
    con.close()

    return {
        "file": out_path.name,
        "url": url,
        "license": "U.S. Public Domain (U.S. Geological Survey)",
        "rows": str(rows),
        "size": verify_size(out_path),
        "trimming": "All Q1 2024 global earthquakes with magnitude >= 2.5 converted to ZSTD Parquet.",
    }


def build_open_meteo_weather() -> dict[str, str]:
    cities = [
        ("New York", 40.7128, -74.0060),
        ("London", 51.5074, -0.1278),
        ("Tokyo", 35.6762, 139.6503),
        ("San Francisco", 37.7749, -122.4194),
    ]
    lat_str = ",".join(str(c[1]) for c in cities)
    lon_str = ",".join(str(c[2]) for c in cities)
    url = (
        f"https://archive-api.open-meteo.com/v1/archive"
        f"?latitude={lat_str}&longitude={lon_str}"
        f"&start_date=2024-01-01&end_date=2024-12-31"
        f"&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,wind_speed_10m_max"
        f"&timezone=UTC"
    )
    raw_path = CACHE_DIR / "open_meteo_2024.json"
    if not raw_path.exists():
        raw_path.write_bytes(download_bytes(url))

    import json

    payload = json.loads(raw_path.read_text(encoding="utf-8"))
    if isinstance(payload, dict):
        payload = [payload]

    records: list[dict[str, object]] = []
    for idx, city_block in enumerate(payload):
        city_name, lat, lon = cities[idx]
        daily = city_block["daily"]
        dates = daily["time"]
        tmax = daily["temperature_2m_max"]
        tmin = daily["temperature_2m_min"]
        precip = daily["precipitation_sum"]
        wind = daily["wind_speed_10m_max"]
        for i, d_str in enumerate(dates):
            records.append(
                {
                    "city": city_name,
                    "latitude": lat,
                    "longitude": lon,
                    "obs_date": dt.date.fromisoformat(d_str),
                    "temp_max_c": tmax[i],
                    "temp_min_c": tmin[i],
                    "precip_mm": precip[i],
                    "wind_max_kmh": wind[i],
                }
            )

    table = pa.Table.from_pylist(records)
    out_path = DATA_DIR / "open_meteo_weather.parquet"
    pq.write_table(table, out_path, compression="zstd")

    return {
        "file": out_path.name,
        "url": url,
        "license": "CC BY 4.0 (Open-Meteo Historical Weather API)",
        "rows": str(len(records)),
        "size": verify_size(out_path),
        "trimming": "Daily 2024 weather series for 4 cities (New York, London, Tokyo, San Francisco) normalized into flat Parquet rows.",
    }


def write_sources_doc(entries: list[dict[str, str]]) -> None:
    pulled = dt.date.today().isoformat()
    lines = [
        "# Public Dataset Sources",
        "",
        "Every Parquet file in `public/data/` is derived from a real, publicly accessible dataset with a license permitting educational redistribution, trimmed under 10 MB per file, and reproducible via `python scripts/fetch_data.py`.",
        "",
        f"Last generated: `{pulled}`",
        "",
        "| File | Rows | Size | License | Trimming & Notes | Source URL |",
        "| :--- | ---: | ---: | :--- | :--- | :--- |",
    ]
    for item in entries:
        lines.append(
            f"| `{item['file']}` | {item['rows']} | {item['size']} | {item['license']} | {item['trimming']} | {item['url']} |"
        )
    lines.append("")
    (DATA_DIR / "DATA_SOURCES.md").write_text("\n".join(lines), encoding="utf-8")


def main() -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    CACHE_DIR.mkdir(parents=True, exist_ok=True)

    manifest: list[dict[str, str]] = []
    manifest.extend(build_nyc_taxi_datasets())
    manifest.append(build_usgs_earthquakes())
    manifest.append(build_open_meteo_weather())
    write_sources_doc(manifest)

    for entry in manifest:
        print(f"Built {entry['file']}: {entry['rows']} rows ({entry['size']})")


if __name__ == "__main__":
    main()
