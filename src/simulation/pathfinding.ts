import { Vec2 } from "./types";
import { isPassable } from "./terrain";

/**
 * Simple A* pathfinding on the terrain grid.
 * Returns path from start to goal, or empty array if unreachable.
 */
export function findPath(
  terrain: Uint8Array,
  width: number,
  height: number,
  start: Vec2,
  goal: Vec2,
  maxSteps: number = 500
): Vec2[] {
  const sx = Math.round(start.x);
  const sy = Math.round(start.y);
  const gx = Math.round(goal.x);
  const gy = Math.round(goal.y);

  if (sx === gx && sy === gy) return [{ x: gx, y: gy }];
  if (!isPassable(terrain, width, gx, gy)) return [];

  const key = (x: number, y: number) => y * width + x;
  const heuristic = (x: number, y: number) =>
    Math.abs(x - gx) + Math.abs(y - gy);

  interface Node {
    x: number;
    y: number;
    g: number;
    f: number;
    parent: Node | null;
  }

  const open: Node[] = [{ x: sx, y: sy, g: 0, f: heuristic(sx, sy), parent: null }];
  const closed = new Set<number>();
  let steps = 0;

  while (open.length > 0 && steps < maxSteps) {
    steps++;
    // Find node with lowest f
    let bestIdx = 0;
    for (let i = 1; i < open.length; i++) {
      if (open[i].f < open[bestIdx].f) bestIdx = i;
    }
    const current = open[bestIdx];
    open.splice(bestIdx, 1);

    if (current.x === gx && current.y === gy) {
      // Reconstruct path
      const path: Vec2[] = [];
      let n: Node | null = current;
      while (n) {
        path.unshift({ x: n.x, y: n.y });
        n = n.parent;
      }
      return path;
    }

    closed.add(key(current.x, current.y));

    // 8-directional neighbors
    for (const [dx, dy] of [
      [-1, 0], [1, 0], [0, -1], [0, 1],
      [-1, -1], [1, -1], [-1, 1], [1, 1],
    ]) {
      const nx = current.x + dx;
      const ny = current.y + dy;
      if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue;
      if (closed.has(key(nx, ny))) continue;
      if (!isPassable(terrain, width, nx, ny)) continue;

      const moveCost = dx !== 0 && dy !== 0 ? 1.414 : 1;
      const g = current.g + moveCost;
      const existing = open.find((n) => n.x === nx && n.y === ny);
      if (existing) {
        if (g < existing.g) {
          existing.g = g;
          existing.f = g + heuristic(nx, ny);
          existing.parent = current;
        }
      } else {
        open.push({ x: nx, y: ny, g, f: g + heuristic(nx, ny), parent: current });
      }
    }
  }

  return []; // no path found
}

/**
 * Get a random passable position near a point.
 */
export function randomNearby(
  terrain: Uint8Array,
  width: number,
  height: number,
  center: Vec2,
  radius: number
): Vec2 | null {
  for (let attempt = 0; attempt < 20; attempt++) {
    const x = Math.round(center.x + (Math.random() - 0.5) * radius * 2);
    const y = Math.round(center.y + (Math.random() - 0.5) * radius * 2);
    if (isPassable(terrain, width, x, y)) {
      return { x, y };
    }
  }
  return null;
}
