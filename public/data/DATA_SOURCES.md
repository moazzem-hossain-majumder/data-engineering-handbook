# Public Dataset Sources

Every Parquet file in `public/data/` is derived from a real, publicly accessible dataset with a license permitting educational redistribution, trimmed under 10 MB per file, and reproducible via `python scripts/fetch_data.py`.

Last generated: `2026-11-28`

| File | Rows | Size | License | Trimming & Notes | Source URL |
| :--- | ---: | ---: | :--- | :--- | :--- |
| `nyc_taxi_zones.parquet` | 265 | 3.9 KiB | City of New York Terms of Use / NYC TLC Public Data | Full 265-zone lookup table converted from CSV to ZSTD Parquet with snake_case columns. | https://d37ci6vzurychx.cloudfront.net/misc/taxi_zone_lookup.csv |
| `nyc_yellow_taxi.parquet` | 39478 | 638.7 KiB | City of New York Terms of Use / NYC TLC Public Data | Filtered to January 2024 valid trips (trip_distance >= 0, total_amount >= 0) and deterministically sampled (hash mod 74, limit 40,000 rows). | https://d37ci6vzurychx.cloudfront.net/trip-data/yellow_tripdata_2024-01.parquet |
| `usgs_earthquakes.parquet` | 6328 | 185.5 KiB | U.S. Public Domain (U.S. Geological Survey) | All Q1 2024 global earthquakes with magnitude >= 2.5 converted to ZSTD Parquet. | https://earthquake.usgs.gov/fdsnws/event/1/query?format=csv&starttime=2024-01-01&endtime=2024-04-01&minmagnitude=2.5 |
| `open_meteo_weather.parquet` | 1464 | 14.0 KiB | CC BY 4.0 (Open-Meteo Historical Weather API) | Daily 2024 weather series for 4 cities (New York, London, Tokyo, San Francisco) normalized into flat Parquet rows. | https://archive-api.open-meteo.com/v1/archive?latitude=40.7128,51.5074,35.6762,37.7749&longitude=-74.006,-0.1278,139.6503,-122.4194&start_date=2024-01-01&end_date=2024-12-31&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,wind_speed_10m_max&timezone=UTC |
| `github_events.parquet` | 20000 | 660.5 KiB | CC BY 4.0 (GH Archive public GitHub timeline) | Every 7th event from 2024-01-15T15:00Z capped at 20,000 rows and flattened to ZSTD Parquet. | https://data.gharchive.org/2024-01-15-15.json.gz |
| `wikimedia_pageviews.parquet` | 25000 | 251.7 KiB | CC0 1.0 Public Domain (Wikimedia Foundation Pageview Dumps) | Top 25,000 English desktop/mobile Wikipedia pages (views >= 40) from 2024-01-15 15:00 UTC. | https://dumps.wikimedia.org/other/pageviews/2024/2024-01/pageviews-20240115-150000.gz |
| `world_bank_indicators.parquet` | 1953 | 38.7 KiB | CC BY 4.0 (World Bank Open Data) | Countries (excluding regional aggregates) across 2015-2023 combining GDP, population, and internet users %. | https://api.worldbank.org/v2/en/indicator/NY.GDP.MKTP.CD?downloadformat=csv |
| `telco_customer_churn.parquet` | 7043 | 123.3 KiB | Apache 2.0 (IBM/telco-customer-churn-on-icp4d) | Full 7,043-customer churn table normalized to snake_case with blank TotalCharges preserved as SQL NULL. | https://raw.githubusercontent.com/IBM/telco-customer-churn-on-icp4d/master/data/Telco-Customer-Churn.csv |
| `retail_customers.parquet` | 59 | 4.0 KiB | MIT (lerocha/chinook-database) | Normalized store customers table (59 rows) from Chinook. | https://raw.githubusercontent.com/lerocha/chinook-database/master/ChinookDatabase/DataSources/ChinookData.json |
| `retail_orders.parquet` | 412 | 7.4 KiB | MIT (lerocha/chinook-database) | Normalized store invoice header facts (412 rows) from Chinook. | https://raw.githubusercontent.com/lerocha/chinook-database/master/ChinookDatabase/DataSources/ChinookData.json |
| `retail_order_items.parquet` | 2240 | 14.9 KiB | MIT (lerocha/chinook-database) | Normalized invoice line-item facts (2,240 rows) from Chinook. | https://raw.githubusercontent.com/lerocha/chinook-database/master/ChinookDatabase/DataSources/ChinookData.json |
| `retail_tracks.parquet` | 3503 | 96.7 KiB | MIT (lerocha/chinook-database) | Track catalog with album, artist, genre, and media metadata (3,503 rows) from Chinook. | https://raw.githubusercontent.com/lerocha/chinook-database/master/ChinookDatabase/DataSources/ChinookData.json |
