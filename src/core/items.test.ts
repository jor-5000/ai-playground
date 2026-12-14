import { describe, expect, it } from "vitest";
import { buildState, type ScenarioDef } from "../scenarios/types";
import { apply, type Action } from "./actions";
import { apOf, combatOptions, startCombat } from "./combat";
import { carriedWeight, POOL, type Place } from "./inventory";
import { itemChoices } from "./items";
import { DEFAULT_RULES as R, type ItemId } from "./rules";
import { unitById, type GameState, type Unit } from "./state";

const UNITS: ScenarioDef["units"] = [
  { marker: "1", id: "lead", name: "Lead", faction: "party", kind: "human", weapon: "pistol" },
  { marker: "2", id: "comp", name: "Comp", faction: "party", kind: "human", weapon: "pistol" },
  { marker: "g", id: "gun", name: "Gunman", faction: "hostile", kind: "human", weapon: "pistol", reserve: 6 },
];

function world(layout: string[], pool: ScenarioDef["pool"], quick: ScenarioDef["units"][number]["quick"] = []): GameState {
  const used = layout.join("");
  const units = UNITS.filter((u) => used.includes(u.marker)).map((u) => (u.id === "lead" ? { ...u, quick } : u));
  return buildState({ id: "t", title: "t", layout, units, pool });
}

const u = (s: GameState, id: string): Unit => unitById(s, id)!;
const quick = (unit: string, slot: number): Place => ({ type: "quick", unit, slot });
const weapon = (unit: string): Place => ({ type: "weapon", unit });
const move = (item: ItemId, count: number, from: Place, to: Place): Action => ({ type: "moveItem", item, count, from, to });
const patch = (s: GameState, id: string, p: Partial<Unit>): GameState => ({
  ...s,
  units: s.units.map((x) => (x.id === id ? { ...x, ...p } : x)),
});
const withAp = (s: GameState, id: string, ap: number): GameState => ({
  ...s,
  combat: { ...s.combat!, ap: { ...s.combat!.ap, [id]: ap } },
});

describe("moving items while exploring", () => {
  it("fills a quick slot up to its limit; the rest stays in the pool", () => {
    const s0 = world(["12....."], { "ammo-9mm": 20 });
    const s1 = apply(s0, move("ammo-9mm", 99, POOL, quick("lead", 0)));
    expect(u(s1, "lead").quick).toEqual([{ item: "ammo-9mm", count: R.items["ammo-9mm"].slotMax }, null]);
    expect(s1.pool).toEqual([{ item: "ammo-9mm", count: 20 - R.items["ammo-9mm"].slotMax }]);
    // Full: nothing more fits.
    expect(apply(s1, move("ammo-9mm", 1, POOL, quick("lead", 0)))).toBe(s1);
  });

  it("swaps out a different item to the pool", () => {
    const s0 = world(["12....."], { medkit: 1 }, [{ item: "ammo-9mm", count: 5 }]);
    const s1 = apply(s0, move("medkit", 1, POOL, quick("lead", 0)));
    expect(u(s1, "lead").quick[0]).toEqual({ item: "medkit", count: 1 });
    expect(s1.pool).toEqual([{ item: "ammo-9mm", count: 5 }]);
  });

  it("only items that fit go in a slot: no guns in quick slots, no medkits in the weapon slot", () => {
    const s0 = world(["12....."], { rifle: 1, medkit: 1 });
    expect(apply(s0, move("rifle", 1, POOL, quick("lead", 0)))).toBe(s0);
    expect(apply(s0, move("medkit", 1, POOL, weapon("lead")))).toBe(s0);
    expect(apply(s0, move("ammo-9mm", 1, POOL, quick("lead", 0)))).toBe(s0); // none in the pool
  });

  it("equipping a gun sends the old one to the pool with its rounds unloaded; the new one starts empty", () => {
    const s0 = world(["12....."], { rifle: 1 });
    const s1 = apply(s0, move("rifle", 1, POOL, weapon("lead")));
    expect(u(s1, "lead")).toMatchObject({ weapon: "rifle", loaded: 0 });
    expect(s1.pool).toEqual([
      { item: "pistol", count: 1 },
      { item: "ammo-9mm", count: R.weapons.pistol.magazine },
    ]);
  });

  it("unequipping leaves the melee fallback", () => {
    const s1 = apply(world(["12....."], {}), move("pistol", 1, weapon("lead"), POOL));
    expect(u(s1, "lead")).toMatchObject({ weapon: "strike", loaded: 0 });
    expect(s1.pool.map((x) => x.item)).toEqual(["pistol", "ammo-9mm"]);
  });

  it("hands items between party members directly", () => {
    const s0 = world(["12....."], {}, [{ item: "medkit", count: 2 }]);
    const s1 = apply(s0, move("medkit", 1, quick("lead", 0), quick("comp", 1)));
    expect(u(s1, "lead").quick[0]).toEqual({ item: "medkit", count: 1 });
    expect(u(s1, "comp").quick[1]).toEqual({ item: "medkit", count: 1 });
  });

  it("reloads for free from quick slots, then the pool", () => {
    const s0 = patch(world(["12....."], { "ammo-9mm": 10 }, [{ item: "ammo-9mm", count: 2 }]), "lead", { loaded: 0 });
    const s1 = apply(s0, { type: "reload", unitId: "lead" });
    expect(u(s1, "lead")).toMatchObject({ loaded: 2, quick: [null, null] });
    const s2 = apply(s1, { type: "reload", unitId: "lead" });
    expect(u(s2, "lead").loaded).toBe(R.weapons.pistol.magazine);
    expect(s2.pool).toEqual([{ item: "ammo-9mm", count: 10 - (R.weapons.pistol.magazine - 2) }]);
  });

  it("weighs everything the party carries, in grams", () => {
    const s = world(["12....."], { rifle: 1, "ammo-9mm": 10 }, [{ item: "medkit", count: 2 }]);
    const { items, weapons } = R;
    expect(carriedWeight(s)).toBe(
      items.rifle.weight + 10 * items["ammo-9mm"].weight + 2 * items.medkit.weight +
        2 * (items.pistol.weight + weapons.pistol.magazine * items["ammo-9mm"].weight),
    );
  });
});

