/* Sing along: plays a stotra's recording in YouTube's own player and marks each word as it is sung.
   Data is in songs.js. Uses S, LS, esc, toTelugu, logOf, today and openReader from index.html. */
const Sing = (() => {
  let G = null; // the open session
  const $ = (id) => document.getElementById(id);
  const set = Object.assign({ mode: 'song', rate: 1, off: 0 }, (() => { try { return JSON.parse(localStorage.getItem('sk.sing')) || {}; } catch { return {}; } })());
  const keep = () => LS.set('sing', set);
  const has = (s) => !!(s && window.SONGS && SONGS[s.kind]);
  const sad = () => S.data.sadhanas.find((x) => x.id === G.id);

  // Telugu writes the nasal before a stop as anusvara, which belongs to the piece before it
  function teluguLine(words) {
    const t = words.map((w) => toTelugu(w[0]));
    for (let i = 1; i < t.length; i++) if (t[i][0] === 'ం') { t[i - 1] += 'ం'; t[i] = t[i].slice(1); }
    return t;
  }
  function loadApi(ok, fail) {
    if (window.YT && YT.Player) return ok();
    window.onYouTubeIframeAPIReady = ok; $('ytapi')?.remove();
    const s = document.createElement('script'); s.id = 'ytapi'; s.src = 'https://www.youtube.com/iframe_api'; s.onerror = fail; document.head.appendChild(s);
  }
  function stop() {
    if (!G) return false;
    clearInterval(G.tick); try { G.p && G.p.destroy && G.p.destroy(); } catch {}
    try { G.wake && G.wake.release(); } catch {}
    G = null; return true;
  }
  function open(id) {
    stop();
    const s = S.data.sadhanas.find((x) => x.id === id); if (!has(s)) return;
    try { S.pf && S.pf.destroy(); } catch {} S.pf = null;
    S.reader = id;
    const song = SONGS[s.kind], me = G = { id, song, seq: song.seq, k: 0, base: 0, at: 0, raw: -1, state: -1, ready: false };
    me.end = me.seq.map((q, i) => { const n = me.seq[i + 1], e = song.ends[q[0]]; return e !== undefined && (!n || n[0] !== q[0]) ? e : n[2]; });
    const verses = [...new Set(song.play.map((x) => x[0]))];
    $('layer').innerHTML = `<div class="reader sg">
      <header style="padding-top:calc(var(--safeT) + 10px)"><button class="btn sm line" data-act="close-reader" aria-label="Close">✕</button>
        <div class="ttl">${esc(s.title)}</div>
        <div class="seg" role="group" aria-label="Script"><button data-sg="script" data-v="dev">अ</button><button data-sg="script" data-v="tel">అ</button></div></header>
      <div class="sg-yt" id="sgYt"><span>Loading the recording…</span></div>
      <div class="sg-now" id="sgNow" aria-live="off"></div><div class="sg-turn" id="sgTurn"><i></i></div>
      <div class="sg-body" id="sgBody">
        <div class="sg-head"><b id="sgWhere"></b><div class="seg" role="group" aria-label="Verse">${verses.map((v) => `<button data-sg="verse" data-v="${v}">${v + 1}</button>`).join('')}</div></div>
        <div id="sgLines"></div>
        <button class="btn block sg-done" data-act="reader-done">✓ ${esc((s.unit || 'paath').replace(/^./, (c) => c.toUpperCase()))} complete · ${Math.min(logOf(id, today()) + 1, s.daily_target)} of ${s.daily_target}</button>
        <button class="btn line block" data-act="read" data-id="${id}">Read without music</button>
        <div class="sg-off"><span>Highlight out of step?</span><button class="btn sm line" data-sg="off" data-v="-0.1">Earlier</button><span id="sgOff"></span><button class="btn sm line" data-sg="off" data-v="0.1">Later</button></div>
        <p class="sg-by">${esc(song.by)}<br><a href="https://youtu.be/${song.yt}" target="_blank" rel="noopener">Open on YouTube</a></p>
      </div>
      <footer><div class="seg wide" role="group" aria-label="Practice">${[['song', 'Full song'], ['line', 'Line by line'], ['word', 'Word by word']].map((m) => `<button data-sg="mode" data-v="${m[0]}">${m[1]}</button>`).join('')}</div>
        <div class="sg-row"><button class="btn line" data-sg="back" aria-label="Back">‹</button><button class="btn primary" data-sg="play" id="sgPlay">Play</button><button class="btn line" data-sg="next" aria-label="Next">›</button><button class="btn line" data-sg="rate" id="sgRate" aria-label="Speed"></button></div></footer></div>`;
    document.querySelector('.reader.sg').addEventListener('click', onClick);
    state(); draw(true);
    const fail = () => { if (G === me) $('sgYt').innerHTML = `<span>The recording did not load. Check your connection.<br><a href="https://youtu.be/${song.yt}" target="_blank" rel="noopener">Open it on YouTube</a></span>`; };
    loadApi(() => {
      if (G !== me) return;
      $('sgYt').innerHTML = '<div id="sgPlayer"></div>';
      me.p = new YT.Player('sgPlayer', { videoId: song.yt, width: '100%', height: '100%', playerVars: { playsinline: 1, rel: 0, start: Math.max(0, Math.floor(me.seq[0][2]) - 2) },
        events: { onReady: () => { me.ready = true; me.p.setPlaybackRate(set.rate); }, onError: fail,
          onStateChange: (e) => { if (G !== me) return; me.state = e.data; if (e.data === 1) { me.raw = -1; if (me.p.getPlaybackRate() !== set.rate) me.p.setPlaybackRate(set.rate); } state(); } } });
    }, fail);
    if (navigator.wakeLock) navigator.wakeLock.request('screen').then((w) => { if (G === me) me.wake = w; else w.release(); }).catch(() => {});
    me.tick = setInterval(tick, 60);
  }
  function onClick(e) {
    const w = e.target.closest('[data-w]');
    if (w) { const [l, c] = w.dataset.w.split('.').map(Number), now = G.song.play[G.seq[G.k][0]], v = now[0];
      const p = now[1] === l ? G.seq[G.k][0] : G.song.play.findIndex((x) => x[0] === v && x[1] === l);
      return go(G.seq.findIndex((z) => z[0] === p && z[1] === c)); }
    const b = e.target.closest('[data-sg]'); if (!b) return; const v = b.dataset.v;
    switch (b.dataset.sg) {
      case 'script': S.script = v; LS.set('script', v); state(); draw(true); break;
      case 'verse': go(G.seq.findIndex((q) => G.song.play[q[0]][0] === +v)); break;
      case 'mode': set.mode = v; keep(); endTurn(); state(); if (playing()) go(first(G.k)); break;
      case 'off': set.off = Math.max(-2, Math.min(2, +(set.off + +v).toFixed(1))); keep(); state(); break;
      case 'rate': { const r = [1, 0.75, 0.5]; set.rate = r[(r.indexOf(set.rate) + 1) % 3]; keep(); if (G.ready) G.p.setPlaybackRate(set.rate); state(); break; }
      case 'back': move(-1); break;
      case 'next': move(1); break;
      case 'play': {
        if (!G.ready) return;
        if (G.turn || playing()) { endTurn(); G.p.pauseVideo(); return; }
        const t = est(), q = G.seq[G.k];
        if (set.mode !== 'song' || t < G.seq[0][2] - 6 || t < q[2] - 0.5 || t > G.end[G.k]) go(first(G.k)); else G.p.playVideo();
      }
    }
  }
  const playing = () => G && (G.state === 1 || G.state === 3);
  // YouTube reports its clock a few times a second; run our own between reports
  function est() {
    const r = G.p && G.p.getCurrentTime ? G.p.getCurrentTime() || 0 : 0, n = performance.now();
    if (G.hold) { if (n < G.hold && Math.abs(r - G.base) > 1) return G.base; G.hold = 0; }
    if (r !== G.raw) { G.raw = r; G.base = r; G.at = n; }
    return G.state === 1 ? G.base + Math.min(1, (n - G.at) / 1000) * set.rate : G.base;
  }
  const line = (k) => G.seq[k][0];
  function first(k) { if (set.mode !== 'word') while (k > 0 && line(k - 1) === line(k)) k--; return k; }
  function last(k) { if (set.mode !== 'word') while (k < G.seq.length - 1 && line(k + 1) === line(k)) k++; return k; }
  function go(k) {
    endTurn(); G.k = k; G.gap = false; const t = Math.max(0, G.seq[k][2] - 0.08);
    G.base = t; G.raw = -1; G.at = performance.now(); G.hold = G.at + 1500; draw();
    if (G.ready) { G.p.seekTo(t, true); G.p.playVideo(); }
  }
  function move(d) { let k; if (d > 0) { k = last(G.k) + 1; if (k >= G.seq.length) k = 0; } else k = first(Math.max(0, first(G.k) - 1)); go(k); }
  function endTurn() { if (!G || !G.turn) return; G.turn = null; $('sgTurn').classList.remove('on'); state(); }
  function tick() {
    if (!G || !G.ready) return;
    if (!$('sgPlay')) { stop(); return; }
    if (G.turn) { const f = (performance.now() - G.turn.at) / G.turn.ms; document.querySelector('#sgTurn i').style.width = Math.min(100, f * 100) + '%'; if (f >= 1) go(G.turn.k); return; }
    if (!playing()) return;
    const t = est() - set.off;
    if (set.mode !== 'song') {
      const a = first(G.k), b = last(G.k);
      if (est() >= G.end[b] - 0.02) { G.p.pauseVideo(); G.turn = { k: a, at: performance.now(), ms: Math.max(1500, (G.end[b] - G.seq[a][2]) * 1100 / set.rate) }; $('sgTurn').classList.add('on'); state(); return; }
      let k = a; while (k < b && t >= G.seq[k + 1][2]) k++; G.k = k; draw(); return;
    }
    let k = 0; while (k < G.seq.length - 1 && t >= G.seq[k + 1][2] - 0.05) k++;
    G.over = k === G.seq.length - 1 && t > G.end[k];
    G.gap = t < G.seq[0][2] - 0.6 || t > G.end[k]; G.k = G.gap && t > G.end[k] && !G.over ? k + 1 : k; draw();
  }
  function state() {
    if (!G || !$('sgPlay')) return;
    const on = { mode: set.mode, script: S.script };
    document.querySelectorAll('.sg [data-sg=mode],.sg [data-sg=script]').forEach((b) => { const y = b.dataset.v === on[b.dataset.sg]; b.classList.toggle('on', y); b.setAttribute('aria-pressed', y); });
    $('sgPlay').textContent = G.turn ? 'Your turn' : playing() ? 'Pause' : 'Play';
    $('sgRate').textContent = set.rate + '×'; $('sgOff').textContent = (set.off > 0 ? '+' : '') + set.off.toFixed(1) + ' s';
  }
  function draw(all) {
    const q = G.seq[G.k], [v, l] = G.song.play[q[0]], L = G.song.lines[v], w = L[l].w[q[1]], te = S.script === 'tel', gap = G.gap && playing();
    const key = G.k + '|' + gap + '|' + G.over; if (!all && key === G.shown) return;
    const moved = all || G.line !== q[0]; G.shown = key; G.line = q[0];
    if (all || G.verse !== v) {
      G.verse = v;
      $('sgLines').innerHTML = L.map((x, li) => { const t = te ? teluguLine(x.w) : x.w.map((c) => c[0]);
        return `<p class="sg-ln" data-l="${li}" lang="${te ? 'te' : 'sa'}">${x.w.map((c, ci) => `<span data-w="${li}.${ci}">${esc(t[ci])}</span>${c[4] ? ' ' : '<wbr>'}`).join('')}${x.end ? `<b>${x.end[0] === '-' ? '' : ' '}${esc(te ? toTelugu(x.end) : x.end)}</b>` : ''}</p>`; }).join('');
      document.querySelectorAll('.sg [data-sg=verse]').forEach((b) => { b.classList.toggle('on', +b.dataset.v === v); b.setAttribute('aria-pressed', +b.dataset.v === v); });
    }
    document.querySelectorAll('.sg-ln').forEach((e) => e.classList.toggle('on', +e.dataset.l === l));
    document.querySelectorAll('.sg-ln [data-w]').forEach((e) => e.classList.toggle('cur', !gap && e.dataset.w === l + '.' + q[1]));
    const same = G.song.play.map((x, i) => [x, i]).filter(([x]) => x[0] === v && x[1] === l), n = same.findIndex(([, i]) => i === q[0]) + 1;
    $('sgWhere').textContent = same.length > 1 ? `Refrain, ${n} of ${same.length}` : `Line ${l + 1}`;
    $('sgNow').innerHTML = gap ? `<div class="m">${G.over ? 'End of the stavam' : 'Music'}</div>${G.over ? '' : `<div class="r">Next: ${esc(w[2])}</div>`}`
      : `<div class="w">${esc(te ? toTelugu(w[1]) : w[1])}</div><div class="r">${esc(w[2])}</div><div class="m">${esc(w[3])}</div>`;
    if (moved) { const e = document.querySelector('.sg-ln.on'), box = $('sgBody'), r = e.getBoundingClientRect(), b = box.getBoundingClientRect();
      if (r.top < b.top + 4 || r.bottom > b.bottom - 4) box.scrollBy({ top: r.top - b.top - 14, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }
  }
  return { has, open, stop, teluguLine };
})();
