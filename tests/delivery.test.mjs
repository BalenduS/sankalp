import test from 'node:test';
import assert from 'node:assert/strict';
import { isDue, outcome, mayRetry, STALE_MS } from '../supabase/functions/sankalp/delivery.mjs';

const at = (h, m = 0) => ({ date: '2026-12-29', minutes: h * 60 + m });

test('due from its time until an hour later, once a day', () => {
  assert.equal(isDue('06:00:00', null, at(5, 59)), false);
  assert.equal(isDue('06:00:00', null, at(6, 0)), true);
  assert.equal(isDue('06:00:00', '2026-12-28', at(6, 59)), true);
  assert.equal(isDue('06:00:00', null, at(7, 0)), false);
  assert.equal(isDue('06:00:00', '2026-12-29', at(6, 5)), false);
  assert.equal(isDue(null, null, at(6, 5)), false);
});
test('given only when a phone accepted it', () => {
  assert.equal(outcome({ phones: 1, gone: 0, reached: 1 }), 'sent');
  assert.equal(outcome({ phones: 0, gone: 0, reached: 0 }), 'no_phone');
  assert.equal(outcome({ phones: 1, gone: 1, reached: 0 }), 'no_phone');
  assert.equal(outcome({ phones: 1, gone: 0, reached: 0 }), 'refused');
  assert.equal(outcome({ phones: 2, gone: 1, reached: 0 }), 'refused');
});
test('one of two phones is enough, so the other never gets a second copy', () => {
  assert.equal(outcome({ phones: 2, gone: 0, reached: 1 }), 'sent');
});
test('tried again unless it was sent or another sweep has it', () => {
  const now = Date.parse('2026-12-29T01:00:00Z'), ago = (ms) => new Date(now - ms).toISOString();
  assert.equal(mayRetry({ status: 'sent', updated_at: ago(9e9) }, now), false);
  assert.equal(mayRetry({ status: 'refused', updated_at: ago(1000) }, now), true);
  assert.equal(mayRetry({ status: 'no_phone', updated_at: ago(1000) }, now), true);
  assert.equal(mayRetry({ status: 'sending', updated_at: ago(1000) }, now), false);
  assert.equal(mayRetry({ status: 'sending', updated_at: ago(STALE_MS + 1) }, now), true);
});
