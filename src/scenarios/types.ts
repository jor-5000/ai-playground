import type { TileKind } from "../core/map";
import { AMMO_TYPES, DEFAULT_RULES, type AmmoType, type Rules, type WeaponId } from "../core/rules";
import type { GameState, Unit } from "../core/state";

type Defaulted =
  | "pos" | "hp" | "maxHp" | "maxAp" | "weapon" | "loaded" | "reserve" | "condition" | "profile" | "pack";

/**
 * A unit placed on a scenario layout by its single-character marker. HP, AP and weapon
 * default by kind (`rules.kinds`), and firearms start loaded. Hostile dogs default to the `pack`
 * profile in one pack, hostile humans to `gunman`. `reserve` is a hostile's spare ammo
 * (default none); the party shares the scenario's `ammo` instead.
 */
export type UnitDef = Omit<Unit, Defaulted> &
  Partial<Pick<Unit, "maxHp" | "weapon" | "profile" | "pack">> & {
    readonly marker: string;
    readonly reserve?: number;
  };

function unitFromDef(def: UnitDef, pos: Unit["pos"], rules: Rules, setup: ScenarioSetup): Unit {
  const { marker: _marker, ...u } = def;
  const base = rules.kinds[u.kind];
  const own = setup.party[u.id];
  const maxHp = own?.maxHp ?? u.maxHp ?? base.maxHp;
  const maxAp = own?.maxAp ?? base.maxAp;
  const hostile = u.faction === "hostile";
  const isPackDog = hostile && u.kind === "dog";
  const weapon = own?.weapon ?? u.weapon ?? base.weapon;
  return {
    ...u,
    pos,
    hp: maxHp,
    maxHp,
    maxAp,
    weapon,
    loaded: rules.weapons[weapon].magazine,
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

/** What a party member starts with in a scenario: tunable per character. */
export interface PartyStats {
  readonly maxHp: number;
  readonly maxAp: number;
  readonly weapon: WeaponId;
}

/**
 * The scenario-specific starting numbers: each party member's stats and the party's spare
 * ammo. `scenarioSetup` gives the defaults; the tuning panel can override them.
 */
export interface ScenarioSetup {
  readonly party: Readonly<Record<string, PartyStats>>;
  readonly ammo: Readonly<Record<AmmoType, number>>;
}

/** The setup a scenario starts with when nothing is tuned, under `rules`. */
export function scenarioSetup(def: ScenarioDef, rules: Rules = DEFAULT_RULES): ScenarioSetup {
  const party: Record<string, PartyStats> = {};
  for (const u of def.units) {
    if (u.faction !== "party") continue;
    const base = rules.kinds[u.kind];
    party[u.id] = { maxHp: u.maxHp ?? base.maxHp, maxAp: base.maxAp, weapon: u.weapon ?? base.weapon };
  }
  const ammo = Object.fromEntries(AMMO_TYPES.map((t) => [t, def.ammo?.[t] ?? 0])) as Record<AmmoType, number>;
  return { party, ammo };
}

const TILE_CHARS: Readonly<Record<string, TileKind>> = { "#": "wall", ".": "floor", "=": "low" };

/**
 * Builds the starting game state from a scenario, under `rules`, with `setup` for the
 * party's stats and ammo. Throws on a malformed layout.
 */
export function buildState(
  def: ScenarioDef,
  rules: Rules = DEFAULT_RULES,
  setup: ScenarioSetup = scenarioSetup(def, rules),
): GameState {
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
      units.push(unitFromDef(u, { x, y }, rules, setup));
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
    rules,
    map: { width, height, tiles },
    units,
    party: def.units.filter((u) => u.faction === "party").map((u) => u.id),
    destination: null,
    route: [],
    combat: null,
    ammo: Object.fromEntries(Object.entries(setup.ammo).filter(([, n]) => n > 0)),
    outcome: null,
    events: [],
  };
}
