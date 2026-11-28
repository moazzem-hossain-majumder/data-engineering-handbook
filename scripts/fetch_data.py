"""Reproducible fetcher for real, permissively licensed datasets in public/data/.

Every committed Parquet file stays well under 10 MB so browser DuckDB WASM
and Pyodide load quickly over GitHub Pages.
"""

from __future__ import annotations

import csv
import datetime as dt
import gzip
import io
import json
import zipfile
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


def build_github_events() -> dict[str, str]:
    url = "https://data.gharchive.org/2024-01-15-15.json.gz"
    raw_path = CACHE_DIR / "gharchive_2024-01-15-15.json.gz"
    if not raw_path.exists():
        raw_path.write_bytes(download_bytes(url, timeout=180))

    rows: list[dict[str, object]] = []
    # Keep a deterministic 20,000-event sample (every 7th valid event up to 20k)
    with gzip.open(raw_path, "rt", encoding="utf-8", errors="replace") as fh:
        idx = 0
        for line in fh:
            if not line.strip():
                continue
            idx += 1
            if idx % 7 != 0:
                continue
            ev = json.loads(line)
            actor = ev.get("actor") or {}
            repo = ev.get("repo") or {}
            org = ev.get("org") or {}
            payload = ev.get("payload") or {}
            created_raw = str(ev.get("created_at") or "").replace("Z", "+00:00")
            created_ts = dt.datetime.fromisoformat(created_raw).replace(tzinfo=None)
            rows.append(
                {
                    "event_id": str(ev.get("id")),
                    "event_type": str(ev.get("type")),
                    "created_at": created_ts,
                    "actor_id": int(actor.get("id") or 0),
                    "actor_login": str(actor.get("login") or ""),
                    "repo_id": int(repo.get("id") or 0),
                    "repo_name": str(repo.get("name") or ""),
                    "org_login": str(org.get("login")) if org.get("login") else None,
                    "is_public": bool(ev.get("public", True)),
                    "payload_action": (
                        str(payload.get("action")) if payload.get("action") is not None else None
                    ),
                    "commit_count": (
                        int(payload.get("size"))
                        if isinstance(payload.get("size"), int)
                        else None
                    ),
                    "ref_type": (
                        str(payload.get("ref_type"))
                        if payload.get("ref_type") is not None
                        else None
                    ),
                }
            )
            if len(rows) >= 20000:
                break

    out_path = DATA_DIR / "github_events.parquet"
    table = pa.Table.from_pylist(rows)
    pq.write_table(table, out_path, compression="zstd")

    return {
        "file": out_path.name,
        "url": url,
        "license": "CC BY 4.0 (GH Archive public GitHub timeline)",
        "rows": str(len(rows)),
        "size": verify_size(out_path),
        "trimming": "Every 7th event from 2024-01-15T15:00Z capped at 20,000 rows and flattened to ZSTD Parquet.",
    }


def build_wikimedia_pageviews() -> dict[str, str]:
    url = "https://dumps.wikimedia.org/other/pageviews/2024/2024-01/pageviews-20240115-150000.gz"
    raw_path = CACHE_DIR / "wikimedia_pageviews_20240115_15.gz"
    if not raw_path.exists():
        raw_path.write_bytes(download_bytes(url, timeout=180))

    hour_ts = dt.datetime(2024, 1, 15, 15, 0, 0)
    records: list[dict[str, object]] = []
    with gzip.open(raw_path, "rt", encoding="utf-8", errors="replace") as fh:
        for line in fh:
            parts = line.rstrip("\n").split(" ")
            if len(parts) < 4:
                continue
            project, page_title, views_s, bytes_s = parts[0], parts[1], parts[2], parts[3]
            if project not in ("en", "en.m"):
                continue
            try:
                views = int(views_s)
                resp_bytes = int(bytes_s)
            except ValueError:
                continue
            if views < 40:
                continue
            records.append(
                {
                    "hour_utc": hour_ts,
                    "project": project,
                    "page_title": page_title[:200],
                    "views": views,
                    "response_bytes": resp_bytes,
                }
            )

    records.sort(key=lambda r: (-int(r["views"]), str(r["project"]), str(r["page_title"])))
    records = records[:25000]

    out_path = DATA_DIR / "wikimedia_pageviews.parquet"
    table = pa.Table.from_pylist(records)
    pq.write_table(table, out_path, compression="zstd")

    return {
        "file": out_path.name,
        "url": url,
        "license": "CC0 1.0 Public Domain (Wikimedia Foundation Pageview Dumps)",
        "rows": str(len(records)),
        "size": verify_size(out_path),
        "trimming": "Top 25,000 English desktop/mobile Wikipedia pages (views >= 40) from 2024-01-15 15:00 UTC.",
    }


