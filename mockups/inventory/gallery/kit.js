// Shared data, UI pieces and the callout engine for the inventory mock-ups.
// Every page uses the same party, pool and numbers, so the mock-ups compare like for like.
// Weights in kg. Capacity rule from the loot-pressure plan: slowdown past the party's total
// capacity, hard limit at 1.5x. All numbers are placeholders.
{
const IT = {
  pistol: {n:'Pistol', k:'weapon', cat:'gear', kg:.9, cal:'9mm', dmg:3, rng:8, mag:6, ap:4, v:40, d:'Reliable sidearm. Takes 9mm.'},
  rifle: {n:'Rifle', k:'weapon', cat:'gear', kg:4, cal:'rifle', dmg:4, rng:12, mag:5, ap:5, v:90, d:'Hunting rifle. Long reach.'},
  carbine: {n:'Carbine', k:'weapon', cat:'gear', kg:2.6, cal:'9mm', dmg:3, rng:10, mag:15, ap:4, v:70, d:'Pistol-calibre carbine: more reach, same ammo as the pistols.'},
  crowbar: {n:'Crowbar', k:'melee', cat:'gear', kg:2, dmg:3, rng:1, ap:4, v:8, d:'Melee. Subdues instead of killing.'},
  vest: {n:'Padded vest', k:'armor', cat:'gear', kg:3, arm:1, v:30, d:'Takes 1 off every hit.'},
  plate: {n:'Plate carrier', k:'armor', cat:'gear', kg:7.5, arm:2, v:80, d:'Takes 2 off every hit. Heavy.'},
  r9: {n:'9mm rounds', k:'ammo', cat:'ammo', kg:.012, cal:'9mm', v:1, d:'Fits the pistols and the carbine.'},
  rr: {n:'Rifle rounds', k:'ammo', cat:'ammo', kg:.025, cal:'rifle', v:2, d:'Fits the rifle.'},
  sh: {n:'12-gauge shells', k:'ammo', cat:'ammo', kg:.04, cal:'12ga', v:1.5, d:'Nothing in the party fires these.'},
  med: {n:'Medkit', k:'medkit', cat:'medical', kg:.5, heal:5, ap:3, v:25, d:'Heals 5 HP for 3 AP.'},
  wire: {n:'Copper wire', k:'salvage', cat:'salvage', kg:1.2, v:6, d:'Trade goods.'},
  batt: {n:'Car battery', k:'salvage', cat:'salvage', kg:9, v:20, d:'Trade goods. Very heavy.'},
  scrap: {n:'Scrap metal', k:'salvage', cat:'salvage', kg:.8, v:2, d:'Trade goods.'},
  tools: {n:'Toolbox', k:'salvage', cat:'salvage', kg:4.5, v:30, d:'Trade goods.'},
};
const CAL = {'9mm':{n:'9mm', c:'var(--c9)', ammo:'r9'}, rifle:{n:'Rifle', c:'var(--cr)', ammo:'rr'}, '12ga':{n:'12-gauge', c:'var(--c12)', ammo:'sh'}};
const CAT = {gear:{n:'Gear', c:'var(--kg)'}, ammo:{n:'Ammo', c:'var(--ka)'}, medical:{n:'Medical', c:'var(--km)'}, salvage:{n:'Salvage', c:'var(--ks)'}};
const ICON = {
  pistol:'<path d="M3 7h16l2 2v3h-8l-1.2 1.2V15l-2.3 5H5.7L7.4 13H3z"/>',
  rifle:'<path d="M1 10h13l2-1.2h7V11h-5l-1.4 1.3h-3.4l-2 1-1 3.4H7.3l.9-3.6H1z"/>',
  carbine:'<path d="M2 9.5h12.5l2-1h5.5v2.4h-4.4L15.5 13h-2.8l-1.9 4.5H7.6L9.3 13H2z"/>',
  crowbar:'<path d="M4.5 21.5 3 20 15.8 5.3c1.6-1.9 4.9-1.4 5.2 1.3l-2 .3c-.2-1-1.3-1.2-1.8-.5z"/>',
  vest:'<path d="M8 2.5 12 6l4-3.5 3.5 2.6-.9 4.4V21H5.4V9.5L4.5 5.1zM9.8 7.7v3.6h4.4V7.7L12 9.5z"/>',
  plate:'<path d="M8 2.5 12 6l4-3.5 3.5 2.6-.9 4.4V21H5.4V9.5L4.5 5.1z"/><path fill="#0006" d="M8 10h8v8H8z"/>',
  r9:'<path d="M4 9.5a2 2 0 0 1 4 0V20H4zM10 9.5a2 2 0 0 1 4 0V20h-4zM16 9.5a2 2 0 0 1 4 0V20h-4z"/>',
  rr:'<path d="M6 7.5 8 3l2 4.5V21H6zM14 7.5 16 3l2 4.5V21h-4z"/>',
  sh:'<path d="M4 6h6v11H4zM14 6h6v11h-6z"/><path d="M3.5 17h7v3h-7zM13.5 17h7v3h-7z" opacity=".6"/>',
  med:'<path d="M9 3.5h6V7h-1.6V5.2h-2.8V7H9z"/><path fill-rule="evenodd" d="M3 7h18v13H3zm7.6 3.2v2.4H8.2v2.8h2.4v2.4h2.8v-2.4h2.4v-2.8h-2.4v-2.4z"/>',
  wire:'<path fill-rule="evenodd" d="M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18zm0 2.4a6.6 6.6 0 1 0 0 13.2 6.6 6.6 0 0 0 0-13.2zm0 2.6a4 4 0 1 1 0 8 4 4 0 0 1 0-8zm0 2.3a1.7 1.7 0 1 0 0 3.4 1.7 1.7 0 0 0 0-3.4z"/>',
  batt:'<path d="M2.5 8h19v12h-19zM5.5 5h3.5v3H5.5zM15 5h3.5v3H15z"/>',
  scrap:'<path d="m4 14 3.2-7.5 5 2.2L16.4 4.5 21 10.8l-3.3 3 1.2 6.3-7.3-1.2-4.5 2.4z"/>',
  tools:'<path d="M2.5 10h19v10h-19zM8 10V5.5h8V10h-2.2V7.7h-3.6V10z"/>',
};
const PARTY = [
  {id:'ana', n:'Ana', hp:9, max:12, cap:15, w:'pistol', ld:4, arm:null, q:[{id:'r9', n:12}, {id:'med', n:1}]},
  {id:'ben', n:'Ben', hp:12, max:14, cap:18, w:'rifle', ld:3, arm:'vest', q:[{id:'rr', n:10}, null]},
  {id:'cass', n:'Cass', hp:4, max:10, cap:12, w:'pistol', ld:6, arm:null, q:[{id:'med', n:2}, {id:'r9', n:6}]},
];
const POOL = [{id:'carbine', n:1}, {id:'plate', n:1}, {id:'crowbar', n:1}, {id:'r9', n:38}, {id:'rr', n:24}, {id:'sh', n:8},
  {id:'med', n:3}, {id:'wire', n:3}, {id:'batt', n:1}, {id:'scrap', n:5}];
const CRATE = [{id:'med', n:2}, {id:'rr', n:20}, {id:'wire', n:2}, {id:'tools', n:1}];

const f1 = x => (Math.round(x * 10) / 10).toFixed(1);
const sw = s => s ? IT[s.id].kg * s.n : 0;
const ammoKg = cal => IT[CAL[cal].ammo].kg;
const memW = m => (m.w ? IT[m.w].kg : 0) + (m.w && IT[m.w].cal ? m.ld * ammoKg(IT[m.w].cal) : 0) +
  (m.arm ? IT[m.arm].kg : 0) + m.q.reduce((a, s) => a + sw(s), 0);
const poolW = (pool = POOL) => pool.reduce((a, s) => a + sw(s), 0);
const load = (party = PARTY, pool = POOL) => party.reduce((a, m) => a + memW(m), 0) + poolW(pool);
const cap = (party = PARTY) => party.reduce((a, m) => a + m.cap, 0);
const copy = x => JSON.parse(JSON.stringify(x));
const A = a => a ? ` data-a="${a}"` : '';
const stackable = id => ['ammo', 'medkit', 'salvage'].includes(IT[id].k);
const cnt = s => stackable(s.id) ? `×${s.n}` : '';
const ic = (id, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICON[id]}</svg>`;
const nm = id => IT[id].n;

// A pool row. o: {a, cls, sub, pre, post, w (custom weight text), c (custom count)}
function row(s, o = {}) {
  return `<div class="r ${o.cls || ''}"${A(o.a)} style="${o.style || ''}">${o.pre || ''}${ic(s.id)}<span class="n">${o.name || nm(s.id)}${o.sub ? `<small>${o.sub}</small>` : ''}</span>` +
    `<span class="c">${o.c ?? cnt(s)}</span><span class="w">${o.w ?? f1(sw(s)) + ' kg'}</span>${o.post || ''}</div>`;
}
// A slot. s may be null (empty). label is the slot's kind, shown small above the item.
function slot(s, label, o = {}) {
  if (!s) return `<div class="sl e ${o.cls || ''}"${A(o.a)} style="${o.style || ''}">${o.pre || ''}${o.ghostIcon ? ic(o.ghostIcon) : ''}<span class="tx"><small>${label}</small><span>${o.empty || 'Empty'}</span></span>${o.post || ''}</div>`;
  return `<div class="sl ${o.cls || ''}"${A(o.a)} style="${o.style || ''}">${o.pre || ''}${ic(s.id)}<span class="tx"><small>${label}</small><span>${o.name || nm(s.id)}</span></span>` +
    `<span class="c">${o.c ?? cnt(s)}</span>${o.post || ''}</div>`;
}
const wpn = (m, o = {}) => slot({id:m.w, n:1}, 'Weapon', {c:IT[m.w].mag ? `${m.ld}/${IT[m.w].mag}` : '', ...o});
const arm = (m, o = {}) => slot(m.arm ? {id:m.arm, n:1} : null, 'Armor', {empty:'No armor', ...o});
const q = (m, i, o = {}) => slot(m.q[i], `Quick ${i + 1}`, o);
const tok = (m, st = '') => `<span class="tok" style="${st}">${m.n[0]}</span>`;
const hpb = (m, pv = 0) => `<div class="hpb"><i style="width:${m.hp / m.max * 100}%"></i>${pv ? `<i class="pv" style="width:${pv / m.max * 100}%"></i>` : ''}</div>`;
// A member card. o: {a, cls, pre, post, aw, aa, aq0, aq1, ow, oa, oq0, oq1 (slot option objects)}
function mem(m, o = {}) {
  return `<div class="mem ${o.cls || ''}"${A(o.a ?? 'mem-' + m.id)} style="${o.style || ''}">${o.pre || ''}
    <div class="mh">${tok(m)}<b>${m.n}</b><span class="hp">${m.hp}/${m.max} HP</span></div>${hpb(m, o.pv)}
    <div class="g2">${wpn(m, {a:o.aw, ...o.ow})}${arm(m, {a:o.aa, ...o.oa})}${q(m, 0, {a:o.aq0, ...o.oq0})}${q(m, 1, {a:o.aq1, ...o.oq1})}</div>${o.post || ''}</div>`;
}
const members = (party = PARTY, o = {}) => `<div class="g3"${A(o.a)}>${party.map((m, i) => mem(m, (o.each || (() => ({})))(m, i))).join('')}</div>`;
// The capacity bar: fill to the load, a white mark at the slowdown point, red at the hard limit.
function capbar(o = {}) {
  const L = o.load ?? load(), C = o.cap ?? cap(), H = C * 1.5, top = o.top ?? H * 1.04;
  const p = x => (Math.max(0, Math.min(x, top)) / top * 100).toFixed(2) + '%';
  const g = o.ghost || 0;
  const gh = g > 0 ? `<i class="gh" style="left:${p(L)};width:calc(${p(L + g)} - ${p(L)})"></i>` :
    g < 0 ? `<i class="gh neg" style="left:${p(L + g)};width:calc(${p(L)} - ${p(L + g)})"></i>` : '';
  return `<div class="capb"${A(o.a)} style="${o.style || ''}"><div class="capt"><i class="f ${L > C ? 'over' : ''}" style="width:${p(L)}"></i>${gh}` +
    `<i class="m"${A(o.am)} style="left:${p(C)}"></i><i class="m hard"${A(o.ah)} style="left:${p(H)}"></i></div>` +
    `<div class="capl"><span><b>${f1(L)}</b> / ${f1(C)} kg</span><span>${o.right ?? `slows past ${f1(C)} · limit ${f1(H)}`}</span></div></div>`;
}
const win = (body, o = {}) => `${o.bg === false ? '' : `<div class="bgmap">${map({ts:40})}</div>`}<div class="win"${A(o.a)} style="${o.style || ''}">` +
  `<div class="wh"><h2>${o.title || 'Inventory'}</h2>${o.head ?? ''}<span class="sp"></span>${o.right ?? ''}<span class="x">I / Esc to close</span></div>` +
  `<div class="wb" style="${o.bodyStyle || ''}">${body}</div></div>`;
const cur = (st = '') => `<span class="cur" style="${st}"><svg viewBox="0 0 16 24"><path d="M1.5 1.5v18l4.6-4.4 3.1 7.4 3-1.3-3.1-7.2h6.4z"/></svg></span>`;
const ghost = (inner, st = '', a = '') => `<div class="ghost"${A(a)} style="${st}">${inner}</div>`;

// The map: the clinic and its yard, drawn flat like the game. o: {ts, units, marks, cols, rows, x0, y0, tint}
const LAYOUT = [
  '########################',
  '#.....#........#.......#',
  '#.....#........#.......#',
  '#..............#.......#',
  '#.....#........+.......#',
  '###+###........#.......#',
  ',,,,,,,#####+###########',
  ',,,,,,,,,,,,,,,,,,,,,,,,',
  ',,,==,,,,,,,,,,,,,,==,,,',
  ',,,,,,,,,,,,,,,,,,,,,,,,',
  ',,,,,,,,,,,,===,,,,,,,,,',
  ',,,,,,,,,,,,,,,,,,,,,,,,',
  ',,==,,,,,,,,,,,,,,,,==,,',
  ',,,,,,,,,,,,,,,,,,,,,,,,',
  ',,,,,,,,,,,,,,,,,,,,,,,,',
];
const UNITS = [
  {x:6, y:9, t:'p', l:'A'}, {x:7, y:9, t:'p', l:'C'}, {x:5, y:11, t:'p', l:'B'},
  {x:17, y:8, t:'e'}, {x:19, y:12, t:'e'}, {x:14, y:13, t:'e'},
];
function map(o = {}) {
  const ts = o.ts || 40, cols = o.cols || 24, rows = o.rows || 15, x0 = o.x0 || 0, y0 = o.y0 || 0;
  let s = '';
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const ch = (LAYOUT[y + y0] || '')[x + x0] || ',';
    const fill = ch === '#' ? '#7b828a' : ch === '=' ? '#8a6c43' : ch === '+' ? '#5a4a36' : ch === '.' ? '#3a3e42' : '#33373b';
    s += `<rect x="${x * ts}" y="${y * ts}" width="${ts}" height="${ts}" fill="${fill}" stroke="#2a2d30"/>`;
  }
  for (const m of o.marks || []) s += m(ts);
  for (const u of o.units ?? UNITS) {
    const cx = (u.x - x0 + .5) * ts, cy = (u.y - y0 + .5) * ts, r = ts * .36;
    if (u.t === 'p') s += `<g${A(u.a)}>${u.sel ? `<circle cx="${cx}" cy="${cy}" r="${r + 4}" fill="none" stroke="#ffd479" stroke-width="3"/>` : ''}<circle cx="${cx}" cy="${cy}" r="${r}" fill="#4ea1ff"/>` +
      `<text x="${cx}" y="${cy + ts * .14}" text-anchor="middle" font-family="Barlow,system-ui" font-weight="700" font-size="${ts * .4}" fill="#0d0f10">${u.l}</text></g>`;
    else s += `<path${A(u.a)} d="M${cx} ${cy - r}L${cx + r} ${cy}L${cx} ${cy + r}L${cx - r} ${cy}Z" fill="#e0603a"/>`;
  }
  return `<svg class="map" width="${cols * ts}" height="${rows * ts}" viewBox="0 0 ${cols * ts} ${rows * ts}">${s}</svg>`;
}
// A combat card for the bottom HUD, like the game's.
function hudCard(m, o = {}) {
  const ap = o.ap ?? 10;
  return `<div class="hc ${o.sel ? 'sel' : ''}"${A(o.a)}><div class="mh">${tok(m)}<b>${m.n}</b><span class="hp">${m.hp}/${m.max}</span></div>` +
    `<div class="ap">${Array.from({length:10}, (_, i) => `<i class="${i < ap ? '' : 'o'}"></i>`).join('')}</div>${o.body ?? ''}</div>`;
}

// ---------- the page: state buttons, scaling board, callouts ----------
const W = 1400, H = 860, SX = 220, SY = 120, SW = 960, SH = 600;
const md = t => t.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
window.MOCKS = window.MOCKS || {};
window.K = {IT, CAL, CAT, PARTY, POOL, CRATE, f1, sw, memW, poolW, load, cap, copy, ic, nm, cnt, row, slot, wpn, arm, q, tok, hpb, mem, members, capbar, win, cur, ghost, map, hudCard, A};

window.mount = id => {
  const def = MOCKS[id], app = document.getElementById('app');
  if (def.css) { const st = document.createElement('style'); st.textContent = def.css; document.head.append(st); }
  const states = def.states || [''];
  app.innerHTML = (states.length > 1 ? `<div class="top"><div class="bar"><span>States</span>${states.map((s, i) => `<button type="button" data-s="${i}">${i + 1}. ${s}</button>`).join('')}<kbd>← → to switch</kbd></div></div>` : '') +
    `<div class="stage"><div class="fit"><div class="board"><div class="screen"></div><svg class="ann"><defs><marker id="tip" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="tip" d="M0 0L10 5L0 10z"/></marker></defs><g></g></svg></div></div></div>`;
  const fit = app.querySelector('.fit'), board = app.querySelector('.board'), screen = app.querySelector('.screen'), layer = app.querySelector('svg.ann g');
  let sc = 1, cur = 0;
  const size = () => {
    const avail = Math.min(fit.parentElement.clientWidth - 40, 1440);
    const room = window.innerHeight - fit.getBoundingClientRect().top + window.scrollY - 24;
    sc = Math.max(.45, Math.min(avail / W, Math.max(room, 520) / H, 1.25));
    board.style.transform = `scale(${sc})`;
    fit.style.width = W * sc + 'px'; fit.style.height = H * sc + 'px';
  };
  const rel = el => {
    const r = el.getBoundingClientRect(), b = board.getBoundingClientRect();
    return {l:(r.left - b.left) / sc, t:(r.top - b.top) / sc, w:r.width / sc, h:r.height / sc};
  };
  const draw = () => {
    board.querySelectorAll('.note').forEach(n => n.remove());
    layer.innerHTML = '';
    const notes = (def.notes ? def.notes(cur) : []).map((n, i) => ({...n, i}));
    for (const n of notes) {
      n.els = n.a.split(' ').flatMap(x => [...screen.querySelectorAll(`[data-a~="${x}"]`)]);
      if (!n.els.length) { console.warn('callout target missing:', n.a); continue; }
      n.rs = n.els.map(rel);
      const el = document.createElement('div');
      el.className = 'note'; el.style.width = (n.w || 200) + 'px';
      el.innerHTML = `<span class="num">${n.i + 1}</span>${md(n.t)}`;
      board.append(el); n.el = el; n.h = el.offsetHeight; n.wd = el.offsetWidth;
      const r = n.rs[0];
      n.cx = n.rs.reduce((a, r) => a + r.l + r.w / 2, 0) / n.rs.length;
      n.cy = n.rs.reduce((a, r) => a + r.t + r.h / 2, 0) / n.rs.length;
      n.side = n.s || (n.cx < SX + SW / 2 ? 'L' : 'R');
      void r;
    }
    const placed = notes.filter(n => n.el);
    for (const side of ['L', 'R', 'T', 'B']) {
      const g = placed.filter(n => n.side === side && n.x == null);
      const vert = side === 'L' || side === 'R';
      g.forEach(n => { n.p = vert ? n.cy - n.h / 2 + (n.dy || 0) : n.cx - n.wd / 2 + (n.dx || 0); });
      g.sort((a, b) => a.p - b.p);
      const size = n => vert ? n.h : n.wd, lo = vert ? 8 : 8, hi = vert ? H - 8 : W - 8, gap = 12;
      let at = lo;
      for (const n of g) { n.p = Math.max(n.p, at); at = n.p + size(n) + gap; }
      at = hi;
      for (const n of [...g].reverse()) { n.p = Math.min(n.p, at - size(n)); at = n.p - gap; }
      for (const n of g) {
        if (side === 'L') { n.x = SX - 18 - n.wd; n.y = n.p; }
        if (side === 'R') { n.x = SX + SW + 18; n.y = n.p; }
        if (side === 'T') { n.x = n.p; n.y = SY - 14 - n.h; }
        if (side === 'B') { n.x = n.p; n.y = SY + SH + 14; }
      }
    }
    let svg = '';
    for (const n of placed) {
      n.el.style.left = n.x + 'px'; n.el.style.top = n.y + 'px';
      const b = {l:n.x, t:n.y, r:n.x + n.wd, b:n.y + n.h, cx:n.x + n.wd / 2, cy:n.y + n.h / 2};
      for (const r of n.rs) {
        const t = {l:r.l, t:r.t, r:r.l + r.w, b:r.t + r.h, cx:r.l + r.w / 2, cy:r.t + r.h / 2};
        if (n.ring !== false) svg += `<rect class="ring" x="${t.l - 4}" y="${t.t - 4}" width="${r.w + 8}" height="${r.h + 8}" rx="7"/>`;
        const clamp = (v, a, z) => Math.max(a + Math.min(8, (z - a) / 2), Math.min(z - Math.min(8, (z - a) / 2), v));
        let side = n.side;
        if (n.at) side = {left:'L', right:'R', top:'T', bottom:'B'}[n.at];
        else if (n.s == null && n.x != null && n.manual) side = Math.abs(t.cx - b.cx) > Math.abs(t.cy - b.cy) ? (t.cx > b.cx ? 'L' : 'R') : (t.cy > b.cy ? 'T' : 'B');
        let s0, e0, hz;
        // side = where the bubble sits relative to the target
        if (side === 'L') { e0 = [t.l - 6, clamp(b.cy, t.t, t.b)]; s0 = [b.r, b.cy]; hz = true; }
        else if (side === 'R') { e0 = [t.r + 6, clamp(b.cy, t.t, t.b)]; s0 = [b.l, b.cy]; hz = true; }
        else if (side === 'T') { e0 = [clamp(b.cx, t.l, t.r), t.t - 6]; s0 = [b.cx, b.b]; hz = false; }
        else { e0 = [clamp(b.cx, t.l, t.r), t.b + 6]; s0 = [b.cx, b.t]; hz = false; }
        const m = hz ? (s0[0] + e0[0]) / 2 : (s0[1] + e0[1]) / 2;
        const c = hz ? `C${m} ${s0[1]} ${m} ${e0[1]}` : `C${s0[0]} ${m} ${e0[0]} ${m}`;
        svg += `<path d="M${s0[0]} ${s0[1]}${c} ${e0[0]} ${e0[1]}" marker-end="url(#tip)"/>`;
      }
    }
    layer.innerHTML = svg;
  };
  const show = i => {
    cur = (i + states.length) % states.length;
    app.querySelectorAll('.bar button').forEach((b, j) => b.setAttribute('aria-pressed', String(j === cur)));
    screen.innerHTML = def.render(cur);
    try { if (location.hash !== '#s' + (cur + 1) && states.length > 1) history.replaceState(null, '', '#s' + (cur + 1)); } catch (e) { /* sandboxed */ }
    draw();
  };
  app.querySelectorAll('.bar button').forEach(b => b.addEventListener('click', () => show(+b.dataset.s)));
  addEventListener('keydown', e => {
    if (states.length < 2 || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'ArrowRight') show(cur + 1);
    if (e.key === 'ArrowLeft') show(cur - 1);
  });
  addEventListener('resize', () => { size(); });
  size();
  const start = /^#s(\d+)$/.exec(location.hash);
  show(start ? +start[1] - 1 : 0);
  if (document.fonts) document.fonts.ready.then(() => draw());
  window.__mock = {show, count:states.length};
};
}
