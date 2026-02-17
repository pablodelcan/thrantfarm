import { ColonyState, BroodStage, AntCaste } from "./types";
import { createAnt } from "./ants";

const EGG_DURATION = 600; // ticks to hatch
const LARVA_DURATION = 1200; // ticks to pupate
const PUPA_DURATION = 800; // ticks to emerge

/**
 * Update all brood for one tick.
 * Egg → Larva (needs feeding) → Pupa → Worker ant
 */
export function updateBrood(state: ColonyState): void {
  const newAnts: { x: number; y: number }[] = [];

  for (const brood of state.brood) {
    switch (brood.stage) {
      case BroodStage.Egg:
        brood.progress += 1 / EGG_DURATION;
        if (brood.progress >= 1) {
          brood.stage = BroodStage.Larva;
          brood.progress = 0;
          brood.fed = 0.3;
        }
        break;

      case BroodStage.Larva:
        // Larvae only progress if fed enough
        brood.fed -= 0.001; // slow hunger drain
        if (brood.fed > 0.3) {
          brood.progress += 1 / LARVA_DURATION;
        }
        if (brood.fed <= 0) brood.fed = 0;
        if (brood.progress >= 1) {
          brood.stage = BroodStage.Pupa;
          brood.progress = 0;
        }
        break;

      case BroodStage.Pupa:
        brood.progress += 1 / PUPA_DURATION;
        if (brood.progress >= 1) {
          // Emerge as new worker
          newAnts.push({ x: brood.pos.x, y: brood.pos.y });
          brood.progress = 999; // mark for removal
        }
        break;
    }
  }

  // Remove emerged brood
  state.brood = state.brood.filter((b) => b.progress < 999);

  // Spawn new ants
  for (const pos of newAnts) {
    createAnt(state, pos, AntCaste.Worker);
    state.stats.population++;
  }

  state.stats.broodCount = state.brood.length;
}
