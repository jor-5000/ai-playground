# Build plan

What the game must do is in `docs/spec/core-systems.md`; this file is the order we build it in.
Each step ends on a **checkpoint**: unit tests pass, `verify-game` screenshots look right, the
step is live on GitHub Pages, and the user has played it and given feedback before the next
step starts.

## Architecture

- **Pure core** (`src/core/`): the game state is plain JSON-serialisable data. Every change goes
  through `apply(state, action) → state`, with no randomness, clock, DOM or drawing inside it.
  Saving is serialising the state; replay is re-applying the action log.
- **Real time lives outside the core.** Walking is a series of `advance` actions that the loop
  dispatches on a timer; the view animates between tiles. The rules only ever move one tile.
- **One rendering module** (`src/render/`) owns every screen coordinate: drawing, camera, and
  turning a click into a tile. Systems never touch pixels, so the view can change later.
- **Content is typed data** (`src/scenarios/`). Scenarios load by `?scenario=<id>`.
- **Placeholder numbers** (hit rules, HP, AP, costs) are marked `PLACEHOLDER` in the code until
  the parked design decisions are made.

## First milestone: `dog-pack` playable

### Step 1: skeleton and moving around

- [x] Replace the prototype code and Kenney art.
- [x] Pure core with `travelTo` / `advance` actions; 8-direction A* pathfinding, diagonals cost
      1.5×, no cutting corners past walls.
- [x] Party walks in a line behind the leader; walking back through the line swaps places instead
      of overlapping.
- [x] `?scenario=dog-pack` loads a coloured-tile map with 2 party units and 4 dogs (inert).
- [x] Hovering previews the path; clicking walks it in real time.
- [x] Vitest unit tests for pathfinding, party movement and replay determinism; `npm test` gates
      the deploy.

**Done when:** you can click around the map and the party walks there along sensible paths,
in a line, never overlapping.

### Step 2: combat turns

