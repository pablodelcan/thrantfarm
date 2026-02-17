import {
  Ant,
  AntState,
  AntCaste,
  ColonyState,
  Vec2,
  BroodStage,
} from "./types";
import { findPath, randomNearby } from "./pathfinding";
import { isPassable, digCell, isSolid } from "./terrain";

/**
 * Create a new ant at the given position.
 */
export function createAnt(
  state: ColonyState,
  pos: Vec2,
  caste: AntCaste = AntCaste.Worker
): Ant {
  const ant: Ant = {
    id: state.nextId++,
    pos: { ...pos },
    target: null,
    path: [],
    state: AntState.Idle,
    caste,
    carrying: null,
    energy: 80 + Math.random() * 20,
    age: 0,
    stateTimer: 0,
  };
  state.ants.push(ant);
  return ant;
}

/**
 * Update all ants for one tick.
 */
export function updateAnts(state: ColonyState): void {
  for (const ant of state.ants) {
    if (ant.state === AntState.Dead) continue;
    ant.age++;
    ant.energy -= 0.01; // slow energy drain

    // Die of old age or starvation
    if (ant.energy <= 0 || (ant.caste === AntCaste.Worker && ant.age > 30000)) {
      ant.state = AntState.Dead;
      continue;
    }

    // Hunger check - go eat if very low energy
    if (ant.energy < 20 && ant.state !== AntState.Eating && ant.caste === AntCaste.Worker) {
      ant.state = AntState.Eating;
      ant.target = null;
      ant.path = [];
      ant.stateTimer = 0;
    }

    updateAntState(state, ant);
    moveAnt(state, ant);
  }

  // Remove long-dead ants periodically
  if (state.tick % 500 === 0) {
    state.ants = state.ants.filter(
      (a) => a.state !== AntState.Dead || state.tick - a.age < 200
    );
  }
}

function updateAntState(state: ColonyState, ant: Ant): void {
  ant.stateTimer++;
  const intelligence = state.intelligence / 100;
  const followAI = Math.random() < intelligence;

  if (ant.caste === AntCaste.Queen) {
    updateQueen(state, ant);
    return;
  }

  switch (ant.state) {
    case AntState.Idle:
      chooseNextTask(state, ant, followAI);
      break;
    case AntState.Digging:
      handleDigging(state, ant);
      break;
    case AntState.Hauling:
      handleHauling(state, ant);
      break;
    case AntState.Foraging:
      handleForaging(state, ant);
      break;
    case AntState.Returning:
      handleReturning(state, ant);
      break;
    case AntState.Nursing:
      handleNursing(state, ant);
      break;
    case AntState.Resting:
      handleResting(state, ant);
      break;
    case AntState.Eating:
      handleEating(state, ant);
      break;
    case AntState.Following:
      handleFollowing(state, ant);
      break;
  }
}

function chooseNextTask(state: ColonyState, ant: Ant, followAI: boolean): void {
  const directive = state.directive;
  const priority = followAI && directive ? directive.priority : null;

  // If AI says dig, go dig
  if (priority === "dig" || (!priority && Math.random() < 0.3)) {
    ant.state = AntState.Digging;
    ant.target = null;
    ant.stateTimer = 0;
    return;
  }

  // If AI says forage, go forage
  if (priority === "forage" || (!priority && Math.random() < 0.3)) {
    ant.state = AntState.Foraging;
    ant.target = null;
    ant.stateTimer = 0;
    return;
  }

  // If AI says nurse, go nurse
  if (priority === "nurse" || (!priority && Math.random() < 0.2)) {
    if (state.brood.some((b) => b.stage === BroodStage.Larva && b.fed < 0.8)) {
      ant.state = AntState.Nursing;
      ant.target = null;
      ant.stateTimer = 0;
      return;
    }
  }

  // If AI says rest
  if (priority === "rest" || (!priority && Math.random() < 0.1)) {
    ant.state = AntState.Resting;
    ant.stateTimer = 0;
    return;
  }

  // Default: follow nearby ants or wander
  if (Math.random() < 0.3) {
    ant.state = AntState.Following;
    ant.stateTimer = 0;
  } else {
    // Random wander - pick a random passable nearby spot
    const dest = randomNearby(state.terrain, state.width, state.height, ant.pos, 30);
    if (dest) {
      ant.target = dest;
      ant.path = findPath(state.terrain, state.width, state.height, ant.pos, dest, 200);
    }
    ant.stateTimer = 0;
  }
}

