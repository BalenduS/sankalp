/* The four scene themes: Dawn, Deepa, Forty lamps, Lotus.
   One canvas draws the scene. It sits behind the heading of a screen and scrolls with it, and fills the
   whole screen behind a reader, a counter or a finished practice. Each scene shows progress:
   today's practices on Today, the days on a sankalp's page, the verses in a reader, the beads in a counter.
   With Reduce Motion on, nothing moves: one settled picture is drawn whenever something changes. */
const Scenes = (() => {
  const META = {
    dawn: { name: 'Dawn', say: 'The sun rises as you go', bar: '#0B1440' },
    deepa: { name: 'Deepa', say: 'Hold the wick to finish a paath', bar: '#160A04' },
    lamps: { name: 'Forty lamps', say: 'A lamp on the steps for every day', bar: '#0D0A26' },
    lotus: { name: 'Lotus', say: 'Petals open as you count', bar: '#06403A' },
  };
  const has = (t) => Object.prototype.hasOwnProperty.call(META, t);

  // ---------------------------------------------------------------- rules that need no screen (tests/scenes.test.js)
  // steps for n lamps inside a box: day 1 is at the bottom left. More than 108 days share 108 lamps.
  function grid(n, b, W) {
    const N = Math.min(108, Math.max(1, n)), cols = N <= 8 ? N : N <= 48 ? 8 : N <= 72 ? 12 : 18, rows = Math.max(3, Math.ceil(N / cols));
    const top = b.y + b.h * 0.42, low = b.y + b.h * 0.93, pitch = (low - top) / rows, wide = Math.min(W, 460);
    const P = []; for (let i = 0; i < N; i++) { const r = Math.floor(i / cols), k = i % cols, d = 1 - 0.36 * r / rows, gap = Math.min(54, (wide - 26) / cols) * d;
      P.push({ x: W / 2 + (k - (cols - 1) / 2) * gap, y: low - pitch * (r + 0.42), s: Math.min(9.5, gap * 0.25, pitch * 0.3), r }); }
    return { N, cols, rows, pitch, low, wide, P };
  }
  // which of N lamps burn, from one true or false for each day
  const share = (lit, N) => (lit.length <= N ? lit.slice() : Array.from({ length: N }, (_, i) => i < Math.round(lit.filter(Boolean).length / lit.length * N)));

  // ---------------------------------------------------------------- drawing helpers
  const calm = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: true };
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, t) => { const A = hex(a), B = hex(b); return `rgb(${A.map((x, i) => Math.round(x + (B[i] - x) * t)).join(',')})`; };
  const along = (list, p) => { const x = Math.max(0, Math.min(0.9999, p)) * (list.length - 1), i = Math.floor(x); return mix(list[i], list[i + 1], x - i); };
  const ease = (v, to, dt, k) => v + (to - v) * (1 - Math.exp(-dt * k));
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const rnd = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const wob = (t, s) => Math.sin(t * 2.1 + s) * 0.5 + Math.sin(t * 5.3 + s * 2.7) * 0.3 + Math.sin(t * 11.7 + s * 5.1) * 0.2;
  const TAU = Math.PI * 2;
  function glow(c, x, y, r, rgb, a) { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(0.35, `rgba(${rgb},${a * 0.38})`); g.addColorStop(1, `rgba(${rgb},0)`); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }
  let halo = null; // the light round a flame, drawn once and reused, so a hundred flames stay cheap
  function light(c, x, y, r, a) { if (!halo) { halo = document.createElement('canvas'); halo.width = halo.height = 128; glow(halo.getContext('2d'), 64, 64, 64, '255,150,50', 1); } const o = c.globalAlpha; c.globalAlpha = o * a; c.drawImage(halo, x - r, y - r, r * 2, r * 2); c.globalAlpha = o; }
  function flame(c, x, y, h, t, seed, wind) {
    if (h < 0.5) return; const k = h * (1 + wob(t, seed) * 0.09), lean = (wob(t * 0.8, seed + 3) * 0.1 + (wind || 0)) * h;
    const body = (w, H, col) => { c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x - w * 1.25, y - H * 0.18, x - w * 0.8 + lean * 0.35, y - H * 0.58, x + lean, y - H); c.bezierCurveTo(x + w * 0.8 + lean * 0.35, y - H * 0.58, x + w * 1.25, y - H * 0.18, x, y); c.fillStyle = col; c.fill(); };
    c.globalCompositeOperation = 'lighter'; light(c, x + lean * 0.4, y - k * 0.5, h * 2.6, 0.34); c.globalCompositeOperation = 'source-over';
    const g = c.createLinearGradient(x, y, x + lean, y - k); g.addColorStop(0, '#E8501A'); g.addColorStop(0.4, '#FF9A2E'); g.addColorStop(1, '#FFD36B');
    body(h * 0.24, k, g); body(h * 0.15, k * 0.72, '#FFE08A'); if (h > 9) body(h * 0.08, k * 0.44, '#FFFBEA');
  }
  function gopuram(c, x, y, h, col) {
    c.fillStyle = col; const w = h * 0.5; let yy = y;
    for (let i = 0; i < 6; i++) { const a = w * (1 - i * 0.12), th = h * 0.13; c.fillRect(x - a / 2, yy - th, a, th + 1); c.fillRect(x - a / 2 - h * 0.012, yy - th, a + h * 0.024, h * 0.022); yy -= th; }
    c.beginPath(); c.ellipse(x, yy, w * 0.2, h * 0.07, 0, Math.PI, 0); c.fill();
    for (const d of [-0.12, 0, 0.12]) { c.beginPath(); c.moveTo(x + w * d - h * 0.012, yy - h * 0.04); c.lineTo(x + w * d, yy - h * 0.14); c.lineTo(x + w * d + h * 0.012, yy - h * 0.04); c.fill(); }
  }
  // never behind a text: a star beside a letter reads as a dot of the script
  const skyTop = (v) => (v.kind === 'read' || v.kind === 'count' ? v.b.y : 0);
  function stars(c, W, y0, H, t, a, n) { if (H <= y0) return; for (let i = 0; i < n; i++) { const o = a(i) * (0.55 + 0.45 * Math.sin(t * (1 + rnd(i + 9) * 2) + i)); if (o < 0.02) continue; c.fillStyle = `rgba(255,255,255,${o})`; c.beginPath(); c.arc(rnd(i + 70) * W, y0 + rnd(i + 140) * (H - y0), 0.5 + rnd(i + 40) * 1.1, 0, TAU); c.fill(); } }
  function vgrad(c, y0, y1, stops) { const g = c.createLinearGradient(0, y0, 0, y1); stops.forEach(([o, col]) => g.addColorStop(o, col)); return g; }

  // ---------------------------------------------------------------- the scenes. v: { W, H, b: the box the subject stands in, kind, p, lit, t, dt, e: this view's memory }
  const DRAW = {
    dawn(c, v) {
      const { W, H, b, p, t, e } = v, HZ = b.y + b.h * 0.84, k = clamp(b.h / 200, 0.5, 1.5), cx = W / 2, sx = cx - Math.min(W * 0.14, 90), fl = e.flash || 0, fin = v.kind === 'fin';
      // behind a text the pale colours begin under it
      const low = v.kind === 'read' || v.kind === 'count', s1 = low ? clamp((b.y - 6) / HZ, 0.72, 0.94) : 0.72, s2 = low ? clamp((b.y + b.h * 0.34) / HZ, s1 + 0.02, 0.97) : 0.9;
      c.fillStyle = vgrad(c, 0, HZ, [[0, along(['#050920', '#0B1440', '#1A3A78', '#174A84'], p)], [s1, along(['#0C1238', '#2C2860', '#465088', '#2F6496'], p)], [s2, along(['#151A48', '#6A3A66', '#D9805A', '#F6BE78'], p)], [1, along(['#20204F', '#A85260', '#FFA552', '#FFE0A0'], p)]]); c.fillRect(0, 0, W, HZ + 1);
      stars(c, W, skyTop(v), HZ - 60 * k, t, (i) => Math.max(0, 1 - p * (1.3 + rnd(i) * 1.6)), Math.round(W * (HZ - skyTop(v)) / 2600));
      const sy = HZ + 46 * k - p * (b.h * (fin ? 0.5 : 0.4) + 46 * k); // under a heading or a text the sun stays lower and dimmer, so the words stay clear c.save(); c.beginPath(); c.rect(0, 0, W, HZ); c.clip(); c.globalCompositeOperation = 'lighter';
      const gr = (fin ? 130 + p * 60 : 105 + p * 20) * k; glow(c, sx, sy, low ? Math.min(gr, Math.max(44 * k, sy - b.y + 22)) : gr, '255,150,70', 0.14 + p * (fin ? 0.5 : 0.4) + fl * 0.3);
      const ray = clamp((p - 0.72) / 0.28, 0, 1) * (fin ? 1 : low && b.h < 110 ? 0 : 0.4); if (ray > 0) { const R = (fin ? 400 : 250) * k, g = c.createRadialGradient(sx, sy, 40 * k, sx, sy, R); g.addColorStop(0, `rgba(255,214,140,${0.16 * ray})`); g.addColorStop(1, 'rgba(255,214,140,0)'); c.fillStyle = g; for (let i = 0; i < 18; i++) { const a = i * Math.PI / 9 + t * 0.05; c.beginPath(); c.moveTo(sx, sy); c.arc(sx, sy, R, a, a + 0.14); c.fill(); } }
      c.globalCompositeOperation = 'source-over'; const d = c.createRadialGradient(sx, sy, 4 * k, sx, sy, 42 * k); d.addColorStop(0, '#FFF6D8'); d.addColorStop(0.75, '#FFD27A'); d.addColorStop(1, '#FFB04A'); c.fillStyle = d; c.beginPath(); c.arc(sx, sy, 42 * k, 0, TAU); c.fill(); c.restore();
      const hill = (up, a, f, s, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(0, HZ); for (let x = 0; x <= W + 6; x += 6) c.lineTo(x, HZ - up * k - (Math.sin(x * f + s) * a + Math.sin(x * f * 2.3 + s) * a * 0.4) * k); c.lineTo(W, HZ); c.fill(); };
      hill(22, 12, 0.016, 1.2, along(['#10143A', '#33264F', '#8A5560', '#B88A78'], p)); hill(11, 7, 0.025, 4, along(['#0A0D2A', '#221A3C', '#553648', '#6E5560'], p));
      const tx = cx + Math.min(W * 0.27, 170); gopuram(c, tx, HZ - 7 * k, 100 * k, along(['#070A22', '#1A1230', '#3A2234', '#4A3440'], p)); c.fillRect(tx - 76 * k, HZ - 13 * k, W, 14 * k);
      if (p > 0.55) { c.strokeStyle = `rgba(40,26,40,${Math.min(1, (p - 0.55) * 3)})`; c.lineWidth = 1.6; for (let i = 0; i < 7; i++) { const x = ((t * 15 + i * 33 + rnd(i) * 30) % (W + 80)) - 40, y = HZ - (62 + rnd(i + 3) * 44) * k, f = Math.sin(t * 6 + i) * 3.4; c.beginPath(); c.moveTo(x - 6, y - f); c.quadraticCurveTo(x - 2, y - 2, x, y); c.quadraticCurveTo(x + 2, y - 2, x + 6, y - f); c.stroke(); } }
      c.fillStyle = vgrad(c, HZ, Math.max(HZ + 90, H), [[0, along(['#14183F', '#6E3D58', '#B06A50', '#A98660'], p)], [0.22, along(['#0B0F30', '#2E2350', '#4C4468', '#3C5C82'], p)], [1, along(['#050819', '#0C1233', '#122445', '#123556'], p)]]); c.fillRect(0, HZ, W, H - HZ);
      c.globalCompositeOperation = 'lighter'; for (let j = 0; j < 30; j++) { const y = HZ + 3 + j * j * 0.24 * k; if (y > H) break; c.fillStyle = `rgba(255,196,110,${(0.05 + p * 0.36 + fl * 0.25) * (1 - j / 32)})`; c.beginPath(); c.ellipse(sx + Math.sin(t * 0.9 + j * 2.2) * (3 + j * 0.7), y, (18 + j * 2.6) * k * (0.5 + 0.5 * Math.abs(Math.sin(t * 1.5 + j * 1.9))), 1.1 + j * 0.06, 0, 0, TAU); c.fill(); }
      c.globalCompositeOperation = 'source-over';
    },

    deepa(c, v) {
      const { W, H, b, p, lit, t, dt, e, kind } = v, big = kind === 'fin', one = kind === 'read' || kind === 'count' || kind === 'strip';
      c.fillStyle = '#160A04'; c.fillRect(0, 0, W, H); const cx = W / 2;
      const row = one || big ? [1] : lit.slice(0, 11), s = big ? Math.min(1, b.h / 330) : Math.min(kind === 'count' ? b.h / 330 : b.h / 300, (Math.min(W, 560) - 36) / (row.length * 205));
      const wy = b.y + b.h / 2 - 10 * s, warm = e.warm = ease(e.warm ?? 0.3, big ? (e.held ? 0.26 + (e.q || 0) * 0.25 : 1) : 0.34 + p * 0.5, dt, 2.4);
      c.globalCompositeOperation = 'lighter'; glow(c, cx, wy - 30 * s, Math.max(W * 0.8, 320), '190,84,22', warm * (0.72 + wob(t, 1) * 0.04)); c.globalCompositeOperation = 'source-over';
      if (big || kind === 'count') { c.strokeStyle = `rgba(255,196,120,${0.05 + warm * 0.2})`; c.lineWidth = 1.5; if (big) for (let i = 0; i < 3; i++) { const w = Math.min(W / 2 - 34, 160) - i * 13, top = wy - 214 * s + i * 13; c.beginPath(); c.moveTo(cx - w, wy + 200 * s); c.lineTo(cx - w, wy - 40 * s); c.bezierCurveTo(cx - w, wy - 120 * s, cx - w * 0.4, top + 44, cx, top); c.bezierCurveTo(cx + w * 0.4, top + 44, cx + w, wy - 120 * s, cx + w, wy - 40 * s); c.lineTo(cx + w, wy + 200 * s); c.stroke(); } }
      if (kind === 'strip') return;
      const A = e.A || (e.A = []), step = Math.min(W / row.length, 205 * s);
      row.forEach((on, i) => { const x = cx + (i - (row.length - 1) / 2) * step, to = big ? (e.held ? 0 : 1) : one ? 0.25 + p * 0.75 : on ? 1 : 0; A[i] = ease(A[i] ?? (big ? 0 : to), to, dt, 5);
        c.fillStyle = 'rgba(0,0,0,.4)'; c.beginPath(); c.ellipse(x, wy + 140 * s, 104 * s, 11 * s, 0, 0, TAU); c.fill(); lamp(c, x, wy, s);
        if (A[i] < 0.05 && !(big && e.q > 0.02)) { c.globalCompositeOperation = 'lighter'; light(c, x, wy, 26 * s, 0.35 + 0.3 * Math.sin(t * 2.4)); c.globalCompositeOperation = 'source-over'; }
        flame(c, x, wy + 3 * s, 108 * s * A[i] * (1 + (e.beat || 0) * 0.12), t, i * 2 + 7); });
      if (!big) return;
      if (e.held && e.q > 0.02) { flame(c, cx, wy + 3, 12 + e.q * 32, t, 4); c.lineWidth = 4; c.lineCap = 'round'; c.strokeStyle = 'rgba(255,214,140,.25)'; c.beginPath(); c.arc(cx, wy - 24, 84 * s, 0, TAU); c.stroke(); c.strokeStyle = '#FFD68C'; c.beginPath(); c.arc(cx, wy - 24, 84 * s, -Math.PI / 2, -Math.PI / 2 + e.q * TAU); c.stroke(); }
      const n = Math.min(lit.length, 11); if (n > 1) lit.slice(0, n).forEach((on, i) => { const q = Math.min(0.24, (W - 60) / (n * 230)), x = cx + (i - (n - 1) / 2) * 300 * q, y = Math.min(H - 110, wy + 250 * s); lamp(c, x, y, q); e.B = e.B || []; e.B[i] = ease(e.B[i] ?? (on ? 1 : 0), on ? 1 : 0, dt, 4); flame(c, x, y + 1, 112 * q * e.B[i], t, i * 2 + 1); });
      rings(c, e, cx, wy - 30, dt); sparks(c, e, t, dt, '90');
      if (!e.held && !calm.matches && Math.random() < dt * 9) e.sp.push({ x: cx + (Math.random() - 0.5) * 30, y: wy - 70 * s, vx: (Math.random() - 0.5) * 24, vy: -34 - Math.random() * 40, l: 1, k: 0.22 + Math.random() * 0.2, r: 0.7 + Math.random() * 1.1 });
    },

    lamps(c, v) {
      const { W, H, b, t, dt, e, kind } = v, sky = e.sky = ease(e.sky ?? v.p, v.p, dt, 1.6), cx = W / 2, p = sky;
      const g = grid(v.lit.length, b, W), L = share(v.lit, g.N), A = e.A || (e.A = []); e.grid = g;
      c.fillStyle = vgrad(c, 0, b.y + b.h * 0.5, [[0, mix('#0A0A24', '#15123E', p)], [1, mix('#1C1740', '#7A3E58', p)]]); c.fillRect(0, 0, W, H);
      stars(c, W, skyTop(v), b.y + b.h * 0.34, t, () => 0.75 * (1 - p * 0.4), Math.round(W * (b.y + b.h * 0.34 - skyTop(v)) / 3000)); if (kind === 'strip') return;
      c.globalCompositeOperation = 'lighter'; glow(c, cx, b.y + b.h * 0.42, b.h * 0.95, '255,130,50', 0.06 + p * 0.46); c.globalCompositeOperation = 'source-over';
      const top = g.low - g.pitch * g.rows, col = mix('#0A0A22', '#2A1830', p), th = b.h * 0.44; gopuram(c, cx, top + 3, th, col); gopuram(c, cx - th * 0.47, top + 3, th * 0.5, col); gopuram(c, cx + th * 0.47, top + 3, th * 0.5, col); c.fillStyle = col; c.fillRect(0, top + g.pitch * 0.5, W, g.low - top);
      for (let r = g.rows - 1; r >= 0; r--) { const d = 1 - 0.36 * r / g.rows, w = (g.wide + 26) * d, y = g.low - g.pitch * r, ids = g.P.map((q, i) => i).filter((i) => g.P[i].r === r), n = ids.length ? ids.reduce((x, i) => x + (A[i] || 0), 0) / ids.length : 0, ty = y - g.pitch;
        c.fillStyle = mix('#211B48', '#8A4E34', n * 0.75); c.beginPath(); c.moveTo(cx - w / 2 + 8, ty + g.pitch * 0.34); c.lineTo(cx + w / 2 - 8, ty + g.pitch * 0.34); c.lineTo(cx + w / 2, ty + g.pitch * 0.66); c.lineTo(cx - w / 2, ty + g.pitch * 0.66); c.fill();
        c.fillStyle = mix('#151034', '#4A2628', n * 0.8); c.fillRect(cx - w / 2, ty + g.pitch * 0.66, w, g.pitch * 0.72); }
      c.fillStyle = vgrad(c, g.low, Math.max(H, g.low + 80), [[0, mix('#151138', '#5A3040', p)], [1, '#0B0820']]); c.fillRect(0, g.low, W, H - g.low + 1);
      e.cheer = Math.max(0, (e.cheer || 0) - Math.min(dt, 0.05) * 0.4); e.wind = ease(e.wind || 0, 0, dt, 3);
      for (let i = g.N - 1; i >= 0; i--) { const q = g.P[i], s = q.s, on = L[i] && !(e.boat && e.boat.i === i); A[i] = ease(A[i] ?? (on ? 1 : 0), on ? 1 : 0, dt, 5); const a = A[i];
        c.fillStyle = a > 0.3 ? '#C0702E' : '#7A5A62'; c.beginPath(); c.moveTo(q.x - s, q.y); c.quadraticCurveTo(q.x - s * 0.7, q.y + s * 0.8, q.x, q.y + s * 0.82); c.quadraticCurveTo(q.x + s * 0.7, q.y + s * 0.8, q.x + s, q.y); c.fill(); c.fillStyle = a > 0.3 ? '#F0A24C' : '#A98C98'; c.beginPath(); c.ellipse(q.x, q.y, s, s * 0.24, 0, 0, TAU); c.fill();
        const wave = e.cheer > 0 ? Math.max(0, Math.sin(e.cheer * 5 - i * 0.14)) * Math.min(1, e.cheer) : 0, near = e.pt ? Math.max(0, 1 - Math.hypot(q.x - e.pt.x, q.y - e.pt.y) / 70) * e.wind : 0;
        flame(c, q.x, q.y + 1, a * s * 2 * (1 + wave * 0.8 + (i === e.sel ? 0.4 : 0)), t, i * 1.7, near * 0.9);
        if (i === e.sel || (i === v.next && !e.boat && kind !== 'read' && kind !== 'count')) { c.strokeStyle = i === e.sel ? '#FFFFFF' : `rgba(255,205,130,${0.6 + 0.3 * Math.sin(t * 3)})`; c.lineWidth = i === e.sel ? 2 : 1.5; c.beginPath(); c.arc(q.x, q.y - s * 0.3, s * 1.9, 0, TAU); c.stroke(); } }
      if (e.boat) { const o = e.boat, q = g.P[o.i]; if (!q) e.boat = null; else { o.k = Math.min(1, o.k + (calm.matches ? 1 : dt / 1.2)); const z = o.k < 0.5 ? 4 * o.k ** 3 : 1 - (-2 * o.k + 2) ** 3 / 2, from = H - 90; flame(c, cx + (q.x - cx) * z + Math.sin(z * Math.PI) * 46, from + (q.y - from) * z - Math.sin(z * Math.PI) * 60, 22, t, 3); if (o.k >= 1) { e.boat = null; A[o.i] = 0.4; e.cheer = 1.4; buzz([10, 30, 16]); } } }
      c.globalCompositeOperation = 'lighter'; g.P.forEach((q, i) => { if (q.r > 1 || (A[i] || 0) < 0.05) return; for (let j = 0; j < 7; j++) { const y = g.low + 6 + q.r * 16 + j * 7; if (y > H) break; c.fillStyle = `rgba(255,160,70,${A[i] * 0.2 * (1 - j / 8) * (1 - q.r * 0.25)})`; c.beginPath(); c.ellipse(q.x + Math.sin(t * 2 + j * 1.4 + i) * (1 + j * 0.7), y, q.s * 0.5 + q.s * 0.4 * Math.abs(Math.sin(t * 1.7 + j + i)), 1.4, 0, 0, TAU); c.fill(); } }); c.globalCompositeOperation = 'source-over';
    },

    lotus(c, v) {
      const { W, H, b, p, t, dt, e, kind } = v, cx = W / 2, cy = b.y + b.h / 2, fin = kind === 'fin', R = Math.min(b.h, b.w || W) / 2, k = kind === 'count' ? R * 0.8 / 150 : fin ? R / 184 : R / 152;
      const g = c.createRadialGradient(cx, cy, 10, cx, cy, Math.max(W, H) * 0.75); g.addColorStop(0, '#0F6A60'); g.addColorStop(0.5, '#07443E'); g.addColorStop(1, '#032A28'); c.fillStyle = g; c.fillRect(0, 0, W, H);
      c.lineWidth = 1.2; for (let i = 0; i < 5; i++) { const q = (t * 0.05 + i / 5) % 1; c.strokeStyle = `rgba(190,240,228,${0.11 * (1 - q)})`; c.beginPath(); c.arc(cx, cy, (150 + q * 260) * k, 0, TAU); c.stroke(); } if (kind === 'strip') return;
      e.rip = (e.rip || []).filter((r) => { r.k += dt / 1.4; if (r.k >= 1) return false; for (let j = 0; j < 2; j++) { const q = r.k - j * 0.12; if (q > 0) { c.strokeStyle = `rgba(210,250,238,${0.4 * (1 - q)})`; c.lineWidth = 1.6; c.beginPath(); c.arc(cx, cy, (40 + q * 240) * k, 0, TAU); c.stroke(); } } return true; });
      const bt = e.beat || 0, full = e.full = ease(e.full || 0, p >= 0.999 ? 1 : 0, dt, 2);
      c.globalCompositeOperation = 'lighter'; glow(c, cx, cy, 250 * k, '255,180,90', 0.1 + bt * 0.16 + full * 0.36); c.globalCompositeOperation = 'source-over';
      const s = k * (1 + bt * 0.035 + full * 0.03 + Math.sin(t * 1.1) * 0.006), sw = Math.sin(t * 0.4) * 0.02, part = (a, z) => clamp((p - a) / (z - a), 0, 1); c.save(); c.translate(cx, cy); c.scale(s, s);
      petals(c, 16, 146, 30, part(0.66, 1), 0.45, sw, ['#7A1F4C', '#D2527E', '#FFC2CF']); petals(c, 12, 116, 29, part(0.3, 0.68), 0.5, 0.2 - sw, ['#8E2450', '#E26A8E', '#FFD3DA']); petals(c, 8, 84, 26, part(0, 0.32), 0.55, sw + 0.1, ['#A32C56', '#F08AA2', '#FFE6E6']);
      const h = c.createRadialGradient(0, 0, 2, 0, 0, 27); h.addColorStop(0, '#FFF3C4'); h.addColorStop(0.7, '#F5B942'); h.addColorStop(1, '#C07A1C'); c.fillStyle = h; c.beginPath(); c.arc(0, 0, 25 + bt * 3, 0, TAU); c.fill(); c.fillStyle = '#8A5212'; for (let i = 0; i < 9; i++) { const a = i * 0.785, r = i === 8 ? 0 : 14; c.beginPath(); c.arc(Math.cos(a) * r, Math.sin(a) * r, 2.2, 0, TAU); c.fill(); }
      if (fin) for (let i = 0; i < 108; i++) { const a = -Math.PI / 2 + i / 108 * TAU, on = i < Math.round(p * 108); c.fillStyle = on ? '#FFC45C' : 'rgba(255,255,255,.2)'; c.beginPath(); c.arc(Math.cos(a) * 173, Math.sin(a) * 173, on ? 3 : 2.3, 0, TAU); c.fill(); }
      c.restore(); rings(c, e, cx, cy, dt); sparks(c, e, t, dt, '120');
    },
  };
  function petals(c, N, len, wid, open, from, turn, cols) {
    for (let i = 0; i < N; i++) { const k = clamp(open * N - i, 0, 1), z = 1 - (1 - k) ** 3, L = len * (from + (1 - from) * z), W = wid * (0.42 + 0.58 * z);
      c.save(); c.rotate((i * 5 % N) / N * TAU + turn); const g = c.createLinearGradient(0, 0, 0, -L); g.addColorStop(0, cols[0]); g.addColorStop(0.55, cols[1]); g.addColorStop(1, cols[2]); c.globalAlpha = 0.3 + 0.7 * z; c.fillStyle = g;
      c.beginPath(); c.moveTo(0, -6); c.bezierCurveTo(-W, -L * 0.3, -W * 0.95, -L * 0.74, 0, -L); c.bezierCurveTo(W * 0.95, -L * 0.74, W, -L * 0.3, 0, -6); c.fill(); c.strokeStyle = 'rgba(255,255,255,.32)'; c.lineWidth = 0.9; c.stroke(); c.beginPath(); c.moveTo(0, -14); c.lineTo(0, -L * 0.82); c.strokeStyle = 'rgba(255,255,255,.18)'; c.stroke(); c.restore(); }
  }
  function lamp(c, x, y, s) {
    c.save(); c.translate(x, y); c.scale(s, s); const g = c.createLinearGradient(-92, 0, 92, 0); g.addColorStop(0, '#5A3210'); g.addColorStop(0.28, '#D08A34'); g.addColorStop(0.46, '#FFDF9A'); g.addColorStop(0.62, '#C07A28'); g.addColorStop(1, '#4A280C');
    c.fillStyle = g; c.beginPath(); c.moveTo(-92, 20); c.bezierCurveTo(-82, 78, -38, 92, -20, 94); c.lineTo(-14, 116); c.bezierCurveTo(-20, 124, -46, 126, -54, 136); c.lineTo(54, 136); c.bezierCurveTo(46, 126, 20, 124, 14, 116); c.lineTo(20, 94); c.bezierCurveTo(38, 92, 82, 78, 92, 20); c.closePath(); c.fill();
    c.fillStyle = 'rgba(60,28,6,.4)'; c.fillRect(-20, 93, 40, 2.5); c.fillRect(-15, 113, 30, 2.5); c.fillStyle = g; c.beginPath(); c.ellipse(0, 20, 92, 20, 0, 0, TAU); c.fill(); c.fillStyle = '#3A1E08'; c.beginPath(); c.ellipse(0, 20, 80, 15, 0, 0, TAU); c.fill();
    c.fillStyle = vgrad(c, 8, 36, [[0, '#6E3E0C'], [1, '#C98A2A']]); c.beginPath(); c.ellipse(0, 23, 73, 11, 0, 0, TAU); c.fill(); c.strokeStyle = '#F2E4CC'; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.moveTo(-26, 26); c.quadraticCurveTo(-8, 24, 0, 3); c.stroke(); c.restore();
  }
  function rings(c, e, x, y, dt) { e.ring = (e.ring ?? 9) + dt; if (e.ring > 1.6) return; for (let i = 0; i < 2; i++) { const k = e.ring / 1.6 - i * 0.14; if (k > 0) { c.strokeStyle = `rgba(255,206,130,${(1 - k) * 0.5})`; c.lineWidth = 2; c.beginPath(); c.arc(x, y, 40 + k * 330, 0, TAU); c.stroke(); } } }
  function sparks(c, e, t, dt, blue) { const d = Math.min(dt, 0.05); c.globalCompositeOperation = 'lighter'; e.sp = (e.sp || []).filter((q) => { q.l -= d * q.k; q.vx *= 1 - d * 1.3; q.vy = q.vy * (1 - d * 1.1) - 22 * d; q.x += (q.vx + Math.sin(t * 3 + q.r * 9) * 9) * d; q.y += q.vy * d; if (q.l <= 0) return false; c.fillStyle = `rgba(255,${150 + Math.round(q.l * 80)},${blue},${q.l})`; c.beginPath(); c.arc(q.x, q.y, q.r, 0, TAU); c.fill(); return true; }); c.globalCompositeOperation = 'source-over'; }
  function burst(e, x, y, n) { e.ring = 0; e.sp = e.sp || []; if (!calm.matches) for (let i = 0; i < n; i++) { const a = Math.random() * TAU, z = 40 + Math.random() * 190; e.sp.push({ x, y, vx: Math.cos(a) * z, vy: Math.sin(a) * z - 40, l: 1, k: 0.35 + Math.random() * 0.6, r: 0.8 + Math.random() * 1.8 }); } }
  const buzz = (p) => { try { if (navigator.vibrate) navigator.vibrate(p); } catch { /* not on this phone */ } };

  // ---------------------------------------------------------------- what the screen shows now
  const $ = (id) => document.getElementById(id);
  let cv = null, cx2 = null, raf = 0, last = 0, drawn = 0, lively = 0, key = '', E = {}, V = null, fin = null, tally = { n: 0, of: 108 }, cheerFor = null;
  const theme = () => document.documentElement.dataset.scene || '';
  const on = () => !!theme();
  const clean = (x) => String(x).replace(/\p{Extended_Pictographic}|\uFE0F/gu, '').trim();
  const days = (s) => dayStates(s).filter((x) => x.st !== 'off' && x.st !== 'excused');
  function paaths(s) { const c = logOf(s.id, today()); return Array.from({ length: Math.min(11, s.daily_target) }, (_, i) => i < (s.daily_target > 11 ? Math.floor(c / s.daily_target * 11) : c)); }
  function ofSankalp(s, th) {
    const D = days(s), done = D.filter((x) => x.st === 'done').length, p = D.length ? done / D.length : 0;
    if (th === 'deepa') { const due = isDue(s); return { lit: due ? paaths(s) : [done > 0], p: due ? Math.min(1, logOf(s.id, today()) / s.daily_target) : p }; }
    return { lit: D.map((x) => x.st === 'done'), p, next: D.findIndex((x) => x.st === 'today' || x.d === today() && x.st !== 'done'), D };
  }
  const rect = (el) => { const r = el && el.getBoundingClientRect(); return r && r.height > 30 && r.width ? r : null; };
  function look() {
    const th = theme(), W = document.documentElement.clientWidth, vh = innerHeight, layer = $('layer');
    if (fin) { const b = { y: vh * 0.2, h: vh * 0.56, w: Math.min(W, 460) }; return { kind: 'fin', key: 'fin' + fin.n, W, H: vh, b, ...fin.data }; }
    const rd = layer && layer.querySelector('.reader:not(.sg)'), cn = layer && layer.querySelector('.jc,.jp-counter');
    if (rd) {
      const r = rect(rd.querySelector('.sc-gap')), b = r ? { y: r.top, h: r.height } : { y: vh * 0.6, h: vh * 0.3 }, rb = $('rbody'), cards = $('cards');
      const n = cards ? cards.children.length : 0, p = $('pgs') ? Pages.share() : cards ? (n > 1 && S.cardPos ? S.cardPos.i / (n - 1) : 1) : rb && rb.scrollHeight - rb.clientHeight > 4 ? Math.min(1, rb.scrollTop / (rb.scrollHeight - rb.clientHeight)) : 1;
      const N = 24; return { kind: 'read', key: 'read' + S.reader, W, H: vh, b, p, lit: Array.from({ length: N }, (_, i) => i < Math.round(p * N)) };
    }
    if (cn) {
      const r = rect(cn.querySelector('.jc-ring,.jp-mala')), p = tally.of ? tally.n / tally.of : 0, mid = th === 'lotus' || th === 'deepa';
      const b = mid && r ? { y: r.top, h: r.height, w: r.width } : { y: vh * 0.63, h: vh * 0.27 }; return { kind: 'count', key: 'count', W, H: vh, b, p, lit: Array.from({ length: 27 }, (_, i) => i < Math.floor(p * 27 + 1e-6)) };
    }
    const r = rect(document.querySelector('#app .sc-gap')), pg = S.page;
    if (!r) return { kind: 'strip', key: 'strip', W, H: 230, b: { y: 190, h: 200 }, p: 0.34, lit: [false] };
    const top = r.top + scrollY, b = { y: top, h: r.height }, H = Math.round(top + r.height + 64);
    if (pg && pg.k === 'sankalp') { const s = S.data.sadhanas.find((x) => x.id === pg.id); if (s) return { kind: 'hero', key: 'sk' + s.id, W, H, b, ...ofSankalp(s, th) }; }
    const due = S.data.sadhanas.filter((s) => s.member_id === S.me && isDue(s)), fr = due.map((s) => Math.min(1, logOf(s.id, today()) / s.daily_target));
    return { kind: 'hero', key: 'today', W, H, b, lit: due.length ? fr.map((x) => x >= 1) : [false], p: fr.length ? fr.reduce((x, y) => x + y, 0) / fr.length : 0, next: fr.findIndex((x) => x < 1) };
  }

  // call after anything that can change the picture
  function sync() {
    if (typeof document === 'undefined') return;
    if (!on() || !S.user || !S.me) { stop(); if (cv) cv.style.display = 'none'; return; }
    if (!cv) { cv = document.createElement('canvas'); cv.id = 'scene'; cv.setAttribute('aria-hidden', 'true'); document.body.prepend(cv); cx2 = cv.getContext('2d'); }
    V = look(); const r = Math.min(2, devicePixelRatio || 1);
    if (V.key !== key) { const keep = V.kind === 'fin' ? {} : null; E = keep || {}; E.p = V.kind === 'fin' ? V.from ?? V.p : V.p; key = V.key; if (V.kind === 'fin') start(); }
    if (cv.width !== Math.round(V.W * r) || cv.height !== Math.round(V.H * r)) { cv.width = Math.round(V.W * r); cv.height = Math.round(V.H * r); }
    cv.className = V.kind === 'hero' || V.kind === 'strip' ? 'hero' : V.kind; cv.style.cssText = `width:${V.W}px;height:${V.H}px`;
    lively = performance.now() + 1600; paintNow(calm.matches ? 1e3 : 0.001); run();
  }
  function paintNow(dt) { const r = cv.width / V.W; E.p = ease(E.p, V.p, dt, V.kind === 'fin' ? 1.5 : 3.2); E.beat = ease(E.beat || 0, 0, dt, 5); E.flash = ease(E.flash || 0, 0, dt, 2.5); hold(dt); cx2.setTransform(r, 0, 0, r, 0, 0); cx2.globalAlpha = 1; cx2.globalCompositeOperation = 'source-over'; DRAW[theme()](cx2, { ...V, p: E.p, t: calm.matches ? 2 : performance.now() / 1000, dt, e: E }); }
  const unseen = () => document.hidden || (cv.className === 'hero' && (scrollY > V.H || document.querySelector('#layer .sg')));
  function run() { if (raf || calm.matches || !on()) return; last = 0; raf = requestAnimationFrame(frame); }
  function stop() { cancelAnimationFrame(raf); raf = 0; }
  function frame(now) {
    raf = 0; if (!on() || !V) return; if (document.hidden) return;
    raf = requestAnimationFrame(frame); if (unseen()) { last = now; return; }
    if (now - drawn < (fin || now < lively ? 12 : 31)) return; // 30 frames a second while nothing is changing, to spare the battery
    const dt = last ? Math.min(0.08, (now - last) / 1000) : 0.016; last = now; drawn = now; paintNow(dt);
  }
  // a bead was counted
  function count(n, of, full) { const up = n > tally.n, round = full && tally.n !== n || (n === 0 && tally.n > 0 && tally.n >= tally.of - 1); tally = { n, of }; if (!on()) return; sync(); if (up) { E.beat = 1; (E.rip = E.rip || []).push({ k: 0 }); if (E.rip.length > 6) E.rip.shift(); } if (round && V.kind === 'count') { E.flash = 1; burst(E, V.W / 2, V.b.y + V.b.h / 2, 70); } if (calm.matches) paintNow(1e3); }

  // ---------------------------------------------------------------- a practice is finished
  let no = 0, timer = 0;
  const subject = (s) => { cheerFor = s; };
  function dataFor(s) {
    const th = theme(); if (!s) return { p: 1, from: 0.4, lit: Array(40).fill(true) };
    if (th === 'deepa') return { p: 1, from: 1, lit: paaths(s) };
    const c = Math.min(1, logOf(s.id, today()) / s.daily_target), k = ofSankalp(s, th);
    return th === 'lamps' ? { ...k, from: k.p, next: -1, boat: c >= 1 ? k.D.findIndex((x) => x.d === today()) : -1 } : { p: c, from: Math.max(0, c - 1 / s.daily_target), lit: k.lit };
  }
  function start() { // once the view is in place
    const x = V.W / 2, y = V.b.y + V.b.h / 2; E.held = !!fin.hold; E.q = 0; E.sp = [];
    if (fin.hold) return; E.flash = 1; if (V.boat >= 0) E.boat = { i: Math.min(V.boat, 107), k: 0 }; else E.cheer = 1.4;
    if (theme() === 'deepa' || theme() === 'lotus') burst(E, x, y, 100);
  }
  const byKeys = () => { const a = document.activeElement; return !!a && a !== document.body && a.matches(':focus-visible'); };
  function box() { let d = $('fin'); if (!d) { d = document.createElement('div'); d.id = 'fin'; d.className = 'fin'; document.body.appendChild(d); } return d; }
  function finale(title, sub, ms = 3400) {
    const s = cheerFor; cheerFor = null; clearTimeout(timer); const held = fin && fin.lit, keys = byKeys(), d = box();
    d.innerHTML = `<div class="fin-tx" role="status"><h2>${esc(clean(title))}</h2><p>${esc(clean(sub))}</p></div><button class="fin-x" aria-label="Close"></button>`; d.querySelector('.fin-x').onclick = close; if (keys) d.querySelector('.fin-x').focus({ preventScroll: true });
    if (held) { fin.data = { ...fin.data, lit: s ? paaths(s) : fin.data.lit }; } else fin = { n: ++no, data: dataFor(s) };
    sync(); timer = setTimeout(close, ms);
  }
  function close() { clearTimeout(timer); fin = null; const d = $('fin'); if (d) d.remove(); key = ''; sync(); }
  // Deepa: a paath is finished by holding the wick until it takes
  function wick(s, after) {
    const c = logOf(s.id, today()), keys = byKeys(), d = box(); fin = { n: ++no, hold: true, after, s, data: { p: 1, from: 1, lit: paaths(s) } };
    d.innerHTML = `<div class="fin-tx"><h2>Light the deepa</h2><p>Hold the wick to finish ${esc(s.unit || 'paath')} ${Math.min(c + 1, s.daily_target)} of ${s.daily_target}</p></div><button class="fin-wick" aria-label="Hold to light the deepa"></button><button class="rbtn fin-back" aria-label="Back to the text">${IC.back}</button>`;
    const w = d.querySelector('.fin-wick'), dn = () => { if (fin && fin.hold) { if (calm.matches) lightUp(); else { fin.press = true; buzz(5); } } }, up = () => { if (fin) fin.press = false; };
    w.addEventListener('pointerdown', dn); ['pointerup', 'pointerleave', 'pointercancel', 'keyup', 'blur'].forEach((x) => w.addEventListener(x, up)); w.addEventListener('contextmenu', (e) => e.preventDefault());
    w.addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); dn(); } }); d.querySelector('.fin-back').onclick = close; if (keys) w.focus({ preventScroll: true }); sync();
  }
  function hold(dt) { if (!fin || !fin.hold) return; E.q = clamp((E.q || 0) + (fin.press ? dt / 1.1 : -dt * 2.4), 0, 1); if (fin.press && E.q >= 1) lightUp(); }
  function lightUp() { const f = fin; clearTimeout(timer); timer = 0; f.hold = f.press = false; f.lit = true; E.held = false; E.q = 0; buzz([12, 50, 24]); burst(E, V.W / 2, V.b.y + V.b.h / 2 - 10, 90); cheerFor = f.s; setTimeout(() => { if (fin !== f) return; f.after(); if (fin === f && !timer) finale('Jai', ''); }, 0); }

  // ---------------------------------------------------------------- the lamps answer a finger: which day is this?
  function point(e) {
    if (theme() !== 'lamps' || !V || V.key.slice(0, 2) !== 'sk' || !E.grid) return; const g = e.target.closest('.sc-gap'), out = $('scPick'); if (!g || !out) return;
    const x = e.clientX, y = e.clientY + scrollY; E.pt = { x, y }; E.wind = clamp((E.wind || 0) + (e.movementX || 0) * 0.06, -1, 1);
    let b = -1, m = 30; E.grid.P.forEach((q, i) => { const d = Math.hypot(q.x - x, q.y - y); if (d < m) { m = d; b = i; } });
    if (b < 0 || b === E.sel || V.D.length > E.grid.N) return; E.sel = b; buzz(4); const q = V.D[b];
    out.textContent = `Day ${b + 1}, ${dLong(q.d)}. ${q.st === 'done' ? 'Kept' : q.st === 'future' ? 'Still to come' : q.d === today() ? 'Today' : 'Not kept'}`; if (calm.matches) paintNow(1e3);
  }
  // small pictures of each theme, for Settings
  function thumbs() {
    document.querySelectorAll('canvas[data-th]').forEach((t) => { if (t.width === 320) return; t.width = 320; t.height = 200; const c = t.getContext('2d'), th = t.dataset.th; c.scale(2, 2);
      const lit = Array.from({ length: th === 'deepa' ? 1 : 24 }, (_, i) => i < 17); DRAW[th](c, { W: 160, H: 100, kind: 'hero', b: th === 'dawn' ? { y: 4, h: 92 } : th === 'lamps' ? { y: 0, h: 98 } : { y: 5, h: 90 }, p: th === 'dawn' ? 0.62 : th === 'lotus' ? 0.8 : 0.7, lit, next: -1, t: 2, dt: 1e3, e: {} }); });
  }

  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    let q = 0; const soon = () => { cancelAnimationFrame(q); q = requestAnimationFrame(sync); };
    addEventListener('resize', soon); document.addEventListener('visibilitychange', () => { if (!document.hidden && V) run(); });
    if (calm.addEventListener) calm.addEventListener('change', () => { stop(); soon(); });
    document.addEventListener('pointerdown', point); document.addEventListener('pointermove', point);
    addEventListener('DOMContentLoaded', () => { new MutationObserver(soon).observe($('layer'), { childList: true }); });
  }
  return { META, has, on, theme, sync, count, subject, finale, wick, thumbs, grid, share, close, get view() { return V; } };
})();
if (typeof module !== 'undefined') module.exports = Scenes;
