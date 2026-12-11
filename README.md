# Data Engineering Handbook

An open-source, self-contained learning platform for data engineering covering Unix shell, Git, Python, analytical SQL, databases, storage formats, dimensional modeling, ETL/ELT, batch and streaming pipelines, Apache Spark, Trino/Presto, Kafka, Airflow, dbt, Delta Lake, Databricks (Unity Catalog, Auto Loader, Delta Live Tables, Workflows), Snowflake (Streams, Tasks, Dynamic Tables), real-time OLAP (ClickHouse, Pinot, Druid), Kubernetes (`SparkOperator`, `KubernetesExecutor`), AWS (Glue, EMR, Kinesis, Athena, Redshift, Lake Formation), Azure (ADLS Gen2, Data Factory, Event Hubs, Azure Databricks, Synapse, Fabric), GCP (Pub/Sub, Dataflow/Apache Beam, BigQuery, Composer, Dataproc), data quality checks, DataOps, governance, serving, system design, and interview preparation.

**Live site (GitHub Pages):** https://moazzem-hossain-majumder.github.io/data-engineering-handbook/

## What Is Inside

- **5 Tracks & 20 Modules (`150` Lessons)**: Structured from foundations through production systems and career interviews, complete with build-time rendered Mermaid architecture diagrams, runnable DuckDB/Python worked examples, `<Quiz>` knowledge checks, and `<FurtherReading>` references.
- **`290` Interactive Practice Problems**:
  - `163` SQL problems executed and graded directly in-browser via **DuckDB WASM** (`@duckdb/duckdb-wasm@1.28.0`) over real Parquet datasets.
  - `79` Python problems (`pandas`, `polars`, `pyarrow`, stdlib) executed and tested in-browser via **Pyodide**.
  - `28` Dimensional & Schema Modeling prompts with DDL scratchpads and interactive self-grading rubrics.
  - `20` System Design prompts with quantitative capacity/sizing templates and architecture tradeoffs.
- **`12` Real Open Datasets (`public/data/`)**: NYC Yellow Taxi trips & zones, USGS Earthquakes, Open-Meteo historical weather, GitHub public archive events, Wikimedia hourly pageviews, World Bank development indicators, Telco customer churn, and Chinook/retail commerce tables (see [DATA_SOURCES.md](./public/data/DATA_SOURCES.md)).
- **`7` Docker-Verified Local Labs (`labs/`)**:
  1. `labs/01-postgres-python-ingestion` — Idempotent Postgres 16 upsert ingestion with watermarks
  2. `labs/02-airflow-retries-backfill-dq` — Airflow DAG retries, chunked backfills, and data quality gates
  3. `labs/03-dbt-duckdb-warehouse` — dbt Core staging, marts, SCD2 snapshots, and tests on DuckDB
  4. `labs/04-pyspark-skewed-join` — PySpark skewed join diagnosis and key-salting fix
  5. `labs/05-kafka-windowed-aggregation` — Redpanda (Kafka API) keyed producer, watermarks, DLQ, and tumbling windows
  6. `labs/06-debezium-postgres-cdc-lake` — PostgreSQL 16 logical WAL + Debezium Connect CDC into a Delta Lake folder
  7. `labs/07-terraform-s3-iam-plan` — Offline plan-only Terraform HCL for encrypted S3 data lakes and least-privilege IAM roles
- **`3` End-to-End Capstone Projects (`src/content/projects/`)**: Batch ELT Pipeline, Real-Time Streaming Lakehouse, and Production Multi-Modal Data Platform, each with architecture diagrams, execution milestones, and 100-point grading rubrics.

## Screenshots

![Curriculum Map Light Mode](docs/screenshots/home-desktop.png)

![System Design Lesson Dark Mode](docs/screenshots/lesson-dark.png)

![Capstone 03 Architecture and Rubric](docs/screenshots/capstone-desktop.png)

## Tech Stack

- **Site & Content**: Astro + MDX + Content Collections (Zod schemas) + build-time `rehype-mermaid`
- **Interactive Islands**: React (`SqlRunner`, `PyRunner`, `ModelingExercise`, `SystemDesignExercise`, `Quiz`, `ProblemsCatalog`, `ProgressPanel`)
- **In-Browser Engines**: `@duckdb/duckdb-wasm@1.28.0` + Pyodide `v0.27.7` + CodeMirror 6
- **Search & Progress**: Pagefind static search + client-side `localStorage` with JSON export/import

## Development & Verification

```bash
pnpm install
pnpm dev              # Start local Astro dev server
pnpm check            # Run astro check and tsc --noEmit
pnpm lint             # Run ESLint and Prettier formatting checks
pnpm verify:content   # Validate 150 lessons, editorial rules, word counts, and acyclic curriculum DAG
pnpm verify:code      # Execute all 163 SQL problems, 79 Python problems, and runnable lesson examples
pnpm test             # Run Vitest unit and grader suites
pnpm build            # Build production static site into dist/ and generate Pagefind index
```

To regenerate the 12 Parquet datasets from upstream sources:

```bash
python -m pip install -r scripts/requirements.txt
python scripts/fetch_data.py
```

## Repository Layout

```text
.
├── .github/workflows/   GitHub Pages build and deploy workflow
├── docs/screenshots/    Verified desktop and dark-mode handbook screenshots
├── labs/                7 self-contained Docker Compose labs (starter, solution, pytest)
├── public/data/         12 permissively licensed Parquet datasets + DATA_SOURCES.md
├── scripts/             Dataset fetchers and content/code verification scripts
├── src/
│   ├── components/      Interactive React islands and Astro UI components
│   ├── content/         lessons/ (150), problems/ (290), labs/ (7), projects/ (3)
│   ├── data/            curriculum.ts (5 tracks, 20 modules) and datasets.ts metadata
│   ├── layouts/         BaseLayout, HandbookLayout, and LessonLayout
│   ├── lib/             Path helpers, progress store, DuckDB/Pyodide clients, graders
│   ├── pages/           Static routes and catalog pages
│   └── styles/          tokens.css, global.css, and runners.css
└── tests/               Vitest unit and SQL grader suites
```

## Licensing

- Source code, scripts, and tooling: [MIT License](./LICENSE)
- Curriculum text, problems, and diagrams: [CC BY 4.0](./LICENSE)
- Sample datasets: see [DATA_SOURCES.md](./public/data/DATA_SOURCES.md)