function handleDigging(state: ColonyState, ant: Ant): void {
  // Find a dig target
  if (!ant.target || ant.stateTimer > 300) {
    // Look for solid cells near tunnels
    const frontier = findNearbyDigTarget(state, ant.pos);
    if (frontier) {
      ant.target = frontier;
      // Path to adjacent passable cell
      const adjacent = getAdjacentPassable(state, frontier);
      if (adjacent) {
        ant.path = findPath(state.terrain, state.width, state.height, ant.pos, adjacent, 300);
      }
    } else {
      ant.state = AntState.Idle;
      ant.stateTimer = 0;
    }
    return;
  }

  // If close to target, dig
  const dist = distance(ant.pos, ant.target);
  if (dist < 2.5) {
    const dug = digCell(state.terrain, state.width, Math.round(ant.target.x), Math.round(ant.target.y));
    if (dug) {
      ant.carrying = "sand";
      ant.state = AntState.Hauling;
      ant.stateTimer = 0;
      // Drop sand at surface
      ant.target = { x: ant.pos.x, y: state.surfaceY - 2 };
      ant.path = findPath(state.terrain, state.width, state.height, ant.pos, ant.target, 300);
    } else {
      ant.target = null;
    }
  }
}

function handleHauling(state: ColonyState, ant: Ant): void {
  if (!ant.target) {
    ant.target = { x: ant.pos.x, y: state.surfaceY - 2 };
    ant.path = findPath(state.terrain, state.width, state.height, ant.pos, ant.target, 300);
  }

  // If reached surface, drop sand
  if (ant.pos.y <= state.surfaceY + 2 || ant.stateTimer > 400) {
    ant.carrying = null;
    ant.state = AntState.Idle;
    ant.stateTimer = 0;
    ant.target = null;
    ant.path = [];
  }
}

function handleForaging(state: ColonyState, ant: Ant): void {
  // Head to surface to find food
  if (!ant.target) {
    // Go to surface
    const surfaceX = Math.round(ant.pos.x + (Math.random() - 0.5) * 80);
    const clampedX = Math.max(5, Math.min(state.width - 5, surfaceX));
    ant.target = { x: clampedX, y: state.surfaceY - 1 };
    ant.path = findPath(state.terrain, state.width, state.height, ant.pos, ant.target, 400);
    return;
  }

  // If at surface, look for food
  if (ant.pos.y <= state.surfaceY + 3) {
    // Check for nearby food items
    const nearbyFood = state.food.find(
      (f) => f.type === "surface" && f.amount > 0 && distance(ant.pos, f.pos) < 15
    );
    if (nearbyFood) {
      nearbyFood.amount -= 0.2;
      if (nearbyFood.amount <= 0) {
        state.food = state.food.filter((f) => f.id !== nearbyFood.id);
      }
      ant.carrying = "food";
      ant.state = AntState.Returning;
      ant.target = null;
      ant.stateTimer = 0;
    } else if (ant.stateTimer > 200) {
      // Give up foraging
      ant.state = AntState.Idle;
      ant.target = null;
      ant.stateTimer = 0;
    }
  }

  if (ant.stateTimer > 500) {
    ant.state = AntState.Idle;
    ant.target = null;
    ant.stateTimer = 0;
  }
}

