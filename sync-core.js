// What happens to an entry the server did not take (no DOM, no network). Used by index.html and by tests/ in Node.
// An op is one queued write: { t: 'upsert'|'update'|'delete', table, row?, id?, conflict?, key? }.
// "Held" ops are writes the server refused. They stay on the phone, stay on screen, and can be tried again.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SyncCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const MAX_TRIES = 5;

  // 'ok'    – saved
  // 'later' – not the entry's fault (offline, signed out, server busy): keep it first in the queue and stop
  // 'held'  – the server said no to this entry: set it aside so the ones behind it can go
  function verdict(res, tries = 0) {
    const err = res && res.error;
    if (!err) return 'ok';
    const st = +res.status || 0;
    if (!err.code || /fetch|network/i.test(err.message || '')) return 'later';
    if (st === 401 || st === 408 || st === 429 || /^PGRST30/.test(err.code)) return 'later';
    // a busy server recovers; one that fails on the same entry every time must not block the rest
    if (st >= 500) return tries + 1 >= MAX_TRIES ? 'held' : 'later';
    return 'held';
  }

  const keysOf = (op) => (op.conflict ? op.conflict.split(',') : ['id']);
  const same = (a, b, keys) => keys.every((k) => a[k] === b[k]);

  // A newer write to the same row wins, so trying an old one again can never undo it.
  function supersede(held, op) {
    const out = [];
    for (const h of held) {
      const o = h.op;
      if (o.table !== op.table) {
        // deleting a sadhana or a jaap session takes its days with it
        if (op.t === 'delete' && o.row && (o.row.sadhana_id === op.id || o.row.session_id === op.id)) continue;
        out.push(h); continue;
      }
      if (op.t === 'delete') { if ((o.id || (o.row && o.row.id)) !== op.id) out.push(h); continue; }
      if (op.t === 'upsert') {
        const k = keysOf(op);
        const hit = o.t === 'upsert' ? same(o.row, op.row, k) : o.id === op.row.id;
        if (!hit) out.push(h);
        continue;
      }
      // update: only the fields written again are out of date
      if (o.t === 'delete' || (o.id || (o.row && o.row.id)) !== op.id) { out.push(h); continue; }
      if (o.t === 'upsert') { out.push({ ...h, op: { ...o, row: { ...o.row, ...op.row } } }); continue; }
      const row = {}; Object.keys(o.row).forEach((f) => { if (!(f in op.row)) row[f] = o.row[f]; });
      if (Object.keys(row).some((f) => f !== 'updated_at')) out.push({ ...h, op: { ...o, row } });
    }
    return out;
  }

  // Lay held writes over what the server sent, so an unsaved entry never disappears from the screen.
  function overlay(rows, held, table) {
    let out = rows;
    for (const { op } of held) {
      if (op.table !== table) continue;
      if (op.t === 'delete') { out = out.filter((r) => r.id !== op.id); continue; }
      const k = keysOf(op), i = out.findIndex((r) => (op.t === 'upsert' ? same(r, op.row, k) : r.id === op.id));
      if (i >= 0) { out = out.slice(); out[i] = { ...out[i], ...op.row }; } else if (op.t === 'upsert') out = out.concat([{ ...op.row }]);
    }
    return out;
  }

  return { MAX_TRIES, verdict, supersede, overlay };
});
