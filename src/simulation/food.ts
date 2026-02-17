import { ColonyState, FoodItem } from "./types";

/**
 * Spawn surface food periodically (simulating fallen leaves, dead insects, etc.)
 */
export function spawnSurfaceFood(state: ColonyState): void {
  // Spawn food every ~200 ticks
  if (state.tick % 200 !== 0) return;

  const count = 1 + Math.floor(Math.random() * 3);
  for (let i = 0; i < count; i++) {
    const x = Math.floor(Math.random() * (state.width - 20)) + 10;
    const food: FoodItem = {
      id: state.nextId++,
      pos: { x, y: state.surfaceY - 2 },
      amount: 0.3 + Math.random() * 0.7,
      type: "surface",
    };
    state.food.push(food);
  }

  // Remove depleted food
  state.food = state.food.filter((f) => f.amount > 0);
}
