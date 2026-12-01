import { useEffect, useMemo, useState } from 'react';

const MAX_STEPS = 12;
const W_INIT = 0;
const W_OPT = 3;
const PRESETS = [
  { eta: 0.2, label: '0.2' },
  { eta: 1.0, label: '1.0' },
  { eta: 1.6, label: '1.6' },
  { eta: 2.0, label: '2.0' },
  { eta: 2.2, label: '2.2' },
];

interface StepPoint {
  step: number;
  w: number;
  loss: number;
}

function lossOf(w: number): number {
  return 0.5 * (w - W_OPT) * (w - W_OPT);
}

function classifyBehavior(eta: number): { label: string; note: string } {
  if (eta === 0) {
    return { label: 'No movement', note: 'Step size is zero; weights never update.' };
  }
  if (eta < 1) {
    return { label: 'Monotonic convergence', note: 'Approaches w* = 3 smoothly from one side.' };
  }
  if (Math.abs(eta - 1) < 1e-6) {
    return { label: 'One-step convergence', note: 'Lands directly on w* = 3 in a single update.' };
  }
  if (eta < 2) {
    return { label: 'Damped oscillation', note: 'Overshoots w* = 3 on each step, but amplitudes shrink.' };
  }
  if (Math.abs(eta - 2) < 1e-6) {
    return { label: 'Sustained oscillation', note: 'Bounces between w = 0 and w = 6 without reducing loss.' };
  }
  return { label: 'Divergent', note: 'Step size exceeds 2/L; updates overshoot farther each iteration.' };
}

