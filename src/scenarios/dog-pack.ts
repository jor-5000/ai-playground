import type { ScenarioDef } from "./types";

// Test scenario 1 (docs/spec/core-systems.md): 2 party members against 4 feral dogs,
// sparse cover. In step 1 the dogs are inert.
export const dogPack: ScenarioDef = {
  id: "dog-pack",
  title: "Dog pack in the open",
  summary: "Two survivors against four feral dogs, little cover. Movement, attacks, the pack.",
  layout: [
    "########################",
    "#......................#",
    "#..1...........==......#",
    "#..2...................#",
    "#.........######.......#",
    "#.........#............#",
    "#....==...#........a...#",
    "#.........#.....b......#",
    "#..................c...#",
    "#...............d......#",
    "#......==..............#",
    "#..............=.......#",
    "#......................#",
    "########################",
  ],
  units: [
    { marker: "1", id: "lead", name: "Lead", faction: "party", kind: "human" },
    { marker: "2", id: "comp", name: "Companion", faction: "party", kind: "human" },
    { marker: "a", id: "dog-a", name: "Dog", faction: "hostile", kind: "dog" },
    { marker: "b", id: "dog-b", name: "Dog", faction: "hostile", kind: "dog" },
    { marker: "c", id: "dog-c", name: "Dog", faction: "hostile", kind: "dog" },
    { marker: "d", id: "dog-d", name: "Dog", faction: "hostile", kind: "dog" },
  ],
};
