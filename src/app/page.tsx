"use client";

import { useRef, useState, useEffect, useCallback } from "react";
import { ColonyState, AIDirective } from "@/simulation/types";
import { initColony, tickSimulation, applyDirective, getColonySummary } from "@/simulation/simulation";
import AntfarmCanvas from "@/components/AntfarmCanvas";
import OverlayUI from "@/components/OverlayUI";

const TICKS_PER_FRAME = 3;
const AI_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes

export default function Home() {
  const stateRef = useRef<ColonyState | null>(null);
  const [stats, setStats] = useState<ColonyState | null>(null);
  const [directiveMsg, setDirectiveMsg] = useState("");
  const [intelligence, setIntelligence] = useState(50);
  const [paused, setPaused] = useState(false);
  const [speed, setSpeed] = useState(2);
  const pausedRef = useRef(false);
  const speedRef = useRef(2);
  const lastAICall = useRef(0);

  // Initialize colony
  useEffect(() => {
    const colony = initColony();
    stateRef.current = colony;
    setStats({ ...colony });

    // Request initial directive
    fetchDirective(colony);
  }, []);

  // Sync refs
  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);
  useEffect(() => {
    speedRef.current = speed;
  }, [speed]);

  // Fetch AI directive
  const fetchDirective = useCallback(async (state: ColonyState) => {
    try {
      const summary = getColonySummary(state);
      const res = await fetch("/api/directive", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ colonySummary: summary }),
      });
      const directive: AIDirective = await res.json();
      if (stateRef.current) {
        applyDirective(stateRef.current, directive);
        setDirectiveMsg(directive.message);
      }
      lastAICall.current = Date.now();
    } catch (err) {
      console.error("Failed to fetch directive:", err);
    }
  }, []);

  // Main simulation loop
  useEffect(() => {
    let running = true;
    let lastTime = performance.now();

    const loop = () => {
      if (!running) return;

      const now = performance.now();
      const dt = now - lastTime;

      if (!pausedRef.current && stateRef.current && dt > 16) {
        lastTime = now;
        const tickCount = TICKS_PER_FRAME * speedRef.current;
        for (let i = 0; i < tickCount; i++) {
          stateRef.current.intelligence = intelligence;
          tickSimulation(stateRef.current);
        }

        // Update UI stats every ~10 frames
        if (stateRef.current.tick % 30 === 0) {
          setStats({ ...stateRef.current });
        }

        // Periodic AI directive call
        if (Date.now() - lastAICall.current > AI_INTERVAL_MS) {
          fetchDirective(stateRef.current);
        }
      }

      requestAnimationFrame(loop);
    };

    requestAnimationFrame(loop);
    return () => {
      running = false;
    };
  }, [intelligence, fetchDirective]);

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-black">
      <AntfarmCanvas stateRef={stateRef} />
      <OverlayUI
        state={stats}
        directive={directiveMsg}
        intelligence={intelligence}
        onIntelligenceChange={setIntelligence}
        paused={paused}
        onTogglePause={() => setPaused((p) => !p)}
        speed={speed}
        onSpeedChange={setSpeed}
      />
    </main>
  );
}
