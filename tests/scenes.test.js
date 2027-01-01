const test = require('node:test'), assert = require('node:assert');
const Scenes = require('../scenes.js');

test('every lamp stands inside its box and no two touch', () => {
  for (const n of [1, 3, 8, 11, 21, 40, 41, 48, 60, 108, 365]) for (const [W, h] of [[320, 220], [390, 320], [1100, 300]]) {
    const b = { y: 100, h }, g = Scenes.grid(n, b, W);
    assert.equal(g.P.length, Math.min(108, n));
    g.P.forEach((q) => { assert.ok(q.x - q.s > 0 && q.x + q.s < W, `${n} lamps, ${W} wide`); assert.ok(q.y > b.y + b.h * 0.3 && q.y < b.y + b.h, `${n} lamps, ${h} high`); });
    g.P.forEach((q, i) => { const r = g.P[i + 1]; if (r && r.r === q.r) assert.ok(r.x - q.x > q.s * 2); });
  }
});
test('each day keeps its own lamp up to 108 days, then lamps show the share', () => {
  const lit = Array.from({ length: 40 }, (_, i) => i < 22 && i !== 5);
  assert.deepEqual(Scenes.share(lit, 40), lit);
  const year = Array.from({ length: 365 }, (_, i) => i < 73);
  assert.equal(Scenes.share(year, 108).filter(Boolean).length, 22);
  assert.equal(Scenes.share(Array(365).fill(true), 108).filter(Boolean).length, 108);
});
test('the four themes are known, and the plain ones are not scenes', () => {
  assert.deepEqual(Object.keys(Scenes.META), ['dawn', 'deepa', 'lamps', 'lotus']);
  for (const t of ['day', 'night', 'auto', 'toString']) assert.equal(Scenes.has(t), false);
});
test('the bar colours before first paint match the themes', () => {
  const html = require('node:fs').readFileSync(require('node:path').join(__dirname, '../index.html'), 'utf8');
  for (const [k, x] of Object.entries(Scenes.META)) assert.ok(html.includes(`${k}:'${x.bar}'`), k);
});
