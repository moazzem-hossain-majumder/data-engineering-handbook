export interface LessonStub {
  slug: string;
  title: string;
  available: boolean;
  estimatedMinutes: number;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
}

export interface ModuleSpec {
  number: number;
  id: string;
  slug: string;
  title: string;
  trackId: TrackId;
  trackSlug: string;
  prerequisites: string[];
  targetLessons: number;
  targetProblems: number;
  summary: string;
  topics: string[];
  lessons: LessonStub[];
}

export type TrackId = 'A' | 'B' | 'C' | 'D' | 'E';

export interface TrackSpec {
  id: TrackId;
  slug: string;
  title: string;
  summary: string;
}

export const TRACKS: TrackSpec[] = [
  {
    id: 'A',
    slug: 'foundations',
    title: 'Track A: Foundations',
    summary:
      'Command-line tooling, version control, production Python patterns, and analytical SQL from scratch.',
  },
  {
    id: 'B',
    slug: 'storage-and-modeling',
    title: 'Track B: Storage and Modeling',
    summary:
      'Relational internals, columnar storage formats, dimensional modeling, and open lakehouse table formats.',
  },
  {
    id: 'C',
    slug: 'pipelines',
    title: 'Track C: Pipelines',
    summary:
      'Idempotent ingestion, dbt transformations, distributed Spark and single-node DuckDB/Polars, orchestration, and streaming.',
  },
  {
    id: 'D',
    slug: 'production',
    title: 'Track D: Production',
    summary:
      'Data contracts, testing, containers, cloud IAM and networking, observability, lineage, and PII governance.',
  },
  {
    id: 'E',
    slug: 'career',
    title: 'Track E: Career',
    summary:
      'Semantic layers, serving architectures, end-to-end system design sizing, and structured interview drills.',
  },
];

