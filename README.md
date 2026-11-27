# Data Engineering Handbook

An open-source, self-contained learning platform for data engineering, taking learners from shell, Git, and SQL foundations to production batch, streaming, modeling, orchestration, cloud infrastructure, and system design.

Live site (GitHub Pages): https://moazzem-hossain-majumder.github.io/data-engineering-handbook/

## Stack

- **Site & Content**: Astro + MDX + Content Collections (Zod schemas)
- **Interactive Islands**: React islands only for code runners, quizzes, modeling rubrics, and progress tracking
- **In-Browser SQL**: DuckDB WASM querying real Parquet files under `/public/data`
- **In-Browser Python**: Pyodide (`pandas` and `polars`) with CodeMirror 6 and automated assertions
- **Search**: Pagefind static search index built at deploy time
- **Progress**: Client-side `localStorage` with JSON export and import (no accounts, no backend)
- **Local Labs**: Docker Compose setups in `/labs` for Postgres, Airflow, dbt + DuckDB, PySpark, Kafka, Debezium CDC, and Terraform

## Development

```bash
pnpm install
pnpm dev       # Start local dev server
pnpm check     # Run astro check and TypeScript validation
pnpm lint      # Run ESLint and Prettier checks
pnpm test      # Run unit and grader tests
pnpm build     # Build production static site into dist/
```

## Repository Layout

```text
.
├── .github/workflows/   GitHub Pages build and deploy workflow
├── labs/                Local Docker Compose hands-on labs
├── public/data/         Permissively licensed real Parquet datasets + DATA_SOURCES.md
├── scripts/             Dataset fetchers and content/code verification scripts
├── src/
│   ├── components/      Interactive React islands and Astro UI components
│   ├── content/         MDX lessons, practice problems, labs, and capstones
│   ├── layouts/         Base and handbook column layouts
│   ├── lib/             Path helpers, progress store, WASM clients, graders
│   ├── pages/           Static routes and catalog views
│   └── styles/          Custom CSS tokens and component styles
└── tests/               Grader and UI verification suites
```

## Licensing

- Source code, scripts, and tooling: [MIT License](./LICENSE)
- Curriculum text, problems, and diagrams: [CC BY 4.0](./LICENSE)
- Sample datasets: see [DATA_SOURCES.md](./public/data/DATA_SOURCES.md)
