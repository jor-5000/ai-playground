// Mock-ups 31 to 40 (checklist round 3, second half).
{
const {IT, CAL, CAT, PARTY, POOL, CRATE, f1, sw, load, cap, copy, ic, nm, cnt, row, slot, wpn, arm, q, tok, hpb, mem, members, capbar, win, cur, ghost, map, hudCard, A} = K;
const L = load(), C = cap();
const two = html => `<div class="list" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px">${html}</div>`;
const stackable = st => ['ammo', 'medkit', 'salvage'].includes(IT[st.id].k);
const UNITS = [{x:6, y:9, t:'p', l:'A', sel:true}, {x:7, y:9, t:'p', l:'C'}, {x:5, y:11, t:'p', l:'B'}, {x:12, y:8, t:'e'}, {x:15, y:12, t:'e'}, {x:13, y:13, t:'e'}];

// 31. Density toggle
MOCKS.m31 = {
  states: ['Comfortable', 'Compact'],
  css: `.seg2{display:inline-flex;border:1px solid var(--ln);border-radius:8px;overflow:hidden}
  .seg2 span{padding:7px 12px;font-weight:600;color:var(--dim)}
  .seg2 span.on{background:var(--sel);color:#0d0f10}
  .rc{display:flex;gap:14px;align-items:center;padding:8px 12px;border-radius:8px;background:var(--p2)}
  .rc .ic{width:34px;height:34px}
  .rc .tx{flex:1;display:flex;flex-direction:column}
  .rc .tx b{font-size:15.5px}
  .rc .tx span{color:var(--dim);font-size:13px}
  .rc .c,.rc .w{color:var(--dim);min-width:50px;text-align:right}
  .tl{display:grid;grid-template-columns:minmax(0,1fr) 50px 64px;gap:2px 10px;font-size:13.5px}
  .tl span{padding:3px 6px;border-bottom:1px solid #2c3035}
  .tl span:nth-child(3n+2),.tl span:nth-child(3n){text-align:right;color:var(--dim)}`,
  render(s) {
    const toggle = `<span class="seg2"${A('toggle')}><span class="${s === 0 ? 'on' : ''}">Comfortable</span><span class="${s === 1 ? 'on' : ''}">Compact</span></span>`;
    if (s === 0) {
      const rows = POOL.slice(0, 5).map((st, i) => `<div class="rc"${A(i === 1 ? 'rich' : '')}>${ic(st.id)}<span class="tx"><b>${nm(st.id)}</b><span>${IT[st.id].d}</span></span><span class="c">${cnt(st)}</span><span class="w">${f1(sw(st))} kg</span></div>`).join('');
      return win(`${members()}<div class="list" style="gap:5px">${rows}<div class="hint" style="padding:2px 12px">5 more below ▾</div></div>`, {head:toggle, right:capbar({style:'width:280px'})});
    }
    const cells = POOL.map(st => `<span>${nm(st.id)}</span><span>${cnt(st) || '1'}</span><span>${f1(sw(st))} kg</span>`).join('');
    const kit = PARTY.map(m => `<span>${m.n}: ${nm(m.w)} ${m.ld}/${IT[m.w].mag}, ${m.arm ? nm(m.arm) : 'no armor'}, ${m.q.map(x => x ? `${nm(x.id)} ×${x.n}` : 'empty').join(', ')}</span><span></span><span>${f1(K.memW(m))} kg</span>`).join('');
    return win(`<div class="tl"${A('compact')}>${kit}</div><div class="tl"${A('compact-pool')}>${cells}</div>`, {head:toggle, right:capbar({style:'width:280px'})});
  },
  notes: s => s === 0 ? [
    {a:'toggle', s:'T', w:280, t:'**One toggle in the header** switches the density.'},
    {a:'rich', s:'L', t:'**Comfortable**: big icons and a line of description on every row. For planning.'},
  ] : [
    {a:'toggle', s:'T', w:260, t:'**Compact**: text only, nothing hidden.'},
    {a:'compact', s:'L', t:'The party fits in three lines…'},
    {a:'compact-pool', s:'L', t:'…and the whole pool in ten, for a quick check.'},
  ],
};

// 32. One tab per member
MOCKS.m32 = {
  states: ['Ana\'s tab', 'Ben\'s tab'],
  css: `.mt{display:flex;gap:4px;border-bottom:1px solid var(--ln)}
  .mt span{display:flex;gap:8px;align-items:center;padding:8px 16px;border-radius:8px 8px 0 0;color:var(--dim);font-weight:600}
  .mt span.on{background:var(--p);color:#fff;box-shadow:inset 0 -3px 0 var(--sel)}
  .bigs{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}
  .bs{background:var(--p);border:1px solid var(--ln);border-radius:10px;height:150px;padding:10px 12px;display:flex;flex-direction:column;gap:4px;position:relative}
  .bs small{font-size:12.5px}
  .bs .ic{width:48px;height:48px;margin:8px 0 2px}
  .bs b{font-size:18px}
  .bs.e{border-style:dashed;color:var(--fa);align-items:flex-start}`,
  render(s) {
    const m = PARTY[s];
    const tabs = `<div class="mt"${A('tabs')}>${PARTY.map((x, i) => `<span class="${i === s ? 'on' : ''}">${tok(x)}${x.n}<small>${x.hp}/${x.max}</small></span>`).join('')}</div>`;
    const big = (label, st, extra = '') => st ? `<div class="bs">${'<small>' + label + '</small>'}${ic(st.id)}<b>${nm(st.id)}</b><span class="hint">${extra || cnt(st)}</span></div>` : `<div class="bs e"><small>${label}</small><span style="margin-top:auto">Empty: drag something here</span></div>`;
    return win(`${tabs}<div class="bigs"${A('bigs')}>${big('Weapon', {id:m.w, n:1}, `${m.ld}/${IT[m.w].mag} loaded`)}${big('Armor', m.arm ? {id:m.arm, n:1} : null)}${big('Quick 1', m.q[0])}${big('Quick 2', m.q[1])}</div>
      <div${A('pool')}><div class="h3">Shared pool · the same on every tab</div>${two(POOL.slice(0, 8).map(st => row(st)).join(''))}</div>`, {right:capbar({style:'width:300px'})});
  },
  notes: s => s === 0 ? [
    {a:'tabs', s:'T', w:300, t:'**One tab per member.** Ana\'s is open.'},
    {a:'bigs', s:'R', t:'**Her four slots, shown large**: no other card competes for space.'},
    {a:'pool', s:'L', t:'**The shared pool beneath**, identical on every tab.'},
  ] : [
    {a:'tabs', s:'T', w:300, t:'**Switch to Ben**: only the top half changes.'},
    {a:'bigs', s:'R', t:'An empty slot says what to do with it.'},
  ],
};

// 33. Tile shelf
MOCKS.m33 = {
  css: `.shelf{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px}
  .tt2{position:relative;height:118px;border-radius:10px;background:var(--p2);border:1px solid var(--ln);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;text-align:center}
  .tt2 .ic{width:42px;height:42px}
  .tt2 .badge{position:absolute;top:7px;right:8px;font-size:13px;font-weight:700;background:var(--p3);border-radius:99px;padding:1px 8px}
  .tt2 .kg{position:absolute;bottom:6px;left:0;right:0;font-size:12px;color:var(--dim)}
  .tt2 b{font-weight:600;font-size:14.5px;margin-bottom:12px}`,
  render() {
    const tiles = POOL.map(st => `<div class="tt2"${A(st.id === 'r9' ? 'badge-t' : st.id === 'batt' ? 'kg-t' : st.id === 'carbine' ? 'tile' : '')}>${stackable(st) ? `<span class="badge">×${st.n}</span>` : ''}${ic(st.id)}<b>${nm(st.id)}</b><span class="kg">${f1(sw(st))} kg</span></div>`).join('');
    return win(`${members()}<div><div class="h3">Pool</div><div class="shelf"${A('shelf')}>${tiles}</div></div>`, {right:capbar({style:'width:300px'})});
  },
  notes: () => [
    {a:'tile', s:'L', t:'**A shelf of uniform tiles**, one per stack, each with a clear icon.'},
    {a:'badge-t', s:'T', w:260, t:'**Count badge** in the corner.'},
    {a:'kg-t', s:'R', t:'**Weight label** along the bottom.'},
    {a:'shelf', s:'B', w:340, t:'Every tile is the same size, whatever the item: a shelf, not a packing puzzle.'},
  ],
};

// 34. Last one left
MOCKS.m34 = {
  states: ['Early in the fight', 'Running low'],
  css: `.qts{display:flex;gap:5px}
  .qt{position:relative;width:96px;height:62px;border-radius:7px;background:var(--p2);border:1px solid var(--ln);display:flex;flex-direction:column;align-items:center;justify-content:center;font-size:12.5px;gap:1px}
  .qt .ic{width:24px;height:24px}
  .qt.e{border-style:dashed;color:var(--fa);background:transparent}
  .qt.last{background:#4a3212;border:2px solid var(--amb);color:#ffe2bd}
  .qt .lt{position:absolute;top:-9px;left:50%;transform:translateX(-50%);white-space:nowrap;font-size:11px;font-weight:700;color:#0d0f10;background:var(--amb);border-radius:99px;padding:0 6px}`,
  render(s) {
    const low = s === 1, party = copy(PARTY);
    if (low) { party[1].q[0].n = 5; party[2].q[0] = null; party[0].hp = 5; party[2].hp = 7; }
    const qt = (st, last, a) => st ? `<div class="qt ${last ? 'last' : ''}"${A(a)}>${last ? `<span class="lt">${last}</span>` : ''}${ic(st.id)}<span>${nm(st.id)} ×${st.n}</span></div>` : '<div class="qt e">Empty</div>';
    const lastOf = (m, i) => low && m.id === 'ana' && i === 1 ? 'Last medkit' : low && m.id === 'ben' && i === 0 ? 'Last rifle rounds' : '';
    const cards = party.map((m, idx) => hudCard(m, {sel:idx === 0, ap:idx === 0 ? 10 : 10, body:`<div class="qts">${m.q.map((st, i) => qt(st, lastOf(m, i), lastOf(m, i) ? (i === 1 ? 'lastmed' : 'lastammo') : idx === 0 && i === 0 ? 'qt-a' : '')).join('')}</div>`})).join('');
    const pool = low ? 'Pool: no medkits, no rifle rounds' : 'Pool: 3 medkits, 24 rifle rounds';
    return `${map({units:UNITS})}<div class="banner">Your turn · round ${low ? 6 : 2}</div>
      <div class="hud" style="justify-content:center">${cards}</div><div class="pill" style="position:absolute;left:12px;top:12px"${A('poolnote')}>${pool}</div>`;
  },
  notes: s => s === 0 ? [
    {a:'qt-a', s:'B', w:300, t:'**Quick slots sit on the combat cards**, where you reach for them.'},
    {a:'poolnote', s:'L', t:'Plenty left in the pool: nothing is flagged.'},
  ] : [
    {a:'lastmed', s:'L', t:'**Ana\'s medkit turns amber: it is the last one** in the whole party.'},
    {a:'lastammo', s:'B', w:300, t:'**Ben\'s rifle rounds too**: no more in the pool or anywhere else.'},
    {a:'poolnote', s:'L', t:'Only the last of a kind is flagged, so amber stays rare and means something.'},
  ],
};

// 35. Hotkeys 1 to 6
MOCKS.m35 = {
  states: ['Ana acting', 'Pressed 2: medkit'],
  css: `.qts{display:flex;gap:5px}
  .qt{position:relative;width:100px;height:64px;border-radius:7px;background:var(--p2);border:1px solid var(--ln);display:flex;flex-direction:column;align-items:center;justify-content:center;font-size:12.5px;gap:1px}
  .qt .ic{width:24px;height:24px}
  .qt.e{border-style:dashed;color:var(--fa);background:transparent}
  .qt .hk{position:absolute;top:3px;left:6px;font-size:20px;font-weight:700;line-height:1;color:var(--sel)}
  .qt.other{opacity:.55}.qt.other .hk{color:var(--dim)}
  .qt.on{border:2px solid var(--sel);background:#3a3420}
  .tg{position:absolute;transform:translate(-50%,-100%);color:#0d0f10;background:var(--hp);font-weight:700;font-size:14px;padding:1px 7px;border-radius:5px}
  .mode{position:absolute;top:52px;left:50%;transform:translateX(-50%);background:#0d0f10ee;border:1px solid var(--sel);border-radius:6px;padding:5px 12px;font-size:14px}`,
  render(s) {
    let k = 0;
    const cards = PARTY.map((m, idx) => hudCard(m, {sel:idx === 0, ap:idx === 0 ? 10 : 10, body:`<div class="qts">${m.q.map((st, i) => {
      k++;
      const cls = `${!st ? 'e' : ''} ${idx !== 0 ? 'other' : ''} ${s === 1 && k === 2 ? 'on' : ''}`;
      const a = k === 1 ? 'hk1' : k === 2 ? 'hk2' : k === 5 ? 'hk5' : '';
      return `<div class="qt ${cls}"${A(a)}><span class="hk">${k}</span>${st ? ic(st.id) + `<span>${nm(st.id)} ×${st.n}</span>` : 'Empty'}</div>`;
    }).join('')}</div>`})).join('');
    const units = UNITS.map(u => s === 1 && (u.l === 'A' || u.l === 'C') ? {...u, a:'tg'} : u);
    return `${map({units})}<div class="banner">Your turn · round 2</div>${s === 1 ? `<div class="mode"${A('mode')}>Medkit: click someone next to Ana · Esc to cancel</div><div class="tg" style="left:300px;top:362px">+5</div><div class="tg" style="left:260px;top:362px">+3</div>` : ''}
      <div class="hud" style="justify-content:center">${cards}</div>`;
  },
  notes: s => s === 0 ? [
    {a:'hk1', s:'L', t:'**Every quick slot carries a big number, 1 to 6**, in the same place every fight.'},
    {a:'hk2', s:'B', w:300, t:'Press 1 or 2 to use Ana\'s items without opening anything.'},
    {a:'hk5', s:'R', t:'Keys for the others are dimmer. Pressing one could switch to that person first; that is a choice to make.'},
  ] : [
    {a:'hk2', s:'B', w:300, t:'**Pressed 2**: Ana\'s medkit is armed.'},
    {a:'mode', s:'T', w:300, t:'One line says what happens next.'},
    {a:'tg', s:'L', t:'Who it can heal lights up on the map.'},
  ],
};

// 36. Frame colour
MOCKS.m36 = {
  states: ['Light', 'Burdened', 'Stuck'],
  css: `.frame{position:absolute;inset:6px;border:8px solid;border-radius:14px;pointer-events:none;z-index:3}
  .fword{position:absolute;top:0;left:50%;transform:translate(-50%,-2px);padding:3px 18px 5px;border-radius:0 0 10px 10px;font-weight:700;font-size:16px;color:#0d0f10;z-index:4}`,
  render(s) {
    const st = [{w:'Light', c:'#6fd08c', l:L}, {w:'Burdened', c:'#ff9f6b', l:L + IT.tools.kg}, {w:'Stuck', c:'#ff5a5a', l:C * 1.5}][s];
    const extra = s === 1 ? [{id:'tools', n:1}] : s === 2 ? [{id:'tools', n:1}, {id:'batt', n:2}, {id:'scrap', n:9}] : [];
    const pool = [...extra, ...POOL].slice(0, 8);
    return `${win(`${members()}<div><div class="h3">Pool</div>${two(pool.map(x => row(x)).join(''))}</div>`, {right:capbar({load:st.l, style:'width:300px'}), style:'inset:22px'})}
      <div class="frame"${A('frame')} style="border-color:${st.c}"></div><div class="fword"${A('word')} style="background:${st.c}">${st.w}${s === 1 ? ' · +1 AP per step' : s === 2 ? ' · can\'t pick anything up' : ''}</div>`;
  },
  notes: s => s === 0 ? [
    {a:'frame', s:'L', t:'**The whole frame takes one colour**: green while you are light.'},
    {a:'word', s:'T', w:240, t:'**One word says it.**'},
  ] : s === 1 ? [
    {a:'frame', s:'L', t:'**Orange: burdened.** You see it at the edge of your vision without reading a number.'},
    {a:'word', s:'T', w:280, t:'The word adds what it costs.'},
  ] : [
    {a:'frame', s:'L', t:'**Red at the hard limit.**'},
    {a:'word', s:'T', w:360, t:'At the limit you can still walk; you just can\'t pick anything up. “Stuck” may read as more than that, so the word needs testing.'},
  ],
};

// 37. Weight note at the cursor
MOCKS.m37 = {
  states: ['Took the toolbox', 'Stashed the battery'],
  css: `.fo{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:14px;flex:1;min-height:0}
  .wn{position:absolute;z-index:6;white-space:nowrap;background:#0d0f10f2;border:1px solid #5a636c;border-radius:6px;padding:5px 10px;font-size:14px;box-shadow:0 8px 20px -6px #000c}
  .wn b{font-size:15px}
  .wn.up b{color:var(--warn)}.wn.dn b{color:var(--hp)}
  .r.justin{box-shadow:inset 3px 0 0 var(--sel)}`,
  render(s) {
    if (s === 0) {
      const l = L + IT.tools.kg;
      const crate = CRATE.slice(0, 3).map(x => row(x)).join('') + `<div class="r" style="opacity:.35"><span class="n">Toolbox · taken</span></div>`;
      const pool = [{id:'tools', n:1}, ...POOL.slice(0, 7)].map((x, i) => row(x, i === 0 ? {cls:'justin', a:'landed'} : {})).join('');
      return win(`<div class="fo"><div><div class="h3">Medicine cabinet</div><div class="list" style="position:relative">${crate}${cur('left:220px;top:132px')}<div class="wn up"${A('note')} style="left:240px;top:150px"><b>+4.5 kg</b>, now 47.0 of 45 · slowed</div></div></div>
        <div><div class="h3">Pool</div><div class="list">${pool}</div></div></div>`, {title:'Clinic storeroom', head:'<span class="pill">Looting</span>', right:capbar({load:l, style:'width:300px'})});
    }
    const pool = POOL.filter(x => x.id !== 'batt').map(x => row(x)).join('');
    return win(`${members()}<div style="position:relative"><div class="h3">Pool</div>${two(pool)}${cur('left:560px;top:200px')}<div class="wn dn"${A('note')} style="left:580px;top:218px"><b>−9.0 kg</b>, now 33.5 of 45</div></div>`, {right:capbar({load:L - 9, style:'width:300px'})});
  },
  notes: s => s === 0 ? [
    {a:'note', s:'B', w:320, t:'**A short note appears right at the cursor** after the move, then fades after a second or so.'},
    {a:'landed', s:'R', t:'The item lands in the pool; your eyes don\'t need to leave the cursor to see the cost.'},
  ] : [
    {a:'note', s:'R', t:'**Going down is green**: what you freed and the new total.'},
  ],
};

// 38. Shift for half, Ctrl for one
MOCKS.m38 = {
  states: ['Plain drag', 'Shift-drag', 'Ctrl-drag'],
  css: `.keys{display:flex;gap:14px;font-size:13px;color:var(--dim);align-items:center;border-top:1px solid var(--ln);padding-top:8px}
  .keys kbd{font:600 12.5px Barlow,system-ui,sans-serif;color:var(--tx);background:var(--p3);border:1px solid #545c64;border-bottom-width:2px;border-radius:5px;padding:1px 7px}
  .keys span.on{color:var(--sel)}.keys span.on kbd{border-color:var(--sel)}
  .sl.go{border:2px solid var(--hp);box-shadow:0 0 0 4px #6fd08c30}
  .gc{font-weight:700;color:var(--sel);font-size:16px}`,
  render(s) {
    const n = [38, 19, 1][s], takes = Math.min(n, 6);
    const each = m => m.id === 'cass' ? {aq1:'target', oq1:{cls:'go', c:`${6 + takes}/12`}} : {};
    const keys = `<div class="keys"${A('keys')}><span class="${s === 0 ? 'on' : ''}">Drag: the whole stack</span><span class="${s === 1 ? 'on' : ''}"><kbd>Shift</kbd> + drag: half</span><span class="${s === 2 ? 'on' : ''}"><kbd>Ctrl</kbd> + drag: one</span></div>`;
    const rows = POOL.map(x => row(x, x.id === 'r9' ? {a:'src', c:s > 0 ? `×${38 - n} left` : undefined} : {})).join('');
    return win(`${members(PARTY, {each})}<div style="position:relative"><div class="h3">Pool</div>${two(rows)}${ghost(`${ic('r9')}9mm rounds <span class="gc">×${n}</span>`, 'left:640px;top:-40px', 'ghost')}${cur('left:740px;top:-22px')}</div>${keys}`,
      {right:capbar({style:'width:300px'})});
  },
  notes: s => [
    {a:'ghost', s:'R', t:s === 0 ? '**A plain drag picks up the whole stack**: 38 rounds.' : s === 1 ? '**Hold Shift: half the stack**, 19 rounds.' : '**Hold Ctrl: just one.**'},
    {a:'keys', s:'B', w:320, t:'The three ways, always listed at the bottom, the current one lit.'},
    {a:'target', s:'T', w:320, t:s === 2 ? 'Cass\'s slot shows what it will hold: 7 rounds.' : 'Cass\'s slot takes 6 to reach its limit of 12; the rest stays in the pool.'},
    ...(s > 0 ? [{a:'src', s:'L', t:'The source row shows what stays behind.'}] : []),
  ],
};

// 39. Undo changes
MOCKS.m39 = {
  states: ['After a few changes', 'After Undo', 'In a fight'],
  css: `.sl.chg::after{content:'';position:absolute;top:5px;right:5px;width:8px;height:8px;border-radius:50%;background:var(--sel)}`,
  render(s) {
    const party = copy(PARTY), changed = s === 0;
    if (changed) { party[0].w = 'carbine'; party[0].ld = 0; party[2].arm = 'plate'; party[1].q[1] = {id:'med', n:1}; }
    const each = m => !changed ? {} : m.id === 'ana' ? {aw:'chg1', ow:{cls:'chg'}} : m.id === 'cass' ? {oa:{cls:'chg'}} : {oq1:{cls:'chg'}};
    const pool = changed ? [{id:'pistol', n:1}, ...POOL.filter(x => !['carbine', 'plate'].includes(x.id)).map(x => x.id === 'med' ? {id:'med', n:2} : x.id === 'r9' ? {id:'r9', n:42} : x)] : POOL;
    const btn = s === 2 ? '<span class="pill" style="background:var(--blu);color:#0d0f10">Your turn</span>' : `<span class="btn ${changed ? 'pri' : 'off'}"${A('undo')}>${changed ? '↶ Undo changes (3)' : 'No changes to undo'}</span>`;
    return win(`${members(party, {each})}<div><div class="h3">Pool</div>${two(pool.slice(0, 8).map(x => row(x)).join(''))}</div>
      ${s === 2 ? `<div class="hint"${A('nofight')}>Undo isn\'t offered in a fight: moves there cost AP and stay done.</div>` : ''}`, {right:btn});
  },
  notes: s => s === 0 ? [
    {a:'undo', s:'T', w:300, t:'**One button restores everything as it was when you opened the screen.**'},
    {a:'chg1', s:'L', t:'Slots you changed carry a small dot, so you see what Undo would put back.'},
  ] : s === 1 ? [
    {a:'undo', s:'T', w:300, t:'**After Undo**: the carbine, the plate carrier and the medkit are back where they were.'},
  ] : [
    {a:'nofight', s:'B', w:320, t:'**In a fight the button is gone.** Moves there cost AP, and undoing them would refund it.'},
  ],
};

// 40. Calibre colours
MOCKS.m40 = {
  css: `.lg{display:flex;gap:14px;font-size:13px;color:var(--dim)}
  .lg i{display:inline-block;width:14px;height:6px;border-radius:3px;margin-right:6px;vertical-align:2px}
  .sl .stripe,.r .stripe{width:6px}
  .r{padding-left:14px}.sl{padding-left:12px}`,
  render() {
    const col = id => { const it = IT[id]; return it && it.cal ? CAL[it.cal].c : null; };
    const sp = id => col(id) ? `<span class="stripe" style="background:${col(id)}"></span>` : '';
    const each = m => ({ow:{pre:sp(m.w), a:m.id === 'ben' ? 'rifle' : m.id === 'ana' ? 'pistol' : ''}, oq0:{pre:m.q[0] ? sp(m.q[0].id) : '', a:m.id === 'ben' ? 'rifle' : ''}, oq1:{pre:m.q[1] ? sp(m.q[1].id) : ''}});
    const rows = POOL.map(x => row(x, {pre:sp(x.id), a:x.id === 'r9' ? 'r9' : x.id === 'sh' ? 'sh' : x.id === 'carbine' ? 'carb' : ''})).join('');
    const legend = `<div class="lg"${A('legend')}>${Object.values(CAL).map(c => `<span><i style="background:${c.c}"></i>${c.n}</span>`).join('')}</div>`;
    return win(`${members(PARTY, {each})}<div><div class="h3">Pool<em>${legend}</em></div>${two(rows)}</div>`, {right:capbar({style:'width:300px'})});
  },
  notes: () => [
    {a:'pistol', s:'L', t:'**Each calibre has one colour**: 9mm is teal, on Ana\'s pistol…'},
    {a:'r9 carb', s:'L', t:'…on the 9mm stack and on the carbine, which takes the same rounds.'},
    {a:'rifle', s:'T', w:300, t:'Ben\'s rifle and his rifle rounds share violet.'},
    {a:'sh', s:'R', t:'**Coral matches nothing**: no gun in the party fires 12-gauge.'},
  ],
};
}