describe("items in combat", () => {
  const fight = (pool: ScenarioDef["pool"], q: ScenarioDef["units"][number]["quick"] = []): GameState =>
    startCombat(world(["12......g."], pool, q));

  it("taking from the pool costs the pool AP; only into the acting unit's own slots", () => {
    const s0 = fight({ rifle: 1, medkit: 1 });
    const s1 = apply(s0, move("rifle", 1, POOL, weapon("lead")));
    expect(u(s1, "lead").weapon).toBe("rifle");
    expect(apOf(s1, "lead")).toBe(R.kinds.human.maxAp - R.inventory.poolAp);
    // Not short of AP, not slot to slot, not between characters.
    expect(apply(withAp(s0, "lead", R.inventory.poolAp - 1), move("medkit", 1, POOL, quick("lead", 0)))).toEqual(
      withAp(s0, "lead", R.inventory.poolAp - 1),
    );
    const s2 = apply(s0, move("medkit", 1, POOL, quick("lead", 0)));
    expect(apply(s2, move("medkit", 1, quick("lead", 0), quick("lead", 1)))).toBe(s2);
    expect(apply(s2, move("medkit", 1, quick("lead", 0), quick("comp", 0)))).toBe(s2);
  });

  it("reloading from a quick slot costs the reload; from the pool, the pool AP on top", () => {
    const s0 = withAp(patch(fight({ "ammo-9mm": 12 }, [{ item: "ammo-9mm", count: 3 }]), "lead", { loaded: 0 }), "lead", 30);
    const s1 = apply(s0, { type: "reload", unitId: "lead" });
    expect(apOf(s1, "lead")).toBe(30 - R.combat.reloadAp);
    expect(u(s1, "lead").loaded).toBe(3);
    const s2 = apply(patch(s1, "lead", { loaded: 0 }), { type: "reload", unitId: "lead" });
    expect(apOf(s2, "lead")).toBe(30 - 2 * R.combat.reloadAp - R.inventory.poolAp);
  });

  it("a medkit heals a hurt ally next to you, from a quick slot or (dearer) the pool", () => {
    const s0 = patch(fight({ medkit: 1 }, [{ item: "medkit", count: 1 }]), "comp", { hp: 3 });
    expect(combatOptions(s0, "lead")).toContain("heal");
    const s1 = apply(s0, { type: "useMedkit", unitId: "lead", from: quick("lead", 0), targetId: "comp" });
    expect(u(s1, "comp").hp).toBe(3 + R.items.medkit.heal);
    expect(apOf(s1, "lead")).toBe(R.kinds.human.maxAp - R.items.medkit.apCost);
    expect(u(s1, "lead").quick[0]).toBeNull();
    expect(s1.events).toEqual([{ type: "heal", unit: "lead", target: "comp", amount: R.items.medkit.heal }]);
    const s2 = apply(s1, { type: "useMedkit", unitId: "comp", from: POOL, targetId: "comp" });
    expect(u(s2, "comp").hp).toBe(R.kinds.human.maxHp); // capped at max
    expect(apOf(s2, "comp")).toBe(R.kinds.human.maxAp - R.items.medkit.apCost - R.inventory.poolAp);
    expect(s2.pool).toEqual([]);
  });

  it("no medkit on the unhurt, on someone out of reach, or from another's quick slot", () => {
    const s0 = startCombat(world(["1..2....g."], { medkit: 1 }, [{ item: "medkit", count: 1 }]));
    const hurt = patch(s0, "comp", { hp: 3 });
    expect(apply(s0, { type: "useMedkit", unitId: "lead", from: POOL, targetId: "comp" })).toBe(s0);
    expect(apply(hurt, { type: "useMedkit", unitId: "lead", from: POOL, targetId: "comp" })).toBe(hurt);
    expect(apply(hurt, { type: "useMedkit", unitId: "comp", from: quick("lead", 0), targetId: "comp" })).toBe(hurt);
    expect(combatOptions(s0, "lead")).not.toContain("heal");
  });

  it("an inventory-heavy fight replays exactly", () => {
    const s0 = patch(fight({ rifle: 1, "ammo-rifle": 10, medkit: 2 }), "comp", { hp: 4 });
    const log: Action[] = [
      move("rifle", 1, POOL, weapon("lead")),
      { type: "useMedkit", unitId: "comp", from: POOL, targetId: "comp" },
      { type: "endTurn" },
      { type: "enemyAct" },
      { type: "enemyAct" },
      { type: "reload", unitId: "lead" },
    ];
    const end = log.reduce(apply, s0);
    expect(JSON.parse(JSON.stringify(log.reduce(apply, JSON.parse(JSON.stringify(s0)) as GameState)))).toEqual(
      JSON.parse(JSON.stringify(end)),
    );
    expect(u(end, "lead").weapon).toBe("rifle");
  });
});