- [x] Combat starts when a dog has line of sight to the party (walls block sight, low
      obstacles don't; 8-tile range, placeholder).
- [x] Turns by side, party first; 10 AP per unit (placeholder); moves cost AP (2 straight,
      3 diagonal); path, AP cost and reachable tiles previewed; AP pips and a HUD with End turn.
- [x] Stub enemy turn: dogs walk towards the nearest party member, one at a time, animated.
- [x] Auto-advance (user request): when the selected unit can't do anything more with its AP,
      the next one that can is selected; when no party unit can act, the turn ends by itself.
      `combatOptions` in `core/combat.ts` decides "can still act" — every new combat action
      (attacks, items) must be added there.

**Done when:** exploring switches into combat, and you can spend AP moving each unit and end
the turn.

### Step 3: attacks and the end of a fight

- [x] Melee for dogs, a placeholder weapon for the party; placeholder deterministic hit rule
      (`core/attack.ts`, numbers in `core/rules.ts`): ranged hits when accuracy − distance −
      cover ≥ a threshold; cover is directional. Dogs: 8 HP, 14 AP (faster than people);
      tuned so a party that shoots sensibly barely wins and one that doesn't loses.
- [x] Odds indicator: hovering a hostile shows the rating, modifiers and AP cost; hovering a
      tile puts a badge on every hostile with the odds from there (a ring when the shot
      couldn't be paid for after the move). Honest by construction: Clear always hits, Long
      always misses (tested over every position around a target).
- [x] Real *pack* behaviour profile: goes for the weakest standing unit, spreads around it,
      bites with all its AP; scatters once half the pack is gone, and a dog that ends out of
      the party's sight has fled.
- [x] Knock-out, victory, game over. Knocked-out members get up on 1 HP after a victory
      (lasting injuries come with the `knockout` milestone).
- [x] Replay test: the same action log always gives an identical final state.
- [x] On screen: HP bars, hit/miss texts and a tracer that play after the move that caused
      them (HP drops when the hit plays), dead and fled dogs fade out, Victory notice,
      game-over screen with Restart.

**Done when:** the fight can be won and lost, and plays the same way twice.

### Milestone: `firefight` (`?scenario=firefight`)

Decided with the user: the coward surrenders now and the surrender conversation comes with
`checkpoint` (where the dialogue format is designed); ammo is a magazine per gun plus one
party-wide count per ammo type (a slice of the future shared pool); every human has a melee
fallback, and melee that brings a human to 0 HP subdues instead of killing.

- [x] Weapons with ammo type and magazine (pistol, rifle; placeholders in `rules.ts`); each
      shot uses a round, an empty gun can't fire; `reload` action (AP) from the party's ammo,
      hostiles from their own reserve.
- [x] Melee fallback (`strike`) for every human; subduing; a gun kills, melee kills dogs.
- [x] Unit `condition`: standing, down (party), subdued, surrendered. A fight ends when no
      hostile is standing.
- [x] `gunman` profile: scores every reachable tile with the same hit rule as the player —
      damage it could deal, less a weight per party member who could hit it there; keeps its
      distance; retreats when hurt or out of ammo; shoots only shots that land; reloads.
- [x] `coward` profile: a gunman that surrenders when a hit leaves it at half HP or less.
- [x] Scenario: a covered raider line, an open yard in front, a corridor round to their rear.
      An informed bot wins frontally with the leader knocked out, and comfortably by the flank.
- [x] UI: weapon (click or Q to switch to melee), magazine and spare ammo, Reload button (R)
      on each card; previews per weapon ("subdues", "Empty: reload"); Reload / Subdued /
      Surrenders texts; surrendered (white flag) and subdued units drawn; the map is laid out
      above the combat panel.
- [ ] Surrender opens a conversation (with `checkpoint`).

### Tool: tuning panel (user request)

A debug drawer for adjusting the numbers while playing; changes persist in the browser.

- [x] Every tunable number in `GameState.rules`, changed by the logged `setRules` action, so a
      game tuned mid-play replays exactly. Bot playthroughs of both scenarios give identical
      results before and after the refactor.
- [x] Per character for the party (HP, AP per round, weapon) and per scenario (spare ammo);
      per kind for enemies. These apply on restart; rules apply at once; walking speed is
      display only.
- [x] Stored as differences from the defaults in `localStorage`, checked on load (unknown or
      out-of-range values are dropped with a notice); shared rules plus a part per scenario.
- [x] Panel generated from the values: Tune button and backtick key, changed fields marked
      with their default and a reset, "Restart to apply", Reset all, a JSON tab.
- [ ] Hide it from players (later, on request).

### Milestone: `loot-pressure` (`?scenario=loot-pressure`)

Decided with the user: two limits on weight (over capacity you're slowed; at a hard limit,
1.5× capacity, nothing more can be picked up); ammo is an item like any other (reloading
from a quick slot costs the normal AP, from the pool the pool AP on top); armor takes a fixed
amount off each hit; defeated enemies leave what they carried as a container; the inventory
screen works by clicking an item for its choices; the scenario is an abandoned clinic whose
storeroom cache is about 1.6× capacity, with a rival scavenger crew arriving through the yard.

**Checkpoint A: the inventory itself**

- [x] Items as data (`rules.items`, weights in grams): pistol, rifle, two ammo types, medkit.
- [x] Shared pool (`GameState.pool`); each party member has a weapon slot and 2 quick-use
      slots (`Unit.quick`). `moveItem` moves items between them: free while exploring; in
      combat only between the pool and the acting unit's own slots, for the pool AP.
      Equipping a gun sends the old one to the pool with its rounds unloaded.
- [x] Reloading draws from a quick slot first (normal AP), else the pool (pool AP on top);
      free while exploring. Medkits (`useMedkit`) heal yourself or someone next to you.
      `combatOptions` counts healing; moving items doesn't (it would stop auto-advance), so
      the turn doesn't end by itself while the inventory screen is open.
- [x] Inventory screen (I key or button; HUD quick-slot chips open it on that slot): pool,
      each member's slots, carried weight; click an item for what can be done with it, with
      the AP in combat.
- [x] `dog-pack` and `firefight` play exactly as before (bot traces identical): the
      firefight's spare ammo is in quick slots; one medkit in its pool.
- [x] Tuning: item weights, slot sizes, medkit numbers, the pool AP, the starting pool.

**Checkpoint B: the scenario**

- [ ] Containers and a loot window; dropping items; defeated enemies leave theirs.
- [ ] Capacity (per member, plus backpacks) and the two limits: slowed, then no pickups.
- [ ] Armor (a slot; takes a fixed amount off each hit).
- [ ] The clinic scenario.

## Later milestones

One per remaining test scenario, in dependency order: `knockout`,
`checkpoint`, `teacher`, `recruit`, `chain`. Each is planned in detail when it starts.
