import test from 'node:test';
import assert from 'node:assert/strict';
import { toInstant, addHours, istDayStart, istDateStr } from '../config/time.js';
import {
  todayIST,
  nowTimeIST,
  isPastIST,
  nextFullHourIST,
  formatDate,
  formatTime,
  formatTimeRange
} from '../../src/utils/time.js';

test('toInstant converts IST wall clock to true UTC instants', () => {
  assert.equal(
    toInstant('2026-12-10', '14:00').toISOString(),
    '2026-12-10T08:30:00.000Z'
  );
  assert.equal(
    toInstant('2026-12-10', '00:30').toISOString(),
    '2026-12-09T19:00:00.000Z'
  );
});

test('istDayStart returns 00:00 IST as UTC instant', () => {
  const sample = new Date('2026-12-10T20:00:00.000Z'); // 2026-12-11 01:30 IST
  assert.equal(istDateStr(sample), '2026-12-11');
  assert.equal(istDayStart(sample).toISOString(), '2026-12-10T18:30:00.000Z');
});

test('23:00 + 3 hr booking ends next IST day and formats with (next day)', () => {
  const startAt = toInstant('2026-12-10', '23:00');
  const endAt = addHours(startAt, 3);
  assert.equal(startAt.toISOString(), '2026-12-10T17:30:00.000Z');
  assert.equal(endAt.toISOString(), '2026-12-10T20:30:00.000Z');
  assert.equal(todayIST(startAt), '2026-12-10');
  assert.equal(todayIST(endAt), '2026-12-11');
  assert.equal(formatTimeRange(startAt, endAt), '11:00 PM – 2:00 AM (next day)');
});

test('frontend time helpers remain invariant in IST regardless of process TZ', () => {
  const instant = new Date('2026-12-10T08:30:00.000Z'); // 14:00 IST on 2026-12-10
  assert.equal(todayIST(instant), '2026-12-10');
  assert.equal(nowTimeIST(instant), '14:00');
  assert.equal(formatDate(instant), '10 Dec 2026');
  assert.equal(formatTime(instant), '2:00 PM');
  assert.equal(nextFullHourIST(instant), '15:00');
  assert.equal(nextFullHourIST(new Date('2026-12-10T17:45:00.000Z')), '00:00'); // 23:15 IST
  assert.equal(isPastIST('2026-12-10', '13:59', instant), true);
  assert.equal(isPastIST('2026-12-10', '14:00', instant), false);
});