describe("item choices (the inventory screen's menu)", () => {
  it("while exploring, offers every member's slots, and medkits for the hurt", () => {
    const s = patch(world(["12....."], { rifle: 1, medkit: 1 }), "comp", { hp: 4 });
    const rifle = itemChoices(s, POOL, "rifle", null);
    expect(rifle.map((c) => [c.verb, c.unit, c.swaps])).toEqual([
      ["equip", "lead", "pistol"],
      ["equip", "comp", "pistol"],
    ]);
    const medkit = itemChoices(s, POOL, "medkit", null);
    expect(medkit.map((c) => [c.verb, c.unit, c.slot])).toEqual([
      ["quick", "lead", 0], ["quick", "lead", 1], ["quick", "comp", 0], ["quick", "comp", 1], ["use", "comp", null],
    ]);
    // Every choice is a valid, JSON-safe action.
    for (const c of [...rifle, ...medkit]) {
      expect(c.ok).toBe(true);
      expect(JSON.parse(JSON.stringify(c.action))).toEqual(c.action);
      expect(apply(s, c.action)).not.toBe(s);
    }
  });

  it("in combat, only the acting unit's own slots, with the AP shown even when short", () => {
    const s0 = startCombat(world(["12......g."], { rifle: 1 }));
    expect(itemChoices(s0, POOL, "rifle", "lead").map((c) => [c.verb, c.unit, c.ap, c.ok])).toEqual([
      ["equip", "lead", R.inventory.poolAp, true],
    ]);
    const poor = withAp(s0, "lead", 1);
    expect(itemChoices(poor, POOL, "rifle", "lead")[0]?.ok).toBe(false);
    expect(itemChoices(s0, weapon("comp"), "pistol", "lead")).toEqual([]);
  });
});
