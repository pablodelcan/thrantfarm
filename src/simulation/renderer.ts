import { ColonyState, CellType, AntState, AntCaste, BroodStage } from "./types";

// ─── Color Palette ───────────────────────────────────────────

const COLORS = {
  sky: "#1a1a2e",
  skyGradientBottom: "#16213e",
  surface: "#4a7c59",
  topsoil: "#5c3d2e",
  dirt: "#7b5b3a",
  clay: "#8b6914",
  rock: "#555555",
  sand: "#c2b280",
  air: "#0d0d1a",
  ant: "#cc3333",
  antCarrying: "#ff6644",
  queen: "#ffcc00",
  egg: "#fffff0",
  larva: "#ffe4c4",
  pupa: "#d2b48c",
  foodSurface: "#44cc44",
  foodStored: "#88aa44",
  pheromone: "rgba(100, 200, 255, ",
};

/**
 * Render the entire colony state to a canvas.
 */
export function renderColony(
  ctx: CanvasRenderingContext2D,
  state: ColonyState,
  canvasWidth: number,
  canvasHeight: number
): void {
  const { width, height, terrain, surfaceY } = state;
  const scaleX = canvasWidth / width;
  const scaleY = canvasHeight / height;

  // Clear
  ctx.fillStyle = COLORS.sky;
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);

  // Sky gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, surfaceY * scaleY);
  skyGrad.addColorStop(0, COLORS.sky);
  skyGrad.addColorStop(1, COLORS.skyGradientBottom);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, canvasWidth, surfaceY * scaleY);

  // Render terrain using imageData for performance
  const imageData = ctx.createImageData(canvasWidth, canvasHeight);
  const data = imageData.data;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const cell = terrain[y * width + x];
      if (cell === CellType.Air) continue; // skip air (already drawn sky/black)

      const rgb = cellToRGB(cell);
      // Add subtle noise for texture
      const noise = ((Math.sin(x * 7.3 + y * 13.7) * 0.5 + 0.5) * 15) - 7;

      // Scale to canvas pixels
      const px0 = Math.floor(x * scaleX);
      const py0 = Math.floor(y * scaleY);
      const px1 = Math.floor((x + 1) * scaleX);
      const py1 = Math.floor((y + 1) * scaleY);

      for (let py = py0; py < py1; py++) {
        for (let px = px0; px < px1; px++) {
          const idx = (py * canvasWidth + px) * 4;
          data[idx] = Math.max(0, Math.min(255, rgb[0] + noise));
          data[idx + 1] = Math.max(0, Math.min(255, rgb[1] + noise));
          data[idx + 2] = Math.max(0, Math.min(255, rgb[2] + noise));
          data[idx + 3] = 255;
        }
      }
    }
  }

  // Render pheromone trails
  for (let y = surfaceY; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const pVal = state.pheromones[y * width + x];
      if (pVal < 0.05) continue;
      const alpha = Math.min(0.3, pVal * 0.4);
      const px0 = Math.floor(x * scaleX);
      const py0 = Math.floor(y * scaleY);
      const px1 = Math.floor((x + 1) * scaleX);
      const py1 = Math.floor((y + 1) * scaleY);
      for (let py = py0; py < py1; py++) {
        for (let px = px0; px < px1; px++) {
          const idx = (py * canvasWidth + px) * 4;
          // Only tint air cells
          if (data[idx + 3] === 0 || terrain[y * width + x] === CellType.Air) {
            data[idx] = Math.min(255, (data[idx] || 13) + Math.round(80 * alpha));
            data[idx + 1] = Math.min(255, (data[idx + 1] || 13) + Math.round(180 * alpha));
            data[idx + 2] = Math.min(255, (data[idx + 2] || 26) + Math.round(220 * alpha));
            data[idx + 3] = 255;
          }
        }
      }
    }
  }

  ctx.putImageData(imageData, 0, 0);

  // ─── Render entities on top ───────────────────────────

  // Food items
  for (const food of state.food) {
    const sx = food.pos.x * scaleX;
    const sy = food.pos.y * scaleY;
    const size = Math.max(2, food.amount * 4 * scaleX);
    ctx.fillStyle = food.type === "surface" ? COLORS.foodSurface : COLORS.foodStored;
    ctx.beginPath();
    ctx.arc(sx, sy, size, 0, Math.PI * 2);
    ctx.fill();
  }

  // Brood
  for (const brood of state.brood) {
    const sx = brood.pos.x * scaleX;
    const sy = brood.pos.y * scaleY;
    let color: string;
    let size: number;
    switch (brood.stage) {
      case BroodStage.Egg:
        color = COLORS.egg;
        size = 1.5 * scaleX;
        break;
      case BroodStage.Larva:
        color = COLORS.larva;
        size = 2.5 * scaleX;
        break;
      case BroodStage.Pupa:
        color = COLORS.pupa;
        size = 3 * scaleX;
        break;
    }
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(sx, sy, size, size * 0.7, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Ants
  for (const ant of state.ants) {
    if (ant.state === AntState.Dead) continue;
    const sx = ant.pos.x * scaleX;
    const sy = ant.pos.y * scaleY;

    if (ant.caste === AntCaste.Queen) {
      // Queen is bigger and yellow
      ctx.fillStyle = COLORS.queen;
      const size = 4 * scaleX;
      ctx.beginPath();
      ctx.ellipse(sx, sy, size, size * 0.6, 0, 0, Math.PI * 2);
      ctx.fill();
      // Crown indicator
      ctx.fillStyle = "#ffee88";
      ctx.beginPath();
      ctx.arc(sx, sy - size * 0.8, size * 0.3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Worker ants
      const isCarrying = ant.carrying !== null;
      ctx.fillStyle = isCarrying ? COLORS.antCarrying : COLORS.ant;
      const size = 2 * scaleX;

      // Body (head + thorax + abdomen)
      ctx.beginPath();
      ctx.ellipse(sx, sy, size, size * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Head
      const headDir = ant.path.length > 0
        ? Math.atan2(ant.path[0].y - ant.pos.y, ant.path[0].x - ant.pos.x)
        : 0;
      ctx.beginPath();
      ctx.arc(
        sx + Math.cos(headDir) * size * 0.8,
        sy + Math.sin(headDir) * size * 0.4,
        size * 0.4,
        0,
        Math.PI * 2
      );
      ctx.fill();

      // Legs (subtle lines)
      ctx.strokeStyle = isCarrying ? COLORS.antCarrying : COLORS.ant;
      ctx.lineWidth = 0.5;
      for (let i = -1; i <= 1; i++) {
        const legAngle = headDir + Math.PI / 2 + i * 0.3;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(
          sx + Math.cos(legAngle) * size * 1.2,
          sy + Math.sin(legAngle) * size * 1.2
        );
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(
          sx - Math.cos(legAngle) * size * 1.2,
          sy - Math.sin(legAngle) * size * 1.2
        );
        ctx.stroke();
      }

      // Carried item indicator
      if (ant.carrying) {
        let carryColor = "#88cc44";
        if (ant.carrying === "sand") carryColor = COLORS.sand;
        else if (ant.carrying === "larva") carryColor = COLORS.larva;
        ctx.fillStyle = carryColor;
        ctx.beginPath();
        ctx.arc(
          sx + Math.cos(headDir) * size * 1.5,
          sy + Math.sin(headDir) * size * 0.7,
          size * 0.35,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
    }
  }

  // Chamber labels (subtle)
  ctx.font = `${Math.max(9, 10 * scaleX)}px monospace`;
  ctx.textAlign = "center";
  ctx.fillStyle = "rgba(255,255,255,0.25)";
  for (const ch of state.tunnels.chambers) {
    const label =
      ch.purpose === "queen"
        ? "\u265b"
        : ch.purpose === "food"
        ? "\u2618"
        : ch.purpose === "brood"
        ? "\u2740"
        : ch.purpose === "rest"
        ? "\u263d"
        : "\u2620";
    ctx.fillText(label, ch.center.x * scaleX, ch.center.y * scaleY + 3);
  }
}

function cellToRGB(cell: CellType): [number, number, number] {
  switch (cell) {
    case CellType.Surface:
      return [74, 124, 89];
    case CellType.Topsoil:
      return [92, 61, 46];
    case CellType.Dirt:
      return [123, 91, 58];
    case CellType.Clay:
      return [139, 105, 20];
    case CellType.Rock:
      return [85, 85, 85];
    case CellType.Sand:
      return [194, 178, 128];
    default:
      return [13, 13, 26];
  }
}