export default function GradientDescentDemo() {
  const [eta, setEta] = useState<number>(0.2);
  const [currentStep, setCurrentStep] = useState<number>(6);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);

  const trajectory = useMemo<StepPoint[]>(() => {
    const pts: StepPoint[] = [];
    let w = W_INIT;
    for (let t = 0; t <= MAX_STEPS; t++) {
      pts.push({ step: t, w, loss: lossOf(w) });
      w = w - eta * (w - W_OPT);
    }
    return pts;
  }, [eta]);

  useEffect(() => {
    if (!isPlaying) return;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setCurrentStep(MAX_STEPS);
      setIsPlaying(false);
      return;
    }

    const timer = window.setInterval(() => {
      setCurrentStep((prev) => {
        if (prev >= MAX_STEPS) {
          setIsPlaying(false);
          return MAX_STEPS;
        }
        return prev + 1;
      });
    }, 240);
    return () => window.clearInterval(timer);
  }, [isPlaying]);

  const visiblePoints = trajectory.slice(0, currentStep + 1);
  const latest = visiblePoints[visiblePoints.length - 1];
  const behavior = classifyBehavior(eta);

  // Curve SVG coordinate system: w in [-3, 9], loss clamped to [0, 18]
  const wMin = -3;
  const wMax = 9;
  const lossMaxCurve = 18;
  const svgW = 360;
  const svgH = 210;
  const pad = { top: 16, right: 16, bottom: 28, left: 36 };
  const plotW = svgW - pad.left - pad.right;
  const plotH = svgH - pad.top - pad.bottom;

  const mapW = (w: number) => {
    const clamped = Math.max(wMin, Math.min(wMax, w));
    return pad.left + ((clamped - wMin) / (wMax - wMin)) * plotW;
  };
  const mapLossCurve = (loss: number) => {
    const clamped = Math.max(0, Math.min(lossMaxCurve, loss));
    return pad.top + plotH - (clamped / lossMaxCurve) * plotH;
  };

  const curvePath = useMemo(() => {
    const samples = 60;
    const parts: string[] = [];
    for (let i = 0; i <= samples; i++) {
      const w = wMin + (i / samples) * (wMax - wMin);
      const x = mapW(w);
      const y = mapLossCurve(lossOf(w));
      parts.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`);
    }
    return parts.join(' ');
  }, []);

  // Loss-by-iteration SVG coordinate system
  const lossChartMax = Math.max(6, Math.min(25, Math.max(...visiblePoints.map((p) => p.loss)) * 1.1));
  const mapStepX = (step: number) => pad.left + (step / MAX_STEPS) * plotW;
  const mapLossY = (loss: number) => {
    const clamped = Math.max(0, Math.min(lossChartMax, loss));
    return pad.top + plotH - (clamped / lossChartMax) * plotH;
  };

  const handleEtaChange = (nextEta: number) => {
    setIsPlaying(false);
    setEta(nextEta);
    setCurrentStep((prev) => (prev === 0 ? 6 : prev));
  };

  return (
    <div
      className="rounded-2xl border p-4 sm:p-5 space-y-4"
      style={{ borderColor: 'var(--rule)', backgroundColor: 'var(--bg-panel)' }}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <span className="micro-index">INTERACTIVE DEMO</span>
          <h4 className="m-0 mt-0.5 font-subheading text-base font-semibold" style={{ color: 'var(--ink-primary)' }}>
            Learning-rate step size on f(w) = 0.5(w − 3)²
          </h4>
        </div>
        <span className="text-xs font-mono" style={{ color: 'var(--ink-muted)' }}>
          w₀ = 0 · w* = 3 · wₜ₊₁ = wₜ − η(wₜ − 3)
        </span>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex-1 min-w-[210px] space-y-1.5">
          <div className="flex items-center justify-between text-xs font-mono">
            <label htmlFor="gd-eta-slider" style={{ color: 'var(--ink-secondary)' }}>
              Learning rate (η)
            </label>
            <span className="font-semibold" style={{ color: 'var(--ink-primary)' }}>
              {eta.toFixed(2)}
            </span>
          </div>
          <input
            id="gd-eta-slider"
            type="range"
            min={0}
            max={2.5}
            step={0.05}
            value={eta}
            onChange={(e) => handleEtaChange(parseFloat(e.target.value))}
            className="w-full accent-[var(--accent)] cursor-pointer"
          />
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            {PRESETS.map((p) => {
              const active = Math.abs(eta - p.eta) < 1e-6;
              return (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => handleEtaChange(p.eta)}
                  aria-pressed={active}
                  className="teaching-chip-btn"
                  style={{
                    borderColor: active ? 'var(--accent)' : 'var(--rule)',
                    backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                    color: active ? 'var(--accent)' : 'var(--ink-secondary)',
                  }}
                >
                  η = {p.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setCurrentStep((prev) => Math.min(MAX_STEPS, prev + 1));
            }}
            disabled={currentStep >= MAX_STEPS}
            className="teaching-chip-btn disabled:opacity-40"
            style={{ borderColor: 'var(--rule)', color: 'var(--ink-primary)' }}
          >
            Step
          </button>
          <button
            type="button"
            onClick={() => {
              if (currentStep >= MAX_STEPS) setCurrentStep(0);
              setIsPlaying((p) => !p);
            }}
            className="teaching-chip-btn"
            style={{
              borderColor: 'var(--accent)',
              backgroundColor: 'var(--accent-soft)',
              color: 'var(--accent)',
            }}
          >
            {isPlaying ? 'Pause' : 'Play'}
          </button>
          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setCurrentStep(0);
            }}
            className="teaching-chip-btn"
            style={{ borderColor: 'var(--rule)', color: 'var(--ink-secondary)' }}
          >
            Reset
          </button>
        </div>
      </div>

      {/* Status bar */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs"
        style={{ borderColor: 'var(--rule)', backgroundColor: 'var(--bg-page)' }}
        aria-live="polite"
      >
        <div>
          <strong style={{ color: 'var(--ink-primary)' }}>{behavior.label}:</strong>{' '}
          <span style={{ color: 'var(--ink-secondary)' }}>{behavior.note}</span>
        </div>
        <div className="font-mono" style={{ color: 'var(--ink-muted)' }}>
          t = {latest.step}/{MAX_STEPS} · w = {latest.w.toFixed(2)} · f(w) = {latest.loss.toFixed(2)}
        </div>
      </div>

      {/* Dual SVGs */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* Chart 1: f(w) curve + trajectory */}
        <figure className="m-0 space-y-1">
          <figcaption className="text-xs font-ui" style={{ color: 'var(--ink-muted)' }}>
            Objective curve f(w) and update path
          </figcaption>
          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            className="w-full h-auto rounded-xl border"
            style={{ borderColor: 'var(--rule)', backgroundColor: 'var(--bg-page)' }}
            role="img"
            aria-label={`Quadratic loss curve showing ${behavior.label} at learning rate ${eta.toFixed(2)}`}
          >
            {/* Axes */}
            <line x1={pad.left} y1={pad.top + plotH} x2={pad.left + plotW} y2={pad.top + plotH} stroke="var(--rule)" />
            <line x1={pad.left} y1={pad.top} x2={pad.left} y2={pad.top + plotH} stroke="var(--rule)" />
            {/* Optimal line w* = 3 */}
            <line
              x1={mapW(W_OPT)}
              y1={pad.top}
              x2={mapW(W_OPT)}
              y2={pad.top + plotH}
              stroke="var(--teaching-chart-green-stroke)"
              strokeDasharray="3 3"
              opacity={0.7}
            />
            {/* Quadratic curve */}
            <path
              d={curvePath}
              fill="none"
              stroke="var(--teaching-chart-blue-stroke)"
              strokeWidth={2}
            />
            {/* Trajectory segments */}
            {visiblePoints.length > 1 && (
              <polyline
                fill="none"
                stroke="var(--teaching-chart-terracotta-stroke)"
                strokeWidth={1.75}
                strokeDasharray="4 2"
                points={visiblePoints.map((p) => `${mapW(p.w).toFixed(1)},${mapLossCurve(p.loss).toFixed(1)}`).join(' ')}
              />
            )}
            {/* Trajectory dots */}
            {visiblePoints.map((p, idx) => (
              <circle
                key={p.step}
                cx={mapW(p.w)}
                cy={mapLossCurve(p.loss)}
                r={idx === visiblePoints.length - 1 ? 4.5 : 2.8}
                fill={
                  idx === visiblePoints.length - 1
                    ? 'var(--teaching-chart-terracotta-stroke)'
                    : 'var(--teaching-chart-terracotta)'
                }
                stroke="var(--teaching-chart-terracotta-stroke)"
                strokeWidth={1.2}
              />
            ))}
            {/* Axis labels */}
            <text x={mapW(0)} y={svgH - 8} fontSize="10" textAnchor="middle" fill="var(--ink-muted)">0</text>
            <text x={mapW(3)} y={svgH - 8} fontSize="10" textAnchor="middle" fill="var(--teaching-chart-green-stroke)">w*=3</text>
            <text x={mapW(6)} y={svgH - 8} fontSize="10" textAnchor="middle" fill="var(--ink-muted)">6</text>
            <text x={pad.left - 6} y={pad.top + 8} fontSize="10" textAnchor="end" fill="var(--ink-muted)">18</text>
            <text x={pad.left - 6} y={pad.top + plotH} fontSize="10" textAnchor="end" fill="var(--ink-muted)">0</text>
          </svg>
        </figure>

        {/* Chart 2: Loss by iteration */}
        <figure className="m-0 space-y-1">
          <figcaption className="text-xs font-ui" style={{ color: 'var(--ink-muted)' }}>
            Loss f(wₜ) across iterations
          </figcaption>
          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            className="w-full h-auto rounded-xl border"
            style={{ borderColor: 'var(--rule)', backgroundColor: 'var(--bg-page)' }}
            role="img"
            aria-label={`Loss over ${currentStep} iterations for learning rate ${eta.toFixed(2)}`}
          >
            <line x1={pad.left} y1={pad.top + plotH} x2={pad.left + plotW} y2={pad.top + plotH} stroke="var(--rule)" />
            <line x1={pad.left} y1={pad.top} x2={pad.left} y2={pad.top + plotH} stroke="var(--rule)" />
            {visiblePoints.length > 1 && (
              <polyline
                fill="none"
                stroke="var(--teaching-chart-blue-stroke)"
                strokeWidth={2}
                points={visiblePoints.map((p) => `${mapStepX(p.step).toFixed(1)},${mapLossY(p.loss).toFixed(1)}`).join(' ')}
              />
            )}
            {visiblePoints.map((p, idx) => (
              <circle
                key={p.step}
                cx={mapStepX(p.step)}
                cy={mapLossY(p.loss)}
                r={idx === visiblePoints.length - 1 ? 4.2 : 2.6}
                fill={
                  idx === visiblePoints.length - 1
                    ? 'var(--teaching-chart-blue-stroke)'
                    : 'var(--teaching-chart-blue)'
                }
                stroke="var(--teaching-chart-blue-stroke)"
                strokeWidth={1.2}
              />
            ))}
            <text x={mapStepX(0)} y={svgH - 8} fontSize="10" textAnchor="middle" fill="var(--ink-muted)">0</text>
            <text x={mapStepX(6)} y={svgH - 8} fontSize="10" textAnchor="middle" fill="var(--ink-muted)">6</text>
            <text x={mapStepX(12)} y={svgH - 8} fontSize="10" textAnchor="middle" fill="var(--ink-muted)">12</text>
            <text x={pad.left - 6} y={pad.top + 8} fontSize="10" textAnchor="end" fill="var(--ink-muted)">
              {lossChartMax.toFixed(0)}
            </text>
            <text x={pad.left - 6} y={pad.top + plotH} fontSize="10" textAnchor="end" fill="var(--ink-muted)">0</text>
          </svg>
        </figure>
      </div>

      {/* Accessible table */}
      <details className="text-sm">
        <summary className="cursor-pointer font-ui text-xs" style={{ color: 'var(--ink-muted)' }}>
          View iteration values as table
        </summary>
        <div className="teaching-table-wrap mt-2">
          <table className="teaching-table">
            <thead>
              <tr>
                <th scope="col">Iteration (t)</th>
                <th scope="col">Weight (wₜ)</th>
                <th scope="col">Loss f(wₜ)</th>
              </tr>
            </thead>
            <tbody>
              {visiblePoints.map((p) => (
                <tr key={p.step}>
                  <td className="font-mono">{p.step}</td>
                  <td className="font-mono">{p.w.toFixed(4)}</td>
                  <td className="font-mono">{p.loss.toFixed(4)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
