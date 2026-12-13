import React, { useMemo } from 'react';
import { useThemeStore } from '@/store/useThemeStore';

interface SnowflakeItem {
  id: number;
  left: string;
  size: number;
  duration: string;
  delay: string;
  drift: string;
  opacity: number;
  isCrystal: boolean;
}

const SNOWFLAKE_COUNT = 38;

const NewYearSnowfall: React.FC = () => {
  const { festiveMode } = useThemeStore();

  const flakes = useMemo<SnowflakeItem[]>(() => {
    return Array.from({ length: SNOWFLAKE_COUNT }, (_, i) => {
      // Deterministic-feeling spread with slight randomness
      const seed = (i * 37) % 100;
      const isCrystal = i % 4 === 0;
      return {
        id: i,
        left: `${(i * 2.63 + (seed % 5)) % 100}%`,
        size: isCrystal ? 11 + (i % 7) : 3 + (i % 5),
        duration: `${10 + (i % 9) * 1.4}s`,
        delay: `-${((i * 1.7) % 14).toFixed(1)}s`,
        drift: `${(i % 2 === 0 ? 1 : -1) * (18 + (i % 28))}px`,
        opacity: isCrystal ? 0.55 + (i % 3) * 0.12 : 0.4 + (i % 4) * 0.12,
        isCrystal,
      };
    });
  }, []);

  if (!festiveMode) return null;

  return (
    <div
      className="newyear-snow-layer"
      aria-hidden="true"
    >
      {flakes.map((flake) => (
        <span
          key={flake.id}
          className={flake.isCrystal ? 'newyear-flake newyear-flake-crystal' : 'newyear-flake newyear-flake-dot'}
          style={{
            left: flake.left,
            width: flake.isCrystal ? undefined : `${flake.size}px`,
            height: flake.isCrystal ? undefined : `${flake.size}px`,
            fontSize: flake.isCrystal ? `${flake.size}px` : undefined,
            opacity: flake.opacity,
            '--snow-duration': flake.duration,
            '--snow-delay': flake.delay,
            '--snow-drift': flake.drift,
          } as React.CSSProperties}
        >
          {flake.isCrystal ? '❄' : null}
        </span>
      ))}
    </div>
  );
};

export default NewYearSnowfall;