function handleReturning(state: ColonyState, ant: Ant): void {
  // Return food to food chamber
  if (!ant.target) {
    const foodChamber = state.tunnels.chambers.find((c) => c.purpose === "food");
    if (foodChamber) {
      ant.target = { ...foodChamber.center };
      ant.path = findPath(state.terrain, state.width, state.height, ant.pos, ant.target, 400);
    } else {
      // Just go underground
      ant.target = { x: ant.pos.x, y: state.surfaceY + 20 };
      ant.path = findPath(state.terrain, state.width, state.height, ant.pos, ant.target, 200);
    }
    return;
  }

  // If reached food chamber, deposit food
  if (distance(ant.pos, ant.target) < 8 || ant.stateTimer > 500) {
    if (ant.carrying === "food") {
      // Add stored food
      state.food.push({
        id: state.nextId++,
        pos: { x: ant.pos.x + (Math.random() - 0.5) * 4, y: ant.pos.y + (Math.random() - 0.5) * 2 },
        amount: 0.5,
        type: "stored",
      });
      state.stats.food += 0.5;
    }
    ant.carrying = null;
    ant.state = AntState.Idle;
    ant.target = null;
    ant.stateTimer = 0;
  }
}

function handleNursing(state: ColonyState, ant: Ant): void {
  // Find hungry larva
  const hungryLarva = state.brood.find(
    (b) => b.stage === BroodStage.Larva && b.fed < 0.8
  );
  if (!hungryLarva) {
    ant.state = AntState.Idle;
    ant.stateTimer = 0;
    return;
  }

  if (!ant.target) {
    ant.target = { ...hungryLarva.pos };
    ant.path = findPath(state.terrain, state.width, state.height, ant.pos, ant.target, 300);
  }

  // If near larva, feed it
  if (distance(ant.pos, hungryLarva.pos) < 4) {
    if (state.stats.food > 0.1) {
      hungryLarva.fed = Math.min(1, hungryLarva.fed + 0.15);
      state.stats.food -= 0.1;
    }
    ant.state = AntState.Idle;
    ant.target = null;
    ant.stateTimer = 0;
  }

  if (ant.stateTimer > 300) {
    ant.state = AntState.Idle;
    ant.target = null;
    ant.stateTimer = 0;
  }
}

function handleResting(state: ColonyState, ant: Ant): void {
  ant.energy = Math.min(100, ant.energy + 0.1);
  if (ant.stateTimer > 100 || ant.energy > 90) {
    ant.state = AntState.Idle;
    ant.stateTimer = 0;
  }
}

function handleEating(state: ColonyState, ant: Ant): void {
  // Find stored food
  const storedFood = state.food.find(
    (f) => f.type === "stored" && f.amount > 0
  );
  if (!storedFood) {
    ant.state = AntState.Idle;
    ant.stateTimer = 0;
    return;
  }

  if (!ant.target) {
    ant.target = { ...storedFood.pos };
    ant.path = findPath(state.terrain, state.width, state.height, ant.pos, ant.target, 300);
  }

  if (distance(ant.pos, storedFood.pos) < 5) {
    storedFood.amount -= 0.1;
    ant.energy = Math.min(100, ant.energy + 15);
    if (storedFood.amount <= 0) {
      state.food = state.food.filter((f) => f.id !== storedFood.id);
    }
    state.stats.food = Math.max(0, state.stats.food - 0.1);
    ant.state = AntState.Idle;
    ant.target = null;
    ant.stateTimer = 0;
  }

  if (ant.stateTimer > 300) {
    ant.state = AntState.Idle;
    ant.target = null;
    ant.stateTimer = 0;
  }
}

function handleFollowing(state: ColonyState, ant: Ant): void {
  // Follow nearest ant that's doing something useful
  const nearby = state.ants.find(
    (a) =>
      a.id !== ant.id &&
      a.state !== AntState.Dead &&
      a.state !== AntState.Idle &&
      a.state !== AntState.Following &&
      distance(a.pos, ant.pos) < 30
  );

  if (nearby && nearby.target) {
    const offset: Vec2 = {
      x: nearby.pos.x + (Math.random() - 0.5) * 6,
      y: nearby.pos.y + (Math.random() - 0.5) * 6,
    };
    if (isPassable(state.terrain, state.width, Math.round(offset.x), Math.round(offset.y))) {
      ant.target = offset;
      ant.path = findPath(state.terrain, state.width, state.height, ant.pos, offset, 100);
    }
  }

  if (ant.stateTimer > 80) {
    ant.state = AntState.Idle;
    ant.stateTimer = 0;
    ant.target = null;
  }
}

