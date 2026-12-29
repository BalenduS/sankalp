// node --test tests/
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../sync-core.js');

const log = (sadhana_id, log_date, count) => ({ t: 'upsert', table: 'sk_logs', conflict: 'sadhana_id,log_date', key: `log:${sadhana_id}:${log_date}`, row: { sadhana_id, log_date, count } });
const held = (...ops) => ops.map((op) => ({ op, why: 'no' }));
const fail = (status, code = 'X') => ({ status, error: { code, message: 'no' } });

test('a saved entry is ok; no connection means later', () => {
  assert.equal(C.verdict({ status: 201, error: null }), 'ok');
  assert.equal(C.verdict(undefined), 'ok');
  assert.equal(C.verdict({ status: 0, error: { message: 'TypeError: Failed to fetch', code: '' } }), 'later');
});
test('being signed out, or a busy server, never costs an entry', () => {
  for (const s of [401, 408, 429, 500, 503]) assert.equal(C.verdict(fail(s)), 'later', String(s));
  assert.equal(C.verdict(fail(400, 'PGRST303')), 'later');
});
test('a refused entry is held, never dropped', () => {
  for (const [s, c] of [[400, '23514'], [403, '42501'], [404, 'PGRST205'], [409, '23503']]) assert.equal(C.verdict(fail(s, c)), 'held', c);
});
test('a server that always fails on one entry stops blocking the others', () => {
  assert.equal(C.verdict(fail(500), C.MAX_TRIES - 2), 'later');
  assert.equal(C.verdict(fail(500), C.MAX_TRIES - 1), 'held');
});
test('a newer count for the same day replaces the held one, other days stay', () => {
  const h = held(log('a', '2026-12-28', 3), log('a', '2026-12-29', 1));
  assert.deepEqual(C.supersede(h, log('a', '2026-12-29', 2)).map((x) => x.op.row.count), [3]);
});
test('a newer edit wins field by field', () => {
  const up = (row) => ({ t: 'update', table: 'sk_sadhanas', id: 's', row });
  const out = C.supersede(held(up({ title: 'Old', nudge_time: '21:00', updated_at: 1 })), up({ title: 'New', updated_at: 2 }));
  assert.deepEqual(out[0].op.row, { nudge_time: '21:00' });
  assert.equal(C.supersede(held(up({ title: 'Old', updated_at: 1 })), up({ title: 'New', updated_at: 2 })).length, 0);
});
test('an edit to a sankalp that was never saved goes into it', () => {
  const add = { t: 'upsert', table: 'sk_sadhanas', key: 'sd:s', row: { id: 's', title: 'A', total_days: 11 } };
  const out = C.supersede(held(add), { t: 'update', table: 'sk_sadhanas', id: 's', row: { title: 'B' } });
  assert.deepEqual(out[0].op.row, { id: 's', title: 'B', total_days: 11 });
});
test('deleting a sankalp forgets its held edits and days, and nothing else', () => {
  const h = held({ t: 'upsert', table: 'sk_sadhanas', row: { id: 's' } }, log('s', '2026-12-29', 1), log('z', '2026-12-29', 1));
  assert.deepEqual(C.supersede(h, { t: 'delete', table: 'sk_sadhanas', id: 's' }).map((x) => x.op.row.sadhana_id), ['z']);
});
test('held entries stay on screen over what the server sends', () => {
  const server = [{ sadhana_id: 'a', log_date: '2026-12-28', count: 1, member_id: 'm' }];
  const out = C.overlay(server, held(log('a', '2026-12-28', 3), log('a', '2026-12-29', 1)), 'sk_logs');
  assert.deepEqual(out.map((r) => r.count), [3, 1]);
  assert.equal(out[0].member_id, 'm');
  assert.equal(server[0].count, 1, 'the input is not changed');
  assert.equal(C.overlay(server, held(log('a', '2026-12-29', 1)), 'sk_members'), server);
});
test('a held delete stays deleted, and a held edit needs its row', () => {
  assert.deepEqual(C.overlay([{ id: 1 }, { id: 2 }], held({ t: 'delete', table: 't', id: 1 }), 't'), [{ id: 2 }]);
  assert.deepEqual(C.overlay([], held({ t: 'update', table: 't', id: 1, row: { a: 1 } }), 't'), []);
});
