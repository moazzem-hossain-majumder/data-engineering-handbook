export type SqlCell = string | number | boolean | bigint | Date | null | undefined;
export type SqlRow = Record<string, SqlCell>;

export interface QueryResult {
  columns: string[];
  rows: SqlRow[];
}

export interface GradeFailureDiff {
  reason: string;
  expectedColumns: string[];
  actualColumns: string[];
  missingRows: SqlRow[];
  unexpectedRows: SqlRow[];
  orderMismatchIndex?: number;
}

export interface SqlGradeResult {
  passed: boolean;
  summary: string;
  diff?: GradeFailureDiff;
}

export interface SqlGradeOptions {
  orderByMatters?: boolean;
  floatTolerance?: number;
}

const DEFAULT_FLOAT_TOLERANCE = 1e-4;
const MAX_DIFF_ROWS = 15;

function normalizeScalar(value: SqlCell, floatTolerance: number): string {
  if (value === null || value === undefined) {
    return 'NULL';
  }
  if (typeof value === 'bigint') {
    return `num:${value.toString()}`;
  }
  if (typeof value === 'number') {
    if (Number.isNaN(value)) return 'NaN';
    if (!Number.isFinite(value)) return value > 0 ? 'Inf' : '-Inf';
    if (Object.is(value, -0)) return 'num:0';
    // Quantize to float tolerance grid only for sorting/keying; exact pairwise uses tolerance
    const precision = Math.max(0, Math.round(-Math.log10(floatTolerance)));
    return `num:${value.toFixed(precision)}`;
  }
  if (value instanceof Date) {
    return `date:${value.toISOString()}`;
  }
  if (typeof value === 'boolean') {
    return `bool:${value ? 'true' : 'false'}`;
  }
  return `str:${String(value)}`;
}

function scalarsEqual(a: SqlCell, b: SqlCell, floatTolerance: number): boolean {
  const aNull = a === null || a === undefined;
  const bNull = b === null || b === undefined;
  if (aNull || bNull) {
    return aNull && bNull;
  }

  if (typeof a === 'bigint' || typeof b === 'bigint') {
    if (
      (typeof a === 'bigint' || typeof a === 'number') &&
      (typeof b === 'bigint' || typeof b === 'number')
    ) {
      return Math.abs(Number(a) - Number(b)) <= floatTolerance;
    }
    return false;
  }

  if (typeof a === 'number' && typeof b === 'number') {
    if (Number.isNaN(a) && Number.isNaN(b)) return true;
    if (!Number.isFinite(a) || !Number.isFinite(b)) return a === b;
    return Math.abs(a - b) <= floatTolerance * Math.max(1, Math.abs(a), Math.abs(b));
  }

  if (a instanceof Date && b instanceof Date) {
    return a.getTime() === b.getTime();
  }

  if (typeof a === 'boolean' && typeof b === 'boolean') {
    return a === b;
  }

  return String(a) === String(b);
}

function canonicalColumnMap(columns: string[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const col of columns) {
    const lower = col.toLowerCase();
    if (!map.has(lower)) {
      map.set(lower, col);
    }
  }
  return map;
}

function normalizeRow(
  row: SqlRow,
  canonicalCols: string[],
  originalMap: Map<string, string>
): SqlRow {
  const out: SqlRow = {};
  for (const lowerCol of canonicalCols) {
    const origKey = originalMap.get(lowerCol);
    const val = origKey !== undefined ? row[origKey] : undefined;
    out[lowerCol] = val === undefined ? null : val;
  }
  return out;
}

function rowSortKey(row: SqlRow, canonicalCols: string[], floatTolerance: number): string {
  return canonicalCols.map((c) => `${c}=${normalizeScalar(row[c], floatTolerance)}`).join('|');
}

function rowsEqual(a: SqlRow, b: SqlRow, canonicalCols: string[], floatTolerance: number): boolean {
  for (const col of canonicalCols) {
    if (!scalarsEqual(a[col], b[col], floatTolerance)) {
      return false;
    }
  }
  return true;
}

/**
 * Grade an actual SQL query result against the expected reference result.
 * Handles column ordering, row ordering (unless `orderByMatters`), float tolerance,
 * NULL semantics, empty results, and produces structured mismatched-row diffs.
 */
