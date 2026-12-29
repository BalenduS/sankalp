// node --test tests/
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../day-core.js');

const at = (h, m = 0) => Date.UTC(2026, 11, 29, h, m);
const base = { now: at(7, 10), sunrise: at(6, 44), sunset: at(17, 51),
  moments: [{ name: 'Brahma', start: at(5, 1), end: at(5, 53) }, { name: 'Abhijit', start: at(11, 55), end: at(12, 40) }, { name: 'Rahu', start: at(15, 4), end: at(16, 27) }] };
const names = (rows) => rows.map((r) => r.name || r.id || r.kind);

test('everything is in time order, with now in its place', () => {
  const rows = C.line({ ...base, practices: [{ id: 'eve', at: at(19) }, { id: 'morn', at: at(6) }], nudges: [at(21)] });
  assert.deepEqual(names(rows), ['Brahma', 'morn', 'Sunrise', 'now', 'Abhijit', 'Rahu', 'Sunset', 'eve', 'nudge']);
});
test('practices at the same time keep their order and show the time once', () => {
  const rows = C.line({ ...base, practices: ['a', 'b', 'c'].map((id) => ({ id, at: at(6) })) }).filter((r) => r.kind === 'practice');
  assert.deepEqual(rows.map((r) => [r.id, r.showTime]), [['a', true], ['b', false], ['c', false]]);
});
test('a practice with no time sits right after now', () => {
  const rows = C.line({ ...base, practices: [{ id: 'x', at: null }, { id: 'y', at: null }] });
  assert.deepEqual(names(rows).slice(2, 5), ['now', 'x', 'y']);
  assert.deepEqual(rows.filter((r) => r.any).map((r) => r.showTime), [true, false]);
});
test('the rail is night before sunrise and after sunset', () => {
  const rows = C.line({ ...base, practices: [{ id: 'morn', at: at(6) }, { id: 'eve', at: at(19) }] });
  assert.deepEqual(rows.map((r) => r.rail), ['night', 'night', 'dawn', 'day', 'day', 'day', 'dusk', 'night']);
});
test('past and running muhurtas are marked', () => {
  const rows = C.line({ ...base, now: at(15, 30) }), by = (n) => rows.find((r) => r.name === n);
  assert.equal(by('Abhijit').past, true); assert.equal(by('Rahu').live, true); assert.equal(by('Rahu').past, false); assert.equal(by('Sunset').past, false);
});
test('before dawn and late at night, now is first or last', () => {
  assert.equal(C.line({ ...base, now: at(1) })[0].kind, 'now');
  assert.equal(C.line({ ...base, now: at(23), nudges: [at(21)] }).at(-1).kind, 'now');
});
test('it works without a panchang', () => {
  const rows = C.line({ now: at(7), practices: [{ id: 'a', at: at(6) }] });
  assert.deepEqual(names(rows), ['a', 'now']); assert.deepEqual(rows.map((r) => r.rail), ['day', 'day']);
});

const st = (s) => [...s].map((c, i) => ({ d: '2026-12-' + String(i + 1).padStart(2, '0'), st: { d: 'done', m: 'missed', p: 'partial', o: 'off', x: 'excused', f: 'future' }[c] }));
test('a restarted sankalp is judged up to the missed day only', () => {
  assert.equal(C.lastDay('broken', st('dddmmmff')), '2026-12-04');
  assert.equal(C.lastDay('broken', st('ddopmm')), '2026-12-04');
});
test('a stopped sankalp ends at its last entry', () => {
  assert.equal(C.lastDay('stopped', st('ddodmmff')), '2026-12-04');
  assert.equal(C.lastDay('stopped', st('mmf')), null);
});
test('one calendar day across practices', () => {
  const g = (got, need = 1) => ({ got, need });
  assert.equal(C.dayMark([], 0).st, 'none');
  assert.equal(C.dayMark([g(1), g(3, 3)], -1).st, 'done');
  assert.deepEqual([C.dayMark([g(1), g(0)], -1).st, C.dayMark([g(1), g(0)], -1).frac], ['part', 0.5]);
  assert.equal(C.dayMark([g(0), g(0)], -1).st, 'missed');
  assert.equal(C.dayMark([g(0)], 0).st, 'open');
  assert.equal(C.dayMark([g(0)], 1).st, 'future');
  assert.equal(C.dayMark([g(5, 3)], 0).frac, 1);
});
