import { describe, expect, it } from "vitest";
import { findScenario } from "../scenarios";
import { buildState, type ScenarioDef } from "../scenarios/types";
import { apply, type Action } from "./actions";
import { assessAttack } from "./attack";
import { apOf, canAttack, combatOptions, isStanding, nextEnemyMove, startCombat } from "./combat";
import { DEFAULT_RULES as R, type WeaponId } from "./rules";
import { unitById, type GameState, type Unit } from "./state";

const UNITS: ScenarioDef["units"] = [
  { marker: "1", id: "lead", name: "Lead", faction: "party", kind: "human", weapon: "pistol" },
  { marker: "2", id: "rifle", name: "Rifle", faction: "party", kind: "human", weapon: "rifle" },
  { marker: "g", id: "gun", name: "Gunman", faction: "hostile", kind: "human", weapon: "pistol", reserve: 6 },
  { marker: "c", id: "cow", name: "Coward", faction: "hostile", kind: "human", weapon: "pistol", profile: "coward" },
  { marker: "d", id: "dog", name: "Dog", faction: "hostile", kind: "dog" },
];

function fight(layout: string[], pool: ScenarioDef["pool"] = { "ammo-9mm": 12, "ammo-rifle": 10 }): GameState {
  const used = layout.join("");
  return startCombat(
    buildState({ id: "t", title: "t", layout, units: UNITS.filter((u) => used.includes(u.marker)), pool }),
  );
}

const patch = (s: GameState, id: string, p: Partial<Unit>): GameState => ({
  ...s,
  units: s.units.map((u) => (u.id === id ? { ...u, ...p } : u)),
});
const attack = (unitId: string, targetId: string, weapon: WeaponId = "pistol"): Action => ({
  type: "attack", unitId, targetId, weapon,
});
const reload = (unitId: string): Action => ({ type: "reload", unitId });
const u = (s: GameState, id: string): Unit => unitById(s, id)!;
const run = (s: GameState, actions: Action[]): GameState => actions.reduce(apply, s);

describe("ammo and reloading", () => {
  it("each shot uses a round, hit or miss; an empty gun can't fire", () => {
    const s0 = patch(fight(["1.......g."]), "lead", { loaded: 1 });
    expect(u(s0, "lead").loaded).toBe(1);
    const s1 = apply(s0, attack("lead", "gun"));
    expect(u(s1, "lead").loaded).toBe(0);
    expect(canAttack(s1, u(s1, "lead"), u(s1, "gun"))).toBe(false);
    expect(assessAttack(s1, u(s1, "lead"), u(s1, "gun")).blocker).toBe("empty");
    expect(apply(s1, attack("lead", "gun"))).toBe(s1);
  });

  it("reloading from the pool costs the reload plus the pool AP, and fills the magazine", () => {
    const s0 = patch(fight(["1.......g."], { "ammo-9mm": 4 }), "lead", { loaded: 1 });
    expect(combatOptions(s0, "lead")).toContain("reload");
    const s1 = apply(s0, reload("lead"));
    expect(apOf(s1, "lead")).toBe(R.kinds.human.maxAp - R.combat.reloadAp - R.inventory.poolAp);
    expect(u(s1, "lead").loaded).toBe(5); // only 4 spare rounds
    expect(s1.pool).toEqual([]);
    expect(s1.events).toEqual([{ type: "reload", unit: "lead", rounds: 4 }]);
    expect(apply(s1, reload("lead"))).toBe(s1); // nothing left to load
  });

  it("can't reload a full gun, or without the AP", () => {
    const s0 = fight(["1.......g."]);
    expect(combatOptions(s0, "lead")).not.toContain("reload");
    expect(apply(s0, reload("lead"))).toBe(s0);
    const poor: GameState = { ...patch(s0, "lead", { loaded: 0 }), combat: { ...s0.combat!, ap: { ...s0.combat!.ap, lead: R.combat.reloadAp - 1 } } };
    expect(apply(poor, reload("lead"))).toBe(poor);
  });

  it("each party member's gun draws on its own ammo type", () => {
    const s0 = patch(patch(fight(["12......g."]), "lead", { loaded: 0 }), "rifle", { loaded: 0 });
    const s1 = run(s0, [reload("lead"), reload("rifle")]);
    expect(s1.pool).toEqual([
      { item: "ammo-9mm", count: 12 - R.weapons.pistol.magazine },
      { item: "ammo-rifle", count: 10 - R.weapons.rifle.magazine },
    ]);
  });

  it("a hostile reloads from its own reserve", () => {
    const s0 = patch(fight(["1.....g..."]), "gun", { loaded: 0 });
    const plan = nextEnemyMove(apply(s0, { type: "endTurn" }))!;
    expect(plan.steps[0]).toEqual({ type: "reload" });
    const s1 = run(s0, [{ type: "endTurn" }, { type: "enemyAct" }]);
    expect(u(s1, "gun").reserve).toBe(0);
    expect(s1.pool[0]).toEqual({ item: "ammo-9mm", count: 12 }); // the party's ammo is untouched
  });
});

