# Public Dataset Sources

Every Parquet file in `public/data/` is derived from a real, publicly accessible dataset with a license permitting educational redistribution, trimmed under 10 MB per file, and reproducible via `python scripts/fetch_data.py`.

Last generated: `2026-11-28`

| File | Rows | Size | License | Trimming & Notes | Source URL |
| :--- | ---: | ---: | :--- | :--- | :--- |
| `nyc_taxi_zones.parquet` | 265 | 3.9 KiB | City of New York Terms of Use / NYC TLC Public Data | Full 265-zone lookup table converted from CSV to ZSTD Parquet with snake_case columns. | https://d37ci6vzurychx.cloudfront.net/misc/taxi_zone_lookup.csv |
| `nyc_yellow_taxi.parquet` | 39478 | 638.7 KiB | City of New York Terms of Use / NYC TLC Public Data | Filtered to January 2024 valid trips (trip_distance >= 0, total_amount >= 0) and deterministically sampled (hash mod 74, limit 40,000 rows). | https://d37ci6vzurychx.cloudfront.net/trip-data/yellow_tripdata_2024-01.parquet |
| `usgs_earthquakes.parquet` | 6328 | 185.5 KiB | U.S. Public Domain (U.S. Geological Survey) | All Q1 2024 global earthquakes with magnitude >= 2.5 converted to ZSTD Parquet. | https://earthquake.usgs.gov/fdsnws/event/1/query?format=csv&starttime=2024-01-01&endtime=2024-04-01&minmagnitude=2.5 |
| `open_meteo_weather.parquet` | 1464 | 14.0 KiB | CC BY 4.0 (Open-Meteo Historical Weather API) | Daily 2024 weather series for 4 cities (New York, London, Tokyo, San Francisco) normalized into flat Parquet rows. | https://archive-api.open-meteo.com/v1/archive?latitude=40.7128,51.5074,35.6762,37.7749&longitude=-74.006,-0.1278,139.6503,-122.4194&start_date=2024-01-01&end_date=2024-12-31&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,wind_speed_10m_max&timezone=UTC |
