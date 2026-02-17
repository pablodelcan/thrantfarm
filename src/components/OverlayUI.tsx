"use client";

import { ColonyState, AntState, AntCaste } from "@/simulation/types";

interface Props {
  state: ColonyState | null;
  directive: string;
  intelligence: number;
  onIntelligenceChange: (value: number) => void;
  paused: boolean;
  onTogglePause: () => void;
  speed: number;
  onSpeedChange: (speed: number) => void;
}

export default function OverlayUI({
  state,
  directive,
  intelligence,
  onIntelligenceChange,
  paused,
  onTogglePause,
  speed,
  onSpeedChange,
}: Props) {
  if (!state) return null;

  const workers = state.ants.filter(
    (a) => a.caste === AntCaste.Worker && a.state !== AntState.Dead
  );
  const digging = workers.filter((a) => a.state === AntState.Digging).length;
  const foraging = workers.filter(
    (a) => a.state === AntState.Foraging || a.state === AntState.Returning
  ).length;
  const nursing = workers.filter((a) => a.state === AntState.Nursing).length;
  const idle = workers.filter(
    (a) => a.state === AntState.Idle || a.state === AntState.Following
  ).length;

  return (
    <div className="fixed inset-0 pointer-events-none z-10">
      {/* Title */}
      <div className="absolute top-4 left-1/2 -translate-x-1/2">
        <h1 className="text-xl font-bold tracking-widest text-white/60 uppercase">
          Antfarm
        </h1>
      </div>

      {/* Colony Stats - Top Left */}
      <div className="absolute top-4 left-4 bg-black/60 backdrop-blur-sm rounded-lg p-3 text-xs space-y-1 pointer-events-auto min-w-[180px]">
        <div className="text-white/80 font-bold text-sm mb-2">Colony</div>
        <StatRow label="Population" value={state.stats.population} />
        <StatRow label="Food" value={state.stats.food.toFixed(1)} />
        <StatRow label="Chambers" value={state.stats.chambers} />
        <StatRow label="Brood" value={state.stats.broodCount} />
        <StatRow label="Tick" value={state.tick} />
        <div className="border-t border-white/10 pt-1 mt-1">
          <div className="text-white/50 text-[10px] mb-1">Workers</div>
          <div className="flex gap-1 flex-wrap">
            <Tag label="Dig" count={digging} color="text-amber-400" />
            <Tag label="Forage" count={foraging} color="text-green-400" />
            <Tag label="Nurse" count={nursing} color="text-pink-400" />
            <Tag label="Idle" count={idle} color="text-white/40" />
          </div>
        </div>
      </div>

      {/* AI Directive - Bottom Center */}
      {directive && (
        <div className="absolute bottom-20 left-1/2 -translate-x-1/2 max-w-lg">
          <div className="bg-black/70 backdrop-blur-sm rounded-lg px-5 py-3 text-center">
            <div className="text-[10px] text-cyan-400/60 uppercase tracking-widest mb-1">
              Hive Mind Directive
            </div>
            <div className="text-white/80 text-sm italic leading-relaxed">
              &ldquo;{directive}&rdquo;
            </div>
          </div>
        </div>
      )}

      {/* Controls - Top Right */}
      <div className="absolute top-4 right-4 bg-black/60 backdrop-blur-sm rounded-lg p-3 text-xs space-y-3 pointer-events-auto min-w-[200px]">
        <div className="text-white/80 font-bold text-sm">Controls</div>

        {/* Pause/Play */}
        <button
          onClick={onTogglePause}
          className="w-full bg-white/10 hover:bg-white/20 text-white/80 rounded px-3 py-1.5 text-xs transition-colors"
        >
          {paused ? "\u25b6 Play" : "\u23f8 Pause"}
        </button>

        {/* Speed */}
        <div>
          <div className="flex justify-between text-white/50 mb-1">
            <span>Speed</span>
            <span>{speed}x</span>
          </div>
          <input
            type="range"
            min="1"
            max="5"
            step="1"
            value={speed}
            onChange={(e) => onSpeedChange(Number(e.target.value))}
            className="w-full accent-cyan-500"
          />
        </div>

        {/* Intelligence Slider */}
        <div>
          <div className="flex justify-between text-white/50 mb-1">
            <span>Intelligence</span>
            <span>{intelligence}</span>
          </div>
          <input
            type="range"
            min="0"
            max="100"
            step="1"
            value={intelligence}
            onChange={(e) => onIntelligenceChange(Number(e.target.value))}
            className="w-full accent-cyan-500"
          />
          <div className="flex justify-between text-[9px] text-white/30 mt-0.5">
            <span>Chaos</span>
            <span>Hive Mind</span>
          </div>
        </div>
      </div>

      {/* Legend - Bottom Left */}
      <div className="absolute bottom-4 left-4 bg-black/50 backdrop-blur-sm rounded-lg p-2 text-[10px] space-y-0.5">
        <LegendItem color="#cc3333" label="Worker" />
        <LegendItem color="#ffcc00" label="Queen" />
        <LegendItem color="#44cc44" label="Food (surface)" />
        <LegendItem color="#88aa44" label="Food (stored)" />
        <LegendItem color="#fffff0" label="Egg" />
        <LegendItem color="#ffe4c4" label="Larva" />
        <LegendItem color="#d2b48c" label="Pupa" />
      </div>
    </div>
  );
}

function StatRow({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex justify-between text-white/60">
      <span>{label}</span>
      <span className="text-white/90 font-mono">{value}</span>
    </div>
  );
}

function Tag({
  label,
  count,
  color,
}: {
  label: string;
  count: number;
  color: string;
}) {
  return (
    <span className={`${color} bg-white/5 rounded px-1.5 py-0.5`}>
      {label}: {count}
    </span>
  );
}

function LegendItem({ color, label }: { color: string; label: string }) {
  return (
    <div className="flex items-center gap-1.5 text-white/50">
      <span
        className="inline-block w-2.5 h-2.5 rounded-full"
        style={{ backgroundColor: color }}
      />
      <span>{label}</span>
    </div>
  );
}