export function gradeSqlResult(
  actual: QueryResult,
  expected: QueryResult,
  options: SqlGradeOptions = {}
): SqlGradeResult {
  const orderByMatters = options.orderByMatters ?? false;
  const floatTolerance = options.floatTolerance ?? DEFAULT_FLOAT_TOLERANCE;

  const actualColMap = canonicalColumnMap(actual.columns);
  const expectedColMap = canonicalColumnMap(expected.columns);

  const actualLowerCols = [...actualColMap.keys()].sort();
  const expectedLowerCols = [...expectedColMap.keys()].sort();

  const missingCols = expectedLowerCols.filter((c) => !actualColMap.has(c));
  const extraCols = actualLowerCols.filter((c) => !expectedColMap.has(c));

  if (
    missingCols.length > 0 ||
    extraCols.length > 0 ||
    actual.columns.length !== expected.columns.length
  ) {
    const parts: string[] = [];
    if (missingCols.length > 0) parts.push(`missing column(s): ${missingCols.join(', ')}`);
    if (extraCols.length > 0) parts.push(`unexpected column(s): ${extraCols.join(', ')}`);
    if (parts.length === 0) parts.push('duplicate column names detected');

    return {
      passed: false,
      summary: `Column mismatch: ${parts.join('; ')}.`,
      diff: {
        reason: `Column mismatch: ${parts.join('; ')}.`,
        expectedColumns: expected.columns,
        actualColumns: actual.columns,
        missingRows: [],
        unexpectedRows: [],
      },
    };
  }

  const canonicalCols = expected.columns.map((c) => c.toLowerCase());
  const normExpected = expected.rows.map((r) => normalizeRow(r, canonicalCols, expectedColMap));
  const normActual = actual.rows.map((r) => normalizeRow(r, canonicalCols, actualColMap));

  if (normActual.length === 0 && normExpected.length === 0) {
    return {
      passed: true,
      summary: 'Passed: 0 rows returned matching expected empty result.',
    };
  }

  if (orderByMatters) {
    const minLen = Math.min(normActual.length, normExpected.length);
    for (let i = 0; i < minLen; i++) {
      if (!rowsEqual(normActual[i], normExpected[i], canonicalCols, floatTolerance)) {
        return {
          passed: false,
          summary: `Row mismatch at position ${i + 1} (ORDER BY matters for this task).`,
          diff: {
            reason: `Row ${i + 1} does not match expected ordered row.`,
            expectedColumns: expected.columns,
            actualColumns: actual.columns,
            missingRows: [normExpected[i]],
            unexpectedRows: [normActual[i]],
            orderMismatchIndex: i,
          },
        };
      }
    }
    if (normActual.length !== normExpected.length) {
      return {
        passed: false,
        summary: `Expected ${normExpected.length} row(s), got ${normActual.length}.`,
        diff: {
          reason: `Row count mismatch: expected ${normExpected.length}, got ${normActual.length}.`,
          expectedColumns: expected.columns,
          actualColumns: actual.columns,
          missingRows: normExpected.slice(minLen, minLen + MAX_DIFF_ROWS),
          unexpectedRows: normActual.slice(minLen, minLen + MAX_DIFF_ROWS),
          orderMismatchIndex: minLen,
        },
      };
    }

    return {
      passed: true,
      summary: `Passed: ${normActual.length} ordered row(s) matched.`,
    };
  }

  // Order-independent multiset comparison with tolerance matching
  const sortedExpected = [...normExpected].sort((a, b) =>
    rowSortKey(a, canonicalCols, floatTolerance).localeCompare(
      rowSortKey(b, canonicalCols, floatTolerance)
    )
  );
  const sortedActual = [...normActual].sort((a, b) =>
    rowSortKey(a, canonicalCols, floatTolerance).localeCompare(
      rowSortKey(b, canonicalCols, floatTolerance)
    )
  );

  const matchedExpected = new Array<boolean>(sortedExpected.length).fill(false);
  const unexpectedRows: SqlRow[] = [];

  for (const actualRow of sortedActual) {
    let foundIdx = -1;
    for (let j = 0; j < sortedExpected.length; j++) {
      if (
        !matchedExpected[j] &&
        rowsEqual(actualRow, sortedExpected[j], canonicalCols, floatTolerance)
      ) {
        foundIdx = j;
        break;
      }
    }
    if (foundIdx >= 0) {
      matchedExpected[foundIdx] = true;
    } else {
      unexpectedRows.push(actualRow);
    }
  }

  const missingRows: SqlRow[] = [];
  for (let j = 0; j < sortedExpected.length; j++) {
    if (!matchedExpected[j]) {
      missingRows.push(sortedExpected[j]);
    }
  }

  if (missingRows.length === 0 && unexpectedRows.length === 0) {
    return {
      passed: true,
      summary: `Passed: ${normActual.length} row(s) matched.`,
    };
  }

  return {
    passed: false,
    summary: `Expected ${normExpected.length} row(s), got ${normActual.length} (${missingRows.length} missing, ${unexpectedRows.length} unexpected).`,
    diff: {
      reason: 'Result rows do not match the expected query output.',
      expectedColumns: expected.columns,
      actualColumns: actual.columns,
      missingRows: missingRows.slice(0, MAX_DIFF_ROWS),
      unexpectedRows: unexpectedRows.slice(0, MAX_DIFF_ROWS),
    },
  };
}
