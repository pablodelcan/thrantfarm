import {
  Vec2,
  TunnelNetwork,
  TunnelSegment,
  Chamber,
  ColonyState,
} from "./types";
import { digCell, isSolid } from "./terrain";

let segIdCounter = 0;
let chamberIdCounter = 0;

function newSegId(): string {
  return `seg_${segIdCounter++}`;
}
function newChamberId(): string {
  return `ch_${chamberIdCounter++}`;
}

/**
 * Create initial tunnel network: entrance shaft from surface down,
 * one gallery branching off, and a queen chamber.
 */
export function createInitialNetwork(
  surfaceY: number,
  centerX: number
): TunnelNetwork {
  const entranceTop: Vec2 = { x: centerX, y: surfaceY };
  const shaftBottom: Vec2 = { x: centerX, y: surfaceY + 60 };

  const mainShaft: TunnelSegment = {
    id: newSegId(),
    from: entranceTop,
    to: shaftBottom,
    width: 3,
    type: "shaft",
  };

  // First gallery branching left at 30 degrees
  const gallery1End: Vec2 = {
    x: centerX - 50,
    y: surfaceY + 45,
  };
  const gallery1: TunnelSegment = {
    id: newSegId(),
    from: { x: centerX, y: surfaceY + 40 },
    to: gallery1End,
    width: 2,
    type: "gallery",
  };

  // Queen chamber at end of gallery
  const queenChamber: Chamber = {
    id: newChamberId(),
    center: { x: gallery1End.x - 8, y: gallery1End.y },
    radiusX: 12,
    radiusY: 8,
    purpose: "queen",
    connectedTo: gallery1.id,
  };

  // Second gallery branching right
  const gallery2End: Vec2 = {
    x: centerX + 45,
    y: surfaceY + 50,
  };
  const gallery2: TunnelSegment = {
    id: newSegId(),
    from: { x: centerX, y: surfaceY + 48 },
    to: gallery2End,
    width: 2,
    type: "gallery",
  };

  // Food storage chamber
  const foodChamber: Chamber = {
    id: newChamberId(),
    center: { x: gallery2End.x + 8, y: gallery2End.y },
    radiusX: 10,
    radiusY: 7,
    purpose: "food",
    connectedTo: gallery2.id,
  };

  return {
    segments: [mainShaft, gallery1, gallery2],
    chambers: [queenChamber, foodChamber],
    digQueue: [],
  };
}

/**
 * Carve tunnel network into terrain grid.
 */
export function carveTunnels(state: ColonyState): void {
  const { terrain, width, tunnels } = state;

  // Carve segments
  for (const seg of tunnels.segments) {
    carveSegment(terrain, width, seg);
  }

  // Carve chambers
  for (const ch of tunnels.chambers) {
    carveChamber(terrain, width, ch);
  }
}

function carveSegment(
  terrain: Uint8Array,
  width: number,
  seg: TunnelSegment
): void {
  const dx = seg.to.x - seg.from.x;
  const dy = seg.to.y - seg.from.y;
  const dist = Math.sqrt(dx * dx + dy * dy);
  const steps = Math.ceil(dist);

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const cx = Math.round(seg.from.x + dx * t);
    const cy = Math.round(seg.from.y + dy * t);

    // Carve a circle of radius = seg.width
    for (let oy = -seg.width; oy <= seg.width; oy++) {
      for (let ox = -seg.width; ox <= seg.width; ox++) {
        if (ox * ox + oy * oy <= seg.width * seg.width) {
          digCell(terrain, width, cx + ox, cy + oy);
        }
      }
    }
  }
}

function carveChamber(
  terrain: Uint8Array,
  width: number,
  ch: Chamber
): void {
  for (let oy = -ch.radiusY; oy <= ch.radiusY; oy++) {
    for (let ox = -ch.radiusX; ox <= ch.radiusX; ox++) {
      const nx = (ox / ch.radiusX) * (ox / ch.radiusX);
      const ny = (oy / ch.radiusY) * (oy / ch.radiusY);
      if (nx + ny <= 1) {
        digCell(terrain, width, ch.center.x + ox, ch.center.y + oy);
      }
    }
  }
}

/**
 * Plan a new tunnel extension from the network.
 */
export function planNewGallery(
  state: ColonyState,
  direction: "left" | "right",
  fromY?: number
): TunnelSegment {
  const { tunnels, surfaceY, width } = state;
  const mainShaft = tunnels.segments[0];
  const centerX = mainShaft.from.x;
  const startY = fromY ?? surfaceY + 30 + Math.random() * 30;
  const length = 30 + Math.random() * 30;
  const angle = direction === "left" ? -0.4 - Math.random() * 0.3 : 0.4 + Math.random() * 0.3;

  const endX = Math.max(10, Math.min(width - 10, centerX + Math.cos(angle) * length * (direction === "left" ? -1 : 1)));
  const endY = startY + Math.sin(Math.abs(angle)) * length * 0.3;

  const seg: TunnelSegment = {
    id: newSegId(),
    from: { x: centerX, y: startY },
    to: { x: Math.round(endX), y: Math.round(endY) },
    width: 2,
    type: "gallery",
  };

  tunnels.segments.push(seg);
  carveSegment(state.terrain, width, seg);
  return seg;
}

/**
 * Plan and carve a new chamber at the end of a gallery.
 */
export function planNewChamber(
  state: ColonyState,
  purpose: Chamber["purpose"],
  nearSegId?: string
): Chamber {
  const { tunnels, width } = state;
  const seg = nearSegId
    ? tunnels.segments.find((s) => s.id === nearSegId) ?? tunnels.segments[tunnels.segments.length - 1]
    : tunnels.segments[tunnels.segments.length - 1];

  const dx = seg.to.x - seg.from.x;
  const dir = dx >= 0 ? 1 : -1;

  const ch: Chamber = {
    id: newChamberId(),
    center: {
      x: Math.max(15, Math.min(width - 15, seg.to.x + dir * 10)),
      y: seg.to.y,
    },
    radiusX: 8 + Math.random() * 5,
    radiusY: 5 + Math.random() * 4,
    purpose,
    connectedTo: seg.id,
  };

  tunnels.chambers.push(ch);
  carveChamber(state.terrain, width, ch);
  return ch;
}

/**
 * Get dig targets - cells adjacent to air that are solid.
 */
export function getDigFrontier(state: ColonyState): Vec2[] {
  const { terrain, width, height } = state;
  const frontier: Vec2[] = [];

  if (state.tunnels.digQueue.length > 0) {
    return state.tunnels.digQueue;
  }

  // Find cells at tunnel edges that can still be dug
  for (let y = state.surfaceY; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (terrain[y * width + x] !== 0) continue; // skip non-air
      // Check neighbors - if any are solid, they're frontier
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        const nx = x + dx;
        const ny = y + dy;
        if (isSolid(terrain, width, nx, ny)) {
          frontier.push({ x: nx, y: ny });
        }
      }
    }
  }
  return frontier;
}
