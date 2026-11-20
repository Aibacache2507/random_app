"use client";

import React, { useEffect, useState } from "react";

interface Snowflake {
  id: number;
  left: string;
  size: number;
  duration: string;
  delay: string;
  opacity: number;
}

/**
 * Fondo de nieve cayendo suave y liviana en CSS puro (GPU-accelerated).
 * Optimizado para celulares (pocas partículas, pointer-events-none).
 */
export function SnowfallBackground() {
  const [flakes, setFlakes] = useState<Snowflake[]>([]);

  useEffect(() => {
    const generated: Snowflake[] = Array.from({ length: 24 }).map((_, i) => ({
      id: i,
      left: `${(i * 4.2 + (i % 3) * 1.5) % 100}%`,
      size: 4 + (i % 4) * 2.5,
      duration: `${10 + (i % 7) * 2.5}s`,
      delay: `-${(i % 10) * 1.4}s`,
      opacity: 0.25 + (i % 4) * 0.15,
    }));
    setFlakes(generated);
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      {flakes.map((flake) => (
        <span
          key={flake.id}
          className="snowflake-particle absolute top-[-20px] rounded-full bg-white"
          style={{
            left: flake.left,
            width: `${flake.size}px`,
            height: `${flake.size}px`,
            opacity: flake.opacity,
            animationDuration: flake.duration,
            animationDelay: flake.delay,
          }}
        />
      ))}
    </div>
  );
}
