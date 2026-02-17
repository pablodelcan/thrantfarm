import { CellType } from "./types";

/**
 * Generate terrain grid with soil layers and a wavy surface.
 */
export function generateTerrain(
  width: number,
  height: number
): { terrain: Uint8Array; surfaceY: number } {
  const terrain = new Uint8Array(width * height);
  // Surface at roughly 15% from the top
  const baseSurfaceY = Math.floor(height * 0.15);

  // Fill terrain
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      // Wavy surface using combined sine waves
      const surfaceOffset =
        Math.sin(x * 0.02) * 6 +
        Math.sin(x * 0.05) * 3 +
        Math.sin(x * 0.1) * 1.5;
      const localSurface = baseSurfaceY + surfaceOffset;

      if (y < localSurface - 1) {
        terrain[idx] = CellType.Air;
      } else if (y < localSurface + 1) {
        terrain[idx] = CellType.Surface;
      } else if (y < localSurface + 8) {
        terrain[idx] = CellType.Topsoil;
      } else if (y < height * 0.55) {
        // Dirt with occasional sand patches
        const noise =
          Math.sin(x * 0.08 + y * 0.06) * Math.cos(x * 0.03 - y * 0.04);
        terrain[idx] = noise > 0.7 ? CellType.Sand : CellType.Dirt;
      } else if (y < height * 0.8) {
        // Clay with rock veins
        const noise =
          Math.sin(x * 0.05 + y * 0.07) * Math.sin(x * 0.09 - y * 0.03);
        terrain[idx] = noise > 0.6 ? CellType.Rock : CellType.Clay;
      } else {
        // Deep rock
        terrain[idx] = CellType.Rock;
      }
    }
  }

  return { terrain, surfaceY: baseSurfaceY };
}

/** Check if a cell is solid (can be dug) */
export function isSolid(
  terrain: Uint8Array,
  width: number,
  x: number,
  y: number
): boolean {
  if (x < 0 || x >= width || y < 0 || y >= terrain.length / width)
    return true;
  const cell = terrain[y * width + x];
  return (
    cell !== CellType.Air &&
    cell !== CellType.Surface
  );
}

/** Check if a cell is passable (air or surface) */
export function isPassable(
  terrain: Uint8Array,
  width: number,
  x: number,
  y: number
): boolean {
  if (x < 0 || x >= width || y < 0 || y >= terrain.length / width)
    return false;
  const cell = terrain[y * width + x];
  return cell === CellType.Air || cell === CellType.Surface;
}

/** Dig out a cell - turn it to air */
export function digCell(
  terrain: Uint8Array,
  width: number,
  x: number,
  y: number
): boolean {
  if (x < 0 || x >= width || y < 0 || y >= terrain.length / width)
    return false;
  const idx = y * width + x;
  if (terrain[idx] === CellType.Rock) return false; // can't dig rock
  if (terrain[idx] === CellType.Air) return false; // already dug
  terrain[idx] = CellType.Air;
  return true;
}
