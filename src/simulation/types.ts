// ─── Core Types ──────────────────────────────────────────────

export interface Vec2 {
  x: number;
  y: number;
}

// ─── Terrain ─────────────────────────────────────────────────

export enum CellType {
  Air = 0,
  Topsoil = 1,
  Dirt = 2,
  Clay = 3,
  Rock = 4,
  Sand = 5,
  Surface = 6,
}

// ─── Tunnel Network ──────────────────────────────────────────

export interface TunnelSegment {
  id: string;
  from: Vec2;
  to: Vec2;
  width: number;
  type: "shaft" | "gallery" | "branch";
}

export interface Chamber {
  id: string;
  center: Vec2;
  radiusX: number;
  radiusY: number;
  purpose: "queen" | "brood" | "food" | "rest" | "waste";
  connectedTo: string; // tunnel segment id
}

export interface TunnelNetwork {
  segments: TunnelSegment[];
  chambers: Chamber[];
  digQueue: Vec2[]; // cells queued for excavation
}

// ─── Ant States ──────────────────────────────────────────────

export enum AntState {
  Idle = "idle",
  Digging = "digging",
  Hauling = "hauling",
  Foraging = "foraging",
  Returning = "returning",
  Nursing = "nursing",
  Resting = "resting",
  Eating = "eating",
  Following = "following",
  Dead = "dead",
}

export enum AntCaste {
  Worker = "worker",
  Queen = "queen",
}

export interface Ant {
  id: number;
  pos: Vec2;
  target: Vec2 | null;
  path: Vec2[];
  state: AntState;
  caste: AntCaste;
  carrying: "food" | "sand" | "larva" | null;
  energy: number; // 0-100
  age: number; // ticks lived
  stateTimer: number;
}

// ─── Brood ───────────────────────────────────────────────────

export enum BroodStage {
  Egg = "egg",
  Larva = "larva",
  Pupa = "pupa",
}

export interface Brood {
  id: number;
  pos: Vec2;
  stage: BroodStage;
  progress: number; // 0-1 progress to next stage
  fed: number; // feeding level for larvae 0-1
}

// ─── Food ────────────────────────────────────────────────────

export interface FoodItem {
  id: number;
  pos: Vec2;
  amount: number; // 0-1
  type: "surface" | "stored";
}

// ─── Colony State ────────────────────────────────────────────

export interface ColonyStats {
  population: number;
  food: number;
  tunnelLength: number;
  chambers: number;
  broodCount: number;
  age: number; // total ticks
}

export interface AIDirective {
  priority: "dig" | "forage" | "nurse" | "expand" | "rest";
  message: string;
  timestamp: number;
  digTarget?: Vec2;
  chamberType?: Chamber["purpose"];
}

export interface ColonyState {
  terrain: Uint8Array; // flat grid of CellType
  width: number;
  height: number;
  tunnels: TunnelNetwork;
  ants: Ant[];
  brood: Brood[];
  food: FoodItem[];
  stats: ColonyStats;
  intelligence: number; // 0-100 slider
  directive: AIDirective | null;
  surfaceY: number; // y-level of surface
  tick: number;
  nextId: number;
  pheromones: Float32Array; // pheromone trail map
}
