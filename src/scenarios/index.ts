import { dogPack } from "./dog-pack";
import { firefight } from "./firefight";
import type { ScenarioDef } from "./types";

export const SCENARIOS: readonly ScenarioDef[] = [dogPack, firefight];
export const DEFAULT_SCENARIO = dogPack;

export function findScenario(id: string | null): ScenarioDef | undefined {
  return SCENARIOS.find((s) => s.id === id);
}
