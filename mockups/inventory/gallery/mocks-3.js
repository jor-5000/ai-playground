// Mock-ups 21 to 30 (checklist round 3, first half).
{
const {IT, CAL, CAT, PARTY, POOL, CRATE, f1, sw, memW, load, cap, copy, ic, nm, cnt, row, slot, wpn, arm, q, tok, hpb, mem, members, capbar, win, cur, ghost, map, hudCard, A} = K;
const L = load(), C = cap();
const two = html => `<div class="list" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px">${html}</div>`;

// 21. Colour tags
MOCKS.m21 = {
  states: ['Tagging the plate carrier', 'Filtered to “trade”'],
  css: `.tf{display:flex;gap:6px;align-items:center;flex-wrap:wrap}
  .tchip{display:inline-flex;align-items:center;gap:6px;padding:6px 11px;border-radius:99px;background:var(--p2);border:1px solid var(--ln);font-size:13.5px}
  .tchip.on{background:#3a3420;border-color:var(--sel);color:#fff}
  .tdot{width:10px;height:10px;border-radius:50%;flex:none}
  .tags{display:flex;gap:4px;min-width:30px;justify-content:flex-end}
  .pop{position:absolute;z-index:5;width:210px;background:#2b2f34;border:1px solid #5a636c;border-radius:8px;box-shadow:0 18px 40px -12px #000d;padding:8px;display:flex;flex-direction:column;gap:2px}
  .pop .o{display:flex;align-items:center;gap:8px;padding:6px 8px;border-radius:5px}
  .pop .bx{width:16px;height:16px;border-radius:4px;border:1.5px solid #8a929a;display:inline-flex;align-items:center;justify-content:center;font-size:12px}
  .pop .bx.on{background:var(--sel);border-color:var(--sel);color:#0d0f10}`,
  render(s) {
    const TG = {trade:{n:'trade', c:'#e5c07b'}, spare:{n:'spare', c:'#9aa7b4'}, ben:{n:'for Ben', c:'#8fb8ff'}};
    const tagsOf = {wire:['trade'], batt:['trade'], scrap:['trade'], sh:['trade'], carbine:['spare'], crowbar:['spare'], rr:['ben'], plate:['ben']};
    const dots = id => `<span class="tags"${A(id === 'batt' ? 'dots' : '')}>${(tagsOf[id] || []).map(t => `<i class="tdot" style="background:${TG[t].c}"></i>`).join('')}</span>`;
    const count = t => POOL.filter(st => (tagsOf[st.id] || []).includes(t)).length;
    const chips = `<div class="tf"${A('filter')}><span class="tchip ${s === 0 ? 'on' : ''}">All</span>${Object.entries(TG).map(([k, t]) => `<span class="tchip ${s === 1 && k === 'trade' ? 'on' : ''}"${A(k === 'trade' ? 'chip-trade' : '')}><i class="tdot" style="background:${t.c}"></i>${t.n} · ${count(k)}</span>`).join('')}<span class="tchip" style="border-style:dashed">+ New tag</span></div>`;
    const list = s === 1 ? POOL.filter(st => (tagsOf[st.id] || []).includes('trade')) : POOL;
    const rows = list.map(st => row(st, {post:dots(st.id), cls:s === 0 && st.id === 'plate' ? 'hov' : '', a:s === 0 && st.id === 'plate' ? 'tagged' : ''})).join('');
    const pop = s === 0 ? `<div class="pop"${A('pop')} style="left:${470}px;top:${2 * 40 + 34}px"><span class="hint" style="padding:2px 8px 4px">Tags for Plate carrier</span>
      ${Object.values(TG).map(t => `<span class="o"><span class="bx ${t.n === 'for Ben' ? 'on' : ''}">${t.n === 'for Ben' ? '✓' : ''}</span><i class="tdot" style="background:${t.c}"></i>${t.n}</span>`).join('')}</div>` : '';
    const sum = s === 1 ? `<div class="hint"${A('sum')}>${list.length} stacks to barter · ${f1(list.reduce((a, st) => a + sw(st), 0))} kg</div>` : '';
    return win(`${chips}<div style="position:relative;flex:1"><div class="list" style="width:460px">${rows}</div>${pop}${sum ? `<div style="position:absolute;left:480px;top:0">${sum}</div>` : ''}</div>`,
      {right:capbar({style:'width:300px'})});
  },
  notes: s => s === 0 ? [
    {a:'tagged', s:'L', t:'**Right-click a row to tag it.** Here the plate carrier is marked for Ben.'},
    {a:'pop', s:'R', t:'**A few colour tags you name yourself**, ticked on and off.'},
    {a:'dots', s:'L', t:'Tags show as small dots at the end of each row.'},
    {a:'filter', s:'T', w:320, t:'**The tag bar filters the pool** to one tag at a time.'},
  ] : [
    {a:'chip-trade', s:'T', w:300, t:'**“trade” selected**: only what you plan to barter stays.'},
    {a:'sum', s:'R', t:'With its total, for planning a trip to a trader.'},
  ],
};

// 22. Pool access stripe
MOCKS.m22 = {
  states: ['Exploring', 'In combat'],
  css: `.ps{position:relative;background:var(--p);border:1px solid var(--ln);border-radius:8px;padding:8px;flex:1}
  .ps.muted .list{filter:saturate(.3) brightness(.72)}
  .stp{display:flex;align-items:center;gap:10px;margin:-8px -8px 8px;padding:8px 12px;border-radius:8px 8px 0 0;background:repeating-linear-gradient(135deg,#ff9f6b33 0 10px,#ff9f6b22 10px 20px);border-bottom:1px solid #ff9f6b88;color:#ffd2b8;font-weight:700;font-size:15px}
  .stp small{color:#e7b99c;font-weight:400}`,
  render(s) {
    const fight = s === 1;
    const party = members(PARTY, {each:m => m.id === 'ana' ? {a:'mem-ana', aq0:fight ? 'quick' : '', aq1:fight ? 'quick' : ''} : {cls:fight ? 'dim' : ''}});
    return win(`${party}<div class="ps ${fight ? 'muted' : ''}"${A('pool')}>${fight ? `<div class="stp"${A('stripe')}>Pool access: +5 AP<small>on top of the action's own cost, for every item taken from here</small></div>` : '<div class="h3">Pool</div>'}
      ${two(POOL.map(st => row(st)).join(''))}</div>`,
      {title:fight ? 'Inventory · Ana acting, 10 AP' : 'Inventory', right:fight ? '<span class="pill" style="background:var(--blu);color:#0d0f10">Your turn</span>' : capbar({style:'width:300px'})});
  },
  notes: s => s === 0 ? [
    {a:'pool', s:'B', w:320, t:'**Exploring: the pool looks like everything else.** Nothing costs AP.'},
  ] : [
    {a:'stripe', s:'R', t:'**One stripe states the surcharge once**, instead of a tag on every item.'},
    {a:'pool', s:'B', w:300, t:'The pool\'s colours are muted: reachable, but costly.'},
    {a:'quick', s:'L', t:'**The acting member\'s quick slots stay fully bright**: normal cost.'},
  ],
};

// 23. Swap on drop
MOCKS.m23 = {
  states: ['Dropping the carbine on Ana', 'Right after the drop'],
  css: `.sl.swap{border:2px solid var(--sel);box-shadow:0 0 0 4px #ffd47933}
  .swaptag{position:absolute;right:6px;top:-9px;font-size:11.5px;font-weight:700;color:#0d0f10;background:var(--sel);border-radius:99px;padding:1px 7px}
  .r.slid{background:linear-gradient(90deg,#ffd47900,#ffd47933 30%,var(--p2) 60%);outline:1px dashed #ffd479aa;transform:translateX(18px)}
  .r.slid .back{font-size:11.5px;color:var(--sel)}
  .r.bump .c{color:var(--sel);font-weight:700}
  .sl.fresh{border-color:var(--hp)}`,
  render(s) {
    const after = s === 1;
    const party = copy(PARTY);
    if (after) { party[0].w = 'carbine'; party[0].ld = 0; }
    const pool = after ? [{id:'pistol', n:1}, ...POOL.filter(st => st.id !== 'carbine').map(st => st.id === 'r9' ? {id:'r9', n:42} : st)] : POOL;
    const each = m => m.id === 'ana' ? (after ? {aw:'newslot', ow:{cls:'fresh'}} : {aw:'target', ow:{cls:'swap', post:'<span class="swaptag">Swap</span>' + ghost(`${ic('carbine')}Carbine`, 'left:40px;top:18px', 'ghost') + cur('left:120px;top:36px')}}) : {};
    const rows = pool.map(st => row(st, after && st.id === 'pistol' ? {cls:'slid', a:'slid', sub:'<span class="back">↩ back from Ana</span>'} : after && st.id === 'r9' ? {cls:'bump', a:'r9', sub:'+4 from the pistol'} : !after && st.id === 'carbine' ? {cls:'dim'} : {})).join('');
    return win(`${members(party, {each})}<div><div class="h3">Pool</div>${two(rows)}</div>`, {right:capbar({style:'width:300px'})});
  },
  notes: s => s === 0 ? [
    {a:'target', s:'L', t:'**Drop onto an occupied slot** and it says **Swap** before you let go.'},
    {a:'ghost', s:'T', w:300, t:'The carbine, dragged from the pool. Its row fades while it is in your hand.'},
  ] : [
    {a:'slid', s:'L', t:'**The pistol slides back into its place in the pool**, marked where it came from.'},
    {a:'r9', s:'R', t:'Its 4 loaded rounds join the 9mm stack.'},
    {a:'newslot', s:'T', w:300, t:'The carbine sits in Ana\'s hand, empty until she reloads. No separate unequip step.'},
  ],
};

// 24. What makes you heavy
MOCKS.m24 = {
  states: ['All categories', 'Salvage selected'],
  css: `.cb2{display:flex;height:44px;border-radius:8px;overflow:hidden;gap:2px}
  .cs{display:flex;align-items:center;justify-content:center;gap:6px;color:#0d0f10;font-weight:700;font-size:14px;white-space:nowrap;overflow:hidden}
  .cs small{color:#0d0f10cc;font-size:12.5px;font-weight:500}
  .cs.off{opacity:.35}
  .cs.on{box-shadow:inset 0 0 0 3px #fff}
  .cbw{background:var(--p);border:1px solid var(--ln);border-radius:8px;padding:10px 12px;display:flex;flex-direction:column;gap:8px}`,
  render(s) {
    const pick = s === 1 ? 'salvage' : null;
    const tot = {gear:0, ammo:0, medical:0, salvage:0};
    for (const m of PARTY) {
      tot.gear += IT[m.w].kg + (m.arm ? IT[m.arm].kg : 0);
      tot.ammo += m.ld * IT[CAL[IT[m.w].cal].ammo].kg;
      for (const st of m.q) if (st) tot[IT[st.id].cat] += sw(st);
    }
    for (const st of POOL) tot[IT[st.id].cat] += sw(st);
    const all = Object.values(tot).reduce((a, b) => a + b, 0);
    const segs = Object.entries(tot).map(([k, v]) => `<div class="cs ${pick && pick !== k ? 'off' : ''} ${pick === k ? 'on' : ''}"${A('cat-' + k)} style="flex:${v};background:${CAT[k].c}">${v > 4 ? `${CAT[k].n} <small>${f1(v)} kg</small>` : ''}</div>`).join('');
    const list = pick ? POOL.filter(st => IT[st.id].cat === pick) : POOL;
    return win(`<div class="cbw"><div class="h3" style="margin:0">What the party carries, by kind<em>${f1(all)} kg in all · ammo ${f1(tot.ammo)} kg, medical ${f1(tot.medical)} kg</em></div><div class="cb2"${A('cbar')}>${segs}</div></div>
      ${members()}<div><div class="h3">${pick ? 'Pool · salvage only' : 'Pool'}<em${A(pick ? 'filt' : '')}>${pick ? 'click the segment again for everything' : ''}</em></div>${two(list.slice(0, 8).map(st => row(st)).join(''))}</div>`,
      {right:capbar({style:'width:300px'})});
  },
  notes: s => s === 0 ? [
    {a:'cbar', s:'T', w:340, t:'**One bar split by kind of item**, everything carried: pool, slots and what\'s loaded.'},
    {a:'cat-gear', s:'L', t:'Gear is the biggest share: three guns and a vest worn, plus the spare carbine and plate.'},
    {a:'cat-salvage', s:'R', t:'**Salvage is a third of the load** and does nothing in a fight.'},
  ] : [
    {a:'cat-salvage', s:'R', t:'**Click a segment to filter the pool** to that kind.'},
    {a:'filt', s:'R', t:'Click it again to see everything.'},
  ],
};

// 25. Inspector panel
MOCKS.m25 = {
  states: ['Carbine selected', 'Medkit selected'],
  css: `.ins{display:grid;grid-template-columns:270px minmax(0,1fr);gap:14px;flex:1;min-height:0}
  .lean .r{min-height:32px}
  .ip{background:var(--p);border:1px solid var(--ln);border-radius:10px;padding:16px 18px;display:grid;grid-template-columns:150px minmax(0,1fr);gap:8px 20px;align-content:start}
  .pic{grid-row:span 3;width:150px;height:150px;border-radius:12px;background:#2c3136;display:flex;align-items:center;justify-content:center}
  .pic .ic{width:110px;height:110px}
  .ip h3{margin:0;font:700 30px/1.05 Barlow,system-ui,sans-serif;color:#fff}
  .ip p{margin:0;color:var(--dim);font-size:15px}
  .st{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;grid-column:1/-1;margin-top:6px}
  .st div{background:#25292d;border-radius:8px;padding:8px 12px}
  .st small{font-size:13px}.st b{display:block;font-size:30px;line-height:1.1}
  .acts{grid-column:1/-1;display:flex;gap:8px;flex-wrap:wrap;margin-top:6px}
  .acts .btn{padding:11px 14px;font-size:15px}`,
  render(s) {
    const id = s === 0 ? 'carbine' : 'med', it = IT[id];
    const lean = POOL.map(st => `<div class="r ${st.id === id ? 'sel' : ''}"${A(st.id === id ? 'leansel' : '')}>${ic(st.id)}<span class="n">${nm(st.id)}</span><span class="c">${cnt(st)}</span></div>`).join('');
    const stats = s === 0 ? [['Damage', 3], ['Range', 10], ['Magazine', 15], ['Weight', '2.6 kg']] : [['Heals', '5 HP'], ['Cost in a fight', '3 AP'], ['In the pool', '×3'], ['Each', '0.5 kg']];
    const acts = s === 0 ? '<span class="btn pri">Equip on Ana</span><span class="btn">Equip on Ben</span><span class="btn">Equip on Cass</span><span class="btn">Stash here</span><span class="btn">Drop</span>'
      : '<span class="btn pri">Use on Cass · +5</span><span class="btn">Quick slot for Ben</span><span class="btn">Quick slot for Ana</span><span class="btn">Drop one</span>';
    return win(`<div class="ins"><div class="list lean"${A('lean')}>${lean}</div>
      <div class="ip"${A('insp')}><div class="pic"${A('pic')}>${ic(id)}</div><h3>${it.n}</h3><p>${it.d}</p><p>${s === 0 ? '9mm, the same as the pistols. Unloaded: it loads when equipped.' : 'Cass is the most hurt: 4 of 10 HP.'}</p>
        <div class="st"${A('stats')}>${stats.map(([k, v]) => `<div><small>${k}</small><b>${v}</b></div>`).join('')}</div><div class="acts"${A('acts')}>${acts}</div></div></div>`,
      {right:capbar({style:'width:300px'})});
  },
  notes: s => [
    {a:'lean', s:'L', t:'**The pool list stays lean**: icon, name, count. No weights or stats.'},
    {a:'pic', s:'T', w:280, t:'**A big clear picture** of the selected item.'},
    {a:'stats', s:'R', t:'**Key numbers in large type.**'},
    {a:'acts', s:'B', w:320, t:s === 0 ? '**Every action as a button**, here equip on each person.' : 'The buttons change with the item: a medkit offers use and quick slots.'},
  ],
};

// 26. Sortable table
MOCKS.m26 = {
  states: ['By total weight', 'By type'],
  css: `table{width:100%;border-collapse:separate;border-spacing:0 3px;font-size:14px}
  th{text-align:left;font-weight:600;color:var(--dim);padding:6px 10px;border-bottom:1px solid var(--ln);white-space:nowrap}
  th.on{color:var(--sel)}
  td{padding:6px 10px;background:var(--p2)}
  td:first-child{border-radius:6px 0 0 6px}td:last-child{border-radius:0 6px 6px 0}
  td.num,th.num{text-align:right}
  td .nmw{display:flex;gap:10px;align-items:center}`,
  render(s) {
    const tn = st => ({weapon:'Weapon', melee:'Weapon', armor:'Armor', ammo:'Ammo', medkit:'Medical', salvage:'Salvage'})[IT[st.id].k];
    const rows = [...POOL].sort(s === 0 ? (a, b) => sw(b) - sw(a) : (a, b) => tn(a).localeCompare(tn(b)) || nm(a.id).localeCompare(nm(b.id)));
    const th = (t, i, num) => `<th class="${num ? 'num' : ''} ${(s === 0 && i === 4) || (s === 1 && i === 1) ? 'on' : ''}"${A((s === 0 && i === 4) || (s === 1 && i === 1) ? 'sorted' : i === 0 ? 'hdr' : '')}>${t}${(s === 0 && i === 4) ? ' ▼' : (s === 1 && i === 1) ? ' ▲' : ''}</th>`;
    const body = rows.map((st, i) => `<tr${A(i === 0 ? 'top' : '')}><td><span class="nmw">${ic(st.id)}${nm(st.id)}</span></td><td>${tn(st)}</td><td class="num">${st.n}</td><td class="num">${IT[st.id].kg < .1 ? (IT[st.id].kg * 1000) + ' g' : f1(IT[st.id].kg)}</td><td class="num">${f1(sw(st))}</td></tr>`).join('');
    return win(`<table><thead><tr>${th('Name', 0)}${th('Type', 1)}${th('Count', 2, 1)}${th('kg each', 3, 1)}${th('Total kg', 4, 1)}</tr></thead><tbody>${body}</tbody></table>`,
      {right:capbar({style:'width:300px'})});
  },
  notes: s => s === 0 ? [
    {a:'sorted', s:'R', t:'**Click a column header to sort.** Total kg, heaviest first.'},
    {a:'top', s:'L', t:'The heaviest stack comes to the top: the car battery.'},
    {a:'hdr', s:'T', w:300, t:'**A plain table, like a file list**: name, type, count, weight each, total.', dx:-100},
  ] : [
    {a:'sorted', s:'T', w:300, t:'**Click Type** and the rows group by kind, A to Z.'},
    {a:'top', s:'L', t:'Ammo first, then medical, salvage and weapons.'},
  ],
};

// 27. Targets glow, with reasons
MOCKS.m27 = {
  states: ['Dragging 9mm rounds', 'Dragging the plate carrier'],
  css: `.sl.ok{border:2px solid var(--hp);box-shadow:0 0 0 4px #6fd08c30;background:#24302a}
  .sl.no{opacity:.45;border-style:dashed}
  .why{position:absolute;left:6px;right:6px;bottom:-9px;font-size:11px;line-height:1.2;text-align:center;color:#0d0f10;background:#c4cad0;border-radius:99px;padding:0 6px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;opacity:1}
  .sl.ok .why{background:var(--hp)}
  .mem .g2{row-gap:14px}`,
  render(s) {
    const rule = s === 0 ? {
      w:() => [false, 'Not a weapon'], a:() => [false, 'Not armor'],
      q:(m, i) => { const st = m.q[i]; if (!st) return m.id === 'ben' ? [false, 'Ben: wrong ammo'] : [true, 'Empty']; if (st.id === 'r9') return st.n >= 12 ? [false, 'Full: 12 is the most'] : [true, `Takes ${12 - st.n}`]; return [true, `Swap with ${nm(st.id).toLowerCase()}`]; },
    } : {
      w:() => [false, 'Not a weapon'], a:m => m.arm ? [true, `Swap: ${nm(m.arm).toLowerCase()} to pool`] : [true, 'Wear it'],
      q:() => [false, 'Armor can\'t go in a quick slot'],
    };
    const tags = s === 0 ? {'ana:q1':'okslot', 'ana:q0':'noslot', 'ben:q1':'benq'} : {'ana:a':'okslot', 'ben:a':'okslot', 'ana:w':'noslot'};
    const o = (m, k, [ok, why]) => ({cls:ok ? 'ok' : 'no', post:`<span class="why">${why}</span>`, a:tags[m.id + ':' + k] || ''});
    const each = m => ({ow:o(m, 'w', rule.w(m)), oa:o(m, 'a', rule.a(m)), oq0:o(m, 'q0', rule.q(m, 0)), oq1:o(m, 'q1', rule.q(m, 1))});
    const id = s === 0 ? 'r9' : 'plate';
    const rows = POOL.map(st => row(st, st.id === id ? {cls:'dim'} : {})).join('');
    return win(`${members(PARTY, {each})}
      <div style="position:relative"><div class="h3">Pool</div>${two(rows)}${ghost(`${ic(id)}${nm(id)}${s === 0 ? ' ×38' : ''}`, 'left:330px;top:-14px', 'ghost')}${cur('left:420px;top:4px')}</div>`, {right:capbar({style:'width:300px'})});
  },
  notes: s => s === 0 ? [
    {a:'okslot', s:'L', t:'**Every slot that can take the rounds glows green**, with what will happen.'},
    {a:'noslot', s:'L', t:'**The rest grey out with a short reason**, so you never drop blindly.'},
    {a:'benq', s:'T', w:340, t:'Ben\'s rifle can\'t fire 9mm. Whether that should forbid the slot or only warn is a rule to decide.'},
    {a:'ghost', s:'B', w:300, t:'The 9mm stack in your hand.'},
  ] : [
    {a:'okslot', s:'L', t:'**Dragging armor**: every armor slot glows, and Ben\'s says his vest would go to the pool.'},
    {a:'noslot', s:'L', t:'Weapon and quick slots grey out with the reason.'},
  ],
};

// 28. Side panel in combat
MOCKS.m28 = {
  states: ['Ana acting', 'Choosing who to heal'],
  css: `.sp2{position:absolute;right:0;top:0;bottom:0;width:260px;background:rgba(27,29,32,.98);border-left:1px solid var(--ln);padding:12px;display:flex;flex-direction:column;gap:8px}
  .sp2 .r{min-height:30px;padding:4px 8px;font-size:13px}
  .sp2 .pa{font-size:12.5px;color:#e7b99c;background:#ff9f6b22;border-radius:6px;padding:4px 8px}
  .htag{position:absolute;transform:translate(-50%,-100%);color:#0d0f10;background:var(--hp);font-weight:700;font-size:14px;padding:1px 7px;border-radius:5px}`,
  render(s) {
    const pick = s === 1, ana = PARTY[0];
    const units = [{x:6, y:9, t:'p', l:'A', sel:true, a:pick ? 'tgt' : ''}, {x:7, y:9, t:'p', l:'C', a:pick ? 'tgt adj' : 'adj'}, {x:5, y:11, t:'p', l:'B'}, {x:12, y:8, t:'e'}, {x:15, y:12, t:'e'}, {x:13, y:13, t:'e'}];
    const panel = `<div class="sp2"${A('panel')}><div class="mh">${tok(ana)}<b>Ana</b><span class="hp">${ana.hp}/${ana.max}</span></div>
      ${wpn(ana)}${q(ana, 0)}${q(ana, 1, {cls:pick ? 'sel' : '', a:'medslot', post:pick ? '' : '<span class="btn" style="padding:4px 8px">Use</span>'})}
      ${pick ? '<div class="hint" style="color:var(--sel)">Click someone next to Ana on the map, or press Esc.</div>' : ''}
      <div class="h3" style="margin-top:6px">Pool</div><div class="pa">Taking from the pool: +5 AP</div>
      <div class="list" style="gap:3px">${POOL.slice(0, 7).map(st => row(st)).join('')}</div></div>`;
    return `${map({units})}<div class="banner" style="left:350px">Your turn · round 2</div>${panel}
      ${pick ? `<div class="htag" style="left:300px;top:362px">+5</div><div class="htag" style="left:260px;top:362px">+3</div>` + cur('left:304px;top:384px') : ''}`;
  },
  notes: s => s === 0 ? [
    {a:'panel', s:'R', t:'**In a fight the inventory is a narrow side panel**, not a full screen.'},
    {a:'adj', s:'T', w:300, t:'**The map stays visible**: Cass stands right next to Ana.'},
    {a:'medslot', s:'R', t:'Ana\'s medkit, ready to use.'},
  ] : [
    {a:'medslot', s:'R', t:'**Use the medkit…**'},
    {a:'tgt', s:'L', t:'**…then pick the target on the map itself**, with the heal shown over each one in reach.'},
  ],
};

// 29. Take what fits
MOCKS.m29 = {
  states: ['Before', 'After Take what fits'],
  css: `.fo{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:14px;flex:1;min-height:0}
  .pr{width:22px;height:22px;border-radius:50%;background:var(--p3);color:var(--tx);font-size:12.5px;font-weight:700;display:inline-flex;align-items:center;justify-content:center;flex:none}
  .r.gone{opacity:.35}
  .r.gone .n{text-decoration:line-through}
  .r.stop{outline:2px solid var(--warn);outline-offset:-2px}
  .msg{background:#33261d;border:1px solid #7a5236;border-radius:8px;padding:10px 12px;color:#ffd2b8;font-size:14px}
  .msg b{color:#fff}
  .r.in{box-shadow:inset 3px 0 0 var(--hp)}`,
  render(s) {
    const after = s === 1;
    const order = [CRATE[0], CRATE[1], CRATE[3], CRATE[2]];
    const took = after ? [CRATE[0], CRATE[1]] : [];
    const l = L + took.reduce((a, st) => a + sw(st), 0);
    const crate = order.map((st, i) => row(st, {pre:`<span class="pr">${i + 1}</span>`, cls:after && i < 2 ? 'gone' : after && i === 2 ? 'stop' : '', a:i === 0 ? 'prio' : after && i === 2 ? 'stopped' : after && i === 3 ? 'notskipped' : ''})).join('');
    const pool = [...POOL.slice(0, 6).map(st => st.id === 'med' ? {id:'med', n:after ? 5 : 3} : st.id === 'rr' ? {id:'rr', n:after ? 44 : 24} : st)].map(st => row(st, after && (st.id === 'med' || st.id === 'rr') ? {cls:'in', a:'taken'} : {})).join('');
    return win(`<div class="fo"><div${A('crate')}><div class="h3">Medicine cabinet · in your priority order</div><div class="list">${crate}</div>
        <div style="display:flex;gap:8px;margin-top:10px"><span class="btn pri"${A('twf')}>Take what fits</span><span class="btn">Take all</span></div>
        ${after ? `<div class="msg" style="margin-top:12px"${A('msg')}><b>Stopped before the toolbox.</b> It weighs 4.5 kg and only ${f1(C - l)} kg is free before you slow down.</div>` : ''}</div>
      <div><div class="h3">Pool</div><div class="list">${pool}</div></div></div>`,
      {title:'Clinic storeroom', head:'<span class="pill">Looting</span>', right:capbar({load:l, style:'width:300px'})});
  },
  notes: s => s === 0 ? [
    {a:'twf', s:'L', t:'**One button: Take what fits.**'},
    {a:'prio', s:'L', t:'**It follows your priority order**, the numbers you set by dragging.'},
  ] : [
    {a:'taken', s:'R', t:'**Taken in order**: the medkits, then the rifle rounds.'},
    {a:'stopped', s:'L', t:'**It stops at the first item that would pass the slowdown point**…'},
    {a:'msg', s:'B', w:300, t:'…and says why in one line.'},
    {a:'notskipped', s:'L', t:'It doesn\'t skip ahead to lighter items, so your order stays the rule.'},
  ],
};

// 30. Double-click to equip
MOCKS.m30 = {
  states: ['Before the double-click', 'After'],
  css: `.mem.picked{border:2px solid var(--sel);box-shadow:0 0 0 4px #ffd47926}
  .sel-tag{position:absolute;right:10px;top:-10px;font-size:11.5px;font-weight:700;color:#0d0f10;background:var(--sel);border-radius:99px;padding:1px 8px}
  .tip{position:absolute;z-index:5;background:#0d0f10ee;border:1px solid #4a5158;border-radius:6px;padding:5px 9px;font-size:13px;white-space:nowrap}
  .legend{display:flex;gap:16px;flex-wrap:wrap;font-size:13px;color:var(--dim);border-top:1px solid var(--ln);padding-top:8px}
  .legend b{color:var(--tx);font-weight:600}
  .sl.fresh{border:2px solid var(--hp);box-shadow:0 0 0 4px #6fd08c33}`,
  render(s) {
    const after = s === 1, party = copy(PARTY);
    if (after) party[2].arm = 'plate';
    const each = m => m.id === 'cass' ? {cls:'picked', pre:'<span class="sel-tag">Selected</span>', a:'selcard', aa:after ? 'armslot' : '', oa:after ? {cls:'fresh'} : {}} : {};
    const pool = (after ? POOL.filter(st => st.id !== 'plate') : POOL).map(st => row(st, !after && st.id === 'plate' ? {cls:'hov', a:'dbl', post:cur('right:120px;top:16px') + '<span class="tip" style="left:90px;top:-30px">Double-click: wear on Cass</span>'} : {})).join('');
    return win(`${members(party, {each})}<div style="position:relative"><div class="h3">Pool</div>${two(pool)}</div>
      <div class="legend"${A('legend')}><span>Double-click sends to the selected member:</span><span><b>weapon</b> → hand</span><span><b>armor</b> → body</span><span><b>medkit, ammo</b> → first free quick slot</span></div>`,
      {right:capbar({style:'width:300px'})});
  },
  notes: s => s === 0 ? [
    {a:'selcard', s:'R', t:'**Click a member to select them.** Cass is selected.'},
    {a:'dbl', s:'L', t:'**Double-click a pool item**: a hint says where it will go.'},
    {a:'legend', s:'B', w:320, t:'The rule, one line: the most sensible slot for each kind of item.'},
  ] : [
    {a:'armslot', s:'R', t:'**The plate carrier lands on Cass\'s body.** No dragging.'},
    {a:'legend', s:'B', w:340, t:'A medkit would find no free quick slot on Cass. The game would need to say so, or try the next member.'},
  ],
};
}
