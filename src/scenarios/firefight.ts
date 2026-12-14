import type { ScenarioDef } from "./types";

// Test scenario 2 (docs/spec/core-systems.md): 3 party members against 3 armed survivors,
// half and full cover, a flanking route. One enemy is a coward who surrenders.
//
// The raiders hold a line of half cover (`=`) facing west, with full cover (`#`) at its
// ends. Walking straight in through the yard means crossing open ground under their
// rifle. The north corridor leads round to the east lane, behind their cover.
export const firefight: ScenarioDef = {
  id: "firefight",
  title: "Firefight at the yard",
  summary: "Three against three raiders behind cover, with a flanking route. Guns, ammo, the inventory.",
  layout: [
    "############################",
    "#..........................#",
    "#..........................#",
    "#...####################...#",
    "#.....#....................#",
    "#.....#............#.......#",
    "#.....#....=.......=.......#",
    "#.....#....=.......=a......#",
    "#..1...............=.......#",
    "#..2...........#...=..c....#",
    "#..3...........#...=b......#",
    "#.....#.....==.....=.......#",
    "#.....#............#.......#",
    "#.....#....................#",
    "#.....#....................#",
    "############################",
  ],
  units: [
    { marker: "1", id: "lead", name: "Lead", faction: "party", kind: "human", weapon: "pistol", quick: [{ item: "ammo-9mm", count: 6 }] },
    { marker: "2", id: "second", name: "Second", faction: "party", kind: "human", weapon: "rifle", quick: [{ item: "ammo-rifle", count: 10 }] },
    { marker: "3", id: "third", name: "Third", faction: "party", kind: "human", weapon: "pistol", quick: [{ item: "ammo-9mm", count: 6 }] },
    { marker: "a", id: "raider-a", name: "Raider", faction: "hostile", kind: "human", weapon: "rifle", reserve: 5 },
    { marker: "b", id: "raider-b", name: "Raider", faction: "hostile", kind: "human", weapon: "pistol", reserve: 6 },
    { marker: "c", id: "raider-c", name: "Raider", faction: "hostile", kind: "human", weapon: "pistol", reserve: 6, profile: "coward" },
  ],
  // PLACEHOLDER: the spare ammo is in quick slots, so reloading costs what it did before the
  // inventory; the medkit is in the pool, so using it costs the pool AP on top.
  pool: { medkit: 1 },
};
