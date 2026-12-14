import { startGame } from "./game";
import { showMenu } from "./render/menu";
import { findScenario, SCENARIOS } from "./scenarios";

// The page's entry: `?scenario=<id>` plays that scenario; without one (or with an unknown
// id) the scenario menu opens.

const buildEl = document.querySelector<HTMLElement>("#build");
if (buildEl) buildEl.textContent = __BUILD_LABEL__;

const requested = new URLSearchParams(location.search).get("scenario");
const scenario = findScenario(requested);
if (scenario) {
  startGame(scenario);
} else {
  if (requested !== null) console.warn(`Unknown scenario '${requested}'`);
  showMenu(document.querySelector<HTMLElement>("#menu")!, SCENARIOS, requested);
}
