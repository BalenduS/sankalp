/* The page reader: plain pages that swipe, with a slider. A verse is never cut across two pages.
   Pages.split is the page-filling rule, kept free of the screen so it can be tested (tests/pages.test.js). */
const Pages = (() => {
  // blocks: [{ h: height, pad: space under it, brk: start a new page here, solo: has a page to itself }] → [[first, last], ...]
  function split(blocks, H) {
    const out = []; let a = 0, used = 0;
    blocks.forEach((b, i) => {
      const alone = i > a && (b.brk || b.solo || blocks[i - 1].solo);
      if (i > a && (alone || used + b.h - (b.pad || 0) > H)) { out.push([a, i - 1]); a = i; used = 0; }
      used += b.h;
    });
    if (blocks.length) out.push([a, blocks.length - 1]);
    return out;
  }
  // "॥ 12 ॥" at the end of a verse moves to the margin
  function cutNo(html) { let n = null; const t = html.replace(/॥\s*(\d+)\s*॥/, (m, x) => { n = +x; return '॥'; }); return { n, t }; }
  function span(nums) { const a = nums[0], b = nums[nums.length - 1]; return !nums.length ? '' : a === b ? `Verse ${a}` : `Verses ${a} to ${b}`; }

  let G = null; // the open book: { s, pages, n }
  const $ = (id) => document.getElementById(id);
  const row = (html, say, mean) => {
    const iti = (html.match(/<div class="iti">.*?<\/div>/) || [''])[0], { n, t } = cutNo(html.replace(iti, ''));
    const lines = t.replace(/\s+([।॥])/g, '\u00a0$1').split(/<br\s*\/?>/).map((x) => x.trim()).filter(Boolean).map((x) => `<span class="pg-l">${x}</span>`).join('');
    return { n, html: `<div class="pg-r"><span class="pg-n">${n ?? ''}</span><div class="pg-t">${say ? `<small>${say}</small>` : ''}${lines}${iti}${mean ? `<p class="pg-mean">${mean}</p>` : ''}</div></div>` };
  };
  const meaningBtn = (key) => `<button class="btn sm pg-m" data-act="mean" data-id="${key}">${S.script === 'tel' ? 'అర్థం' : 'Meaning'}</button>`;

  // flow: for the Scroll view, where a verse's meaning can sit under it ('' is off, 'en', 'te')
  function blocksOf(title, units, doneBtn, flow) {
    const B = [], li = flow === 'te' ? 1 : 0;
    const mean = (key, i) => { const v = flow && key && NG_MEANING[key].v[i]; return v ? esc(v[li]) : ''; };
    units.forEach((u, i) => {
      let head = '';
      if (u.pre) head += `<div class="pg-pre">${u.pre}</div>`;
      if (u.part) head += `<div class="pg-pre">${u.part}</div>`;
      const first = !i && !u.solo && !u.part, op = u.open || '';
      if (first && !(op && op.includes(title))) head += `<h1 class="pg-h">${title}</h1>`;
      if (op) head += first && !op.includes(title) ? `<div class="pg-op">${op}</div>` : `<h1 class="pg-h">${op}</h1>`;
      if (flow === undefined && u.mkey && (u.solo || !i)) head += meaningBtn(u.mkey);
      const say = u.say !== undefined ? u.say : u.cls === 'verse' ? (u.head || '') : (u.cont ? '' : u.label || '');
      const rows = u.gv ? u.gv.map((g, j) => row(g, '', mean(u.mkey, j))) : [row(u.html, say, mean(u.mkey, i))];
      B.push({ u: i, solo: !!u.solo, brk: !!(u.part && i), name: u.name || '', nums: u.solo ? [] : rows.map((r) => r.n).filter((x) => x != null), html: (head ? `<div class="pg-hd">${head}</div>` : '') + rows.map((r) => r.html).join('') });
    });
    B.push({ u: units.length - 1, end: true, nums: [], name: B.length ? B[B.length - 1].name : '', solo: false,
      html: `<div class="pg-hd"><button class="btn primary block pg-done" data-act="reader-done">${doneBtn}</button></div>` });
    return B;
  }

  function open(s, title, units, doneBtn, atStart, settings, right) {
    const one = Scenes.on(); // over a scene, one verse at a time
    const c = logOf(s.id, today()), again = G && $('pgs') && G.id === s.id;
    $('layer').innerHTML = `<div class="reader pg ${one ? 'one ' : ''}${S.script === 'tel' ? 'tel' : ''} ${S.rset ? 'show-set' : ''}">
      <header style="padding-top:calc(var(--safeT) + 10px)"><button class="btn sm line" data-act="close-reader" aria-label="Close">✕</button>
        <div class="ttl">${esc(s.title)}</div>${right}</header>
      ${settings}
      <div class="pgs" id="pgs" tabindex="0" aria-label="${esc(s.title)}"></div>
      <div class="sc-gap" aria-hidden="true"></div>
      <footer><div class="pg-w"><span id="pgWhere" aria-live="polite"></span><span>${s.daily_target > 1 ? `${esc((s.unit || 'paath').replace(/^./, (x) => x.toUpperCase()))} ${Math.min(c + 1, s.daily_target)} of ${s.daily_target}` : ''}</span></div>
        <input type="range" id="pgBar" min="0" step="1" value="0" aria-label="Page"></footer></div>`;
    const blocks = blocksOf(title, units, doneBtn);
    if (one) blocks.forEach((b) => { if (!b.end) b.brk = true; });
    G = { id: s.id, blocks, pages: [], p: 0, one, fs: one ? 1.2 : 1 };
    if (atStart) S.pagePos = null;
    fill();
    const box = $('pgs'), bar = $('pgBar'), me = G;
    let raf = 0;
    box.addEventListener('scroll', () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { if (G === me && box.clientWidth) mark(Math.round(box.scrollLeft / box.clientWidth)); }); }, { passive: true });
    bar.addEventListener('input', () => { box.scrollTo({ left: +bar.value * box.clientWidth }); mark(+bar.value); });
    // tap near an edge to turn the page
    box.addEventListener('click', (e) => {
      if (e.target.closest('button,a') || S.rset) return;
      const r = box.getBoundingClientRect(), x = (e.clientX - r.left) / r.width; if (x < 0.2) turn(-1); else if (x > 0.8) turn(1);
    });
    // the text's own typeface can arrive after the first measure: fill the pages again once it has
    if (!again && document.fonts && document.fonts.status !== 'loaded') document.fonts.ready.then(() => { if (G === me && $('pgs')) fill(); });
  }

  // the whole text in one column, set like the pages
  function flow(title, units, doneBtn) {
    const has = units.some((u) => u.mkey), now = has ? LS.get('flowMean', S.script === 'tel' ? 'te' : 'en') : '';
    const pick = has ? `<div class="pg-hd pg-pick"><span id="fmLab">Meaning</span><div class="seg" role="group" aria-labelledby="fmLab">${[['', 'Off'], ['en', 'English'], ['te', 'తెలుగు']].map(([id, l]) => `<button class="${now === id ? 'on' : ''}" aria-pressed="${now === id}" data-act="flow-mean" data-id="${id}">${l}</button>`).join('')}</div></div>` : '';
    return `<div class="pg-in ${now ? 'has-mean' : ''}" style="font-size:${S.fs}px">${pick}${blocksOf(title, units, doneBtn, now).map((b) => `<div class="pg-b${b.solo || b.brk ? ' pg-sec' : ''}">${b.html}</div>`).join('')}</div>`;
  }
  function fill() {
    const box = $('pgs'); if (!box || !box.clientWidth) return;
    const keepU = S.pagePos && S.pagePos.id === G.id ? S.pagePos.u : 0;
    const wrap = (inner, fs, extra = '') => `<section class="pg-p"${extra}><div class="pg-in" style="font-size:${fs}px">${inner}</div></section>`;
    box.classList.add('meas');
    box.innerHTML = wrap(G.blocks.map((b) => `<div class="pg-b${b.solo ? ' solo' : ''}">${b.html}</div>`).join(''), S.fs * G.fs);
    const moving = G.one && !matchMedia('(prefers-reduced-motion: reduce)').matches; if (moving) words(box);
    // a title too wide for the page gets smaller, so that a word is not broken
    const hs = []; box.querySelectorAll('.pg-h').forEach((h) => { h.style.whiteSpace = 'nowrap'; const r = h.scrollWidth > h.clientWidth + 1 ? Math.max(0.66, h.clientWidth / h.scrollWidth) * 0.99 : 1; h.style.whiteSpace = ''; h.style.fontSize = r < 1 ? (1.55 * r).toFixed(3) + 'em' : ''; hs.push(h.style.fontSize); });
    const sec = box.firstChild, cs = getComputedStyle(sec), H = sec.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    const els = [...sec.querySelectorAll('.pg-b')], pad = els.length ? parseFloat(getComputedStyle(els[0]).paddingBottom) : 0;
    const size = els.map((e, i) => ({ h: e.getBoundingClientRect().height, pad, brk: G.blocks[i].brk, solo: G.blocks[i].solo }));
    // over a scene, a text with long verses takes most of the picture's room, so that its type need not shrink far
    const rd = box.closest('.reader'); if (G.one && !rd.classList.contains('tight') && size.some((x) => x.h - pad > H * 1.25)) { rd.classList.add('tight'); return fill(); }
    // the closing button may sit under a mantra that has its page to itself, when there is room
    const n = size.length; if (n > 1 && size[n - 2].solo && size[n - 2].h + size[n - 1].h - pad <= H) { size[n - 2].h += size[n - 1].h; size.pop(); }
    G.pages = split(size, H).map(([a, b]) => [a, size.length < n && b === size.length - 1 ? n - 1 : b]);
    box.innerHTML = G.pages.map(([a, b], i) => {
      const inner = G.blocks.slice(a, b + 1).map((x, j) => `<div class="pg-b" data-u="${x.u}">${x.html}</div>`).join('');
      return wrap(inner, S.fs * G.fs, ` data-p="${i}"`);
    }).join('');
    box.querySelectorAll('.pg-h').forEach((h, i) => { h.style.fontSize = hs[i]; });
    box.classList.remove('meas'); if (moving) words(box);
    // a mantra taller than the page gets smaller type, so that it stays on one screen
    box.querySelectorAll('.pg-p').forEach((e) => { let f = 1; while (f > 0.6 / G.fs && e.scrollHeight > e.clientHeight + 1) { f -= 0.03; e.firstChild.style.fontSize = (S.fs * G.fs * f).toFixed(1) + 'px'; } });
    const bar = $('pgBar'); bar.max = Math.max(1, G.pages.length - 1); bar.style.visibility = G.pages.length > 1 ? 'visible' : 'hidden';
    let p = G.pages.findIndex(([a, b]) => G.blocks[b].u >= keepU); if (p < 0) p = 0;
    box.scrollLeft = p * box.clientWidth; G.p = -1; mark(p);
  }
  // each word of a verse in a span of its own, so that the words can arrive one after another
  function words(box) { box.querySelectorAll('.pg-p').forEach((page) => {
    let i = 0; const texts = [], walk = (n) => n.childNodes.forEach((c) => (c.nodeType === 3 ? texts.push(c) : walk(c))); page.querySelectorAll('.pg-l').forEach(walk);
    texts.forEach((n) => { const f = document.createDocumentFragment(); n.data.split(/([ \n]+)/).forEach((w) => { if (!w) return; if (/^[ \n]+$/.test(w)) return f.append(w); const s = document.createElement('span'); s.className = 'w'; s.style.setProperty('--i', Math.min(i++, 22)); s.textContent = w; f.append(s); }); n.replaceWith(f); });
  }); }
  const share = () => (!G || G.pages.length < 2 ? 1 : Math.max(0, G.p) / (G.pages.length - 1)); // how much has been read
  function label(p) {
    const [a, b] = G.pages[p], B = G.blocks.slice(a, b + 1), nums = B.flatMap((x) => x.nums), N = G.pages.length;
    const name = B[0].name; if (B[0].solo) return name ? `${name}, ${p + 1} of ${G.blocks.filter((x) => x.solo).length}` : `Page ${p + 1} of ${N}`;
    const v = span(nums); return name ? (v ? `${name}, ${v.toLowerCase()}` : name) : v || (N < 2 ? '' : !p ? 'Opening' : p === N - 1 ? 'Closing' : `Page ${p + 1} of ${N}`);
  }
  function mark(p) {
    p = Math.max(0, Math.min(G.pages.length - 1, p)); if (p === G.p) return; const was = G.p; G.p = p;
    const bar = $('pgBar'); bar.value = p; bar.style.setProperty('--f', G.pages.length > 1 ? p / (G.pages.length - 1) : 0);
    const t = label(p); $('pgWhere').textContent = t; bar.setAttribute('aria-valuetext', t);
    if (was >= 0) { S.pagePos = { id: G.id, u: G.blocks[G.pages[p][0]].u }; if (navigator.vibrate) navigator.vibrate(6); }
    document.querySelectorAll('.pg-p').forEach((e, i) => { e.inert = i !== p; e.classList.toggle('cur', i === p); });
    Scenes.sync();
  }
  function turn(d) { const box = $('pgs'); if (!box) return; const p = Math.max(0, Math.min(G.pages.length - 1, G.p + d));
    box.scrollTo({ left: p * box.clientWidth, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }
  if (typeof window !== 'undefined') {
    let t = 0; window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => { if (G && $('pgs')) fill(); }, 150); });
    // the Aa panel closes when you tap away from it
    document.addEventListener('click', (e) => { if (!S.rset || !document.querySelector('.reader') || e.target.closest('.rset,.aa')) return;
      S.rset = false; document.querySelector('.reader').classList.remove('show-set'); document.querySelector('[data-act=rset]')?.setAttribute('aria-expanded', 'false'); });
  }
  return { open, flow, share, turn, split, cutNo, span };
})();
if (typeof module !== 'undefined') module.exports = Pages;
