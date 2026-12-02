import { describe, expect, it } from 'vitest';
import {
  addDays,
  formatDayMonth,
  diffDays,
  isValidKey,
  parseKey,
  parseTime,
  rangeKeys,
  startOfWeek,
  toKey,
  weekdayOf,
} from '../lib/date';

describe('date helpers', () => {
  it('round-trips a date key', () => {
    expect(toKey(parseKey('2026-12-02'))).toBe('2026-12-02');
  });

  it('adds days across month and year boundaries', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(addDays('2026-12-02', 0)).toBe('2026-12-02');
  });

  it('measures whole days between keys', () => {
    expect(diffDays('2026-12-01', '2026-12-03')).toBe(2);
    expect(diffDays('2026-12-03', '2026-12-01')).toBe(-2);
    expect(diffDays('2026-12-02', '2026-12-02')).toBe(0);
  });

  it('rejects impossible dates', () => {
    expect(isValidKey('2026-12-02')).toBe(true);
    expect(isValidKey('2026-02-30')).toBe(false);
    expect(isValidKey('2026-13-01')).toBe(false);
    expect(isValidKey('2 Dec 2026')).toBe(false);
    expect(isValidKey(42)).toBe(false);
  });

  it('finds the first day of the week', () => {
    // 2026-12-02 is a Wednesday.
    expect(weekdayOf('2026-12-02')).toBe(3);
    expect(startOfWeek('2026-12-02', 1)).toBe('2026-11-30');
    expect(startOfWeek('2026-12-02', 0)).toBe('2026-11-29');
  });

  it('lists inclusive ranges', () => {
    expect(rangeKeys('2026-12-01', '2026-12-03')).toEqual([
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
    ]);
    expect(rangeKeys('2026-12-03', '2026-12-01')).toEqual([]);
  });

  it('parses reminder times', () => {
    expect(parseTime('08:30')).toEqual({ hour: 8, minute: 30 });
    expect(parseTime('23:59')).toEqual({ hour: 23, minute: 59 });
    expect(parseTime('24:00')).toBeNull();
    expect(parseTime('8:5')).toBeNull();
    expect(parseTime('morning')).toBeNull();
  });

  it('formats the header date with an ordinal', () => {
    expect(formatDayMonth('2026-12-01')).toBe('1st Dec');
    expect(formatDayMonth('2026-12-02')).toBe('2nd Dec');
    expect(formatDayMonth('2026-12-03')).toBe('3rd Dec');
    expect(formatDayMonth('2026-12-04')).toBe('4th Dec');
    expect(formatDayMonth('2026-12-11')).toBe('11th Dec');
    expect(formatDayMonth('2026-12-22')).toBe('22nd Dec');
  });
});
