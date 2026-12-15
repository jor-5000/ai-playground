// Mock-ups 11 to 20 (checklist round 2).
{
const {IT, CAL, PARTY, POOL, CRATE, f1, sw, load, cap, copy, ic, nm, cnt, row, slot, wpn, arm, q, tok, hpb, mem, members, capbar, win, cur, ghost, map, A} = K;
const L = load(), C = cap();
const two = html => `<div class="list" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px">${html}</div>`;

// 11. Guns with their ammo
MOCKS.m11 = {
  css: `.tree{display:flex;flex-direction:column;gap:8px}
  .tg{background:var(--p);border:1px solid var(--ln);border-radius:8px;padding:6px}
  .tg .kids{margin:4px 0 0 22px;padding-left:12px;border-left:2px solid #4a5158;display:flex;flex-direction:column;gap:4px}
  .tg.orph{border:1px dashed var(--warn);background:#2a2420}
  .tg .r.root{background:var(--p3);font-weight:600}
  .who{font-size:12px;color:#0d0f10;background:var(--blu);border-radius:99px;padding:1px 7px;font-weight:600}`,
  render() {
    const pool = id => POOL.find(st => st.id === id);
    const group = (head, kids, a, cls = '') => `<div class="tg ${cls}"${A(a)}>${head}<div class="kids">${kids}</div></div>`;
    const tree = group(row(pool('carbine'), {cls:'root', sub:'in the pool · 9mm'}), row(pool('r9'), {sub:'also fits Ana\'s and Cass\'s pistols', a:'shared'}), 'tree-carbine') +
      group(row({id:'rifle', n:1}, {cls:'root', name:'Rifle', post:'<span class="who">Ben</span>', w:'held'}), row(pool('rr')), 'held-root') +
      group(`<div class="r root"><span class="n">No gun for these</span><span class="w"></span></div>`, row(pool('sh')), 'orphan', 'orph');
    const rest = ['plate', 'crowbar', 'med', 'wire', 'batt', 'scrap'].map(id => row(pool(id))).join('');
    return win(`${members()}<div class="cols" style="grid-template-columns:minmax(0,1.15fr) minmax(0,1fr)">
      <div><div class="h3">Firearms and their ammo</div><div class="tree">${tree}</div></div>
      <div><div class="h3">Everything else</div><div class="list">${rest}</div></div></div>`, {right:capbar({style:'width:300px'})});
  },
  notes: () => [
    {a:'tree-carbine', s:'L', t:'**Each gun is a parent row**, with the ammo it fires nested under it.'},
    {a:'shared', s:'B', w:300, t:'Ammo that several guns share says so, instead of appearing twice.'},
    {a:'held-root', s:'L', t:'Guns someone is holding head their group too, marked with who.'},
    {a:'orphan', s:'L', t:'**Ammo with no gun to fire it sits alone**, flagged as an orphan.'},
  ],
};

// 12. Magazine bars and Top Up
MOCKS.m12 = {
  states: ['Before Top Up', 'After Top Up'],
  css: `.fcs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
  .fcard{background:var(--p);border:1px solid var(--ln);border-radius:8px;padding:10px 12px;display:flex;flex-direction:column;gap:8px;position:relative}
  .fcard .tt{display:flex;align-items:center;gap:8px}
  .fcard .tt b{font-size:16px}
  .mb{position:relative;height:26px;border-radius:6px;background:#0008;overflow:hidden}
  .mb i{position:absolute;left:0;top:0;bottom:0;background:var(--sel)}
  .mb span{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:15px;color:#fff;text-shadow:0 1px 2px #000}
  .sp{display:flex;justify-content:space-between;font-size:13px;color:var(--dim)}
  .sp b{color:var(--tx)}
  .fcard.pool{border-style:dashed}`,
  render(s) {
    const after = s === 1;
    const party = copy(PARTY);
    if (after) { party[0].ld = 6; party[0].q[0].n = 10; party[1].ld = 5; party[1].q[0].n = 8; }
    const r9pool = 38, rrpool = 24;
    const card = (m, a) => {
      const it = IT[m.w], spare = m.q.reduce((t, st) => t + (st && IT[st.id].cal === it.cal ? st.n : 0), 0) + (it.cal === '9mm' ? r9pool : rrpool);
      return `<div class="fcard"${A('fc-' + m.id)}><div class="tt">${ic(m.w)}<b>${it.n}</b><span class="pill">${m.n}</span><span class="hint" style="margin-left:auto">${CAL[it.cal].n}</span></div>
        <div class="mb"${A(a ? 'magbar' : '')}><i style="width:${m.ld / it.mag * 100}%"></i><span>${m.ld}/${it.mag}</span></div>
        <div class="sp"${A(a ? 'spare' : '')}><span>Spare <b>${spare} rounds</b> · ${Math.floor(spare / it.mag)} reloads</span><span>${m.q.some(st => st && IT[st.id].cal === it.cal) ? 'quick slot first' : 'from the pool'}</span></div></div>`;
    };
    const carb = `<div class="fcard pool"${A('carb')}><div class="tt">${ic('carbine')}<b>Carbine</b><span class="pill">in the pool</span><span class="hint" style="margin-left:auto">9mm</span></div>
      <div class="mb"><i style="width:0"></i><span>0/15</span></div><div class="sp"><span>Loads when someone equips it</span></div></div>`;
    return win(`<div class="fcs">${card(party[0], true)}${card(party[1])}${card(party[2])}${carb}</div>
      <div><div class="h3">Pool</div>${two(POOL.filter(st => !['carbine'].includes(st.id)).slice(0, 8).map(st => row(st)).join(''))}</div>`,
      {right:`<span class="btn ${after ? 'off' : 'pri'}"${A('topup')}>${after ? 'All full' : 'Top Up all · free'}</span>`});
  },
  notes: s => s === 0 ? [
    {a:'magbar', s:'L', t:'**One chunky bar per gun**: loaded rounds over magazine size.'},
    {a:'spare', s:'L', t:'**Spare rounds and how many reloads they make.** There are no magazine items, so reloads stand in for spare mags.'},
    {a:'topup', s:'T', w:280, t:'**Top Up fills every magazine at once.** Outside combat reloading is free.'},
    {a:'carb', s:'R', t:'A gun in the pool shows empty: it loads once someone equips it.'},
  ] : [
    {a:'magbar', s:'L', t:'**After Top Up every bar is full.**'},
    {a:'spare', s:'L', t:'The rounds came from the quick slot first, so the pool is untouched.'},
    {a:'topup', s:'T', w:260, t:'The button greys out until a magazine runs low again.'},
  ],
};

// 13. Gear and Supplies
MOCKS.m13 = {
  css: `.gs{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.25fr);gap:14px;flex:1;min-height:0}
  .gs > div{background:var(--p);border:1px solid var(--ln);border-radius:8px;padding:10px}
  .gs .h3{font-size:15px;color:var(--tx)}`,
  render() {
    const gear = POOL.filter(st => IT[st.id].cat === 'gear'), sup = POOL.filter(st => IT[st.id].cat !== 'gear');
    const kg = l => f1(l.reduce((a, st) => a + sw(st), 0));
    return win(`${members()}<div class="gs">
      <div${A('gear')}><div class="h3">Gear<em${A('sub')}>${gear.length} items · ${kg(gear)} kg</em></div><div class="list">${gear.map(st => row(st)).join('')}</div>
        <p class="hint" style="margin:10px 0 0">Weapons, armor, and backpacks if they become items.</p></div>
      <div${A('sup')}><div class="h3">Supplies<em>${sup.length} stacks · ${kg(sup)} kg</em></div><div class="list">${sup.map(st => row(st)).join('')}</div></div></div>`,
      {right:capbar({style:'width:300px'})});
  },
  notes: () => [
    {a:'gear', s:'L', t:'**Gear**: things you equip. Always in this column.'},
    {a:'sup', s:'R', t:'**Supplies**: things you use up or trade. Always in this column.'},
    {a:'sub', s:'T', w:280, t:'Each column keeps its own count and weight.'},
  ],
};

// 14. Heal preview on the health strip
MOCKS.m14 = {
  states: ['Nothing dragged', 'Medkit over Cass', 'Medkit over Ben'],
  css: `.hs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
  .hb{background:var(--p);border:1px solid var(--ln);border-radius:8px;padding:9px 11px;display:flex;flex-direction:column;gap:7px;position:relative}
  .hb.go{border-color:var(--hp);box-shadow:0 0 0 4px #6fd08c2e}
  .hb .tt{display:flex;align-items:center;gap:8px}
  .hb .tt b{font-size:16px}
  .hb .num{margin-left:auto;font-size:15px}
  .bigb{height:22px;border-radius:5px;background:#0008;display:flex;overflow:hidden}
  .bigb i{display:block;height:100%}
  .bigb .hpf{background:var(--hp)}.bigb .pv{background:#c9f5d6}.bigb .waste{background:repeating-linear-gradient(45deg,#ffffff40 0 4px,transparent 4px 8px)}
  .hb .hint b{color:var(--hp)}`,
  render(s) {
    const tgt = s === 1 ? 'cass' : s === 2 ? 'ben' : null;
    const bar = m => {
      const heal = m.id === tgt ? Math.min(5, m.max - m.hp) : 0, waste = m.id === tgt ? 5 - heal : 0;
      return `<div class="hb ${m.id === tgt ? 'go' : ''}"${A('hb-' + m.id)}><div class="tt">${tok(m)}<b>${m.n}</b><span class="num">${heal ? `${m.hp} → <b style="color:var(--hp)">${m.hp + heal}</b>` : m.hp} / ${m.max}</span></div>
        <div class="bigb"><i class="hpf" style="width:${m.hp / m.max * 100}%"></i>${heal ? `<i class="pv"${A('pv')} style="width:${heal / m.max * 100}%"></i>` : ''}${waste ? `<i class="waste" style="width:${waste / 14 * 100}%"></i>` : ''}</div>
        ${m.id === tgt ? `<span class="hint"${A('verdict')}>${waste ? `Heals <b>${heal}</b>; ${waste} of 5 wasted` : `Heals <b>+${heal}</b> · 3 AP in a fight`}</span>` : ''}
        ${m.id === tgt ? ghost(`${ic('med')}Medkit`, 'right:30px;top:58px', 'ghost') + cur('right:40px;top:76px') : ''}</div>`;
    };
    return win(`<div class="hs"${A('hstrip')}>${PARTY.map(bar).join('')}</div>${members(PARTY, {each:m => m.id === 'ana' ? {aq1:'src', oq1:{cls:tgt ? 'dim' : ''}} : {}})}
      <div><div class="h3">Pool</div>${two(POOL.slice(0, 8).map(st => row(st)).join(''))}</div>`, {right:capbar({style:'width:300px'})});
  },
  notes: s => s === 0 ? [
    {a:'hstrip', s:'T', w:360, t:'**A health strip of all three** runs across the top, bigger than the bars on the cards.'},
    {a:'src', s:'L', t:'Pick up a medkit from a quick slot or the pool and drag it onto a bar.'},
  ] : s === 1 ? [
    {a:'pv', s:'T', w:300, t:'**The lighter fill is the heal**, before you let go: Cass 4 → 9.'},
    {a:'verdict', s:'R', t:'The amount in words, and its AP cost if you are in a fight.'},
    {a:'src', s:'L', t:'The source slot fades while its medkit is in your hand.'},
  ] : [
    {a:'hb-ben', s:'T', w:300, t:'**Over Ben the preview shows waste**: only 2 of the 5 HP would count.'},
    {a:'verdict', s:'R', t:'So you drop it on someone who needs it more.'},
  ],
};

// 15. Rank and cut line
MOCKS.m15 = {
  states: ['After taking the toolbox', 'Toolbox ranked higher'],
  css: `.rk{display:flex;flex-direction:column;gap:3px}
  .rk .r{min-height:30px;padding:4px 10px}
  .rk .gr{color:var(--fa);letter-spacing:1px;cursor:grab}
  .rk .no{width:20px;color:var(--dim);text-align:right}
  .rk .cum{min-width:70px;text-align:right;color:var(--tx)}
  .rk .r.below{background:#33261d}
  .rk .r.below .cum{color:var(--warn)}
  .rk .r.worn{background:transparent;border:1px solid var(--ln)}
  .cut{position:relative;height:0;margin:5px 0;border-top:3px solid var(--warn)}
  .cut span{position:absolute;right:0;top:-11px;background:var(--warn);color:#0d0f10;font-size:12.5px;font-weight:700;padding:2px 8px;border-radius:99px}
  .rk .r.moved{outline:2px solid var(--sel);outline-offset:-2px}`,
  render(s) {
    const base = ['med', 'r9', 'rr', 'carbine', 'plate', 'sh', 'crowbar', 'wire'];
    const order = [...base, ...(s === 0 ? ['batt', 'scrap', 'tools'] : ['tools', 'batt', 'scrap'])];
    const stacks = [...POOL, {id:'tools', n:1}];
    const worn = L - K.poolW();
    let cum = worn, html = `<div class="r worn"${A('worn')}><span class="n">Worn and held by the party</span><span class="cum">${f1(worn)} kg</span></div>`, cut = false;
    order.forEach((id, i) => {
      const st = stacks.find(x => x.id === id); cum += sw(st);
      if (!cut && cum > C) { cut = true; html += `<div class="cut"${A('cut')}><span>${f1(C)} kg: below this line you are slowed</span></div>`; }
      html += row(st, {cls:`${cut ? 'below' : ''} ${s === 1 && id === 'tools' ? 'moved' : ''}`, a:cut ? 'below' : s === 1 && id === 'tools' ? 'moved' : i === 0 ? 'handle' : '',
        pre:`<span class="gr">⋮⋮</span><span class="no">${i + 1}</span>`, post:`<span class="cum">${f1(cum)} kg</span>`});
    });
    return win(`<div class="h3">Pool, in your order<em>running total</em></div><div class="rk">${html}</div>`, {right:capbar({load:cum, style:'width:300px'})});
  },
  notes: s => s === 0 ? [
    {a:'handle', s:'L', t:'**Drag rows by the grip to rank them**, most wanted first.'},
    {a:'worn', s:'L', t:'What the party wears and holds counts first.'},
    {a:'cut', s:'R', t:'**The cut line sits where the running total passes 45 kg.**'},
    {a:'below', s:'R', t:'Below it: the lowest-ranked items, the ones that make you slow. Here, the toolbox you just took.'},
  ] : [
    {a:'moved', s:'L', t:'**Toolbox dragged up** above the battery…'},
    {a:'below', s:'R', t:'**…so the line slides:** now the scrap metal is what tips you over.'},
  ],
};

// 16. Who can use what
MOCKS.m16 = {
  states: ['Ana selected', 'Ben selected'],
  css: `.pf{display:grid;grid-template-columns:210px minmax(0,1fr);gap:14px;flex:1;min-height:0}
  .port{display:flex;align-items:center;gap:10px;padding:10px;border-radius:10px;background:var(--p);border:1px solid var(--ln)}
  .port .tok{width:46px;height:46px;line-height:46px;font-size:20px}
  .port.on{border:2px solid var(--sel);background:#2d2a20}
  .port small{display:block}
  .r.off{opacity:.32}
  .why{font-size:12px;color:var(--dim);font-style:italic;margin-left:6px}`,
  render(s) {
    const who = PARTY[s];
    const usable = st => {
      const it = IT[st.id];
      if (it.k === 'ammo') return it.cal === IT[who.w].cal ? '' : it.cal === '12ga' ? 'no gun for it' : `${who.n} has no ${CAL[it.cal].n} gun`;
      if (it.k === 'armor') return who.arm && IT[who.arm].arm >= it.arm ? 'not better than her armor' : '';
      if (it.k === 'salvage') return 'trade goods';
      return '';
    };
    const ports = PARTY.map((m, i) => `<div class="port ${i === s ? 'on' : ''}"${A('port-' + m.id)}>${tok(m)}<div><b>${m.n}</b><small>${nm(m.w)} · ${m.arm ? nm(m.arm) : 'no armor'}</small></div></div>`).join('');
    const rows = POOL.map(st => { const why = usable(st); return row(st, {cls:why ? 'off' : '', a:why && st.id === (s === 0 ? 'rr' : 'r9') ? 'dimmed' : st.id === 'plate' ? 'plate' : '', post:why ? `<span class="why">${why}</span>` : ''}); }).join('');
    return win(`<div class="pf"><div class="list" style="gap:8px">${ports}<p class="hint">Click a portrait to see what that person can use. Click again to show everything.</p></div>
      <div><div class="h3">Pool<em>${POOL.filter(st => !usable(st)).length} of ${POOL.length} usable by ${who.n}</em></div><div class="list">${rows}</div></div></div>`, {right:capbar({style:'width:300px'})});
  },
  notes: s => s === 0 ? [
    {a:'port-ana', s:'L', t:'**Click a portrait**: Ana is selected.'},
    {a:'dimmed', s:'R', t:'**What she can\'t use fades out**, with the reason in a few words.'},
    {a:'plate', s:'R', t:'She wears no armor, so the plate carrier stays bright.'},
  ] : [
    {a:'port-ben', s:'L', t:'**Ben selected.**'},
    {a:'dimmed', s:'R', t:'His rifle takes rifle rounds, so the 9mm fades instead.'},
    {a:'plate', s:'R', t:'The plate carrier beats his padded vest, so it stays bright.'},
  ],
};

// 17. Weight bar on every row
MOCKS.m17 = {
  css: `.wr{display:grid;grid-template-columns:minmax(0,1fr) 300px 60px;gap:12px;align-items:center}
  .wt{height:10px;border-radius:5px;background:#0006;position:relative}
  .wt i{position:absolute;left:0;top:0;bottom:0;border-radius:5px;background:#b9c0c7}
  .scale{display:grid;grid-template-columns:minmax(0,1fr) 300px 60px;gap:12px;font-size:12px;color:var(--dim)}
  .scale span:nth-child(2){display:flex;justify-content:space-between;border-top:1px solid var(--ln);padding-top:3px}`,
  render() {
    const max = 9;
    const list = POOL.map(st => `<div class="r wr"${A(st.id === 'batt' ? 'row-batt' : '')}><span style="display:flex;gap:10px;align-items:center">${ic(st.id)}<span class="n">${nm(st.id)}</span><span class="c" style="color:var(--dim)">${cnt(st)}</span></span>
      <span class="wt"${A(st.id === 'batt' ? 'bar-batt' : st.id === 'r9' ? 'bar-r9' : '')}><i style="width:${Math.max(sw(st) / max * 100, 1.2)}%"></i></span><span class="w" style="color:var(--dim);text-align:right">${f1(sw(st))} kg</span></div>`).join('');
    return win(`<div><div class="h3">Pool</div><div class="list">${list}</div><div class="scale" style="margin-top:4px"${A('scale')}><span></span><span><span>0</span><span>4.5</span><span>9 kg</span></span><span></span></div></div>`,
      {right:capbar({style:'width:300px'})});
  },
  notes: () => [
    {a:'bar-batt', s:'R', t:'**Bar length is the stack\'s weight.** The battery stands out before you read a number.'},
    {a:'bar-r9', s:'R', t:'Light stacks barely show: 38 rounds weigh half a kilo.'},
    {a:'scale', s:'B', w:300, t:'Every row uses the same scale, so bars compare down the list.'},
  ],
};

// 18. Just found
MOCKS.m18 = {
  states: ['Opened after looting', 'After looking'],
  css: `.jf{background:#22281f;border:1px solid #4c6a45;border-radius:8px;padding:8px}
  .r.new{box-shadow:0 0 0 1px #9fe6a0aa,0 0 14px 2px #6fd08c55;background:#2c3a2c}
  .newtag{font-size:11.5px;font-weight:700;color:#0d0f10;background:var(--hp);padding:1px 6px;border-radius:99px}`,
  render(s) {
    const found = [{id:'med', n:2}, {id:'rr', n:20}, {id:'tools', n:1}];
    if (s === 0) {
      return win(`${members()}<div class="jf"${A('jf')}><div class="h3" style="color:#b9e6b0">Just found · from the medicine cabinet<em>hover to dismiss</em></div>
        <div class="list" style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px">${found.map((st, i) => row(st, {cls:'new', a:i === 2 ? 'glow' : '', post:'<span class="newtag">new</span>'})).join('')}</div></div>
        <div><div class="h3">Pool</div>${two(POOL.slice(0, 8).map(st => row(st, st.id === 'med' ? {a:'old-med'} : {})).join(''))}</div>`, {right:capbar({load:L + 6, style:'width:300px'})});
    }
    const merged = POOL.map(st => st.id === 'med' ? {id:'med', n:5} : st.id === 'rr' ? {id:'rr', n:44} : st);
    return win(`${members()}<div><div class="h3">Pool</div>${two([...merged.slice(0, 7), {id:'tools', n:1}, ...merged.slice(7, 9)].map(st => row(st, st.id === 'med' ? {a:'merged'} : st.id === 'tools' ? {a:'settled'} : {})).join(''))}</div>`,
      {right:capbar({load:L + 6, style:'width:300px'})});
  },
  notes: s => s === 0 ? [
    {a:'jf', s:'T', w:360, t:'**A short Just Found row at the top** holds what you picked up since you last opened the screen.'},
    {a:'glow', s:'R', t:'**A soft glow and a “new” tag** until you have hovered the item once.'},
    {a:'old-med', s:'L', t:'The rest of the pool is unchanged below it.'},
  ] : [
    {a:'merged', s:'L', t:'**Once looked at, new items join their stacks**: 3 + 2 medkits.'},
    {a:'settled', s:'R', t:'The toolbox settles in its usual place, and the Just Found row is gone.'},
  ],
};

// 19. Right-click list
MOCKS.m19 = {
  states: ['Right-click on the carbine', 'Right-click on a medkit'],
  css: `.cm{position:absolute;z-index:5;width:330px;background:#2b2f34;border:1px solid #5a636c;border-radius:8px;box-shadow:0 18px 40px -12px #000d;padding:5px;display:flex;flex-direction:column}
  .cm .o{display:flex;justify-content:space-between;gap:10px;padding:7px 10px;border-radius:5px}
  .cm .o small{font-size:12px}
  .cm .o.h{background:#ffd47926;outline:1px solid #ffd47980}
  .cm .o.no{color:var(--fa)}
  .cm .o.no small{color:var(--fa)}
  .cm hr{border:0;border-top:1px solid #4a5158;margin:4px 6px}`,
  render(s) {
    const id = s === 0 ? 'carbine' : 'med', idx = POOL.findIndex(st => st.id === id);
    const o = (t, sub, cls = '', a = '') => `<div class="o ${cls}"${A(a)}><span>${t}</span><small>${sub}</small></div>`;
    const menu = s === 0 ?
      o('Equip on Ana', 'her pistol goes to the pool', 'h', 'swapnote') + o('Equip on Ben', 'his rifle goes to the pool') + o('Equip on Cass', 'her pistol goes to the pool') +
      o('Put in a quick slot', 'weapons don\'t fit quick slots', 'no', 'greyed') + '<hr>' + o('Stash here', 'Clinic yard') + o('Drop', '2.6 kg')
      : o('Quick slot for Ana', 'Quick 2 · makes ×2', 'h') + o('Quick slot for Ben', 'Quick 2 · empty') + o('Quick slot for Cass', 'Quick 1 is full (2 is the most)', 'no', 'greyed') +
      '<hr>' + o('Use on Cass', '+5 HP · 4/10') + o('Use on Ana', '+3 HP · 9/12') + '<hr>' + o('Stash here', 'Clinic yard') + o('Drop', '0.5 kg each');
    const rows = POOL.slice(0, 7).map((st, i) => row(st, i === idx ? {cls:'hov', a:'clicked'} : {})).join('');
    return win(`${members()}<div style="position:relative;flex:1"><div class="h3">Pool</div><div class="list" style="width:400px">${rows}</div>
      <div class="cm"${A('menu')} style="left:330px;top:${s === 0 ? idx * 40 + 34 : 0}px">${menu}</div>${cur(`left:318px;top:${idx * 40 + 30}px`)}</div>`, {right:capbar({style:'width:300px'})});
  },
  notes: s => s === 0 ? [
    {a:'clicked', s:'L', t:'**Right-click any pool item.**'},
    {a:'menu', s:'R', t:'**A plain list of everything it can do**, one click away, no dragging.'},
    {a:'swapnote', s:'T', w:300, t:'Each line says its side effect: equipping on Ana sends her pistol to the pool.'},
    {a:'greyed', s:'R', t:'Impossible actions stay listed but grey, with the reason.'},
  ] : [
    {a:'menu', s:'R', t:'**For a medkit the list is about quick slots and use.**'},
    {a:'greyed', s:'T', w:300, t:'Cass\'s medkit slot already holds 2, the most it can.'},
    {a:'clicked', s:'L', t:'There is no “Give”: the pool is shared, so there is nobody to give to.'},
  ],
};

// 20. Two numbers
MOCKS.m20 = {
  states: ['Light', 'After taking the toolbox'],
  css: `.nums{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
  .nb{background:var(--p);border:1px solid var(--ln);border-radius:10px;padding:12px 16px}
  .nb small{font-size:14px}
  .nb b{display:block;font-size:46px;line-height:1.05;font-weight:700}
  .nb.warn{background:#33261d;border-color:#7a5236}.nb.warn b{color:var(--warn)}`,
  render(s) {
    const l = s === 0 ? L : L + IT.tools.kg, free = C - l, hard = C * 1.5 - l;
    const one = free >= 0 ? `<div class="nb"${A('n1')}><small>Free before slowdown</small><b>${f1(free)} kg</b></div>` : `<div class="nb warn"${A('n1')}><small>Over the slowdown point by</small><b>${f1(-free)} kg</b><small>+1 AP per step · walking 1.5× slower</small></div>`;
    return win(`<div class="nums">${one}<div class="nb"${A('n2')}><small>Until hard stop</small><b>${f1(hard)} kg</b></div></div>${members()}
      <div><div class="h3">Pool</div>${two([...POOL, ...(s === 1 ? [{id:'tools', n:1}] : [])].slice(0, 8).map(st => row(st)).join(''))}</div>`);
  },
  notes: s => s === 0 ? [
    {a:'n1', s:'L', t:'**Room left before you slow down**, as one big number.'},
    {a:'n2', s:'R', t:'**Room left before you can\'t pick anything up.**'},
  ] : [
    {a:'n1', s:'L', t:'**Past the line the first number turns into how far over you are**, with what it costs.'},
    {a:'n2', s:'R', t:'The hard stop keeps counting down.'},
  ],
};
}
