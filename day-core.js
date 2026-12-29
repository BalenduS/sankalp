// The day line and the month calendar — pure calculations (no DOM, no network). Used by index.html and by tests/ in Node.
// Times are milliseconds. Dates are local calendar days as 'YYYY-MM-DD'.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DayCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // One ordered list for the day: muhurtas, sunrise and sunset, practices at their reminder time, the nudge, and now.
  // Practices with no time of their own sit right after "now", because now is a good time for them.
  function line({ now, sunrise = null, sunset = null, moments = [], practices = [], nudges = [] }) {
    const RANK = { sun: 0, moment: 1, practice: 2, nudge: 3 };
    const rows = [
      ...moments.map((m) => ({ kind: 'moment', at: m.start, end: m.end, name: m.name, tone: m.tone, past: m.end <= now, live: m.start <= now && now < m.end })),
      ...(sunrise ? [{ kind: 'sun', name: 'Sunrise', at: sunrise, past: sunrise <= now }] : []),
      ...(sunset ? [{ kind: 'sun', name: 'Sunset', at: sunset, past: sunset <= now }] : []),
      ...practices.filter((p) => p.at != null).map((p) => ({ kind: 'practice', at: p.at, id: p.id })),
      ...nudges.filter((n) => n > now).map((n) => ({ kind: 'nudge', at: n })),
    ].map((r, i) => ({ ...r, i })).sort((a, b) => a.at - b.at || RANK[a.kind] - RANK[b.kind] || a.i - b.i);
    const any = practices.filter((p) => p.at == null).map((p) => ({ kind: 'practice', at: now, id: p.id, any: true }));
    const k = rows.findIndex((r) => r.at > now), cut = k < 0 ? rows.length : k;
    const out = [...rows.slice(0, cut), { kind: 'now', at: now }, ...any, ...rows.slice(cut)];
    const light = (t) => sunrise == null || sunset == null || (t >= sunrise && t < sunset);
    let last = null;
    return out.map(({ i, ...r }) => {
      const rail = r.kind === 'sun' ? (r.name === 'Sunrise' ? 'dawn' : 'dusk') : light(r.at) ? 'day' : 'night';
      const label = r.kind === 'practice' ? (r.any ? 'any' : r.at) : null;
      const showTime = r.kind !== 'practice' || label !== last;
      last = label;
      return { ...r, rail, showTime };
    });
  }

  // The last day a sankalp should be judged on. One that restarted stops at the day that was missed,
  // and one that was stopped ends at its last logged day, so neither looks missed for ever after.
  function lastDay(status, states) {
    const real = states.filter((x) => x.st !== 'excused' && x.st !== 'off');
    if (!real.length) return null;
    if (status === 'broken') { const m = real.find((x) => x.st === 'missed' || x.st === 'partial'); return m ? m.d : real[real.length - 1].d; }
    if (status === 'stopped') { const done = real.filter((x) => x.st === 'done' || x.st === 'partial' || x.st === 'partial-today'); return done.length ? done[done.length - 1].d : null; }
    return real[real.length - 1].d;
  }

  // One calendar day across several practices: [{ got, need }] → how it went.
  function dayMark(list, rel) {
    if (!list.length) return { st: 'none', frac: 0, kept: 0, of: 0 };
    const kept = list.filter((x) => x.got >= x.need).length;
    const frac = list.reduce((n, x) => n + Math.min(1, x.got / x.need), 0) / list.length;
    if (rel > 0) return { st: 'future', frac: 0, kept: 0, of: list.length };
    const st = kept === list.length ? 'done' : frac > 0 ? 'part' : rel === 0 ? 'open' : 'missed';
    return { st, frac, kept, of: list.length };
  }

  return { line, lastDay, dayMark };
});
