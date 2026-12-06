'use strict';
(() => {
  const $ = (id) => document.getElementById(id);
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const COARSE = matchMedia('(pointer: coarse)').matches;
  const NARROW = matchMedia('(max-width: 959.98px)');
  const dash = $('dash');
  const pre = $('pre');
  const nav = $('nav');

  // Inter (352 KB) loads after the first CT image (Pre-op: at once; otherwise at most 4 s): on a slow link it delays that image by about a second.
  // Until then "Inter Fallback" (Arial with Inter's metrics) holds the same layout.
  let fontAsked = false;
  function loadFont() {
    if (fontAsked || !window.FontFace || !document.fonts) return;
    fontAsked = true;
    const f = new FontFace('Inter', 'url(/fonts/InterVariable.woff2) format("woff2")', { weight: '100 900', display: 'swap' });
    f.load().then(() => {
      document.fonts.add(f);
      document.documentElement.classList.add('fi');
    }, () => {});
  }
  setTimeout(loadFont, 4000);

  /* ================= markers chart ================= */

  const T0 = Date.UTC(2026, 10, 1);
  const T1 = Date.UTC(2026, 11, 2);
  const D1 = Date.UTC(2026, 10, 3);
  const D2 = Date.UTC(2026, 10, 30);
  // ph: panel height. LDH gets the tallest panel: 260 vs 227 has to stay readable next to 2219.
  const MK = [
    { nm: 'LDH', u: 'U/L', ref: 227, refT: '227', max: 2485, ph: 40, padT: 15, padB: 18,
      pts: [{ v: 2219, t: '2219', hi: 1, pos: 'n' }, { v: 260, t: '260', hi: 1, pos: 'n', note: 1 }] },
    { nm: 'β-hCG', u: 'mUI/mL', ref: 6, refT: '6.0', max: 6.2, ph: 32, padT: 4, padB: 4,
      pts: [{ v: 2, t: '<2.0', lt: 1, pos: 'n' }, { v: 2, t: '<2.0', lt: 1, pos: 'n' }] },
    { nm: 'AFP', u: 'ng/mL', ref: 8.1, refT: '8.1', max: 9, ph: 40, padT: 4, padB: 0,
      pts: [{ v: 6, t: '6.0', pos: 's' }, { v: 4.6, t: '4.6', pos: 's' }] },
  ];
  const EV = [
    { t: Date.UTC(2026, 10, 7), l: 'Orquiectomía' },
    { t: Date.UTC(2026, 10, 17), l: 'TAC' },
  ];
  const SHORT = matchMedia('(min-width: 960px) and (max-height: 640px)');
  const chart = $('chart');
  const note = $('note');
  const tip = $('tip');
  let chartW = 0;
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const px = (v) => Math.round(v * 2) / 2;

  // SVG height 208 (200 on short desktop screens); style.css reserves it (.chart min-height) and places the PDF links (.axl)
  function renderChart() {
    const W = Math.floor(chart.clientWidth);
    if (!W || W === chartW) return;
    chartW = W;
    const x0 = 56;
    const x1 = W - 30;
    const X = (t) => x0 + ((t - T0) / (T1 - T0)) * (x1 - x0);
    const GAP = SHORT.matches ? 4 : 8;
    const s = [];
    const rows = [];
    let y = 15;
    for (const m of MK) {
      const top = y + m.padT;
      rows.push({ m, top, bot: top + m.ph });
      y = top + m.ph + m.padB + GAP;
    }
    const end = rows[rows.length - 1].bot + MK[MK.length - 1].padB;
    const H = end + 20;
    let noteAt = null;
    for (const ev of EV) {
      const ex = Math.round(X(ev.t)) + 0.5;
      s.push(`<line class="evl" x1="${ex}" x2="${ex}" y1="15" y2="${rows[rows.length - 1].bot}"/>`);
      s.push(`<text class="ev" x="${ex}" y="10" text-anchor="middle">${ev.l}</text>`);
    }
    for (const { m, top, bot } of rows) {
      const Y = (v) => bot - (v / m.max) * m.ph;
      s.push(`<text class="nm" x="0" y="${top + 9}">${m.nm}</text>`);
      s.push(`<text class="u" x="0" y="${top + 23}">${m.u}</text>`);
      const ry = Math.round(Y(m.ref)) + 0.5;
      const P = m.pts.map((p, k) => ({ ...p, x: px(X(k ? D2 : D1)), y: px(Y(p.v)) }));
      // zero baseline, unless the reference line already sits on it
      if (bot - ry > 6) s.push(`<line class="base" x1="${x0}" x2="${x1}" y1="${bot + 0.5}" y2="${bot + 0.5}"/>`);
      // the dashed limit line stops short of a point drawn on it (LDH 260 vs 227), so the dot is not read as cut by it
      let xa = x0;
      for (const p of P) {
        if (Math.abs(p.y - ry) >= 6) continue;
        if (p.x - 7 > xa) s.push(`<line class="refl" x1="${xa}" x2="${p.x - 7}" y1="${ry}" y2="${ry}"/>`);
        xa = p.x + 7;
      }
      s.push(`<line class="refl" x1="${xa}" x2="${x1 + 2}" y1="${ry}" y2="${ry}"/>`);
      s.push(`<text class="ref" x="${x1 + 6}" y="${ry + 3.5}">${m.refT}</text>`);
      s.push(`<line class="dl" x1="${P[0].x}" y1="${P[0].y}" x2="${P[1].x}" y2="${P[1].y}"/>`);
      for (const p of P) {
        s.push(p.lt
          ? `<circle class="pt lt" cx="${p.x}" cy="${p.y}" r="3.5"/>`
          : `<circle class="pt${p.hi ? ' hi' : ''}" cx="${p.x}" cy="${p.y}" r="4"/>`);
        const ly = p.pos === 's' ? p.y + 17 : p.y - 8;
        s.push(`<text class="v${p.hi ? ' hi' : ''}" x="${p.x}" y="${ly}" text-anchor="middle">${esc(p.t)}</text>`);
        if (p.note) noteAt = { x: p.x, y: bot };
      }
    }
    const old = chart.querySelector('svg');
    const tmp = document.createElement('div');
    tmp.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true" focusable="false">${s.join('')}</svg>`;
    if (old) old.replaceWith(tmp.firstChild);
    else chart.prepend(tmp.firstChild);
    if (noteAt) {
      note.style.top = noteAt.y + 6 + 'px';
      note.style.right = W - noteAt.x - 6 + 'px';
      note.hidden = false;
    }
  }
  new ResizeObserver(renderChart).observe(chart);
  SHORT.addEventListener('change', () => { chartW = 0; renderChart(); });

  /* tooltip for the fatty-liver note */
  let pinned = false;
  function placeTip() {
    const r = note.getBoundingClientRect();
    const vw = document.documentElement.clientWidth;
    const vh = window.innerHeight;
    const tw = tip.offsetWidth;
    const th = tip.offsetHeight;
    const left = clamp(r.left + r.width / 2 - tw / 2, 12, vw - 12 - tw);
    let top = r.bottom + 8;
    if (top + th > vh - 12) top = Math.max(12, r.top - 8 - th);
    tip.style.transform = `translate(${Math.round(left)}px,${Math.round(top)}px)`;
  }
  function showTip(pin) {
    pinned = pinned || !!pin;
    tip.hidden = false;
    note.setAttribute('aria-expanded', 'true');
    placeTip();
  }
  function hideTip() {
    pinned = false;
    tip.hidden = true;
    note.setAttribute('aria-expanded', 'false');
  }
  note.setAttribute('aria-expanded', 'false');
  note.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') showTip(false); });
  note.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && !pinned) hideTip(); });
  note.addEventListener('click', () => { if (pinned) hideTip(); else showTip(true); });
  note.addEventListener('focus', () => showTip(false));
  note.addEventListener('blur', hideTip);
  document.addEventListener('pointerdown', (e) => { if (!tip.hidden && e.target !== note) hideTip(); }, true);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !tip.hidden) hideTip(); });
  document.addEventListener('scroll', () => { if (!tip.hidden) hideTip(); }, true);
  window.addEventListener('resize', () => { if (!tip.hidden) hideTip(); });

  const repBtn = $('repBtn');
  const rep = $('rep');
  repBtn.addEventListener('click', () => {
    rep.hidden = !rep.hidden;
    repBtn.setAttribute('aria-expanded', String(!rep.hidden));
  });

  /* ================= lightbox ================= */

  const LB = (() => {
    const el = $('lb');
    const st = $('lbStage');
    const img = $('lbImg');
    const cap = $('lbCap');
    const prev = $('lbPrev');
    const next = $('lbNext');
    let items = [];
    let idx = 0;
    let W = 0;
    let H = 0;
    let fit = 1;
    let bw = 0;
    let bh = 0;
    let z = 1;
    let ox = 0;
    let oy = 0;
    let shiftY = 0;

    function apply() {
      img.style.transform = `translate(${ox}px,${oy}px) scale(${z})`;
      st.classList.toggle('z', z > 1.001);
    }
    function clampPan() {
      const w = bw * z;
      const h = bh * z;
      ox = w <= W ? (W - w) / 2 : clamp(ox, W - w, 0);
      oy = h <= H ? (H - h) / 2 + shiftY : clamp(oy, H - h, 0);
    }
    function layout() {
      const it = items[idx];
      W = st.clientWidth;
      H = st.clientHeight;
      const mx = W >= 700 ? 64 : 0;
      const top = W >= 700 ? 16 : 0;
      const bot = it.cap ? 40 : top;
      fit = Math.min((W - 2 * mx) / it.w, (H - top - bot) / it.h);
      bw = it.w * fit;
      bh = it.h * fit;
      img.style.width = bw + 'px';
      img.style.height = bh + 'px';
      z = 1;
      ox = (W - bw) / 2;
      shiftY = (top - bot) / 2;
      oy = (H - bh) / 2 + shiftY;
      apply();
    }
    function zoomAt(cx, cy, nz) {
      nz = clamp(nz, 1, 8);
      const k = nz / z;
      ox = cx - (cx - ox) * k;
      oy = cy - (cy - oy) * k;
      z = nz;
      clampPan();
      apply();
    }
    function toggleZoom(cx, cy) {
      if (z > 1.001) layout();
      else zoomAt(cx, cy, clamp(1 / fit, 2, 4));
    }
    function show(i) {
      idx = (i + items.length) % items.length;
      const it = items[idx];
      img.alt = it.alt;
      cap.textContent = it.cap || '';
      img.src = it.thumb || it.src;
      if (it.thumb) {
        const full = new Image();
        full.src = it.src;
        full.decode().then(() => { if (items[idx] === it && el.open) img.src = it.src; }, () => {});
        const nb = items[(idx + 1) % items.length];
        if (nb && nb !== it) new Image().src = nb.src;
      }
      layout();
    }
    function open(list, i) {
      items = list;
      prev.hidden = next.hidden = list.length < 2;
      document.documentElement.style.overflow = 'hidden';
      el.showModal();
      show(i);
    }
    el.addEventListener('close', () => {
      document.documentElement.style.overflow = '';
      img.removeAttribute('src');
    });
    $('lbX').addEventListener('click', () => el.close());
    prev.addEventListener('click', () => show(idx - 1));
    next.addEventListener('click', () => show(idx + 1));
    el.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const PAN = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
      if (PAN && z > 1.001) {
        ox += PAN[0] * 60;
        oy += PAN[1] * 60;
        clampPan();
        apply();
      } else if (e.key === 'ArrowLeft' && items.length > 1) show(idx - 1);
      else if (e.key === 'ArrowRight' && items.length > 1) show(idx + 1);
      else if (e.key === '+' || e.key === '=') zoomAt(W / 2, H / 2, z * 1.5);
      else if (e.key === '-' || e.key === '_') zoomAt(W / 2, H / 2, z / 1.5);
      else if (e.key === '0') layout();
      else return;
      e.preventDefault();
    });
    st.addEventListener('wheel', (e) => {
      e.preventDefault();
      const r = st.getBoundingClientRect();
      const dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1);
      zoomAt(e.clientX - r.left, e.clientY - r.top, z * Math.exp(-clamp(dy, -150, 150) * 0.004));
    }, { passive: false });

    const P = new Map();
    let g = null;
    let lastTap = null;
    const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    st.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      st.setPointerCapture(e.pointerId);
      P.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const r = st.getBoundingClientRect();
      if (P.size === 1) {
        g = { mode: 'drag', x0: e.clientX, y0: e.clientY, ox, oy, moved: false, type: e.pointerType };
        st.classList.add('drag');
      } else if (P.size === 2) {
        const [a, b] = [...P.values()];
        g = { mode: 'pinch', d0: dist(a, b) || 1, mx: (a.x + b.x) / 2 - r.left, my: (a.y + b.y) / 2 - r.top, z0: z, ox, oy, moved: true };
      }
    });
    st.addEventListener('pointermove', (e) => {
      const p = P.get(e.pointerId);
      if (!p || !g) return;
      p.x = e.clientX;
      p.y = e.clientY;
      if (g.mode === 'drag') {
        const dx = e.clientX - g.x0;
        const dy = e.clientY - g.y0;
        if (!g.moved && Math.hypot(dx, dy) > 6) g.moved = true;
        if (!g.moved) return;
        if (z > 1.001) {
          ox = g.ox + dx;
          oy = g.oy + dy;
          clampPan();
        } else if (items.length > 1) {
          ox = g.ox + dx;
        }
        apply();
      } else if (g.mode === 'pinch' && P.size === 2) {
        const r = st.getBoundingClientRect();
        const [a, b] = [...P.values()];
        const nz = clamp((g.z0 * dist(a, b)) / g.d0, 1, 8);
        const ux = (g.mx - g.ox) / g.z0;
        const uy = (g.my - g.oy) / g.z0;
        ox = (a.x + b.x) / 2 - r.left - ux * nz;
        oy = (a.y + b.y) / 2 - r.top - uy * nz;
        z = nz;
        clampPan();
        apply();
      }
    });
    function up(e) {
      if (!P.has(e.pointerId)) return;
      P.delete(e.pointerId);
      if (P.size) return;
      st.classList.remove('drag');
      const G = g;
      g = null;
      if (!G || G.mode !== 'drag' || e.type === 'pointercancel') { clampPan(); apply(); return; }
      const r = st.getBoundingClientRect();
      const cx = e.clientX - r.left;
      const cy = e.clientY - r.top;
      if (!G.moved) {
        if (G.type === 'mouse') {
          const inImg = cx >= ox && cx <= ox + bw * z && cy >= oy && cy <= oy + bh * z;
          if (inImg) toggleZoom(cx, cy);
          else if (z <= 1.001) el.close();
        } else {
          const t = e.timeStamp;
          if (lastTap && t - lastTap.t < 320 && Math.hypot(cx - lastTap.x, cy - lastTap.y) < 30) {
            lastTap = null;
            toggleZoom(cx, cy);
          } else lastTap = { t, x: cx, y: cy };
        }
        return;
      }
      const dx = e.clientX - G.x0;
      const dy = e.clientY - G.y0;
      if (z <= 1.001 && items.length > 1 && Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) show(idx + (dx < 0 ? 1 : -1));
      else if (z <= 1.001) layout();
    }
    st.addEventListener('pointerup', up);
    st.addEventListener('pointercancel', up);
    window.addEventListener('resize', () => { if (el.open) layout(); });
    return { open, el };
  })();

  const US_CAP = ['Derecho', 'Derecho · Doppler', 'Derecho · Doppler', 'Derecho · Doppler', 'Izquierdo', 'Izquierdo'];
  const US = US_CAP.map((c, k) => ({
    src: `docs/us-${k + 1}.jpg`, thumb: `docs/us-${k + 1}-t.jpg`, w: 2000, h: 1500, cap: c,
    alt: `Ecografía, testículo ${k < 4 ? 'derecho' : 'izquierdo'}${k > 0 && k < 4 ? ', Doppler' : ''}`,
  }));
  const BIO = [{ src: 'docs/biopsia.jpg', w: 980, h: 1347, cap: '', alt: 'Informe anatomopatológico, Citolab' }];
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-lb]');
    if (!b) return;
    if (b.dataset.lb === 'bio') LB.open(BIO, 0);
    else LB.open(US, +b.dataset.i || 0);
  });

  /* ================= CT viewer ================= */

  const V = (() => {
    const viewerEl = $('viewer');
    const stage = $('stage');
    const cv = $('cv');
    const ctx = cv.getContext('2d', { alpha: false });
    const scrub = $('scrub');
    const track = $('track');
    const tctx = track.getContext('2d');
    const knob = $('knob');
    const countEl = $('count');
    const winsEl = $('wins');
    const seriesEl = $('series');
    const resetBtn = $('reset');
    const fsBtn = $('fs');
    const oriL = $('oriL');
    const oriR = $('oriR');
    const hint = $('hint');
    function placeSeries() {
      if (NARROW.matches) viewerEl.append(seriesEl);
      else viewerEl.insertBefore(seriesEl, stage);
    }
    placeSeries();
    NARROW.addEventListener('change', placeSeries);

    const dm = navigator.deviceMemory;
    // decoded 512x512 bitmaps kept (about 1 MB each); phones get less whatever deviceMemory says
    const BUDGET = COARSE ? (dm >= 4 ? 160 : dm ? 100 : 120) : (dm >= 8 ? 400 : dm >= 4 ? 200 : dm ? 100 : 300);
    // compressed stack bytes kept in memory (bytes received); least recently viewed stacks are dropped beyond this.
    // Phones: the 37 MB lung series plus the four soft-tissue axial sets.
    const CBUDGET = COARSE ? 64e6 : 112e6;
    const MAXDEC = 4;
    const conn = navigator.connection;
    const FIXED = !!conn && (conn.type === 'wifi' || conn.type === 'ethernet');
    const BG_OK = !(conn && (conn.saveData || /(^|-)(2g|3g)$/.test(conn.effectiveType || '') || conn.type === 'cellular'))
      && !(COARSE && !FIXED);
    // background bytes per visit: 20 MB of small stacks until the user picks a series or window, then 60 MB
    // (desktops never report the link type, so a laptop on a phone hotspot is treated as metered)
    const bgCap = () => (FIXED ? Infinity : interest ? 60e6 : 20e6);
    const LABEL = { 202: 'Pulmón axial' }; // "Pulmón" alone collides with the lung window button

    let meta = null;
    let SER = [];
    let cur = null;
    let started = false;
    let jsonFails = 0;
    let pendingHash = null;
    let userActed = false;
    let interest = false; // the user picked a series or a window (scrolling the default stack does not count)
    let userWin = null; // window the user chose; a single-window series (lungs) does not change it
    const seenW = new Set(); // windows the user opened: the 37 MB lung stack is prefetched only after a lung view
    let bgBytes = 0;
    const stacks = new Map();
    const lastIdx = {};
    let lastZ = null;
    let zUser = false; // lastZ comes from the user (scrolling, or a link), not from a default slice
    const view = { z: 1, x: 0, y: 0 };
    let shown = null;
    let cw = 0;
    let ch = 0;
    let dpr = 1;
    let trackH = 0;
    let firstDrawn = false;
    let uid = 0;
    let reqSeq = 0;
    let bgHold = 0; // after a failed prefetch, other stacks wait too (offline would otherwise fail them all at once)
    let useSeq = 0;
    const stats = { draws: 0, misses: 0, decodes: 0, decMax: 0, decSum: 0, decFail: 0 };
    if (/[?&]perf(&|=|$)/.test(location.search)) {
      window.__ct = stats;
      stats.state = () => cur && ({
        series: cur.se.id, w: cur.w, i: cur.i, n: cur.st.n, have: cur.st.count, lru: lru.size, budget: BUDGET, bg: BG_OK, held: heldBytes(),
        approx, bgMB: +(bgBytes / 1e6).toFixed(1), interest, view: [+view.z.toFixed(2), Math.round(view.x), Math.round(view.y)], shownStack: shown && shown.st.se.id + '-' + shown.st.w, shownI: shown && shown.i,
        stacks: [...stacks.values()].filter((s) => s.state || s.got).map((s) => [s.se.id + '-' + s.w, s.state, s.count + '/' + s.n, s.fails ? 'fails ' + s.fails : '']),
      });
    }

    /* ---------- stacks + streaming ---------- */

    function Stack(se, w) {
      const f = se.files[w];
      this.uid = ++uid;
      this.se = se;
      this.w = w;
      this.url = 'ct/' + f.url;
      this.size = f.bytes;
      this.frames = f.frames;
      this.n = f.frames.length;
      this.order = Array.from({ length: this.n }, (_, i) => i).sort((a, b) => f.frames[a][0] - f.frames[b][0]);
      this.ends = this.order.map((i) => f.frames[i][0] + f.frames[i][1]);
      this.mid = this.order[0];
      this.have = new Uint8Array(this.n);
      this.dec = new Uint8Array(this.n); // 0 idle, 1 decoding, 2 undecodable, 3 waiting to retry
      this.bad = null;
      this.bmp = new Array(this.n).fill(null);
      this.count = 0;
      this.ptr = 0;
      this.got = 0; // bytes [0, got) received; a resumed download asks for Range: bytes=got-
      this.buf = null;
      this.state = 0; // 0 idle (maybe partial), 1 loading, 2 complete, 3 failed, waiting to retry
      this.fails = 0;
      this.retryAt = 0;
      this.ctl = null;
      this.stall = false;
      this.last = 0;
      this.req = 0;
      this.used = 0;
      this.dropped = false; // trimmed for memory: only the user selecting it again fetches it
    }
    function stackOf(se, w) {
      const k = se.id + '-' + w;
      let s = stacks.get(k);
      if (!s) stacks.set(k, (s = new Stack(se, w)));
      return s;
    }
    // bytes received, not the buffer allocated up front: untouched pages of a fresh buffer cost no memory
    function heldBytes() {
      let n = 0;
      for (const s of stacks.values()) if (s.buf) n += s.got;
      return n;
    }
    function add(s, v) {
      if (s.got + v.length > s.buf.length) {
        const nb = new Uint8Array(Math.max(s.got + v.length, (s.buf.length * 1.25) | 0));
        nb.set(s.buf.subarray(0, s.got));
        s.buf = nb;
      }
      s.buf.set(v, s.got);
      s.got += v.length;
      if (!cur || s !== cur.st) bgBytes += v.length;
      let added = 0;
      while (s.ptr < s.n && s.ends[s.ptr] <= s.got) {
        const j = s.order[s.ptr++];
        if (!s.have[j]) {
          s.have[j] = 1;
          s.count++;
          added++;
        }
      }
      if (added && cur && s === cur.st) {
        trackDirty = true;
        pump();
        invalidate(false);
      }
    }
    function complete(s) {
      s.state = 2;
      s.fails = 0;
      if (s.uid === 1) performance.mark('ct-full');
    }
    async function download(s) {
      // every byte is here (the stream was stopped before it reported done): asking for more would get a 416
      if (s.buf && s.got >= s.size) {
        complete(s);
        setTimeout(schedule, 0);
        return;
      }
      const ctl = new AbortController();
      s.ctl = ctl;
      s.state = 1;
      s.stall = false;
      s.last = performance.now();
      if (!s.buf) s.buf = new Uint8Array(s.size);
      const from = s.got;
      try {
        const opt = { signal: ctl.signal, priority: s === cur.st ? 'high' : 'low' };
        if (from) opt.headers = { Range: 'bytes=' + from + '-' };
        const res = await fetch(s.url, opt);
        if (!res.ok) throw new Error('HTTP ' + res.status);
        if (res.status === 206) {
          const m = /bytes (\d+)-/.exec(res.headers.get('Content-Range') || '');
          if (!m || +m[1] > from) throw new Error('range');
          s.got = +m[1];
        } else {
          // whole file (no Range asked, or the server ignored it): refill from byte 0, the bytes are identical
          s.got = 0;
          s.ptr = 0;
        }
        if (res.body && res.body.getReader) {
          const rd = res.body.getReader();
          for (;;) {
            const { done, value } = await rd.read();
            if (done) break;
            s.last = performance.now();
            add(s, value);
          }
        } else {
          add(s, new Uint8Array(await res.arrayBuffer()));
        }
        if (s.got < s.size) throw new Error('short');
        complete(s);
      } catch (err) {
        if (s.got >= s.size) {
          complete(s);
        } else if (ctl.signal.aborted && !s.stall) {
          s.state = 0; // stopped by schedule(); resumes from s.got later
        } else {
          s.state = 3;
          s.fails++;
          const d = Math.min(30000, 1000 * 2 ** Math.min(s.fails - 1, 5));
          s.retryAt = performance.now() + d;
          if (!cur || s !== cur.st) bgHold = s.retryAt;
          setTimeout(schedule, d + 20);
        }
      }
      if (s.ctl === ctl) s.ctl = null;
      schedule();
    }
    // The current stack downloads alone until it is complete. Then, only where background loading is allowed,
    // at most one other stack: one the user opened and left (latest first), else prefetch. Both must fit the
    // memory budget and the background byte cap. Everything else is aborted and keeps its bytes for a Range resume.
    function runnable(s, t) {
      if (s.state === 0) return true;
      return s.state === 3 && t >= s.retryAt && (s === cur.st || s.fails < 4);
    }
    const fits = (s, held, cap = CBUDGET) => s.state === 1 || (held + s.size - s.got <= cap && bgBytes + s.size - s.got <= bgCap());
    function schedule() {
      if (!cur) return;
      if (dash.hidden) {
        for (const s of stacks.values()) if (s.state === 1 && s.ctl) s.ctl.abort();
        return;
      }
      const t = performance.now();
      const c = cur.st;
      trim();
      let other = null;
      if (BG_OK && c.state === 2 && t >= bgHold) {
        const held = heldBytes();
        for (const s of stacks.values()) {
          if (s === c || !s.req || s.state === 2 || !(s.state === 1 || runnable(s, t)) || !fits(s, held)) continue;
          if (!other || s.req > other.req) other = s;
        }
        if (!other) other = bgNext(t, held);
      }
      for (const s of stacks.values()) if (s.state === 1 && s !== c && s !== other && s.ctl) s.ctl.abort();
      if (c.state !== 2 && runnable(c, t)) download(c);
      if (other && runnable(other, t)) download(other);
    }
    // spec order: the current series' other windows (not on phones), then the first window of the other series
    function bgOrder() {
      const out = [];
      if (!COARSE) for (const w of cur.se.win) if (w !== cur.w) out.push(stackOf(cur.se, w));
      for (const se of SER) if (se !== cur.se) out.push(stackOf(se, se.win[0]));
      return out;
    }
    function bgNext(t, held) {
      for (const s of bgOrder()) {
        if (s.state === 2 || s.dropped) continue;
        if (s.state === 1) return s;
        if (!runnable(s, t) || !fits(s, held, CBUDGET * 0.7)) continue;
        if (!interest && s.size > 6e6) continue; // idle visit: small stacks only
        if (s.size > 20e6 && !seenW.has(s.w)) continue; // the 37 MB lung stack waits for a lung view
        return s;
      }
      return null;
    }
    // drop compressed data of the least recently viewed stacks beyond CBUDGET; nothing fetches them again
    // in the background (s.req cleared, s.dropped set), so the budget cannot turn into repeated downloads
    function trim() {
      let held = heldBytes();
      if (held <= CBUDGET) return;
      const cand = [...stacks.values()]
        .filter((s) => s.buf && s !== cur.st && s.state !== 1 && !(shown && shown.st === s))
        .sort((a, b) => a.used - b.used);
      for (const s of cand) {
        if (held <= CBUDGET) break;
        held -= s.got;
        s.req = 0;
        s.dropped = true;
        for (let i = 0; i < s.n; i++) {
          if (!s.bmp[i]) continue;
          lru.delete(s.uid * 1000 + i);
          s.bmp[i].close();
          s.bmp[i] = null;
        }
        s.buf = null;
        s.have.fill(0);
        s.dec.fill(0);
        s.count = s.got = s.ptr = 0;
        s.state = 0;
        s.fails = 0;
      }
    }
    addEventListener('online', () => {
      for (const s of stacks.values()) if (s.state === 3) { s.fails = 0; s.retryAt = 0; }
      bgHold = 0;
      if (!meta) start();
      else schedule();
    });
    // a connection that silently stops delivering: abort and retry from where it stopped
    setInterval(() => {
      const t = performance.now();
      for (const s of stacks.values()) {
        if (s.state === 1 && s.ctl && t - s.last > 7000) {
          s.stall = true;
          s.ctl.abort();
        }
      }
    }, 2000);

    /* ---------- decoded bitmaps: LRU ---------- */

    const lru = new Map(); // key -> stack
    let inflight = 0;
    function put(s, i, b) {
      if (s.bmp[i]) { b.close(); return; }
      s.bmp[i] = b;
      lru.set(s.uid * 1000 + i, s);
      if (lru.size > BUDGET) evict();
    }
    function touch(s, i) {
      const k = s.uid * 1000 + i;
      if (lru.delete(k)) lru.set(k, s);
    }
    function evict() {
      for (const [k, s] of lru) {
        if (lru.size <= BUDGET) break;
        const i = k % 1000;
        if (shown && shown.b === s.bmp[i]) continue;
        if (cur && s === cur.st && Math.abs(i - cur.i) <= 24) continue;
        lru.delete(k);
        const b = s.bmp[i];
        s.bmp[i] = null;
        if (b) b.close();
      }
    }
    const want = (s, j) => j >= 0 && j < s.n && s.have[j] && !s.bmp[j] && !s.dec[j];
    function nearestHave(s, i) {
      for (let d = 0; d < s.n; d++) {
        if (i - d >= 0 && s.have[i - d] && s.dec[i - d] !== 2) return i - d;
        if (i + d < s.n && s.have[i + d] && s.dec[i + d] !== 2) return i + d;
      }
      return -1;
    }
    function pickDecode(s, i, dir) {
      if (want(s, i)) return i;
      if (!s.have[i] || s.dec[i] === 2) {
        const j = nearestHave(s, i);
        if (want(s, j)) return j;
      }
      for (let d = 1; d <= 24; d++) {
        if (want(s, i + dir * d)) return i + dir * d;
        if (d <= 8 && want(s, i - dir * d)) return i - dir * d;
      }
      if (lru.size + inflight >= BUDGET - 8) return -1;
      for (let d = 1; d < s.n; d++) {
        if (want(s, i + dir * d)) return i + dir * d;
        if (want(s, i - dir * d)) return i - dir * d;
      }
      return -1;
    }
    function decode(s, i) {
      s.dec[i] = 1;
      inflight++;
      const f = s.frames[i];
      const t0 = performance.now();
      createImageBitmap(new Blob([s.buf.subarray(f[0], f[0] + f[1])], { type: 'image/jpeg' }))
        .then((b) => {
          const dt = performance.now() - t0;
          stats.decodes++;
          stats.decSum += dt;
          if (dt > stats.decMax) stats.decMax = dt;
          s.dec[i] = 0;
          put(s, i, b);
          if (cur && s === cur.st && (!shown || shown.st !== s || Math.abs(i - cur.i) < Math.abs(shown.i - cur.i))) invalidate(true);
        }, () => {
          // undecodable frame (or a transient failure): retry twice with a pause, then skip it for good
          stats.decFail++;
          const bad = s.bad || (s.bad = new Uint8Array(s.n));
          bad[i]++;
          if (bad[i] >= 3) {
            s.dec[i] = 2;
            if (cur && s === cur.st) invalidate(true);
          } else {
            s.dec[i] = 3;
            setTimeout(() => {
              if (s.dec[i] !== 3) return;
              s.dec[i] = 0;
              pump();
            }, 500 * bad[i]);
          }
        })
        .then(() => {
          inflight--;
          pump();
        });
    }
    function pump() {
      if (!cur) return;
      while (inflight < MAXDEC) {
        const j = pickDecode(cur.st, cur.i, cur.dir);
        if (j < 0) break;
        decode(cur.st, j);
      }
    }

    /* ---------- drawing ---------- */

    let raf = 0;
    let imgDirty = true;
    let trackDirty = true;
    let uiKey = '';
    let moveT = -1e9;
    let hqTimer = 0;
    let approx = false;
    let holdKey = -1;
    let holdT = 0;
    let holdTimer = 0;
    let oriKey = '';
    function invalidate(img = true) {
      if (img) imgDirty = true;
      if (!raf) raf = requestAnimationFrame(frame);
    }
    // slice / zoom / pan changes draw with cheap smoothing; one 'high' redraw follows when input stops
    function moved() {
      moveT = performance.now();
      invalidate(true);
    }
    function frame() {
      raf = 0;
      if (!cur) return;
      if (imgDirty) draw();
      ui();
    }
    function nearestBmp(s, i) {
      if (s.bmp[i]) return i;
      for (let d = 1; d < s.n; d++) {
        if (i - d >= 0 && s.bmp[i - d]) return i - d;
        if (i + d < s.n && s.bmp[i + d]) return i + d;
      }
      return -1;
    }
    // body extent across the image (fractions of its width), from the first frame drawn of each series:
    // the coronal and sagittal frames carry wide black margins, and R / L belong at the body, not the frame
    const probe = document.createElement('canvas');
    probe.width = probe.height = 64;
    const pctx = probe.getContext('2d', { willReadFrequently: true });
    function extent(b) {
      pctx.drawImage(b, 0, 0, 64, 64);
      const d = pctx.getImageData(0, 0, 64, 64).data;
      let a = 64;
      let z = -1;
      for (let x = 0; x < 64; x++) {
        for (let y = 0; y < 64; y++) {
          if (d[(y * 64 + x) * 4] > 40) {
            if (a === 64) a = x;
            z = x;
            break;
          }
        }
      }
      return z < a ? [0, 1] : [a / 64, (z + 1) / 64];
    }
    function draw(force) {
      imgDirty = false;
      if (!cw || !ch) return;
      const s = cur.st;
      const j = nearestBmp(s, cur.i);
      const key = s.uid * 1000 + cur.i;
      if (key !== holdKey) {
        holdKey = key;
        holdT = performance.now();
      }
      // the exact frame is here and only decoding: keep the canvas as it is for up to 80 ms rather than flash
      // a dimmed or distant stand-in (decode() redraws when it lands)
      if (!force && firstDrawn && j !== cur.i && s.have[cur.i] && s.dec[cur.i] !== 2 && (j < 0 || Math.abs(j - cur.i) > 2)) {
        const left = holdT + 80 - performance.now();
        if (left > 0) {
          clearTimeout(holdTimer);
          holdTimer = setTimeout(() => invalidate(true), left + 1);
          approx = true; // the counter already shows the new slice: mark the frame on screen as a stand-in
          return;
        }
      }
      let b = null;
      let dim = false;
      if (j >= 0) {
        b = s.bmp[j];
        shown = { st: s, i: j, b };
        touch(s, j);
      } else if (shown && shown.b.width) {
        // nothing of this stack decoded yet: keep the previous image, dimmed, never as if it were this one
        b = shown.b;
        dim = true;
      }
      const ap = j !== cur.i && (j < 0 || !s.have[cur.i] || s.dec[cur.i] === 2 || Math.abs(j - cur.i) > 2);
      approx = ap;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#000';
      if (!b) {
        ctx.fillRect(0, 0, cw, ch);
        return;
      }
      stats.draws++;
      if (j !== cur.i) stats.misses++;
      const sc = Math.min(cw / b.width, ch / b.height) * view.z;
      const w = b.width * sc;
      const h = b.height * sc;
      const x = (cw - w) / 2 + view.x * dpr;
      const y = (ch - h) / 2 + view.y * dpr;
      // black only where the opaque image will not land (1 px under its edges, which it blends over)
      const L = Math.max(0, Math.floor(x) + 1);
      const T = Math.max(0, Math.floor(y) + 1);
      const R = Math.min(cw, Math.ceil(x + w) - 1);
      const B = Math.min(ch, Math.ceil(y + h) - 1);
      if (dim || R <= L || B <= T) ctx.fillRect(0, 0, cw, ch);
      else {
        if (T > 0) ctx.fillRect(0, 0, cw, T);
        if (B < ch) ctx.fillRect(0, B, cw, ch - B);
        if (L > 0) ctx.fillRect(0, T, L, B - T);
        if (R < cw) ctx.fillRect(R, T, cw - R, B - T);
      }
      // 'high' costs about 5 ns per device pixel on the main thread: past ~1.8 Mpx (high-density screens, where
      // bilinear is close to it anyway) the settle redraw would be a long task, so it is skipped
      const hq = Math.min(w, cw) * Math.min(h, ch) <= 1.8e6;
      const fast = hq && performance.now() - moveT < 150;
      clearTimeout(hqTimer);
      if (fast) hqTimer = setTimeout(() => invalidate(true), 170);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = hq && !fast ? 'high' : 'low';
      ctx.globalAlpha = dim ? 0.3 : 1;
      ctx.drawImage(b, x, y, w, h);
      ctx.globalAlpha = 1;
      // R / L at the body's edges, kept inside the stage
      const se = dim ? shown.st.se : s.se;
      if (!se.ext) se.ext = extent(b);
      const sw = cw / dpr;
      const l = Math.round(clamp((x + se.ext[0] * w) / dpr - 22, 8, sw / 2 - 30));
      const r = Math.round(clamp(sw - (x + se.ext[1] * w) / dpr - 22, 8, sw / 2 - 30));
      const ok = l + ',' + r;
      if (ok !== oriKey) {
        oriKey = ok;
        oriL.style.transform = `translate(${l}px,-50%)`;
        oriR.style.transform = `translate(${-r}px,-50%)`;
      }
      if (!firstDrawn && !dim) {
        firstDrawn = true;
        performance.mark('ct-first');
        loadFont();
      }
    }
    function drawTrack() {
      trackDirty = false;
      const H = track.height;
      const W = track.width;
      if (!H || !W) return;
      const s = cur.st;
      const n = s.n;
      tctx.fillStyle = '#1b1b1f';
      tctx.fillRect(0, 0, W, H);
      // loaded slices stand out while the stack streams in; a complete stack is a quiet rail
      tctx.fillStyle = s.count < n ? '#74747d' : '#5a5a62';
      let a = -1;
      for (let i = 0; i <= n; i++) {
        const on = i < n && s.have[i];
        if (on && a < 0) a = i;
        else if (!on && a >= 0) {
          const y0 = Math.floor((a / n) * H);
          const y1 = Math.max(y0 + 1, Math.ceil((i / n) * H));
          tctx.fillRect(0, y0, W, y1 - y0);
          a = -1;
        }
      }
    }
    function ui() {
      const s = cur.st;
      const k = cur.i + '/' + s.n + '/' + trackH + (approx ? '~' : '');
      if (k !== uiKey) {
        uiKey = k;
        // "≈": the slice on screen is a stand-in until the requested one arrives
        countEl.textContent = (approx ? '≈ ' : '') + (cur.i + 1) + ' / ' + s.n;
        scrub.setAttribute('aria-valuemax', s.n);
        scrub.setAttribute('aria-valuenow', cur.i + 1);
        scrub.setAttribute('aria-valuetext', cur.i + 1 + ' de ' + s.n);
        knob.style.transform = `translateY(${(((cur.i + 0.5) / s.n) * trackH).toFixed(1)}px)`;
        if (knob.hidden) knob.hidden = false;
      }
      const def = view.z === 1 && !view.x && !view.y;
      if (resetBtn.hidden !== def) {
        if (def && document.activeElement === resetBtn) fsBtn.focus({ preventScroll: true });
        resetBtn.hidden = def;
      }
      if (trackDirty) drawTrack();
    }

    const ro = new ResizeObserver((entries) => {
      for (const e of entries) {
        const cr = e.contentRect;
        if (e.target === stage) {
          const dp = e.devicePixelContentBoxSize && e.devicePixelContentBoxSize[0];
          let w = dp ? dp.inlineSize : Math.round(cr.width * devicePixelRatio);
          let h = dp ? dp.blockSize : Math.round(cr.height * devicePixelRatio);
          // backing store capped near 2 Mpx: on high-density screens a bigger one misses frames while slices
          // change, and a 512 px slice stretched by CSS looks the same
          const k = Math.sqrt(2e6 / (w * h || 1));
          if (k < 1) {
            w = Math.round(w * k);
            h = Math.round(h * k);
          }
          dpr = cr.width ? w / cr.width : devicePixelRatio;
          if (cv.width !== w) cv.width = w;
          if (cv.height !== h) cv.height = h;
          cw = w;
          ch = h;
          if (cur && w && h) draw(true);
        } else if (e.target === track) {
          const r = window.devicePixelRatio || 1;
          trackH = cr.height;
          track.width = Math.max(1, Math.round(cr.width * r));
          track.height = Math.max(1, Math.round(cr.height * r));
          trackDirty = true;
          if (cur) ui();
        }
      }
    });
    try { ro.observe(stage, { box: 'device-pixel-content-box' }); } catch (err) { ro.observe(stage); }
    ro.observe(track);

    /* ---------- state changes ---------- */

    const zOf = (se, i) => se.z.a * i + se.z.b;
    let hashT = 0;
    function writeHash() {
      clearTimeout(hashT);
      hashT = 0;
      if (!userActed || !cur || dash.hidden) return;
      const h = '#tac=' + cur.se.id + ',' + cur.w + ',' + (cur.i + 1);
      if (location.hash === h) return;
      try { history.replaceState(null, '', h); } catch (err) { /* rate limited */ }
    }
    // trailing debounce: Safari allows ~100 history calls per 30 s
    function saveHash() {
      if (!userActed) return;
      clearTimeout(hashT);
      hashT = setTimeout(writeHash, 600);
    }
    // before leaving for Pre-op: the dashboard's history entry keeps the latest state
    function flushHash() {
      if (hashT) writeHash();
    }
    function acted() {
      if (!userActed) {
        userActed = true;
        saveHash();
      }
      if (!hint.classList.contains('off') && !document.documentElement.classList.contains('nohint')) {
        hint.classList.add('off');
        try { localStorage.setItem('ct-hint', '1'); } catch (err) { /* private mode */ }
      }
    }
    function setSlice(i, dir) {
      if (!cur) return;
      i = clamp(Math.round(i), 0, cur.st.n - 1);
      if (i === cur.i) return;
      cur.dir = dir || (i > cur.i ? 1 : -1);
      cur.i = i;
      lastIdx[cur.se.id] = i;
      if (cur.se.z) {
        lastZ = zOf(cur.se, i);
        zUser = true;
      }
      pump();
      moved();
      saveHash();
    }
    const step = (d) => cur && setSlice(cur.i + d, Math.sign(d));

    // window: the one asked for, else the one the user last chose (if this series has it), else the first
    function select(se, w, i) {
      if (!se.files[w]) w = userWin && se.files[userWin] ? userWin : se.win[0];
      const s = stackOf(se, w);
      const newSeries = !cur || cur.se !== se;
      const explicit = typeof i === 'number' && !Number.isNaN(i);
      if (!explicit) {
        if (!cur) i = s.mid;
        else if (!newSeries) i = cur.i;
        else {
          // same level as the last axial view once the user has moved; from the untouched default slice only
          // when that level lands well inside this stack (the default sits at the lower end of the lung series)
          const j = se.z && lastZ !== null ? Math.round((lastZ - se.z.b) / se.z.a) : NaN;
          if (!Number.isNaN(j) && (zUser || (j >= 0.1 * s.n && j <= 0.9 * s.n))) i = j;
          else if (lastIdx[se.id] !== undefined) i = lastIdx[se.id];
          else i = s.mid;
        }
      }
      i = clamp(i, 0, s.n - 1);
      // anatomical level shared by the axial series; kept through clamps until the user scrolls
      if (se.z && (explicit || lastZ === null)) {
        lastZ = zOf(se, i);
        if (explicit) zUser = true;
      }
      cur = { se, w, st: s, i, dir: cur ? cur.dir : 1 };
      lastIdx[se.id] = i;
      if (newSeries) {
        view.z = 1;
        view.x = view.y = 0;
        [...seriesEl.children].forEach((b, k) => b.setAttribute('aria-pressed', SER[k] === se ? 'true' : 'false'));
        buildWins();
        const sag = se.plane === 'sag';
        oriL.textContent = sag ? 'A' : 'R';
        oriR.textContent = sag ? 'P' : 'L';
      } else {
        [...winsEl.children].forEach((b) => b.setAttribute('aria-pressed', b.dataset.w === w ? 'true' : 'false'));
      }
      cv.setAttribute('aria-label', 'TAC ' + (LABEL[se.id] || se.label) + (se.win.length > 1 ? ', ' + meta.windows[w].label : ''));
      s.req = ++reqSeq;
      s.used = ++useSeq;
      s.dropped = false;
      if (s.state === 3) { s.fails = 0; s.retryAt = 0; }
      schedule();
      pump();
      trackDirty = true;
      uiKey = '';
      invalidate(true);
      saveHash();
    }
    // a user choice: unlocks the larger background prefetch
    function pick(se, w) {
      interest = true;
      if (w && se.win.length > 1) userWin = w;
      select(se, w);
      seenW.add(cur.w);
    }
    function buildWins() {
      winsEl.textContent = '';
      const ws = cur.se.win;
      winsEl.hidden = ws.length < 2;
      for (const w of ws) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'wb';
        b.dataset.w = w;
        b.textContent = meta.windows[w].label;
        b.title = meta.windows[w].label + ' (' + w.toUpperCase() + ')';
        b.setAttribute('aria-pressed', w === cur.w ? 'true' : 'false');
        winsEl.append(b);
      }
    }
    winsEl.addEventListener('click', (e) => {
      const b = e.target.closest('.wb');
      if (!b || !cur) return;
      acted();
      pick(cur.se, b.dataset.w);
    });
    function buildSeries() {
      SER.forEach((se, k) => {
        const b = document.createElement('button');
        b.type = 'button';
        const prev = SER[k - 1];
        const gap = prev && (prev.win.length !== se.win.length || (prev.plane === 'ax' && se.plane !== 'ax'));
        const label = LABEL[se.id] || se.label;
        b.className = 'se' + (gap ? ' gap' : '');
        b.style.setProperty('--k', k);
        b.title = label + ' (' + (k + 1) + ')';
        b.setAttribute('aria-label', label);
        b.setAttribute('aria-pressed', 'false');
        const th = document.createElement('span');
        th.className = 'th';
        const lb = document.createElement('span');
        lb.className = 'sl';
        lb.textContent = label;
        b.append(th, lb);
        b.addEventListener('click', () => { acted(); pick(se); });
        seriesEl.append(b);
      });
    }

    /* ---------- zoom / pan ---------- */

    function clampPan() {
      const b = shown && shown.b;
      const r = stage.getBoundingClientRect();
      const bw = b && b.width ? b.width : 512;
      const bh = b && b.height ? b.height : 512;
      const sc = Math.min(r.width / bw, r.height / bh) * view.z;
      const mx = Math.max(0, (bw * sc - r.width) / 2) + r.width * 0.4;
      const my = Math.max(0, (bh * sc - r.height) / 2) + r.height * 0.4;
      view.x = clamp(view.x, -mx, mx);
      view.y = clamp(view.y, -my, my);
    }
    function zoomAt(cx, cy, f) {
      const r = stage.getBoundingClientRect();
      const ax = cx - r.left - r.width / 2;
      const ay = cy - r.top - r.height / 2;
      const z = clamp(view.z * f, 0.5, 10);
      const k = z / view.z;
      view.x = ax - (ax - view.x) * k;
      view.y = ay - (ay - view.y) * k;
      view.z = z;
      if (Math.abs(z - 1) < 0.01 && Math.abs(view.x) < 1 && Math.abs(view.y) < 1) { view.z = 1; view.x = view.y = 0; }
      clampPan();
      moved();
    }
    function zoomCenter(f) {
      const r = stage.getBoundingClientRect();
      zoomAt(r.left + r.width / 2, r.top + r.height / 2, f);
    }
    function resetView() {
      view.z = 1;
      view.x = view.y = 0;
      invalidate(true);
    }
    resetBtn.addEventListener('click', () => { acted(); resetView(); });

    /* ---------- wheel ---------- */

    // Notched mouse wheels: one slice per notch (Chrome may merge several notches into one event,
    // then the delta is a multiple of the notch size seen twice in a row). Touchpads: accumulate pixels.
    // A delta >= 40 px counts as touchpad only when it grows smoothly out of a running touchpad gesture.
    // A small delta after a pause always moves one slice: macOS reports a slow wheel notch as ~4 px.
    let acc = 0;
    let unit = 0;
    let lastBig = 0;
    let lastWheel = -1e9;
    let prevA = 0;
    let pad = false;
    function onWheel(e) {
      e.preventDefault();
      if (!cur) return;
      acted();
      if (e.ctrlKey || e.metaKey) {
        const dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1);
        const k = Math.abs(dy) < 50 ? 0.01 : 0.0015;
        zoomAt(e.clientX, e.clientY, Math.exp(-clamp(dy, -120, 120) * k));
        return;
      }
      const dy = e.deltaY || e.deltaX;
      if (!dy) return;
      const t = e.timeStamp;
      const gap = t - lastWheel;
      lastWheel = t;
      const a = Math.abs(dy);
      const pa = prevA;
      prevA = a;
      if (gap > 1000) {
        unit = lastBig = 0;
        pad = false;
      }
      if (e.deltaMode === 1 || e.deltaMode === 2) {
        acc = 0;
        pad = false;
        step(Math.sign(dy) * (e.deltaMode === 2 ? 10 : Math.max(1, Math.round(a / 3))));
        return;
      }
      if (a >= 40 && !(pad && gap < 100 && a <= 3 * pa)) {
        pad = false;
        acc = 0;
        let n = 1;
        if (unit) {
          const q = a / unit;
          if (q > 1.5 && Math.abs(q - Math.round(q)) < 0.05) n = Math.round(q);
        }
        if (Math.abs(a - lastBig) < 0.5) unit = unit ? Math.min(unit, a) : a;
        lastBig = a;
        step(Math.sign(dy) * n);
        return;
      }
      pad = true;
      if (gap > 100) {
        acc = 0;
        step(Math.sign(dy));
        return;
      }
      if (acc && Math.sign(acc) !== Math.sign(dy)) acc = 0;
      acc += dy;
      const n = Math.trunc(acc / 34);
      if (n) {
        acc -= n * 34;
        step(n);
      }
    }
    stage.addEventListener('wheel', onWheel, { passive: false });
    scrub.addEventListener('wheel', onWheel, { passive: false });

    /* Safari trackpad pinch */
    let gz = 1;
    stage.addEventListener('gesturestart', (e) => { e.preventDefault(); gz = view.z; });
    stage.addEventListener('gesturechange', (e) => {
      e.preventDefault();
      if (pts.size) return;
      acted();
      zoomAt(e.clientX, e.clientY, (gz * e.scale) / view.z);
    });
    stage.addEventListener('gestureend', (e) => e.preventDefault());

    /* ---------- pointers ---------- */

    const pts = new Map();
    let mode = null;
    let g = null;
    let lastTap = null;
    let lastType = 'mouse';
    function centerRel(x, y) {
      const r = stage.getBoundingClientRect();
      return [x - r.left - r.width / 2, y - r.top - r.height / 2];
    }
    function pinchStart() {
      const [a, b] = [...pts.values()];
      const [mx, my] = centerRel((a.x + b.x) / 2, (a.y + b.y) / 2);
      return { d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, cx: (mx - view.x) / view.z, cy: (my - view.y) / view.z, z0: view.z };
    }
    stage.addEventListener('pointerdown', (e) => {
      if (!cur || e.target.closest('button')) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      acted();
      lastType = e.pointerType;
      stage.focus({ preventScroll: true });
      stage.setPointerCapture(e.pointerId);
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t0: e.timeStamp });
      if (e.pointerType !== 'touch') {
        mode = 'pan';
        g = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y };
        stage.classList.add('drag');
      } else if (pts.size === 1) {
        mode = 'slice';
        g = { y: e.clientY, acc: 0 };
      } else if (pts.size === 2) {
        mode = 'pinch';
        g = pinchStart();
      } else {
        mode = 'none';
      }
    });
    stage.addEventListener('pointermove', (e) => {
      const p = pts.get(e.pointerId);
      if (!p) return;
      p.x = e.clientX;
      p.y = e.clientY;
      if (mode === 'pan') {
        view.x = g.vx + (e.clientX - g.x);
        view.y = g.vy + (e.clientY - g.y);
        clampPan();
        moved();
      } else if (mode === 'slice') {
        g.acc += g.y - e.clientY;
        g.y = e.clientY;
        const n = Math.trunc(g.acc / 7);
        if (n) {
          g.acc -= n * 7;
          step(n);
        }
      } else if (mode === 'pinch' && pts.size === 2) {
        const [a, b] = [...pts.values()];
        const z = clamp((g.z0 * Math.hypot(a.x - b.x, a.y - b.y)) / g.d0, 0.5, 10);
        const [mx, my] = centerRel((a.x + b.x) / 2, (a.y + b.y) / 2);
        view.z = z;
        view.x = mx - g.cx * z;
        view.y = my - g.cy * z;
        clampPan();
        moved();
      }
    });
    function pointerEnd(e) {
      const p = pts.get(e.pointerId);
      if (!p) return;
      pts.delete(e.pointerId);
      if (mode === 'pan') stage.classList.remove('drag');
      if (e.pointerType === 'touch' && e.type === 'pointerup' && mode === 'slice' && !pts.size) {
        const mv = Math.hypot(e.clientX - p.x0, e.clientY - p.y0);
        if (mv < 10 && e.timeStamp - p.t0 < 300) {
          if (lastTap && e.timeStamp - lastTap.t < 320 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 30) {
            lastTap = null;
            if (view.z !== 1 || view.x || view.y) resetView();
            else zoomAt(e.clientX, e.clientY, 2.5);
          } else {
            lastTap = { t: e.timeStamp, x: e.clientX, y: e.clientY };
          }
        }
      }
      mode = pts.size ? 'none' : null;
    }
    stage.addEventListener('pointerup', pointerEnd);
    stage.addEventListener('pointercancel', pointerEnd);
    stage.addEventListener('dblclick', (e) => {
      if (lastType === 'touch' || e.target.closest('button')) return;
      resetView();
    });

    /* ---------- scrubber ---------- */

    // Touch: a drag that starts on the knob scrubs; elsewhere the column scrolls the page and a tap jumps
    let scrubbing = false;
    let tap = null;
    function scrubTo(y) {
      const r = track.getBoundingClientRect();
      if (!r.height) return;
      setSlice(Math.floor(clamp((y - r.top) / r.height, 0, 0.99999) * cur.st.n));
    }
    function nearKnob(y) {
      const r = track.getBoundingClientRect();
      return Math.abs(y - (r.top + ((cur.i + 0.5) / cur.st.n) * r.height)) <= 24;
    }
    scrub.addEventListener('touchstart', (e) => {
      if (cur && e.touches.length === 1 && nearKnob(e.touches[0].clientY)) e.preventDefault();
    }, { passive: false });
    scrub.addEventListener('pointerdown', (e) => {
      if (!cur || (e.pointerType === 'mouse' && e.button !== 0)) return;
      if (e.pointerType === 'touch' && !nearKnob(e.clientY)) {
        tap = { id: e.pointerId, y: e.clientY };
        return;
      }
      acted();
      scrubbing = true;
      scrub.setPointerCapture(e.pointerId);
      scrubTo(e.clientY);
    });
    scrub.addEventListener('pointermove', (e) => {
      if (scrubbing) scrubTo(e.clientY);
      else if (tap && Math.abs(e.clientY - tap.y) > 10) tap = null;
    });
    scrub.addEventListener('pointerup', (e) => {
      if (tap && tap.id === e.pointerId) {
        acted();
        scrubTo(e.clientY);
      }
      tap = null;
      scrubbing = false;
    });
    scrub.addEventListener('pointercancel', () => {
      tap = null;
      scrubbing = false;
    });

    /* ---------- fullscreen ---------- */

    const FS_IN = 'M2.5 6V2.5H6M10 2.5h3.5V6M13.5 10v3.5H10M6 13.5H2.5V10';
    const FS_OUT = 'M6 2.5V6H2.5M13.5 6H10V2.5M10 13.5V10h3.5M2.5 10H6v3.5';
    const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
    function syncFs() {
      const on = !!fsEl() || viewerEl.classList.contains('fs');
      fsBtn.querySelector('path').setAttribute('d', on ? FS_OUT : FS_IN);
      fsBtn.setAttribute('aria-label', on ? 'Salir de pantalla completa' : 'Pantalla completa');
      fsBtn.title = (on ? 'Salir de pantalla completa' : 'Pantalla completa') + ' (F)';
    }
    // iPhone has no element fullscreen: pin the viewer over the page, and put the page back where it was
    let fsScroll = 0;
    function fakeFs(on) {
      if (on) fsScroll = window.scrollY;
      viewerEl.classList.toggle('fs', on);
      document.documentElement.style.overflow = on ? 'hidden' : '';
      if (!on) window.scrollTo(0, fsScroll);
      syncFs();
    }
    function toggleFs() {
      if (fsEl()) {
        (document.exitFullscreen || document.webkitExitFullscreen).call(document);
        return;
      }
      if (viewerEl.classList.contains('fs')) { fakeFs(false); return; }
      const req = viewerEl.requestFullscreen || viewerEl.webkitRequestFullscreen;
      if (!req) { fakeFs(true); return; }
      const p = req.call(viewerEl);
      if (p && p.catch) p.catch(() => fakeFs(true));
    }
    fsBtn.addEventListener('click', () => { acted(); toggleFs(); });
    document.addEventListener('fullscreenchange', syncFs);
    document.addEventListener('webkitfullscreenchange', syncFs);

    /* ---------- keyboard ---------- */

    // where the last click or touch landed (null: none yet). A click on the column's text leaves focus on
    // body; the keys then belong to the column, not the viewer
    let ptrViewer = null;
    document.addEventListener('pointerdown', (e) => { ptrViewer = viewerEl.contains(e.target); }, true);
    document.addEventListener('keydown', (e) => {
      if (!cur || dash.hidden || LB.el.open || e.defaultPrevented) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      // only when focus is in the viewer (or nowhere, on desktop, before a click elsewhere): elsewhere the keys
      // scroll the page or column
      const a = document.activeElement;
      const inViewer = viewerEl.contains(a) || viewerEl.contains(e.target) || viewerEl.classList.contains('fs') || !!fsEl();
      const nowhere = (!a || a === document.body || a === document.documentElement) && ptrViewer !== false;
      if (!inViewer && !(nowhere && !NARROW.matches)) return;
      const k = e.key;
      let used = true;
      const PAN = e.shiftKey && view.z > 1 && { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[k];
      if (PAN) {
        view.x += PAN[0] * 40;
        view.y += PAN[1] * 40;
        clampPan();
        moved();
      } else if (k === 'ArrowUp' || k === 'ArrowLeft') step(-1);
      else if (k === 'ArrowDown' || k === 'ArrowRight') step(1);
      else if (k === 'PageUp') step(-10);
      else if (k === 'PageDown') step(10);
      else if (k === 'Home') setSlice(0, -1);
      else if (k === 'End') setSlice(cur.st.n - 1, 1);
      else if (k === '+' || k === '=') zoomCenter(1.25);
      else if (k === '-' || k === '_') zoomCenter(0.8);
      else if (k === '0') resetView();
      else if (k === 'f' || k === 'F') toggleFs();
      else if (k === 'Escape' && viewerEl.classList.contains('fs')) fakeFs(false);
      else if (/^[tph]$/i.test(k) && cur.se.files[k.toLowerCase()]) pick(cur.se, k.toLowerCase());
      else if (/^[1-9]$/.test(k) && SER[+k - 1]) pick(SER[+k - 1]);
      else used = false;
      if (used) {
        e.preventDefault();
        acted();
      }
    });

    /* ---------- start ---------- */

    async function start() {
      if (started || meta) return;
      started = true;
      let j = null;
      try {
        // the inline script in <head> starts this request before style.css and app.js arrive
        const early = window.CTJ;
        window.CTJ = null;
        j = early ? await early : null;
        if (!j) {
          // a response that stalls is aborted and retried (with a longer wait each time, for slow links)
          const c = new AbortController();
          const to = setTimeout(() => c.abort(), 12000 * 2 ** Math.min(jsonFails, 3));
          try {
            const r = await fetch('ct/ct.json', { signal: c.signal });
            if (!r.ok) throw new Error('HTTP ' + r.status);
            j = await r.json();
          } finally {
            clearTimeout(to);
          }
        }
      } catch (err) {
        j = null;
      }
      if (!j || !j.series) {
        started = false;
        jsonFails++;
        setTimeout(start, Math.min(30000, 1000 * 2 ** Math.min(jsonFails - 1, 5)));
        return;
      }
      performance.mark('ct-json');
      meta = j;
      SER = j.series;
      buildSeries();
      const h = pendingHash;
      const hs = h && SER.find((x) => x.id === h.id);
      const se = hs || SER[0];
      if (hs && se.win.length > 1 && se.files[h.w]) userWin = h.w;
      select(se, hs && se.files[h.w] ? h.w : se.win[0], hs ? h.i : undefined);
    }
    function applyHash(id, w, i) {
      if (!meta) { pendingHash = { id, w, i }; return; }
      const se = SER.find((x) => x.id === id);
      if (!se) return;
      if (cur && cur.se === se && cur.w === w && cur.i === i) return;
      if (se.win.length > 1 && se.files[w]) userWin = w;
      select(se, w, i);
    }
    return { start, applyHash, flushHash, saveHash, wake: () => schedule() };
  })();

  /* ================= routing ================= */

  let fromDash = false;
  function route() {
    const h = location.hash;
    const isPre = h === '#pre';
    dash.hidden = isPre;
    pre.hidden = !isPre;
    nav.textContent = isPre ? 'Volver' : 'Pre-op';
    nav.setAttribute('href', isPre ? '#' : '#pre');
    if (!tip.hidden) hideTip();
    V.wake(); // Pre-op stops the CT downloads; back on the dashboard they resume
    if (isPre) {
      window.scrollTo(0, 0);
      loadFont();
      return;
    }
    const m = /^#tac=(\w+),([a-z]),(\d+)$/.exec(h);
    if (m) V.applyHash(m[1], m[2], +m[3] - 1);
    else V.saveHash(); // back from Pre-op without the old entry: write the viewer state again
    V.start();
  }
  nav.addEventListener('click', (e) => {
    if (location.hash === '#pre') {
      if (fromDash) {
        e.preventDefault();
        history.back();
      }
    } else {
      V.flushHash();
      fromDash = true;
    }
  });
  window.addEventListener('hashchange', route);
  route();
})();
