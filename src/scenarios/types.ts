import type { TileKind } from "../core/map";
import { KIND_DEFAULTS, WEAPONS, type AmmoType } from "../core/rules";
import type { GameState, Unit } from "../core/state";

type Defaulted = "pos" | "hp" | "maxHp" | "weapon" | "loaded" | "reserve" | "condition" | "profile" | "pack";

/**
 * A unit placed on a scenario layout by its single-character marker. HP and weapon default
 * by kind (core/rules.ts), and firearms start loaded. Hostile dogs default to the `pack`
 * profile in one pack, hostile humans to `gunman`. `reserve` is a hostile's spare ammo
 * (default none); the party shares the scenario's `ammo` instead.
 */
export type UnitDef = Omit<Unit, Defaulted> &
  Partial<Pick<Unit, "maxHp" | "weapon" | "profile" | "pack">> & {
    readonly marker: string;
    readonly reserve?: number;
  };

function unitFromDef(def: UnitDef, pos: Unit["pos"]): Unit {
  const { marker: _marker, ...u } = def;
  const base = KIND_DEFAULTS[u.kind];
  const maxHp = u.maxHp ?? base.maxHp;
  const hostile = u.faction === "hostile";
  const isPackDog = hostile && u.kind === "dog";
  const weapon = u.weapon ?? base.weapon;
  return {
    ...u,
    pos,
    hp: maxHp,
    maxHp,
    weapon,
    loaded: WEAPONS[weapon].magazine,
    reserve: hostile ? (u.reserve ?? 0) : null,
    condition: "standing",
    profile: u.profile ?? (isPackDog ? "pack" : hostile && u.kind === "human" ? "gunman" : null),
    pack: u.pack ?? (isPackDog ? "pack" : null),
  };
}

export interface ScenarioDef {
  readonly id: string;
  readonly title: string;
  /**
   * ASCII map, one string per row: `#` wall, `.` floor, `=` low obstacle.
   * Any other character is a unit marker from `units` standing on floor.
   */
  readonly layout: readonly string[];
  /** Party units are listed in marching order; the first leads. */
  readonly units: readonly UnitDef[];
  /** The party's spare ammo by type at the start. */
  readonly ammo?: Readonly<Partial<Record<AmmoType, number>>>;
}

const TILE_CHARS: Readonly<Record<string, TileKind>> = { "#": "wall", ".": "floor", "=": "low" };

/** Builds the starting game state from a scenario. Throws on a malformed layout. */
export function buildState(def: ScenarioDef): GameState {
  const height = def.layout.length;
  const width = def.layout[0]?.length ?? 0;
  const tiles: TileKind[] = [];
  const units: Unit[] = [];
  const byMarker = new Map(def.units.map((u) => [u.marker, u]));

  def.layout.forEach((row, y) => {
    if (row.length !== width) throw new Error(`${def.id}: row ${y} has length ${row.length}, expected ${width}`);
    [...row].forEach((ch, x) => {
      const tile = TILE_CHARS[ch];
      if (tile) {
        tiles.push(tile);
        return;
      }
      const u = byMarker.get(ch);
      if (!u) throw new Error(`${def.id}: unknown character '${ch}' at (${x}, ${y})`);
      tiles.push("floor");
      units.push(unitFromDef(u, { x, y }));
    });
  });

  for (const u of def.units) {
    if (!units.some((p) => p.id === u.id)) throw new Error(`${def.id}: unit '${u.id}' is not on the layout`);
  }
  // Keep the definition's order (marching order for the party), not reading order.
  const order = def.units.map((u) => u.id);
  units.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));

  return {
    scenarioId: def.id,
    map: { width, height, tiles },
    units,
    party: def.units.filter((u) => u.faction === "party").map((u) => u.id),
    destination: null,
    route: [],
    combat: null,
    ammo: def.ammo ?? {},
    outcome: null,
    events: [],
  };
}