def _fetch_wb_indicator_csv(indicator: str, cache_name: str) -> tuple[dict[str, dict[str, str]], dict[str, dict[int, float]]]:
    url = f"https://api.worldbank.org/v2/en/indicator/{indicator}?downloadformat=csv"
    raw_path = CACHE_DIR / cache_name
    if not raw_path.exists():
        raw_path.write_bytes(download_bytes(url, timeout=90))

    meta: dict[str, dict[str, str]] = {}
    values: dict[str, dict[int, float]] = {}
    with zipfile.ZipFile(raw_path, "r") as zf:
        for name in zf.namelist():
            text = zf.read(name).decode("utf-8-sig", errors="replace")
            if name.startswith("Metadata_Country_"):
                reader = csv.DictReader(io.StringIO(text))
                for row in reader:
                    code = (row.get("Country Code") or "").strip()
                    region = (row.get("Region") or "").strip()
                    income = (row.get("IncomeGroup") or "").strip()
                    if code and region:
                        meta[code] = {"region": region, "income_group": income or "Unclassified"}
            elif name.startswith("API_"):
                lines = text.splitlines()
                # World Bank CSVs have 4 preamble lines before the header row
                header_idx = next(i for i, ln in enumerate(lines) if ln.startswith('"Country Name"'))
                reader = csv.DictReader(lines[header_idx:])
                for row in reader:
                    code = (row.get("Country Code") or "").strip()
                    cname = (row.get("Country Name") or "").strip()
                    if not code:
                        continue
                    values.setdefault(code, {})
                    values[code]["_name"] = cname  # type: ignore[assignment]
                    for y in range(2015, 2024):
                        raw_v = (row.get(str(y)) or "").strip()
                        if raw_v:
                            values[code][y] = float(raw_v)
    return meta, values


def build_world_bank_indicators() -> dict[str, str]:
    gdp_meta, gdp_vals = _fetch_wb_indicator_csv("NY.GDP.MKTP.CD", "wb_gdp.zip")
    _, pop_vals = _fetch_wb_indicator_csv("SP.POP.TOTL", "wb_pop.zip")
    _, net_vals = _fetch_wb_indicator_csv("IT.NET.USER.ZS", "wb_net.zip")

    records: list[dict[str, object]] = []
    for code in sorted(gdp_meta.keys()):
        country_meta = gdp_meta[code]
        cname = str(gdp_vals.get(code, {}).get("_name") or code)
        for year in range(2015, 2024):
            gdp = gdp_vals.get(code, {}).get(year)
            pop = pop_vals.get(code, {}).get(year)
            net = net_vals.get(code, {}).get(year)
            records.append(
                {
                    "country_code": code,
                    "country_name": cname,
                    "region": country_meta["region"],
                    "income_group": country_meta["income_group"],
                    "year": year,
                    "gdp_usd": round(float(gdp), 2) if gdp is not None else None,
                    "population": int(round(float(pop))) if pop is not None else None,
                    "internet_users_pct": round(float(net), 2) if net is not None else None,
                }
            )

    out_path = DATA_DIR / "world_bank_indicators.parquet"
    table = pa.Table.from_pylist(records)
    pq.write_table(table, out_path, compression="zstd")

    return {
        "file": out_path.name,
        "url": "https://api.worldbank.org/v2/en/indicator/NY.GDP.MKTP.CD?downloadformat=csv",
        "license": "CC BY 4.0 (World Bank Open Data)",
        "rows": str(len(records)),
        "size": verify_size(out_path),
        "trimming": "Countries (excluding regional aggregates) across 2015-2023 combining GDP, population, and internet users %.",
    }


def build_telco_churn() -> dict[str, str]:
    url = "https://raw.githubusercontent.com/IBM/telco-customer-churn-on-icp4d/master/data/Telco-Customer-Churn.csv"
    raw_path = CACHE_DIR / "ibm_telco_churn.csv"
    if not raw_path.exists():
        raw_path.write_bytes(download_bytes(url))

    records: list[dict[str, object]] = []
    with raw_path.open("r", encoding="utf-8-sig", newline="") as fh:
        for row in csv.DictReader(fh):
            tot_raw = (row.get("TotalCharges") or "").strip()
            records.append(
                {
                    "customer_id": row["customerID"],
                    "gender": row["gender"],
                    "senior_citizen": row["SeniorCitizen"] == "1",
                    "partner": row["Partner"] == "Yes",
                    "dependents": row["Dependents"] == "Yes",
                    "tenure_months": int(row["tenure"]),
                    "phone_service": row["PhoneService"] == "Yes",
                    "internet_service": row["InternetService"],
                    "contract_type": row["Contract"],
                    "paperless_billing": row["PaperlessBilling"] == "Yes",
                    "payment_method": row["PaymentMethod"],
                    "monthly_charges": round(float(row["MonthlyCharges"]), 2),
                    "total_charges": round(float(tot_raw), 2) if tot_raw else None,
                    "churned": row["Churn"] == "Yes",
                }
            )

    out_path = DATA_DIR / "telco_customer_churn.parquet"
    table = pa.Table.from_pylist(records)
    pq.write_table(table, out_path, compression="zstd")

    return {
        "file": out_path.name,
        "url": url,
        "license": "Apache 2.0 (IBM/telco-customer-churn-on-icp4d)",
        "rows": str(len(records)),
        "size": verify_size(out_path),
        "trimming": "Full 7,043-customer churn table normalized to snake_case with blank TotalCharges preserved as SQL NULL.",
    }