export const MODULES: ModuleSpec[] = [
  {
    number: 1,
    id: 'shell-and-linux',
    slug: 'shell-and-linux',
    title: 'Shell and Linux for Data Work',
    trackId: 'A',
    trackSlug: 'foundations',
    prerequisites: [],
    targetLessons: 6,
    targetProblems: 0,
    summary:
      'Inspect, filter, and automate flat-file workflows using Unix streams without loading multi-gigabyte logs into memory.',
    topics: [
      'pipes & redirection',
      'grep, awk, sed',
      'jq',
      'cron',
      'env vars & ssh',
      'permissions',
    ],
    lessons: [
      {
        slug: 'pipes-and-streams',
        title: 'Standard Streams, Pipes, and Exit Codes',
        available: true,
        estimatedMinutes: 15,
        difficulty: 'beginner',
      },
      {
        slug: 'grep-and-ripgrep',
        title: 'Filtering Logs with grep and Exit Statuses',
        available: true,
        estimatedMinutes: 15,
        difficulty: 'beginner',
      },
      {
        slug: 'awk-and-sed',
        title: 'Field Extraction and Cleaning with awk and sed',
        available: true,
        estimatedMinutes: 20,
        difficulty: 'beginner',
      },
      {
        slug: 'jq-json-pipelines',
        title: 'Reshaping API JSON Payloads with jq',
        available: true,
        estimatedMinutes: 20,
        difficulty: 'beginner',
      },
      {
        slug: 'permissions-env-ssh',
        title: 'File Permissions, Environment Variables, and SSH',
        available: true,
        estimatedMinutes: 15,
        difficulty: 'beginner',
      },
      {
        slug: 'cron-and-process-hygiene',
        title: 'Scheduling with cron and Safe Lockfiles',
        available: true,
        estimatedMinutes: 15,
        difficulty: 'intermediate',
      },
    ],
  },
  {
    number: 2,
    id: 'git-and-github',
    slug: 'git-and-github',
    title: 'Git and GitHub',
    trackId: 'A',
    trackSlug: 'foundations',
    prerequisites: ['Module 1'],
    targetLessons: 5,
    targetProblems: 0,
    summary:
      'Keep pipeline codebases, SQL models, and schema migrations clean with branching, rebasing, and pre-commit hooks.',
    topics: ['branching & PRs', 'rebasing', '.gitignore for data', 'pre-commit hooks'],
    lessons: [],
  },
  {
    number: 3,
    id: 'python-for-data',
    slug: 'python-for-data',
    title: 'Python for Data Engineers',
    trackId: 'A',
    trackSlug: 'foundations',
    prerequisites: ['Module 1', 'Module 2'],
    targetLessons: 8,
    targetProblems: 26,
    summary:
      'Write typed, testable Python ingestion scripts with streaming generators, backoff retries, and clean packaging.',
    topics: ['typing & uv', 'logging & config', 'generators', 'pagination & retries', 'pytest'],
    lessons: [],
  },
  {
    number: 4,
    id: 'sql-in-depth',
    slug: 'sql-in-depth',
    title: 'SQL in Depth',
    trackId: 'A',
    trackSlug: 'foundations',
    prerequisites: [],
    targetLessons: 9,
    targetProblems: 62,
    summary:
      'Master analytical SQL in DuckDB: window frames, recursive CTEs, anti-joins, sessionization, deduplication, and EXPLAIN plans.',
    topics: [
      'CTEs & recursion',
      'window functions',
      'NULLs & anti-joins',
      'gaps & islands',
      'EXPLAIN',
    ],
    lessons: [],
  },
  {
    number: 5,
    id: 'databases',
    slug: 'databases',
    title: 'Databases',
    trackId: 'B',
    trackSlug: 'storage-and-modeling',
    prerequisites: ['Module 4'],
    targetLessons: 8,
    targetProblems: 16,
    summary:
      'Understand OLTP vs OLAP engines, Postgres MVCC and isolation levels, B-tree vs LSM indexes, replication, CDC, and NoSQL families.',
    topics: [
      'OLTP vs OLAP',
      'Postgres internals',
      'ACID & isolation',
      'indexes & partitioning',
      'NoSQL',
    ],
    lessons: [],
  },
  {
    number: 6,
    id: 'file-formats-and-storage',
    slug: 'file-formats-and-storage',
    title: 'File Formats and Storage',
    trackId: 'B',
    trackSlug: 'storage-and-modeling',
    prerequisites: ['Module 4'],
    targetLessons: 6,
    targetProblems: 11,
    summary:
      'Choose between CSV, JSON, Avro, Parquet, and ORC; apply predicate pushdown, Zstd compression, and avoid small-file storms.',
    topics: [
      'row vs columnar',
      'Parquet internals',
      'compression',
      'partitioning',
      'object storage',
    ],
    lessons: [],
  },
  {
    number: 7,
    id: 'data-modeling',
    slug: 'data-modeling',
    title: 'Data Modeling',
    trackId: 'B',
    trackSlug: 'storage-and-modeling',
    prerequisites: ['Module 4', 'Module 5'],
    targetLessons: 8,
    targetProblems: 29,
    summary:
      'Design Kimball star schemas, grain-first fact tables, SCD Types 0 to 6, Data Vault 2.0, cumulative tables, and One Big Table tradeoffs.',
    topics: [
      'Kimball & grain',
      'SCD 0-6',
      'accumulating snapshots',
      'Data Vault 2.0',
      'cumulative tables',
    ],
    lessons: [],
  },
  {
    number: 8,
    id: 'warehouses-and-lakehouses',
    slug: 'warehouses-and-lakehouses',
    title: 'Warehouses and Lakehouses',
    trackId: 'B',
    trackSlug: 'storage-and-modeling',
    prerequisites: ['Module 6', 'Module 7'],
    targetLessons: 9,
    targetProblems: 21,
    summary:
      'Compare BigQuery, Snowflake, Redshift, and Databricks alongside Iceberg, Delta Lake, Hudi, CDF, Liquid Clustering, Unity Catalog, Snowflake Dynamic Tables, and medallion layouts.',
    topics: [
      'cloud warehouses',
      'Iceberg, Delta, Hudi',
      'Delta Lake & CDF',
      'Databricks & Snowflake',
      'medallion',
    ],
    lessons: [],
  },
  {
    number: 9,
    id: 'ingestion',
    slug: 'ingestion',
    title: 'Ingestion',
    trackId: 'C',
    trackSlug: 'pipelines',
    prerequisites: ['Module 3', 'Module 5', 'Module 6'],
    targetLessons: 7,
    targetProblems: 10,
    summary:
      'Build idempotent batch and watermarked incremental extractors, handle backfills, compare dlt and Airbyte, and stream CDC with Debezium.',
    topics: [
      'ETL vs ELT',
      'idempotency & backfills',
      'watermarks',
      'dlt & Airbyte',
      'Debezium CDC',
    ],
    lessons: [],
  },
  {
    number: 10,
    id: 'transformation-with-dbt',
    slug: 'transformation-with-dbt',
    title: 'Transformation with dbt',
    trackId: 'C',
    trackSlug: 'pipelines',
    prerequisites: ['Module 4', 'Module 7'],
    targetLessons: 7,
    targetProblems: 8,
    summary:
      'Structure modular SQL projects with sources, refs, incremental merge strategies, snapshots, schema tests, macros, and packages.',
    topics: ['models & refs', 'incremental strategies', 'snapshots', 'tests & docs', 'macros'],
    lessons: [],
  },
  {
    number: 11,
    id: 'batch-processing',
    slug: 'batch-processing',
    title: 'Batch Processing',
    trackId: 'C',
    trackSlug: 'pipelines',
    prerequisites: ['Module 3', 'Module 6'],
    targetLessons: 10,
    targetProblems: 14,
    summary:
      'Diagnose Spark driver/executor stages, shuffles, data skew, and AQE, build Databricks Auto Loader and DLT pipelines, federate lakehouse queries with Trino/Presto, and know when DuckDB or Polars beats a cluster.',
    topics: [
      'Spark architecture',
      'joins & broadcast',
      'skew & AQE',
      'Databricks & Trino/Presto',
      'DuckDB & Polars',
    ],
    lessons: [],
  },
  {
    number: 12,
    id: 'orchestration',
    slug: 'orchestration',
    title: 'Orchestration',
    trackId: 'C',
    trackSlug: 'pipelines',
    prerequisites: ['Module 9', 'Module 10'],
    targetLessons: 6,
    targetProblems: 6,
    summary:
      'Design reliable DAGs and asset graphs with Airflow TaskFlow, deferrable operators, Dagster assets, Prefect, and Kestra.',
    topics: [
      'DAGs & sensors',
      'retries & SLAs',
      'Airflow TaskFlow',
      'Dagster assets',
      'Prefect & Kestra',
    ],
    lessons: [],
  },
  {
    number: 13,
    id: 'streaming',
    slug: 'streaming',
    title: 'Streaming',
    trackId: 'C',
    trackSlug: 'pipelines',
    prerequisites: ['Module 5', 'Module 11'],
    targetLessons: 7,
    targetProblems: 9,
    summary:
      'Reason about event time, Kafka partitions and consumer offsets, exactly-once semantics, watermarks, late data, and Flink/Spark windows.',
    topics: [
      'Kafka internals',
      'delivery semantics',
      'windowing',
      'watermarks & late data',
      'Flink & Spark',
    ],
    lessons: [],
  },
  {
    number: 14,
    id: 'data-quality-and-testing',
    slug: 'data-quality-and-testing',
    title: 'Data Quality and Testing',
    trackId: 'D',
    trackSlug: 'production',
    prerequisites: ['Module 10'],
    targetLessons: 6,
    targetProblems: 10,
    summary:
      'Enforce data contracts, handle schema evolution safely, automate reconciliation queries, and gate deployments with Soda or Great Expectations.',
    topics: ['data contracts', 'schema evolution', 'anomaly checks', 'reconciliation'],
    lessons: [],
  },
  {
    number: 15,
    id: 'infrastructure-and-cloud',
    slug: 'infrastructure-and-cloud',
    title: 'Infrastructure and Cloud',
    trackId: 'D',
    trackSlug: 'production',
    prerequisites: ['Module 1', 'Module 9'],
    targetLessons: 15,
    targetProblems: 11,
    summary:
      'Package workloads in Docker and Kubernetes, declare cloud IAM with Terraform, design AWS (Glue, EMR, Kinesis, Athena, Redshift), Azure (ADLS Gen2, ADF, Event Hubs, Databricks, Fabric), and GCP (Pub/Sub, Dataflow/Beam, BigQuery, Composer, Dataproc) stacks, and control egress costs.',
    topics: [
      'Docker & Kubernetes',
      'Terraform',
      'AWS Glue, EMR & Redshift',
      'Azure ADLS & Databricks',
      'GCP Dataflow & BigQuery',
    ],
    lessons: [],
  },
  {
    number: 16,
    id: 'dataops',
    slug: 'dataops',
    title: 'DataOps',
    trackId: 'D',
    trackSlug: 'production',
    prerequisites: ['Module 2', 'Module 12', 'Module 14'],
    targetLessons: 6,
    targetProblems: 5,
    summary:
      'Ship data CI/CD environments, structured logs and metrics, OpenLineage tracking, DataHub/OpenMetadata catalogs, and incident runbooks.',
    topics: ['CI/CD & environments', 'observability', 'OpenLineage', 'catalogs', 'runbooks'],
    lessons: [],
  },
  {
    number: 17,
    id: 'governance-and-security',
    slug: 'governance-and-security',
    title: 'Governance and Security',
    trackId: 'D',
    trackSlug: 'production',
    prerequisites: ['Module 5', 'Module 15'],
    targetLessons: 5,
    targetProblems: 5,
    summary:
      'Protect PII with masking and tokenization, implement row/column security policies, support GDPR deletion, and audit access patterns.',
    topics: ['PII masking', 'row & column security', 'GDPR erasure', 'encryption & IAM'],
    lessons: [],
  },
  {
    number: 18,
    id: 'serving-and-analytics-engineering',
    slug: 'serving-and-analytics-engineering',
    title: 'Serving and Analytics Engineering',
    trackId: 'E',
    trackSlug: 'career',
    prerequisites: ['Module 10'],
    targetLessons: 7,
    targetProblems: 12,
    summary:
      'Bridge warehouses and consumers via semantic layers, BI metrics, real-time OLAP (ClickHouse, Pinot, Druid), reverse ETL, online/offline feature stores, and vector pipelines.',
    topics: [
      'semantic layers',
      'BI & real-time OLAP',
      'reverse ETL',
      'feature stores',
      'vector data',
    ],
    lessons: [],
  },
  {
    number: 19,
    id: 'data-engineering-system-design',
    slug: 'data-engineering-system-design',
    title: 'Data Engineering System Design',
    trackId: 'E',
    trackSlug: 'career',
    prerequisites: ['Module 8', 'Module 11', 'Module 13'],
    targetLessons: 8,
    targetProblems: 15,
    summary:
      'Gather SLAs, compute storage and throughput sizing, weigh batch vs streaming, and walk through five canonical production architectures.',
    topics: ['back-of-envelope sizing', 'clickstream', 'ride-sharing', 'ecommerce', 'IoT & CDC'],
    lessons: [],
  },
  {
    number: 20,
    id: 'interview-prep',
    slug: 'interview-prep',
    title: 'Interview Prep',
    trackId: 'E',
    trackSlug: 'career',
    prerequisites: ['Module 4', 'Module 7', 'Module 19'],
    targetLessons: 7,
    targetProblems: 20,
    summary:
      'Drill timed SQL pattern sets, Python data transforms, dimensional modeling prompts, system design tradeoffs, and behavioral stories.',
    topics: ['SQL drills', 'Python drills', 'modeling prompts', 'system design', 'behavioral'],
    lessons: [],
  },
];

export function getModulesForTrack(trackSlug: string): ModuleSpec[] {
  return MODULES.filter((m) => m.trackSlug === trackSlug);
}

export function getModuleBySlugs(trackSlug: string, moduleSlug: string): ModuleSpec | undefined {
  return MODULES.find((m) => m.trackSlug === trackSlug && m.slug === moduleSlug);
}

export const TOTAL_TARGET_LESSONS = MODULES.reduce((sum, m) => sum + m.targetLessons, 0);
export const TOTAL_TARGET_PROBLEMS = MODULES.reduce((sum, m) => sum + m.targetProblems, 0);
