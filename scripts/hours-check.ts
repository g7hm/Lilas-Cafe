// Opening-hours check: `node scripts/hours-check.ts`. Exits non-zero on the first wrong answer.
import assert from 'node:assert/strict';
import { bookingTimeError, getOpenStatus } from '../src/data/hours.ts';

// January, so London time is UTC. 2027-01-04 is a Monday.
const label = (iso: string) => getOpenStatus(new Date(`${iso}:00Z`)).label;
assert.equal(label('2027-01-04T07:00'), 'Opens today at 7:30am');
assert.equal(label('2027-01-04T12:00'), 'Open now · until 6pm');
assert.equal(label('2027-01-04T20:00'), 'Closed · opens Tuesday at 7:30am');
assert.equal(label('2027-01-08T20:00'), 'Closed · opens Saturday at 8am');
assert.equal(label('2027-01-09T20:00'), 'Closed · opens Sunday at 8:30am');
assert.equal(label('2027-01-10T20:00'), 'Closed · opens Monday at 7:30am');

const noon = new Date('2027-01-04T12:00:00Z');
const book = (date: string, time: string) => bookingTimeError(date, time, '2027-01-04', noon);
assert.equal(book('2027-01-05', '08:00'), undefined);
assert.match(book('2027-01-10', '08:00') ?? '', /8:30am to 5pm/);
assert.match(book('2027-01-10', '17:00') ?? '', /8:30am to 5pm/);
assert.match(book('2027-01-04', '11:30') ?? '', /already passed/);
assert.equal(book('2027-01-04', '12:30'), undefined);
console.log('hours ok');