def build_retail_chinook() -> list[dict[str, str]]:
    url = "https://raw.githubusercontent.com/lerocha/chinook-database/master/ChinookDatabase/DataSources/ChinookData.json"
    raw_path = CACHE_DIR / "chinook_data.json"
    if not raw_path.exists():
        raw_path.write_bytes(download_bytes(url, timeout=60))

    cj = json.loads(raw_path.read_text(encoding="utf-8-sig"))
    artists = {int(a["ArtistId"]): str(a["Name"]) for a in cj["Artist"]}
    albums = {int(a["AlbumId"]): a for a in cj["Album"]}
    genres = {int(g["GenreId"]): str(g["Name"]) for g in cj["Genre"]}
    media_types = {int(m["MediaTypeId"]): str(m["Name"]) for m in cj["MediaType"]}

    customers = [
        {
            "customer_id": int(c["CustomerId"]),
            "first_name": str(c["FirstName"]),
            "last_name": str(c["LastName"]),
            "city": str(c["City"]),
            "state": str(c["State"]) if c.get("State") else None,
            "country": str(c["Country"]),
            "support_rep_id": int(c["SupportRepId"]) if c.get("SupportRepId") is not None else None,
        }
        for c in cj["Customer"]
    ]
    orders = [
        {
            "invoice_id": int(inv["InvoiceId"]),
            "customer_id": int(inv["CustomerId"]),
            "invoice_at": dt.datetime.fromisoformat(str(inv["InvoiceDate"]).replace("Z", "")),
            "billing_city": str(inv["BillingCity"]),
            "billing_country": str(inv["BillingCountry"]),
            "total": round(float(inv["Total"]), 2),
        }
        for inv in cj["Invoice"]
    ]
    order_items = [
        {
            "invoice_line_id": int(il["InvoiceLineId"]),
            "invoice_id": int(il["InvoiceId"]),
            "track_id": int(il["TrackId"]),
            "unit_price": round(float(il["UnitPrice"]), 2),
            "quantity": int(il["Quantity"]),
        }
        for il in cj["InvoiceLine"]
    ]
    tracks = []
    for t in cj["Track"]:
        alb = albums.get(int(t["AlbumId"]), {})
        art_name = artists.get(int(alb.get("ArtistId", 0)), "Unknown")
        tracks.append(
            {
                "track_id": int(t["TrackId"]),
                "track_name": str(t["Name"]),
                "album_id": int(t["AlbumId"]),
                "album_title": str(alb.get("Title", "")),
                "artist_id": int(alb.get("ArtistId", 0)),
                "artist_name": art_name,
                "genre_name": genres.get(int(t.get("GenreId") or 0), "Unknown"),
                "media_type": media_types.get(int(t.get("MediaTypeId") or 0), "Unknown"),
                "milliseconds": int(t["Milliseconds"]),
                "bytes": int(t["Bytes"]) if t.get("Bytes") is not None else None,
                "unit_price": round(float(t["UnitPrice"]), 2),
            }
        )

    outputs = [
        ("retail_customers.parquet", customers, "Normalized store customers table (59 rows) from Chinook."),
        ("retail_orders.parquet", orders, "Normalized store invoice header facts (412 rows) from Chinook."),
        ("retail_order_items.parquet", order_items, "Normalized invoice line-item facts (2,240 rows) from Chinook."),
        ("retail_tracks.parquet", tracks, "Track catalog with album, artist, genre, and media metadata (3,503 rows) from Chinook."),
    ]
    manifest_entries: list[dict[str, str]] = []
    for fname, recs, trim_note in outputs:
        out_path = DATA_DIR / fname
        pq.write_table(pa.Table.from_pylist(recs), out_path, compression="zstd")
        manifest_entries.append(
            {
                "file": fname,
                "url": url,
                "license": "MIT (lerocha/chinook-database)",
                "rows": str(len(recs)),
                "size": verify_size(out_path),
                "trimming": trim_note,
            }
        )
    return manifest_entries


def main() -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    CACHE_DIR.mkdir(parents=True, exist_ok=True)

    manifest: list[dict[str, str]] = []
    manifest.extend(build_nyc_taxi_datasets())
    manifest.append(build_usgs_earthquakes())
    manifest.append(build_open_meteo_weather())
    manifest.append(build_github_events())
    manifest.append(build_wikimedia_pageviews())
    manifest.append(build_world_bank_indicators())
    manifest.append(build_telco_churn())
    manifest.extend(build_retail_chinook())
    write_sources_doc(manifest)

    for entry in manifest:
        print(f"Built {entry['file']}: {entry['rows']} rows ({entry['size']})")


if __name__ == "__main__":
    main()
