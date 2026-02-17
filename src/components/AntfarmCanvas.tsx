"use client";

import { useRef, useEffect, useCallback } from "react";
import { ColonyState } from "@/simulation/types";
import { renderColony } from "@/simulation/renderer";

interface Props {
  stateRef: React.MutableRefObject<ColonyState | null>;
}

export default function AntfarmCanvas({ stateRef }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animFrameRef = useRef<number>(0);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const state = stateRef.current;
    if (!canvas || !state) {
      animFrameRef.current = requestAnimationFrame(draw);
      return;
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Match canvas to window size
    if (canvas.width !== window.innerWidth || canvas.height !== window.innerHeight) {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    }

    renderColony(ctx, state, canvas.width, canvas.height);
    animFrameRef.current = requestAnimationFrame(draw);
  }, [stateRef]);

  useEffect(() => {
    animFrameRef.current = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(animFrameRef.current);
  }, [draw]);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 w-screen h-screen"
      style={{ imageRendering: "pixelated" }}
    />
  );
}
