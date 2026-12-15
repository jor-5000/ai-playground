// Mock-ups 1 to 10 (checklist round 1).
{
const {IT, PARTY, POOL, CRATE, f1, sw, load, cap, copy, ic, nm, cnt, row, slot, wpn, arm, q, tok, hpb, mem, members, capbar, win, cur, ghost, map, hudCard, A} = K;
const L = load(), C = cap();

// 1. Drag onto the body
MOCKS.m01 = {
  states: ['At rest', 'Dragging the carbine'],
  css: `.fc{display:flex;flex-direction:column;gap:6px;background:var(--p);border:1px solid var(--ln);border-radius:8px;padding:8px 10px}
  .fig{position:relative;width:170px;height:262px;margin:0 auto}
  .fig svg.body{position:absolute;inset:0;fill:#3d434a}
  .z{position:absolute;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;border:1.5px dashed #6b727a;border-radius:8px;
    font-size:11.5px;color:var(--dim);background:#0004;text-align:center;line-height:1.1;padding:2px}
  .z.f{border-style:solid;border-color:#69717a;background:#272b2ff2;color:var(--tx)}
  .z.go{border:2px solid var(--sel);box-shadow:0 0 0 5px #ffd47933;background:#3a3420}
  .z.no{opacity:.3}
  .z .ic{width:24px;height:24px}`,
  render(s) {
    const drag = s === 1;
    const fig = m => {
      const z = (cls, st, inner, a) => `<div class="z ${cls}"${A(a)} style="${st}">${inner}</div>`;
      const it = IT[m.w];
      const hand = z(`f ${drag ? 'go' : ''}`, 'left:112px;top:118px;width:56px;height:62px', `${ic(m.w)}<span>${it.n}</span><span>${m.ld}/${it.mag}</span>`, `hand hand-${m.id}`);
      const torso = z(`${m.arm ? 'f' : ''} ${drag ? 'no' : ''}`, 'left:58px;top:56px;width:54px;height:58px', m.arm ? `${ic(m.arm)}<span>Vest</span>` : '<span>No armor</span>', `torso-${m.id}`);
      const pouch = (st, i) => z(`${st ? 'f' : ''} ${drag ? 'no' : ''}`, `left:${56 + i * 30}px;top:120px;width:27px;height:40px`, st ? `${ic(st.id)}<span>×${st.n}</span>` : '<span>·</span>', `pouch-${m.id}`);
      return `<div class="fc"${A('card-' + m.id)}><div class="mh">${tok(m)}<b>${m.n}</b><span class="hp">${m.hp}/${m.max} HP</span></div>
        <div class="fig"><svg class="body" viewBox="0 0 170 262"><circle cx="85" cy="26" r="20"/><path d="M60 50h50l18 8 8 76-14 3-10-56v48l6 112H94l-9-94-9 94H52l6-112V81l-10 56-14-3 8-76z"/></svg>
        ${torso}${pouch(m.q[0], 0)}${pouch(m.q[1], 1)}${hand}
        ${drag && m.id === 'ana' ? ghost(`${ic('carbine')}Carbine`, 'left:128px;top:166px', 'ghost') + cur('left:150px;top:186px') : ''}</div></div>`;
    };
    const tiles = POOL.map(st => `<div class="t ${drag && st.id === 'carbine' ? 'dim' : ''}"><span class="cb">${cnt(st)}</span>${ic(st.id)}<span>${nm(st.id)}</span><small>${f1(sw(st))} kg</small></div>`).join('');
    return win(`<div class="g3">${PARTY.map(fig).join('')}</div>
      <div${A('strip')}><div class="h3">Shared pool<em>${f1(L)} / ${f1(C)} kg carried</em></div><div class="tiles">${tiles}</div></div>`);
  },
  notes: s => s === 0 ? [
    {a:'hand-cass', s:'R', t:'**Hand = weapon slot.** Drag a gun onto the hand to equip it.'},
    {a:'torso-ana', s:'L', t:'**Torso = armor.** An empty torso shows a dashed outline.'},
    {a:'pouch-ana', s:'L', t:'**Belt pouches = the two quick slots**, usable in combat at normal AP cost.'},
    {a:'strip', s:'B', w:330, t:'**The shared pool** runs under the party as one strip of items.'},
  ] : [
    {a:'hand', s:'T', w:380, t:'**Only valid places light up.** While a gun is dragged, all three hands glow.'},
    {a:'torso-ana pouch-ana', s:'L', t:'Torsos and pouches fade out: a gun can\'t go there.'},
    {a:'ghost', s:'B', w:300, t:'**Let go on Ana\'s hand** and her pistol goes back to the pool, with its 4 loaded rounds.'},
  ],
};

// 2. Loot face-off
MOCKS.m02 = {
  states: ['Hovering the medkits', 'Hovering the toolbox'],
  css: `.fo{display:grid;grid-template-columns:minmax(0,1fr) 190px minmax(0,1fr);gap:16px;flex:1;min-height:0}
  .vgw{display:flex;flex-direction:column;align-items:center;gap:10px}
  .vg{position:relative;width:56px;height:300px;border-radius:8px;background:#0008}
  .vg .f{position:absolute;left:0;right:0;bottom:0;border-radius:0 0 8px 8px;background:var(--hp)}
  .vg .gh{position:absolute;left:0;right:0;background:repeating-linear-gradient(45deg,#fff9 0 5px,#fff3 5px 10px)}
  .vg .gh.over{background:repeating-linear-gradient(45deg,#ff9f6bdd 0 5px,#ff9f6b55 5px 10px)}
  .vg .m{position:absolute;left:-8px;right:-8px;height:2px;background:#fff}
  .vg .m.hard{background:var(--bad)}
  .vg .lab{position:absolute;left:70px;transform:translateY(-50%);font-size:12px;color:var(--dim);white-space:nowrap}
  .verdict{text-align:center;font-size:14px;line-height:1.3;padding:8px;border-radius:8px;background:var(--p2);width:100%}
  .verdict b{display:block;font-size:20px}
  .verdict.bad{background:#3a2a1f;color:#ffd2b8}
  .r .take{margin-left:4px}`,
  render(s) {
    const g = s === 0 ? sw(CRATE[0]) : sw(CRATE[3]), top = 70, after = L + g, over = after > C;
    const pc = x => x / top * 100;
    const crate = CRATE.map((st, i) => row(st, {cls:(s === 0 && i === 0) || (s === 1 && i === 3) ? 'hov' : '', a:(s === 0 && i === 0) || (s === 1 && i === 3) ? 'hovrow' : '',
      post:(s === 0 && i === 0) || (s === 1 && i === 3) ? `<span class="btn pri take">Take</span>${cur('right:20px;top:20px')}` : ''})).join('');
    const pool = POOL.map(st => row(st)).join('');
    return win(`<div class="fo">
      <div${A('crate')}><div class="h3">In the container<em>${f1(CRATE.reduce((a, st) => a + sw(st), 0))} kg</em></div><div class="list">${crate}</div>
        <div style="margin-top:10px"><span class="btn">Take all</span></div></div>
      <div class="vgw"><div class="h3">Your load</div>
        <div class="vg"${A('gauge')}><i class="f" style="height:${pc(L)}%"></i><i class="gh ${over ? 'over' : ''}" style="bottom:${pc(L)}%;height:${pc(g)}%"></i>
          <i class="m"${A('soft')} style="bottom:${pc(C)}%"></i><span class="lab" style="bottom:calc(${pc(C)}% - 10px)">${f1(C)} slows</span>
          <i class="m hard" style="bottom:${pc(C * 1.5)}%"></i><span class="lab" style="bottom:calc(${pc(C * 1.5)}% - 10px)">${f1(C * 1.5)} limit</span></div>
        <div class="verdict ${over ? 'bad' : ''}"${A('verdict')}><b>${f1(after)} kg</b>${over ? '+1 AP per step<br>walking 1.5× slower' : 'Still light<br>no slowdown'}</div></div>
      <div${A('pool')}><div class="h3">Your pool<em>${f1(L)} / ${f1(C)} kg</em></div><div class="list">${pool}</div></div></div>`,
      {title:'Clinic storeroom', head:'<span class="pill">Looting</span>'});
  },
  notes: s => [
    {a:'hovrow', s:'L', t:s === 0 ? '**The container** on the left. Hovering an item previews it before you take it.' : 'Hovering the **toolbox** (4.5 kg).'},
    {a:'gauge', s:'T', w:260, t:'**Live gauge in the middle.** The striped part is the hovered item; the white line is where slowdown starts.'},
    {a:'verdict', s:'B', w:300, t:s === 0 ? '**The verdict in plain words.** Two medkits still fit: no slowdown.' : '**Past the line.** The toolbox would cost **+1 AP per step** in fights and slow walking. You see it before you take it.'},
    {a:'pool', s:'R', t:'**Your pool** on the right: what you take lands here.'},
  ],
};

// 3. Quick slots first, pool in a drawer
MOCKS.m03 = {
  states: ['Drawer closed', 'Drawer open', 'Searching'],
  css: `.qg{display:flex;flex-direction:column;gap:8px;background:var(--p);border:1px solid var(--ln);border-radius:10px;padding:10px}
  .gl{font-size:13px;color:var(--dim);display:flex;gap:6px;align-items:center}
  .gl .ic{width:18px;height:18px}
  .bt{position:relative;height:280px;border-radius:10px;background:var(--p2);border:1px solid var(--ln);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;font-size:15px}
  .bt .ic{width:58px;height:58px}
  .bt .k{position:absolute;top:8px;left:10px;font-size:12px;color:var(--dim)}
  .bt .cc{font-size:24px;font-weight:700}
  .bt.e{border-style:dashed;background:transparent;color:var(--fa)}
  .drawer{position:absolute;left:0;right:0;bottom:0;background:#212427;border-top:1px solid #4a5158;border-radius:14px 14px 0 0;box-shadow:0 -14px 30px #000a;padding:8px 14px 14px;display:flex;flex-direction:column;gap:8px}
  .grip{width:60px;height:5px;border-radius:3px;background:#5a6168;margin:0 auto}
  .dh{display:flex;align-items:center;gap:12px}
  .search{flex:1;max-width:360px;display:flex;align-items:center;gap:8px;padding:8px 12px;border-radius:8px;background:#121416;border:1px solid var(--ln);color:var(--dim)}
  .search.on{border-color:var(--sel);color:var(--tx)}
  .list.two{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px}
  .r mark{background:#ffd47955;color:inherit;border-radius:2px}`,
  render(s) {
    const big = (st, k) => st ? `<div class="bt"><span class="k">${k}</span>${ic(st.id)}<span>${nm(st.id)}</span><span class="cc">×${st.n}</span></div>` : `<div class="bt e"><span class="k">${k}</span><span>Empty</span></div>`;
    const group = m => `<div class="qg"${A('grp-' + m.id)}><div class="mh">${tok(m)}<b>${m.n}</b><span class="hp">${m.hp}/${m.max} HP</span></div>
      <div class="gl"${A('gear-' + m.id)}>${ic(m.w)}${nm(m.w)} ${m.ld}/${IT[m.w].mag}<span>·</span>${m.arm ? ic(m.arm) + nm(m.arm) : 'No armor'}</div>
      <div class="g2"${A('tiles-' + m.id)}>${big(m.q[0], 'Quick 1')}${big(m.q[1], 'Quick 2')}</div></div>`;
    const open = s > 0, srch = s === 2;
    const rows = (srch ? POOL.filter(st => st.id === 'med') : POOL).map(st => row(st, {name:srch ? '<mark>Med</mark>kit' : nm(st.id), cls:srch ? 'sel' : '', a:srch ? 'match' : ''})).join('');
    const drawer = `<div class="drawer"${A('drawer')} style="${open ? 'top:120px' : ''}"><div class="grip"></div>
      <div class="dh"><b>Pool</b><span class="hint">${POOL.length} stacks · ${f1(K.poolW())} kg</span><span class="search ${srch ? 'on' : ''}"${A('search')}>⌕ ${srch ? 'med<span style="color:var(--sel)">|</span>' : 'Search the pool'}</span><span class="sp" style="flex:1"></span><span class="hint">${open ? '▾ Close' : '▴ Open'}</span></div>
      ${open ? `<div class="list two">${rows}</div>${srch ? `<div class="hint">1 of ${POOL.length} stacks match “med”</div>` : ''}` : ''}</div>`;
    return win(`<div class="g3">${PARTY.map(group).join('')}</div>${drawer}`, {right:`<span class="hint">${f1(L)} / ${f1(C)} kg</span>`});
  },
  notes: s => s === 0 ? [
    {a:'tiles-ana tiles-ben tiles-cass', s:'T', w:420, t:'**Six big tiles: the two quick slots of each person.** They take most of the screen because they are what you reach for in a fight.'},
    {a:'gear-ana', s:'L', t:'Weapon and armor shrink to **one line per person**.'},
    {a:'drawer', s:'B', w:320, t:'**The pool waits in a drawer**: one bar with a search box until you open it.'},
  ] : s === 1 ? [
    {a:'drawer', s:'R', t:'**Open, the drawer slides over the tiles** and lists the whole pool in two columns.'},
    {a:'grp-ana', s:'L', t:'The tiles stay half visible, so you can drag from the drawer straight onto one.'},
  ] : [
    {a:'search', s:'T', w:260, t:'**Type to filter** the pool as you go.'},
    {a:'match', s:'L', t:'Only matching stacks stay, with the match marked.'},
  ],
};

// 4. Keep, Consider, Dump
MOCKS.m04 = {
  states: ['Sorted for you', 'After you overrule it'],
  css: `.bins{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;flex:1;min-height:0}
  .bin{background:var(--p);border:1px solid var(--ln);border-radius:8px;padding:9px;display:flex;flex-direction:column;gap:6px}
  .bin.keep{border-top:4px solid var(--hp)}.bin.mid{border-top:4px solid var(--sel)}.bin.dump{border-top:4px solid var(--bad)}
  .bin .h3{margin:0}
  .vk{font-size:12px;color:var(--dim);min-width:52px;text-align:right}
  .pin{font-size:11.5px;color:#0d0f10;background:var(--sel);padding:1px 6px;border-radius:99px;white-space:nowrap}
  .bin .foot{margin-top:auto;display:flex;justify-content:flex-end}`,
  render(s) {
    const vk = st => IT[st.id].v / IT[st.id].kg;
    const auto = st => vk(st) >= 30 ? 0 : vk(st) >= 5 ? 1 : 2;
    const pinned = s === 1 ? {crowbar:0, sh:2} : {};
    const bin = st => pinned[st.id] ?? auto(st);
    const box = (b, cls, name) => {
      const items = POOL.filter(st => bin(st) === b);
      const kg = items.reduce((a, st) => a + sw(st), 0);
      return `<div class="bin ${cls}"${A('bin-' + cls)}><div class="h3">${name}<em>${items.length} stacks · ${f1(kg)} kg</em></div><div class="list">${items.map(st => {
        const p = st.id in pinned;
        return row(st, {a:p ? 'pinned' : st.id === 'r9' ? 'vpk' : '', post:`${p ? '<span class="pin">Moved by you</span>' : ''}<span class="vk">${Math.round(vk(st))}/kg</span>`, w:f1(sw(st)) + ' kg'});
      }).join('')}</div>${b === 2 ? `<div class="foot"><span class="btn"${A('dumpall')}>Drop all in Dump · ${f1(kg)} kg</span></div>` : ''}</div>`;
    };
    return win(`${members()}<div class="bins"${A('bins')}>${box(0, 'keep', 'Keep')}${box(1, 'mid', 'Consider')}${box(2, 'dump', 'Dump')}</div>`,
      {right:capbar({style:'width:300px'})});
  },
  notes: s => s === 0 ? [
    {a:'bins', s:'B', w:420, t:'**The pool sorts itself into three bins** by barter value per kilogram: high value per kg is Keep, low is Dump.'},
    {a:'vpk', s:'L', t:'**Every row shows its value per kg**, so you can see why it landed where it did. Values are placeholders; barter isn\'t designed yet.'},
    {a:'dumpall', s:'R', t:'**Dump has one button** that drops the whole bin.'},
  ] : [
    {a:'pinned', s:'R', t:'**Drag between bins to overrule.** The crowbar moved to Keep and the shells to Dump. They stay pinned, so the sort never moves them back.'},
    {a:'bin-dump', s:'B', w:300, t:'Bin totals update: Dump now holds the shells too.'},
  ],
};

// 5. Burden curve
MOCKS.m05 = {
  states: ['Hovering the toolbox', 'Hovering the car battery'],
  css: `.curve{background:var(--p);border:1px solid var(--ln);border-radius:8px;padding:8px 10px 4px}
  .fo{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.3fr);gap:14px;flex:1;min-height:0}`,
  render(s) {
    const top = 72, X = kg => 46 + kg / top * 820, y100 = 26, y67 = 74, y0 = 128;
    const g = s === 0 ? IT.tools.kg : -IT.batt.kg, after = L + g;
    const lbl = s === 0 ? `With toolbox ${f1(after)}` : `Without battery ${f1(after)}`;
    const zone = (a, b, fill, text) => `<rect x="${X(a)}" y="14" width="${X(b) - X(a)}" height="${y0 - 14}" fill="${fill}"/><text x="${X(a) + 6}" y="${y0 - 6}">${text}</text>`;
    const svg = `<svg class="chart" width="880" height="150" viewBox="0 0 880 150">
      ${zone(0, C, '#6fd08c14', 'Light')}${zone(C, C * 1.5, '#ff9f6b1c', 'Burdened: +1 AP per step, walking 1.5× slower')}${zone(C * 1.5, top, '#ff5a5a24', 'Limit')}
      <text x="4" y="${y100 + 4}">100%</text><text x="4" y="${y67 + 4}">67%</text><text x="4" y="${y0 + 4}">0</text>
      <path d="M${X(0)} ${y100}H${X(C)}V${y67}H${X(C * 1.5)}V${y0}H${X(top)}" fill="none" stroke="#e8e8e8" stroke-width="3"/>
      ${[0, 15, 30, 45, 60].map(k => `<text x="${X(k)}" y="146" text-anchor="middle">${k} kg</text>`).join('')}
      <g data-a="now"><line x1="${X(L)}" x2="${X(L)}" y1="8" y2="${y0}" stroke="#fff" stroke-width="2"/><circle cx="${X(L)}" cy="${y100}" r="6" fill="#fff"/><text x="${X(L) - 6}" y="10" text-anchor="end" style="fill:#fff">Now ${f1(L)}</text></g>
      <g data-a="ghostm"><line x1="${X(after)}" x2="${X(after)}" y1="8" y2="${y0}" stroke="#ffd479" stroke-width="2" stroke-dasharray="5 4"/><circle cx="${X(after)}" cy="${after > C ? y67 : y100}" r="6" fill="none" stroke="#ffd479" stroke-width="2.5"/><text x="${X(after) + (s === 0 ? 8 : -8)}" y="10" text-anchor="${s === 0 ? 'start' : 'end'}" style="fill:#ffd479">${lbl}</text></g>
      </svg>`;
    const crate = CRATE.map((st, i) => row(st, s === 0 && i === 3 ? {cls:'hov', a:'hovrow', post:cur('right:30px;top:18px')} : {})).join('');
    const pool = POOL.map(st => row(st, s === 1 && st.id === 'batt' ? {cls:'hov', a:'hovrow', post:'<span class="btn">Drop</span>' + cur('right:24px;top:20px')} : {})).join('');
    return win(`<div class="curve"${A('curve')}><div class="h3">Walking speed by weight carried<em>fights: +1 AP per step once burdened</em></div>${svg}</div>
      <div class="fo"><div><div class="h3">Medicine cabinet</div><div class="list">${crate}</div></div><div><div class="h3">Pool</div><div class="list" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px">${pool}</div></div></div>`,
      {title:'Clinic storeroom', head:'<span class="pill">Looting</span>'});
  },
  notes: s => [
    {a:'curve', s:'T', w:300, t:'**The burden curve**: walking speed at every weight. Today\'s rules give it two steps, at 45 kg and at the 67.5 kg limit.'},
    {a:'now', s:'L', t:'**Solid marker: where the party is now.**', dy:-40},
    {a:'ghostm', s:'R', t:s === 0 ? '**Ghost marker: where the hovered item puts you.** The toolbox lands past the first step.' : '**Hover a pool item** and the ghost shows the load without it: dropping the battery gives 9 kg of room.'},
    {a:'hovrow', s:s === 0 ? 'L' : 'R', t:s === 0 ? 'The hovered item, here in the container.' : 'The hovered item, here in the pool.'},
  ],
};

// 6. Capacity by member
MOCKS.m06 = {
  states: ['The whole party', 'If Ben left'],
  css: `.sb{background:var(--p);border:1px solid var(--ln);border-radius:8px;padding:10px 12px 12px;display:flex;flex-direction:column;gap:8px}
  .sbt{position:relative;height:46px;display:flex;border-radius:6px;overflow:visible}
  .sg{height:100%;display:flex;align-items:center;justify-content:center;gap:6px;font-weight:600;color:#0d0f10;border-right:2px solid #1f2225}
  .sg:first-child{border-radius:6px 0 0 6px}
  .sg.gone{background:repeating-linear-gradient(45deg,#ffffff26 0 6px,transparent 6px 12px);color:var(--dim);text-decoration:line-through}
  .sg.zone{background:repeating-linear-gradient(45deg,#ff9f6b40 0 6px,#ff9f6b1a 6px 12px);color:#ffcfb3;border-radius:0 6px 6px 0}
  .lm{position:absolute;top:-8px;bottom:-8px;width:3px;background:#fff;border-radius:2px}
  .lm span{position:absolute;top:-20px;left:50%;transform:translateX(-50%);white-space:nowrap;font-size:12.5px;color:#fff}
  .lm.bad{background:var(--bad)}.lm.bad span{color:var(--bad)}
  .chip{font-size:12.5px;color:var(--dim);display:flex;justify-content:space-between}
  .chip b{color:var(--tx)}
  .mem.gone{opacity:.35}`,
  render(s) {
    const gone = s === 1 ? 'ben' : null, party = PARTY.filter(m => m.id !== gone), c = cap(party), H2 = c * 1.5, top = 70;
    const pc = x => x / top * 100;
    const col = {ana:'#8fb8ff', ben:'#9fd3c7', cass:'#e5c07b'};
    const segs = PARTY.map(m => `<div class="sg ${m.id === gone ? 'gone' : ''}"${A('seg-' + m.id)} style="width:${pc(m.cap)}%;background:${m.id === gone ? '' : col[m.id]}">${m.n} ${m.cap} kg</div>`).join('');
    const zone = `<div class="sg zone"${A('zone')} style="width:${pc(H2 - c)}%">Slowed up to ${f1(H2)}</div>`;
    const bar = gone ? `<div class="sg" style="width:${pc(15)}%;background:${col.ana}">Ana 15 kg</div><div class="sg" style="width:${pc(12)}%;background:${col.cass}">Cass 12 kg</div>${zone}<div class="sg gone"${A('seg-ben')} style="width:${pc(18)}%">Ben 18 kg</div>` : segs + zone;
    const overHard = L > H2;
    return win(`<div class="sb"><div class="h3">Carrying capacity, by who provides it<em>${gone ? 'Without Ben' : 'Party of three'}: ${f1(c)} kg before slowdown</em></div>
      <div class="sbt"${A('sbar')}>${bar}<i class="lm ${overHard ? 'bad' : ''}"${A('loadm')} style="left:${pc(L)}%"><span>Carrying ${f1(L)} kg${overHard ? ': over the limit' : ''}</span></i></div></div>
      ${members(PARTY, {each:m => ({cls:m.id === gone ? 'gone' : '', post:`<div class="chip"${A('chip-' + m.id)}><span>Adds to capacity</span><b>${m.cap} kg</b></div>`})})}
      <div><div class="h3">Pool<em>${f1(K.poolW())} kg</em></div><div class="list" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px">${POOL.slice(0, 8).map(st => row(st)).join('')}</div></div>`);
  },
  notes: s => s === 0 ? [
    {a:'seg-ben', s:'T', w:300, t:'**One bar, split by member.** Each share is sized by that person\'s strength.'},
    {a:'loadm', s:'L', t:'**One marker for what the whole party carries**: the pool is still shared.', dy:30},
    {a:'zone', s:'R', t:'Past the shares you are slowed, up to the hard limit at 1.5×.'},
    {a:'chip-cass', s:'R', t:'Each card repeats what that person adds.'},
  ] : [
    {a:'seg-ben', s:'R', t:'**Hover a member to see the bar without them.** Ben\'s 18 kg drops out.'},
    {a:'loadm', s:'T', w:340, t:'The same load is now **over the hard limit**. What happens then, and whether Ben\'s own gear leaves with him, are not decided yet.'},
    {a:'mem-ben', s:'B', w:320, t:'Knocked-out members could show the same way, if knock-outs reduce capacity. That isn\'t decided either.'},
  ],
};

// 7. Compare on hover
MOCKS.m07 = {
  states: ['Hovering the carbine', 'Hovering the plate carrier'],
  css: `.dc{position:absolute;z-index:4;left:392px;width:500px;background:#2b2f34;border:1px solid #5a636c;border-radius:10px;box-shadow:0 18px 40px -12px #000d;padding:10px 12px}
  .dc h4{margin:0 0 8px;font:700 15px/1.2 Barlow,system-ui,sans-serif;display:flex;gap:8px;align-items:center}
  .dt{display:grid;grid-template-columns:110px repeat(3,minmax(0,1fr));gap:4px 8px;font-size:13.5px}
  .dt .hd{color:var(--dim);font-size:12.5px}
  .dt .cl{display:flex;gap:6px;align-items:baseline}
  .dt .cl small{font-size:12px}`,
  render(s) {
    const id = s === 0 ? 'carbine' : 'plate', it = IT[id];
    const arrow = (d, good) => d === 0 ? '<span class="eq">=</span>' : `<span class="${good ? 'up' : 'dn'}">${good ? '▲' : '▼'} ${d > 0 ? '+' : ''}${Number.isInteger(d) ? d : f1(d)}</span>`;
    let head, rowsHtml;
    if (s === 0) {
      const stat = (label, key, more, unit = '') => `<span>${label}</span>` + PARTY.map(m => {
        const d = it[key] - IT[m.w][key];
        return `<span class="cl"${A(key === 'mag' && m.id === 'cass' ? 'cell-up' : key === 'kg' && m.id === 'cass' ? 'cell-dn' : '')}>${key === 'kg' ? f1(it[key]) : it[key]}${unit} ${arrow(d, more ? d > 0 : d < 0)}</span>`;
      }).join('');
      head = PARTY.map(m => `<span class="hd">${m.n} · ${nm(m.w)}</span>`).join('');
      rowsHtml = stat('Damage', 'dmg', true) + stat('Range', 'rng', true) + stat('Magazine', 'mag', true) + stat('AP per shot', 'ap', false) + stat('Weight', 'kg', false, ' kg');
    } else {
      head = PARTY.map(m => `<span class="hd">${m.n} · ${m.arm ? nm(m.arm) : 'no armor'}</span>`).join('');
      rowsHtml = `<span>Hits reduced by</span>` + PARTY.map(m => { const d = it.arm - (m.arm ? IT[m.arm].arm : 0); return `<span class="cl"${A(m.id === 'cass' ? 'cell-up' : '')}>${it.arm} ${arrow(d, true)}</span>`; }).join('') +
        `<span>Weight</span>` + PARTY.map(m => { const d = it.kg - (m.arm ? IT[m.arm].kg : 0); return `<span class="cl"${A(m.id === 'cass' ? 'cell-dn' : '')}>${f1(it.kg)} kg ${arrow(d, false)}</span>`; }).join('');
    }
    const idx = POOL.findIndex(st => st.id === id);
    const pool = POOL.slice(0, 7).map((st, i) => row(st, i === idx ? {cls:'hov', a:'hovrow', post:cur('right:60px;top:18px')} : {})).join('') +
      `<div class="hint" style="padding:4px 10px">3 more below ▾</div>`;
    const card = `<div class="dc"${A('dcard')} style="top:${idx * 40 + 22}px"><h4>${ic(id)}${it.n} compared with what each person has</h4><div class="dt"><span></span>${head}${rowsHtml}</div></div>`;
    return win(`${members()}<div style="position:relative;flex:1"><div class="h3">Pool</div><div class="list" style="width:380px">${pool}</div>${card}</div>`, {right:capbar({style:'width:300px'})});
  },
  notes: s => [
    {a:'hovrow', s:'L', t:s === 0 ? '**Hover a weapon in the pool.**' : '**Hover armor** and the card compares armor instead.'},
    {a:'dcard', s:'T', w:300, t:'**One column per person**, against what each of them holds right now.'},
    {a:'cell-up', s:'R', t:'**Green up is better, red down is worse.**'},
    {a:'cell-dn', s:'R', t:'Weight is part of the comparison: heavier counts as worse.'},
  ],
};

// 8. Item actions on the AP bar
MOCKS.m08 = {
  states: ['Nothing queued', 'Reload queued', 'Reload and medkit queued'],
  css: `.side{position:absolute;right:10px;top:10px;width:250px;background:rgba(31,34,37,.97);border:1px solid var(--ln);border-radius:10px;padding:10px;display:flex;flex-direction:column;gap:6px}
  .side .act{display:flex;gap:6px;flex-wrap:wrap}
  .apw{position:absolute;left:10px;right:10px;bottom:10px;background:rgba(31,34,37,.97);border:1px solid var(--sel);border-radius:10px;padding:10px 12px;display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:10px 14px;align-items:center}
  .apb{display:flex;height:34px;gap:3px}
  .seg{display:flex;align-items:center;justify-content:center;border-radius:4px;font-size:12.5px;font-weight:600;color:#0d0f10;white-space:nowrap;overflow:hidden}
  .seg.free{background:#ffd47940;color:var(--sel);border:1px solid #ffd47990}
  .apn{font-size:13px;color:var(--dim)}
  .apn b{color:var(--tx);font-size:15px}`,
  render(s) {
    const units = [{x:6, y:9, t:'p', l:'A', sel:true}, {x:7, y:9, t:'p', l:'C'}, {x:5, y:11, t:'p', l:'B'}, {x:17, y:8, t:'e'}, {x:19, y:12, t:'e'}, {x:14, y:13, t:'e'}];
    const queue = [s >= 1 && {n:'Reload', ap:4, c:'#ff9f6b', a:'seg-reload'}, s >= 2 && {n:'Medkit → Cass', ap:3, c:'#f07167', a:'seg-med'}].filter(Boolean);
    const used = queue.reduce((a, x) => a + x.ap, 0), left = 10 - used;
    const seg = (n, ap, c, a) => `<div class="seg"${A(a)} style="flex:${ap};background:${c}">${n} · ${ap}</div>`;
    const moves = left >= 4 ? `${Math.floor(left / 2)} steps or 1 shot` : left >= 2 ? `${Math.floor(left / 2)} step, no shot` : 'nothing else';
    const ana = PARTY[0];
    const side = `<div class="side"${A('kit')}><div class="mh">${tok(ana)}<b>Ana's kit</b></div>${wpn(ana, {post:`<span class="btn" style="padding:5px 8px">Reload 4</span>`})}${q(ana, 0)}${q(ana, 1, {post:`<span class="btn" style="padding:5px 8px">Use 3</span>`})}
      <div class="hint">Pool items cost +5 AP more in combat.</div></div>`;
    return `${map({units})}<div class="banner">Your turn · round 2</div>${side}
      <div class="apw"${A('apw')}><div class="mh">${tok(ana)}<b>Ana</b><span class="hp">${ana.hp}/${ana.max}</span></div>
      <div class="apb"${A('apbar')}>${queue.map(x => seg(x.n, x.ap, x.c, x.a)).join('')}<div class="seg free"${A('free')} style="flex:${left}">${left} AP free</div></div>
      <div style="display:flex;gap:6px"><span class="btn ${queue.length ? 'pri' : 'off'}"${A('commit')}>Do it${used ? ` · ${used} AP` : ''}</span><span class="btn ${queue.length ? '' : 'off'}">Clear</span></div>
      <span></span><span class="apn"${A('left')}>Left after the queue: <b>${left} AP</b> · ${moves}</span><span></span></div>`;
  },
  notes: s => s === 0 ? [
    {a:'apbar', s:'B', w:320, t:'**Ana\'s AP bar**, wide and labelled: this is where item actions land first.'},
    {a:'kit', s:'R', t:'**Item actions picked here** don\'t happen yet: they join the queue on the AP bar.'},
  ] : s === 1 ? [
    {a:'seg-reload', s:'B', t:'**Reload queued** as an orange 4 AP segment.'},
    {a:'left', s:'L', t:'**What\'s left, in moves and shots**, before you commit.'},
  ] : [
    {a:'seg-med', s:'B', t:'**Medkit on Cass queued**: 3 AP, from Ana\'s quick slot.'},
    {a:'left', s:'L', t:'3 AP left: one step and no shot. Visible before anything is spent.'},
    {a:'commit', s:'R', t:'**Nothing happens until you commit.** Clear empties the queue.'},
  ],
};

// 9. Radial menu on the map
MOCKS.m09 = {
  states: ['Menu open on Cass', 'Hovering the medkit'],
  css: `.rad{position:absolute;left:0;top:0;width:960px;height:600px}
  .wl{position:absolute;transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center;gap:1px;font-size:12.5px;text-align:center;line-height:1.15;width:96px}
  .wl .ic{width:26px;height:26px}
  .wl small{font-size:11.5px}
  .heal{position:absolute;transform:translate(-50%,-100%);color:var(--hp);font-weight:700;font-size:16px;background:#0d0f10cc;padding:1px 6px;border-radius:4px}
  .far{position:absolute;transform:translate(-50%,0);color:var(--dim);font-size:12.5px;background:#0d0f10cc;padding:1px 6px;border-radius:4px}`,
  render(s) {
    const cx = 300, cy = 380, r0 = 40, r1 = 118;
    const pt = (r, a) => [cx + r * Math.cos(a * Math.PI / 180), cy + r * Math.sin(a * Math.PI / 180)];
    const wedge = (a0, a1, on, a) => {
      const [x0, y0] = pt(r1, a0), [x1, y1] = pt(r1, a1), [x2, y2] = pt(r0, a1), [x3, y3] = pt(r0, a0);
      return `<path${A(a)} d="M${x0} ${y0}A${r1} ${r1} 0 0 1 ${x1} ${y1}L${x2} ${y2}A${r0} ${r0} 0 0 0 ${x3} ${y3}Z" fill="${on ? '#3a3420' : '#1f2225f2'}" stroke="${on ? '#ffd479' : '#4a5158'}" stroke-width="2"/>`;
    };
    const lab = (a, html) => { const [x, y] = pt((r0 + r1) / 2, a); return `<div class="wl" style="left:${x}px;top:${y}px">${html}</div>`; };
    const hv = s === 1, cass = PARTY[2];
    const units = [{x:6, y:9, t:'p', l:'A', a:hv ? 'heal-t' : ''}, {x:7, y:9, t:'p', l:'C', sel:true, a:hv ? 'heal-t' : ''}, {x:5, y:11, t:'p', l:'B', a:hv ? 'toofar' : ''}, {x:17, y:8, t:'e'}, {x:19, y:12, t:'e'}, {x:14, y:13, t:'e'}];
    return `${map({units})}<div class="banner">Your turn · round 2</div>
      <svg class="rad"><g data-a="wheel">${wedge(-150, -30, false, 'w-weapon')}${wedge(-30, 90, false, 'w-q2')}${wedge(90, 210, hv, 'w-q1')}</g><circle cx="${cx}" cy="${cy}" r="${r0 - 4}" fill="#0d0f10cc"/></svg>
      ${lab(-90, `${ic('pistol')}<span>Pistol ${cass.ld}/6</span><small>Reload · full</small>`)}
      ${lab(30, `${ic('r9')}<span>9mm ×6</span><small>Reload from here · 4 AP</small>`)}
      ${lab(150, `${ic('med')}<span>Medkit ×2</span><small>Use · 3 AP</small>`)}
      ${hv ? `<div class="heal" style="left:300px;top:358px">+5</div><div class="heal" style="left:260px;top:358px">+3</div><div class="far" style="left:220px;top:470px">Too far</div>` + cur('left:230px;top:430px') : cur('left:318px;top:392px')}
      <div class="hud" style="justify-content:center">${PARTY.map((m, i) => hudCard(m, {sel:i === 2, ap:i === 2 ? 10 : 6})).join('')}</div>`;
  },
  notes: s => s === 0 ? [
    {a:'wheel', s:'L', t:'**Right-click a party member on the map**: a ring with their weapon and two quick slots.'},
    {a:'w-q2', s:'R', t:'**Each slice says what it does and its AP cost**, so the action is one more click.'},
    {a:'w-weapon', s:'T', w:300, t:'No inventory screen opens: the map, the enemies and cover stay in view.'},
  ] : [
    {a:'w-q1', s:'L', t:'**Hovering the medkit slice**…'},
    {a:'heal-t', s:'T', w:300, t:'**…marks who it can heal now**, with how much: Cass herself and Ana beside her.'},
    {a:'toofar', s:'B', w:280, t:'Ben isn\'t adjacent, so he is greyed with the reason.'},
  ],
};

// 10. Drops become stashes
MOCKS.m10 = {
  states: ['Stashing the battery', 'The Stashes tab'],
  css: `.tabs{display:flex;gap:4px}
  .tab{padding:8px 14px;border-radius:6px 6px 0 0;background:var(--p2);color:var(--dim);font-weight:600}
  .tab.on{background:var(--p3);color:#fff;box-shadow:inset 0 -3px 0 var(--sel)}
  .bar2{display:flex;gap:10px;align-items:center;padding:10px;border-radius:8px;background:var(--p);border:1px solid var(--ln)}
  .stc{background:var(--p);border:1px solid var(--ln);border-radius:8px;padding:9px 11px;display:flex;flex-direction:column;gap:5px}
  .stc .tt{display:flex;gap:8px;align-items:center;font-weight:600}
  .stc .no{width:22px;height:22px;border-radius:5px;background:#c9a46a;color:#0d0f10;text-align:center;line-height:22px;font-weight:700}
  .stc .it{display:flex;gap:10px;flex-wrap:wrap;color:var(--dim);font-size:13px}
  .stc .it span{display:inline-flex;gap:4px;align-items:center}
  .stc .it .ic{width:16px;height:16px}
  .stc.other .no{background:#5a6168;color:#fff}`,
  render(s) {
    const tabs = `<div class="tabs"><span class="tab ${s === 0 ? 'on' : ''}">Party and pool</span><span class="tab ${s === 1 ? 'on' : ''}"${A('tab-stash')}>Stashes (3)</span></div>`;
    if (s === 0) {
      const pool = POOL.map(st => row(st, st.id === 'batt' ? {cls:'sel', a:'selrow'} : {})).join('');
      return win(`${members()}<div style="flex:1;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px;align-content:start">${pool}</div>
        <div class="bar2">${ic('batt')}<b>Car battery</b><span class="hint">9.0 kg</span><span style="flex:1"></span><span class="btn pri"${A('stashbtn')}>Stash here · Clinic yard</span><span class="btn">Cancel</span></div>`, {head:tabs});
    }
    const it = (id, n) => `<span>${ic(id)}${nm(id)}${n > 1 ? ' ×' + n : ''}</span>`;
    const marks = [ts => `<g data-a="mk"><rect x="${3 * ts + 2}" y="${10 * ts + 2}" width="${ts - 4}" height="${ts - 4}" rx="3" fill="#c9a46a"/><text x="${3.5 * ts}" y="${10.5 * ts + 4}" text-anchor="middle" font-size="12" font-weight="700" fill="#0d0f10">1</text></g>`,
      ts => `<g data-a="mk"><rect x="${2 * ts + 2}" y="${2 * ts + 2}" width="${ts - 4}" height="${ts - 4}" rx="3" fill="#c9a46a"/><text x="${2.5 * ts}" y="${2.5 * ts + 4}" text-anchor="middle" font-size="12" font-weight="700" fill="#0d0f10">2</text></g>`];
    return win(`<div style="display:grid;grid-template-columns:minmax(0,1fr) 456px;gap:14px;flex:1">
      <div class="list" style="gap:8px"${A('stashlist')}>
        <div class="stc"><div class="tt"><span class="no">1</span>Clinic yard<span class="pill">this map</span><span class="hint" style="margin-left:auto">13.0 kg</span></div><div class="it">${it('batt', 1)}${it('scrap', 5)}</div></div>
        <div class="stc"><div class="tt"><span class="no">2</span>Clinic storeroom<span class="pill">this map</span><span class="hint" style="margin-left:auto">2.4 kg</span></div><div class="it">${it('wire', 2)}</div></div>
        <div class="stc other"${A('other')}><div class="tt"><span class="no">3</span>Pharmacy, back room<span class="pill">2 maps east</span><span class="hint" style="margin-left:auto">2.3 kg</span></div><div class="it">${it('sh', 8)}${it('crowbar', 1)}</div></div>
      </div>
      <div><div class="h3">This map</div>${map({ts:19, marks, units:[{x:6, y:9, t:'p', l:''}, {x:7, y:9, t:'p', l:''}, {x:5, y:11, t:'p', l:''}]})}</div></div>`, {head:tabs});
  },
  notes: s => s === 0 ? [
    {a:'stashbtn', s:'B', w:300, t:'**Drop is called Stash here**, with the place it will be left.'},
    {a:'selrow', s:'R', t:'The selected battery (9 kg) will stay in the yard, not vanish.'},
    {a:'tab-stash', s:'T', w:260, t:'**A second tab lists every stash.**'},
  ] : [
    {a:'stashlist', s:'L', t:'**Every stash: where, what and how heavy.**'},
    {a:'mk', s:'R', t:'**Stashes on this map are marked**, numbered like the list.'},
    {a:'other', s:'B', w:300, t:'Stashes on other maps stay listed, with how far they are.'},
  ],
};
}
