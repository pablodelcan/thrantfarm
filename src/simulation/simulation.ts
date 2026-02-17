import {
  ColonyState,
  AntCaste,
  AntState,
  AIDirective,
} from "./types";
import { generateTerrain } from "./terrain";
import { createInitialNetwork, carveTunnels, planNewGallery, planNewChamber } from "./tunnels";
import { createAnt, updateAnts } from "./ants";
import { updateBrood } from "./brood";
import { spawnSurfaceFood } from "./food";

const SIM_WIDTH = 400;
const SIM_HEIGHT = 300;
const INITIAL_WORKERS = 15;

/**
 * Initialize a fresh colony state.
 */
export function initColony(): ColonyState {
  const { terrain, surfaceY } = generateTerrain(SIM_WIDTH, SIM_HEIGHT);
  const centerX = Math.floor(SIM_WIDTH / 2);

  const state: ColonyState = {
    terrain,
    width: SIM_WIDTH,
    height: SIM_HEIGHT,
    tunnels: createInitialNetwork(surfaceY, centerX),
    ants: [],
    brood: [],
    food: [],
    stats: {
      population: 0,
      food: 5,
      tunnelLength: 0,
      chambers: 2,
      broodCount: 0,
      age: 0,
    },
    intelligence: 50,
    directive: null,
    surfaceY,
    tick: 0,
    nextId: 1,
    pheromones: new Float32Array(SIM_WIDTH * SIM_HEIGHT),
  };

  // Carve initial tunnels
  carveTunnels(state);

  // Place queen in queen chamber
  const queenChamber = state.tunnels.chambers.find((c) => c.purpose === "queen");
  if (queenChamber) {
    createAnt(state, { ...queenChamber.center }, AntCaste.Queen);
    state.stats.population++;
  }

  // Place initial workers near entrance
  for (let i = 0; i < INITIAL_WORKERS; i++) {
    const pos = {
      x: centerX + (Math.random() - 0.5) * 10,
      y: surfaceY + 5 + Math.random() * 15,
    };
    createAnt(state, pos, AntCaste.Worker);
    state.stats.population++;
  }

  // Spawn initial surface food
  for (let i = 0; i < 8; i++) {
    const x = Math.floor(Math.random() * (SIM_WIDTH - 40)) + 20;
    state.food.push({
      id: state.nextId++,
      pos: { x, y: surfaceY - 2 },
      amount: 0.5 + Math.random() * 0.5,
      type: "surface",
    });
  }

  return state;
}

/**
 * Advance simulation by one tick.
 */
export function tickSimulation(state: ColonyState): void {
  state.tick++;
  state.stats.age = state.tick;

  // Decay pheromones
  for (let i = 0; i < state.pheromones.length; i++) {
    state.pheromones[i] *= 0.998;
  }

  // Core updates
  updateAnts(state);
  updateBrood(state);
  spawnSurfaceFood(state);

  // Colony auto-expansion: plan new tunnels/chambers periodically
  if (state.tick % 3000 === 0 && state.stats.population > 10) {
    const direction = Math.random() < 0.5 ? "left" : "right";
    const seg = planNewGallery(state, direction);
    // Sometimes add a chamber
    if (Math.random() < 0.6) {
      const purposes: Array<"brood" | "food" | "rest"> = ["brood", "food", "rest"];
      const purpose = purposes[Math.floor(Math.random() * purposes.length)];
      planNewChamber(state, purpose, seg.id);
      state.stats.chambers++;
    }
  }

  // Update stats
  state.stats.population = state.ants.filter((a) => a.state !== AntState.Dead).length;
  state.stats.tunnelLength = state.tunnels.segments.length;
  state.stats.food = Math.max(0, state.stats.food);
}

/**
 * Apply an AI directive to the colony.
 */
export function applyDirective(state: ColonyState, directive: AIDirective): void {
  state.directive = directive;

  // If directive says to expand, plan new tunnels
  if (directive.priority === "expand") {
    const direction = Math.random() < 0.5 ? "left" : "right";
    const seg = planNewGallery(state, direction);
    if (directive.chamberType) {
      planNewChamber(state, directive.chamberType, seg.id);
      state.stats.chambers++;
    }
  }
}

/**
 * Build a summary of colony state for the AI.
 */
export function getColonySummary(state: ColonyState): string {
  const workers = state.ants.filter(
    (a) => a.caste === AntCaste.Worker && a.state !== AntState.Dead
  );
  const stateCounts: Record<string, number> = {};
  for (const ant of workers) {
    stateCounts[ant.state] = (stateCounts[ant.state] || 0) + 1;
  }

  return JSON.stringify({
    tick: state.tick,
    population: state.stats.population,
    food: Math.round(state.stats.food * 10) / 10,
    brood: {
      total: state.brood.length,
      eggs: state.brood.filter((b) => b.stage === "egg").length,
      larvae: state.brood.filter((b) => b.stage === "larva").length,
      pupae: state.brood.filter((b) => b.stage === "pupa").length,
    },
    tunnels: state.tunnels.segments.length,
    chambers: state.tunnels.chambers.map((c) => c.purpose),
    workerStates: stateCounts,
    avgEnergy: Math.round(
      (workers.reduce((s, a) => s + a.energy, 0) / (workers.length || 1)) * 10
    ) / 10,
    intelligence: state.intelligence,
  });
}