describe("melee and subduing", () => {
  it("every human has a melee fallback that works with an empty gun", () => {
    const s0 = patch(fight(["1g........"]), "lead", { loaded: 0 });
    expect(canAttack(s0, u(s0, "lead"), u(s0, "gun"), "strike")).toBe(true);
    expect(canAttack(s0, u(s0, "lead"), u(s0, "gun"), "bite")).toBe(false); // not its weapon
  });

  it("melee that brings a human to 0 HP subdues them; they stay, out of the fight", () => {
    const s0 = patch(fight(["1g...d...."]), "gun", { hp: R.weapons.strike.damage });
    const s1 = apply(s0, attack("lead", "gun", "strike"));
    expect(u(s1, "gun")).toMatchObject({ hp: 0, condition: "subdued" });
    expect(s1.events[0]).toMatchObject({ effect: "subdued" });
    expect(canAttack(s1, u(s1, "lead"), u(s1, "gun"), "pistol")).toBe(false);
    expect(s1.combat).not.toBeNull(); // the dog is still fighting
  });

  it("a gun kills a human at 0 HP; melee kills a dog", () => {
    const s0 = patch(fight(["1g........"]), "gun", { hp: 1 });
    const s1 = apply(s0, attack("lead", "gun", "pistol"));
    expect(unitById(s1, "gun")).toBeUndefined();
    const d0 = patch(fight(["1d........"]), "dog", { hp: 1 });
    expect(unitById(apply(d0, attack("lead", "dog", "strike")), "dog")).toBeUndefined();
  });

  it("subduing the last hostile wins the fight", () => {
    const s0 = patch(fight(["1g........"]), "gun", { hp: 1 });
    const s1 = apply(s0, attack("lead", "gun", "strike"));
    expect(s1.combat).toBeNull();
    expect(s1.events.map((e) => e.type)).toEqual(["attack", "victory"]);
    expect(u(s1, "gun").condition).toBe("subdued");
  });
});

describe("the coward", () => {
  it("surrenders when a hit leaves it at half HP or less, and that ends the fight", () => {
    const max = R.kinds.human.maxHp;
    const s0 = patch(fight(["1..c......"]), "cow", { hp: Math.floor(max * R.ai.cowardSurrenderAt) + R.weapons.pistol.damage });
    const s1 = apply(s0, attack("lead", "cow"));
    expect(u(s1, "cow").condition).toBe("surrendered");
    expect(u(s1, "cow").hp).toBeGreaterThan(0);
    expect(s1.events.map((e) => e.type)).toEqual(["attack", "victory"]);
  });

  it("fights on above the threshold", () => {
    const s1 = apply(fight(["1..c......"]), attack("lead", "cow"));
    expect(u(s1, "cow").condition).toBe("standing");
  });
});

describe("the gunman", () => {
  const exposedTo = (s: GameState, id: string): string[] =>
    s.party.filter((p) => {
      const me = u(s, p);
      return isStanding(me) && assessAttack(s, { ...me, loaded: 1 }, u(s, id)).hit;
    });

  it("only shoots when the shot hits", () => {
    // Lead behind full cover from the gunman's side: the gunman can't hit it from anywhere near.
    const s = run(fight(["1#........", "..........", "......g..."]), [{ type: "endTurn" }, { type: "enemyAct" }]);
    for (const e of s.events) if (e.type === "attack") expect(e.hit).toBe(true);
  });

  it("takes cover: ends where the party can't hit it when it can't hit them either", () => {
    // In the open within pistol reach of the lead; a low wall to hide behind nearby.
    const s0 = fight([
      "..........",
      "1.....g...",
      ".......=..",
      "..........",
    ]);
    expect(exposedTo(s0, "gun")).toEqual(["lead"]);
    const s1 = patch(s0, "gun", { loaded: 0, reserve: 0 }); // nothing to shoot with
    const s2 = run(s1, [{ type: "endTurn" }, { type: "enemyAct" }]);
    expect(exposedTo(s2, "gun")).toEqual([]);
  });

  it("retreats when hurt instead of trading shots", () => {
    const s0 = patch(fight(["1....g......."]), "gun", { hp: 2 });
    const s1 = run(s0, [{ type: "endTurn" }, { type: "enemyAct" }]);
    expect(u(s1, "gun").pos.x).toBeGreaterThan(5);
    expect(exposedTo(s1, "gun")).toEqual([]);
  });
});

describe("the firefight scenario", () => {
  const def = findScenario("firefight")!;

  it("loads with a full party, loaded guns and spare ammo", () => {
    const s = buildState(def);
    expect(s.party).toHaveLength(3);
    for (const x of s.units) {
      if (R.weapons[x.weapon].ammo) expect(x.loaded).toBe(R.weapons[x.weapon].magazine);
    }
    expect(s.units.filter((x) => x.profile === "coward")).toHaveLength(1);
    // Spare ammo in quick slots, so reloading costs what it did before the inventory.
    expect(u(s, "lead").quick[0]).toEqual({ item: "ammo-9mm", count: 6 });
    expect(u(s, "second").quick[0]).toEqual({ item: "ammo-rifle", count: 10 });
  });

  it("a whole fight plays out the same way on replay", () => {
    let s = buildState(def);
    const log: Action[] = [];
    const act = (a: Action): void => {
      const next = apply(s, a);
      if (next !== s) log.push(a);
      s = next;
    };
    act({ type: "travelTo", to: { x: 14, y: 8 } });
    for (let i = 0; i < 400 && s.combat === null && s.destination !== null; i++) act({ type: "advance" });
    expect(s.combat).not.toBeNull();
    for (let i = 0; i < 600 && s.combat && !s.outcome; i++) {
      if (s.combat.side === "hostile") {
        act({ type: "enemyAct" });
        continue;
      }
      const before = s;
      for (const id of s.party) {
        const me = u(s, id);
        const target = s.units.find((t) => canAttack(s, me, t));
        if (target) {
          act(attack(id, target.id, me.weapon));
          break;
        }
        if (combatOptions(s, id).includes("reload")) {
          act(reload(id));
          break;
        }
      }
      if (s === before) act({ type: "endTurn" });
    }
    expect(s.combat === null || s.outcome === "defeat").toBe(true);
    expect(log.reduce(apply, buildState(def))).toEqual(s);
  });
});
