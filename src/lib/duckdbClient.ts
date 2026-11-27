import * as duckdb from '@duckdb/duckdb-wasm';
import duckdbMvpWasm from '@duckdb/duckdb-wasm/dist/duckdb-mvp.wasm?url';
import duckdbMvpWorker from '@duckdb/duckdb-wasm/dist/duckdb-browser-mvp.worker.js?url';
import duckdbEhWasm from '@duckdb/duckdb-wasm/dist/duckdb-eh.wasm?url';
import duckdbEhWorker from '@duckdb/duckdb-wasm/dist/duckdb-browser-eh.worker.js?url';
import { DATASETS } from '../data/datasets';
import { withBase } from './paths';
import type { QueryResult, SqlCell, SqlRow } from './grader/sqlGrader';

let dbPromise: Promise<duckdb.AsyncDuckDB> | null = null;
const registeredDatasets = new Set<string>();
const datasetLoading = new Map<string, Promise<void>>();

async function getDuckDB(): Promise<duckdb.AsyncDuckDB> {
  if (!dbPromise) {
    dbPromise = (async () => {
      const bundles: duckdb.DuckDBBundles = {
        mvp: {
          mainModule: duckdbMvpWasm,
          mainWorker: duckdbMvpWorker,
        },
        eh: {
          mainModule: duckdbEhWasm,
          mainWorker: duckdbEhWorker,
        },
      };

      const bundle = await duckdb.selectBundle(bundles);
      if (!bundle.mainWorker) {
        throw new Error('Could not resolve a DuckDB Web Worker bundle.');
      }

      const worker = new Worker(bundle.mainWorker);
      const logger = new duckdb.VoidLogger();
      const db = new duckdb.AsyncDuckDB(logger, worker);
      await db.instantiate(bundle.mainModule, bundle.pthreadWorker);
      await db.open({
        query: {
          castDecimalToDouble: true,
          castTimestampToDate: true,
        },
      });
      return db;
    })();
  }
  return dbPromise;
}

export async function ensureDatasetsRegistered(datasetIds: string[]): Promise<void> {
  const db = await getDuckDB();

  await Promise.all(
    datasetIds.map(async (id) => {
      if (registeredDatasets.has(id)) return;
      const inflight = datasetLoading.get(id);
      if (inflight) return inflight;

      const loadPromise = (async () => {
        const spec = DATASETS[id];
        if (!spec) {
          throw new Error(`Unknown dataset identifier: ${id}`);
        }
        const url = withBase(`/data/${spec.fileName}`);
        const response = await fetch(url);
        if (!response.ok) {
          throw new Error(`Failed to fetch dataset ${spec.fileName} (${response.status})`);
        }
        const buffer = new Uint8Array(await response.arrayBuffer());
        await db.registerFileBuffer(spec.fileName, buffer);

        const conn = await db.connect();
        try {
          await conn.query(
            `CREATE OR REPLACE VIEW "${spec.tableName}" AS SELECT * FROM read_parquet('${spec.fileName}')`
          );
        } finally {
          await conn.close();
        }
        registeredDatasets.add(id);
      })();

      datasetLoading.set(id, loadPromise);
      try {
        await loadPromise;
      } finally {
        datasetLoading.delete(id);
      }
    })
  );
}

function normalizeCellValue(value: unknown): SqlCell {
  if (value === null || value === undefined) return null;
  if (typeof value === 'bigint') {
    if (value <= BigInt(Number.MAX_SAFE_INTEGER) && value >= BigInt(Number.MIN_SAFE_INTEGER)) {
      return Number(value);
    }
    return value;
  }
  if (value instanceof Date) return value;
  if (typeof value === 'number' || typeof value === 'string' || typeof value === 'boolean') {
    return value;
  }
  return String(value);
}

export async function runSqlQuery(sql: string, datasetIds: string[]): Promise<QueryResult> {
  const trimmed = sql.trim();
  if (!trimmed) {
    throw new Error('Write a SQL query before running.');
  }

  await ensureDatasetsRegistered(datasetIds);
  const db = await getDuckDB();
  const conn = await db.connect();

  try {
    const arrowTable = await conn.query(trimmed);
    const columns = arrowTable.schema.fields.map((field: { name: string }) => field.name);
    const rawRows = arrowTable.toArray() as Array<
      Record<string, unknown> & { toJSON?: () => Record<string, unknown> }
    >;
    const rows: SqlRow[] = rawRows.map((rowObj) => {
      const jsonRow = typeof rowObj.toJSON === 'function' ? rowObj.toJSON() : rowObj;
      const out: SqlRow = {};
      for (const col of columns) {
        out[col] = normalizeCellValue(jsonRow[col]);
      }
      return out;
    });
    return { columns, rows };
  } finally {
    await conn.close();
  }
}

export function formatSqlCell(value: SqlCell): string {
  if (value === null || value === undefined) return 'NULL';
  if (value instanceof Date) {
    return value.toISOString().replace('T', ' ').replace('.000Z', 'Z');
  }
  if (typeof value === 'bigint') return value.toString();
  return String(value);
}
