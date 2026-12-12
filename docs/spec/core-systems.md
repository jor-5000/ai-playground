# Core systems spec

Status: agreed 2026-12-11. Scope: the game's **systems only**, with no story or world content.
This spec says *what* the game does, not how the code is built; architecture comes later.
Decisions marked **(for now)** are deliberate simplifications, expected to be revisited.

## Purpose and bar

This is a personal experiment in building a game with AI agents. It only counts if the game
is genuinely **playable**: every system finished to a quality where using it feels good, not
just where it runs. The [test scenarios](#test-scenarios) are the acceptance bar.

The interesting difficulty lives **in the systems themselves**: the combat model, the growth
rules, inventory pressure, dialogue and reputation. Presentation stays deliberately minimal
so effort goes into making the systems deep and well tuned.

## The game

A 2D tile-based RPG with three pillars:

1. Turn-based tactical combat.
2. Inventory management.
3. Conversations with NPCs.

### Setting

- **Backdrop:** a fast, extremely deadly pandemic ended the world one to two decades ago.
  Everyone who was susceptible died. The disease is backdrop only, with no mechanic.
- **World:** empty cities, with communities attempting to rebuild.
- **Enemies:** other survivors and animals such as feral dogs. No zombies, no supernatural.

## Core principle: the game is a pure function

There is **no randomness anywhere**: combat, enemy AI and loot are all deterministic. The
whole game state is a pure function of the save plus the player's input. Loading a save and
replaying the same inputs always gives the same result.

This makes a saved JSON file a complete bug report. It also means outcomes can be learned:
players who want to reverse-engineer the rules may do so.

## Presentation and input

- **Grid:** all game logic runs on a **square logical grid** and never touches screen
  coordinates. Drawing and tile picking sit behind one rendering module, so the view can
  change without touching any system.
- **View:** flat top-down 2D tiles.
- **Height:** flat ground **(for now)**. Cover comes from objects that are half or full height.
- **Input:** desktop with a mouse. The final game does not support touch or mobile.
  Touch exists only so the game can be previewed and debugged on a phone: tapping works as
  clicking, and an on-screen pad pans the camera when the map is bigger than the screen.
  Don't improve touch support further unless asked.
- **Art:** solid-colour or icon placeholders only. Art style, asset pack and tile size are
  decided later.
- **Interaction:** click a tile to walk there. Click an NPC, container, door or exit to act on
  it, using context actions.

## World structure

- **Maps:** separate maps (a street, a building interior, a district) connected by exits.
- **Travel map:** a minimal overworld map for long-distance travel between destinations.
  There are no encounters on the travel map; encounters live on the maps themselves.

## Party and characters

- **Party:** the protagonist plus up to 2 companions, so a maximum of 3.
- **Protagonist:** fixed **(for now)**. There is no character creation.
- **Companions:** recruited through dialogue. Some need a quest, payment or a reputation
  threshold. A dismissed companion waits somewhere the player can find them again.
- **What sets characters apart:** background, name, dialogue, starting skills, **skill
  ceilings**, and a fixed carrying base.
- **No attributes.** Characters have skills only.

## Exploration

- **Movement:** click a tile and the party walks there in real time, pathfinding along the
  grid with smooth movement. The party walks in a line behind whoever leads.
- **NPC routes:** NPCs stand still or walk a fixed waypoint route, looping or back-and-forth.
  An NPC stops and turns to face the player when spoken to, then resumes its route. There is
  no game clock and no schedules.

## Combat

### Starting and ending

- **Where:** combat happens on the map being explored. Everyone fights from where they stand
  when it starts.
- **Starts when:** an enemy sees the party, the player attacks, or a conversation starts it.
- **Ends when:** all hostiles are down, have fled or have surrendered.
- **Fleeing:** the party can flee by leaving through a map edge or exit while no enemy can see
  them. Exits can't be used mid-fight except to flee.
- **Stealth:** none **(for now)**. There is no sneaking, no vision cones and no ambushes.

### Turns and action points

- **Turn order:** by side **(for now)**. The player moves all party units in any order, then
  all enemies move.
- **Action points (AP):** each unit has an AP pool that refills completely every turn. Unspent
  AP is lost.
- **AP costs:** moving, attacking, reloading, using an item and swapping gear all cost AP.
- **Previews:** the combat UI previews the AP cost of an action before the player commits.

### Movement and cover

- **Movement:** 8 directions. A diagonal step costs about 1.5 times the AP of a straight one.
- **Occupancy:** each unit occupies one tile and blocks movement.
- **Cover:** half or full height, and it protects only against attacks coming from its side.
  Flanking defeats it.

### Attack resolution

- **Deterministic:** an attack is a pure function of the situation (attacker, skill, weapon,
  target, distance, cover). The same situation always gives the same result: always a hit or
  always a miss. Some situations miss.
- **Hidden math:** the formula is hidden from the player.
- **Odds indicator:** before committing, the player sees a rough rating ("Clear shot / Risky /
  Long shot") plus the visible modifiers ("target in half cover", "long range").
- **Live updates:** the indicator updates while hovering over tiles. Under a threshold model,
  one tile of movement can flip a hit into a miss, so the indicator must stay honest.

### Enemies

- **Behaviour:** enemy AI uses a small set of deterministic **behaviour profiles**, assigned
  per enemy in data and tuned with simple parameters. Examples:
  - **Pack:** surrounds the weakest unit, and scatters when half the pack is down.
  - **Gunman:** uses cover, keeps distance, retreats when hurt.
  - **Brawler:** charges straight in.
  - **Coward:** surrenders or flees below a threshold. Surrendering can open a dialogue.
- **At 0 HP:** enemies die, except when the attacker uses melee or a specific non-lethal
  weapon, which can **subdue** instead. Subdued humans can be talked to or left, and they
  don't count as kills for reputation.

### Knocked out, injuries and game over

- **Knocked out:** a party member at 0 HP is knocked out, not dead.
- **Revival:** another unit can revive them mid-fight, spending AP and a medical item. They
  come back on low HP.
- **After combat:** anyone still knocked out wakes on 1 HP with a **lasting injury** that
  needs treatment.
- **Game over:** if the whole party is knocked out, the game is over and the player reloads.

### HP recovery

- **No regeneration:** HP does not regenerate and does not reset after combat.
- **Treatment:** HP comes back through medical items, the medical skill, or an NPC healer
  (for a price).
- **Rest:** resting in a safe place, such as a friendly settlement, restores HP fully but does
  not heal injuries.

## Skills and progression

- **Skills only:** skills improve **through use**, and there are no attributes and no XP levels.
- **Segments:** each skill is a bar of **segments**. Use with stakes fills the current
  segment. A full segment stops growing until a **teacher** unlocks the next one.
- **What counts as use:** only uses with stakes count: in combat, against a meaningful
  difficulty, or with a cost (an item is used up, there's a risk of failure). Trivial uses
  give nothing.
- **Repetition:** repeating the same thing gives diminishing growth. For example, fighting the
  same enemy 100 times yields less and less. The mechanism is decided later.
- **Skill ceiling:** each character has a fixed maximum number of segments per skill, which
  never changes. Companions are chosen for what they can become, not only for what they are now.
- **Teaching range:** each teacher teaches a skill only within a minimum and maximum segment.
  A teacher can't teach past their own level, and some won't teach below a level. Progression
  is a chain of people to find, from local teachers up to masters.
- **Teacher costs:** set per teacher in data. A teacher may want payment, a favour or quest,
  or a reputation level.

## Inventory

- **Shared pool:** one inventory shared by the whole party.
- **Capacity:** the sum of each member's fixed carrying base **(for now)**, plus carrying gear
  such as backpacks.
- **Equipment:** each character has their own equipment slots outside the pool: weapon, armor,
  and 2 or 3 **quick-use slots**.
- **Items in combat:** items in quick-use slots cost normal AP. Taking anything from the pool
  mid-combat costs a lot of AP.
- **Over capacity:** the party is slowed. AP costs go up in combat and movement is slower
  while exploring.
- **Picking up:** nothing can be picked up past capacity.
- **Changing party:** capacity changes when the party changes. Knocked-out members still count
  toward capacity.
- **Ammo:** firearms use ammo by type, and reloading costs AP. Melee and thrown weapons are the
  fallback.
- **Durability:** none.
- **Loot:** authored per container. There is no random loot.

## Economy

- **Barter:** trade is barter on each item's base value.
- **Currency:** a light currency item, local scrip that only some settlements accept.
- **Prices:** adjusted by reputation with the trader's faction.

## Conversations

- **Structure:** branching dialogue with **conditions** (skills, items, flags, reputation,
  party members) and **effects** (set flags, give or take items, change reputation, start
  combat, recruit or dismiss companions, teach a skill segment, trade).
- **Encounters:** some encounters open with dialogue that can avoid, start or change a fight,
  through persuasion, intimidation, a bribe or deception.
- **Surrender:** surrendering enemies open a dialogue.

## Factions and reputation

- **Scale:** one number per faction, with thresholds: hostile, wary, neutral, friendly, allied.
- **What it gates:** hostility, dialogue options, teacher access and trade prices.
- **Authored changes:** reputation changes through authored events: dialogue outcomes, quest
  results and specific scripted acts.
- **The one system rule:** killing a faction member costs reputation with that faction **if
  any member of it survives the encounter**. There is no witness simulation.

## Saving

- **Save slots:** save anywhere outside combat, in several slots stored in browser storage.
- **Autosave:** on every map change.
- **Export and import:** saves can be exported and imported as a downloadable JSON file, for
  backup and for debugging.

## Content authoring

- **Typed data:** content (NPCs, items, teachers, factions, maps, encounters, conversations) is
  typed TypeScript data. The strict compiler validates references at build time, so a broken
  content link fails the deploy instead of breaking the game.
- **Dialogue format:** how conversations are represented is decided later.

## Test scenarios

These are the acceptance criteria for "playable". Each runs on a small, purpose-built map and
loads by URL parameter (`?scenario=<id>`), with no visible UI. The same parameter lets the
`verify-game` skill drive each scenario as a browser regression test. A scenario passes when it
works **and** feels good to play.

| # | id | Setup | Tests |
|---|---|---|---|
| 1 | `dog-pack` | 2 party members against 4 feral dogs, sparse cover. | AP economy, movement costs, pack profile, honesty of the odds indicator. |
| 2 | `firefight` | 3 party members against 3 armed survivors, half and full cover, a flanking route. One enemy is a coward who surrenders. | Directional cover, ammo and reloading, surrender, combat → dialogue. |
| 3 | `checkpoint` | An armed faction guard blocks a street. | Dialogue conditions and effects, skill and bribe options, reputation gating, starting combat from dialogue. |
| 4 | `teacher` | A teacher NPC on a looping route teaches for a barter price, within a teaching range, up to a companion's ceiling. The player uses the skill with stakes, then repeats against the same target. | NPC routes, segments, teaching range, ceilings, diminishing growth. |
| 5 | `loot-pressure` | A cache heavier than capacity, then a fight. | Shared pool, being slowed by weight, quick-use slots, AP cost of pulling from the pool, pickup blocked at capacity. |
| 6 | `knockout` | A fight set up to knock out a companion, then a party wipe. | Knock-out, revival mid-fight, waking with an injury, game over. |
| 7 | `recruit` | Recruit a companion through dialogue (reputation or quest gate), dismiss them, find them waiting. | Party changes, capacity changing with the party. |
| 8 | `replay` | Across scenarios 2–7: save mid-exploration, export the JSON, reload, replay the same inputs. | Saving, JSON round trip, **identical outcome** (determinism). |
| 9 | `chain` | Street → checkpoint → building interior, moved between through exits and the travel map. One fight that can be avoided, one that can't. | Every system together. |

## Parked: decided later

1. Hit and damage formula (a pure function of the situation, hidden from the player).
2. How growth falls off with repetition.
3. Dialogue format, and whether dialogue checks are visible to the player.
4. Fights that end on special conditions.
5. Stealth.
6. Height levels.
7. Turn order other than by side.
8. Companion approval.
9. Art style, asset pack, tile size.
10. Final view: whether the game stays top-down or moves to isometric.
11. A protagonist you create yourself; carrying capacity tied to a skill.
12. The skill list, segments per skill, faction list, and all numbers.
13. Encounters on the travel map.
14. Story and world content.

## Next step

Plan the build. Building this is many sessions of work with real unknowns (the
combat engine, the dialogue runtime, tuning the growth and inventory rules). Decide then whether to chart
it with `/wayfinder`.