function updateQueen(state: ColonyState, ant: Ant): void {
  // Queen stays in queen chamber, lays eggs periodically
  const queenChamber = state.tunnels.chambers.find((c) => c.purpose === "queen");
  if (!queenChamber) return;

  // Move toward chamber center
  if (distance(ant.pos, queenChamber.center) > 5) {
    ant.target = { ...queenChamber.center };
    ant.path = findPath(state.terrain, state.width, state.height, ant.pos, ant.target, 200);
  }

  // Lay eggs periodically
  if (state.tick % 800 === 0 && state.stats.food > 1) {
    const eggPos = randomNearby(
      state.terrain, state.width, state.height / state.width,
      queenChamber.center, queenChamber.radiusX - 2
    );
    if (eggPos) {
      state.brood.push({
        id: state.nextId++,
        pos: eggPos,
        stage: BroodStage.Egg,
        progress: 0,
        fed: 0,
      });
      state.stats.food -= 0.5;
    }
  }
}

/**
 * Move ant along its path.
 */
function moveAnt(state: ColonyState, ant: Ant): void {
  if (ant.path.length === 0) return;

  const next = ant.path[0];
  const dx = next.x - ant.pos.x;
  const dy = next.y - ant.pos.y;
  const dist = Math.sqrt(dx * dx + dy * dy);
  const speed = ant.carrying ? 0.4 : 0.6;

  if (dist < speed) {
    ant.pos.x = next.x;
    ant.pos.y = next.y;
    ant.path.shift();
  } else {
    ant.pos.x += (dx / dist) * speed;
    ant.pos.y += (dy / dist) * speed;
  }

  // Deposit pheromones
  const px = Math.round(ant.pos.x);
  const py = Math.round(ant.pos.y);
  if (px >= 0 && px < state.width && py >= 0 && py < state.height) {
    const idx = py * state.width + px;
    state.pheromones[idx] = Math.min(1, state.pheromones[idx] + 0.05);
  }
}

// ─── Helpers ─────────────────────────────────────────

function distance(a: Vec2, b: Vec2): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
}

function findNearbyDigTarget(state: ColonyState, pos: Vec2): Vec2 | null {
  const { terrain, width, height } = state;
  let best: Vec2 | null = null;
  let bestDist = Infinity;

  // Search in a radius for solid cells next to air
  const searchRadius = 20;
  for (let dy = -searchRadius; dy <= searchRadius; dy++) {
    for (let dx = -searchRadius; dx <= searchRadius; dx++) {
      const x = Math.round(pos.x) + dx;
      const y = Math.round(pos.y) + dy;
      if (x < 1 || x >= width - 1 || y < state.surfaceY || y >= height - 1) continue;
      if (!isSolid(terrain, width, x, y)) continue;

      // Must be adjacent to passable
      let adjacentToAir = false;
      for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
        if (isPassable(terrain, width, nx, ny)) {
          adjacentToAir = true;
          break;
        }
      }
      if (!adjacentToAir) continue;

      const d = dx * dx + dy * dy;
      if (d < bestDist) {
        bestDist = d;
        best = { x, y };
      }
    }
  }
  return best;
}

function getAdjacentPassable(state: ColonyState, pos: Vec2): Vec2 | null {
  const { terrain, width } = state;
  for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
    const x = Math.round(pos.x) + dx;
    const y = Math.round(pos.y) + dy;
    if (isPassable(terrain, width, x, y)) {
      return { x, y };
    }
  }
  return null;
}
