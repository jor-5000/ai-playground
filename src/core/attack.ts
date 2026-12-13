import type { Pos } from "./grid";
import { hasLineOfSight } from "./los";
import { tileAt, type GridMap } from "./map";
import { canStep } from "./path";
import type { Rules, Weapon, WeaponId } from "./rules";
import type { Unit } from "./state";

// Attack resolution (spec: Attack resolution). An attack is a pure function of the
// situation: the same attacker, weapon, target, distance and cover always give the same
// result. The player sees a rating and the visible modifiers, never the score.

export type Cover = "none" | "half" | "full";
export type Rating = "clear" | "risky" | "long";

/**
 * Cover a target has against an attack from `from`. Directional: only a low obstacle
 * (half) or wall (full) next to the target on the side facing the attacker counts, so
 * flanking defeats it.
 */
export function coverAgainst(map: GridMap, from: Pos, target: Pos): Cover {
  const sx = Math.sign(from.x - target.x), sy = Math.sign(from.y - target.y);
  const sides: Pos[] = [];
  if (sx !== 0) sides.push({ x: target.x + sx, y: target.y });
  if (sy !== 0) sides.push({ x: target.x, y: target.y + sy });
  if (sx !== 0 && sy !== 0) sides.push({ x: target.x + sx, y: target.y + sy });
  let cover: Cover = "none";
  for (const p of sides) {
    if (p.x === from.x && p.y === from.y) continue; // the attacker's own tile
    const t = tileAt(map, p);
    if (t === "wall") return "full";
    if (t === "low") cover = "half";
  }
  return cover;
}

export type Blocker = "out-of-range" | "no-line-of-sight" | "empty";

export interface Assessment {
  readonly weapon: Weapon;
  /** Why this attack can't be made at all from here, or null when it can. */
  readonly blocker: Blocker | null;
  /** The outcome. Hidden from the player; only `rating` and `modifiers` are shown. */
  readonly hit: boolean;
  readonly rating: Rating;
  /** The visible modifiers, e.g. "half cover", "long range". */
  readonly modifiers: readonly string[];
}

/** Chebyshev distance: diagonals count as 1, like weapon range. */
export function distance(a: Pos, b: Pos): number {
  return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
}

/** The weapons a unit can attack with: its own, plus its kind's melee fallback. */
export function weaponsOf(rules: Rules, u: Unit): WeaponId[] {
  const fallback = rules.kinds[u.kind].melee;
  return fallback === null || fallback === u.weapon ? [u.weapon] : [u.weapon, fallback];
}

/**
 * How an attack by `attacker` on `target` with `weaponId` (default: its own weapon) would go
 * if made from `from` (default: where the attacker stands). Doesn't check AP or whose turn
 * it is. A firearm with an empty magazine is blocked.
 */
export function assessAttack(
  { map, rules }: { readonly map: GridMap; readonly rules: Rules },
  attacker: Unit,
  target: Unit,
  from: Pos = attacker.pos,
  weaponId: WeaponId = attacker.weapon,
): Assessment {
  const weapon = rules.weapons[weaponId];
  const dist = distance(from, target.pos);
  if (weapon.ammo !== null && weaponId === attacker.weapon && attacker.loaded === 0) {
    return { weapon, blocker: "empty", hit: false, rating: "long", modifiers: ["empty"] };
  }

  if (weapon.melee) {
    // Adjacent, and not reaching diagonally past a wall corner.
    const reach = dist === 1 && canStep(map, from, target.pos);
    return {
      weapon,
      blocker: reach ? null : "out-of-range",
      hit: reach,
      rating: reach ? "clear" : "long",
      modifiers: reach ? [] : ["out of reach"],
    };
  }

  if (dist > weapon.range) {
    return { weapon, blocker: "out-of-range", hit: false, rating: "long", modifiers: ["out of range"] };
  }
  if (!hasLineOfSight(map, from, target.pos)) {
    return { weapon, blocker: "no-line-of-sight", hit: false, rating: "long", modifiers: ["no line of sight"] };
  }

  const cover = coverAgainst(map, from, target.pos);
  const { hitThreshold, halfCover, fullCover, clearMargin, longMargin } = rules.combat;
  const penalty = cover === "full" ? fullCover : cover === "half" ? halfCover : 0;
  const score = weapon.accuracy - dist - penalty;
  const margin = score - hitThreshold;
  // Hit or miss decides first, so the rating stays honest whatever the bands are set to.
  const hit = margin >= 0;
  const rating: Rating = hit && margin >= clearMargin ? "clear" : !hit && margin <= longMargin ? "long" : "risky";

  const modifiers: string[] = [];
  if (cover !== "none") modifiers.push(`${cover} cover`);
  if (dist <= 1) modifiers.push("point blank");
  else if (dist > weapon.range / 2) modifiers.push("long range");
  return { weapon, blocker: null, hit, rating, modifiers };
}
