import { describe, expect, it } from 'vitest';
import { gradeSqlResult } from '../src/lib/grader/sqlGrader';

describe('gradeSqlResult', () => {
  it('passes when columns and rows are in different order and orderByMatters is false', () => {
    const expected = {
      columns: ['borough', 'trip_count'],
      rows: [
        { borough: 'Manhattan', trip_count: 120 },
        { borough: 'Queens', trip_count: 45 },
      ],
    };
    const actual = {
      columns: ['TRIP_COUNT', 'BOROUGH'],
      rows: [
        { TRIP_COUNT: 45, BOROUGH: 'Queens' },
        { TRIP_COUNT: 120, BOROUGH: 'Manhattan' },
      ],
    };

    const result = gradeSqlResult(actual, expected);
    expect(result.passed).toBe(true);
  });

  it('fails on wrong row order when orderByMatters is true', () => {
    const expected = {
      columns: ['city', 'temp'],
      rows: [
        { city: 'Tokyo', temp: 18.2 },
        { city: 'London', temp: 11.4 },
      ],
    };
    const actual = {
      columns: ['city', 'temp'],
      rows: [
        { city: 'London', temp: 11.4 },
        { city: 'Tokyo', temp: 18.2 },
      ],
    };

    const result = gradeSqlResult(actual, expected, { orderByMatters: true });
    expect(result.passed).toBe(false);
    expect(result.diff?.orderMismatchIndex).toBe(0);
  });

  it('handles float tolerance accurately while catching real numeric differences', () => {
    const expected = {
      columns: ['avg_fare'],
      rows: [{ avg_fare: 14.333333 }],
    };
    const withinTolerance = {
      columns: ['avg_fare'],
      rows: [{ avg_fare: 14.33335 }],
    };
    const outsideTolerance = {
      columns: ['avg_fare'],
      rows: [{ avg_fare: 14.35 }],
    };

    expect(gradeSqlResult(withinTolerance, expected).passed).toBe(true);
    expect(gradeSqlResult(outsideTolerance, expected).passed).toBe(false);
  });

  it('treats NULL strictly and never equates NULL with 0 or empty string', () => {
    const expected = {
      columns: ['id', 'note'],
      rows: [
        { id: 1, note: null },
        { id: 2, note: 'ok' },
      ],
    };
    const matchingNull = {
      columns: ['id', 'note'],
      rows: [
        { id: 2, note: 'ok' },
        { id: 1, note: undefined },
      ],
    };
    const emptyStringMismatch = {
      columns: ['id', 'note'],
      rows: [
        { id: 1, note: '' },
        { id: 2, note: 'ok' },
      ],
    };

    expect(gradeSqlResult(matchingNull, expected).passed).toBe(true);
    expect(gradeSqlResult(emptyStringMismatch, expected).passed).toBe(false);
  });

  it('handles empty result sets properly', () => {
    const emptyExpected = { columns: ['id', 'fare'], rows: [] };
    const emptyActual = { columns: ['fare', 'id'], rows: [] };
    const nonEmptyActual = { columns: ['id', 'fare'], rows: [{ id: 1, fare: 10 }] };

    expect(gradeSqlResult(emptyActual, emptyExpected).passed).toBe(true);
    expect(gradeSqlResult(nonEmptyActual, emptyExpected).passed).toBe(false);
  });

  it('reports missing and unexpected rows in diff on failure', () => {
    const expected = {
      columns: ['zone', 'trips'],
      rows: [
        { zone: 'Midtown', trips: 10 },
        { zone: 'Chelsea', trips: 5 },
      ],
    };
    const actual = {
      columns: ['zone', 'trips'],
      rows: [
        { zone: 'Midtown', trips: 10 },
        { zone: 'SoHo', trips: 7 },
      ],
    };

    const result = gradeSqlResult(actual, expected);
    expect(result.passed).toBe(false);
    expect(result.diff?.missingRows).toEqual([{ zone: 'Chelsea', trips: 5 }]);
    expect(result.diff?.unexpectedRows).toEqual([{ zone: 'SoHo', trips: 7 }]);
  });

  it('detects missing and unexpected columns clearly', () => {
    const expected = { columns: ['a', 'b'], rows: [] };
    const actual = { columns: ['a', 'c'], rows: [] };

    const result = gradeSqlResult(actual, expected);
    expect(result.passed).toBe(false);
    expect(result.summary).toContain('missing column(s): b');
    expect(result.summary).toContain('unexpected column(s): c');
  });
});
