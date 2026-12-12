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

- [ ] Melee for dogs, a placeholder weapon for the party; placeholder deterministic hit rule.
- [ ] Odds indicator ("Clear shot / Risky / Long shot") updates live on hover.
- [ ] Real *pack* behaviour profile.
- [ ] Knock-out, victory, game over.
- [ ] Replay test: the same action log always gives an identical final state.

**Done when:** the fight can be won and lost, and plays the same way twice.

## Later milestones

One per remaining test scenario, in dependency order: `firefight`, `loot-pressure`, `knockout`,
`checkpoint`, `teacher`, `recruit`, `chain`. Each is planned in detail when it starts.
