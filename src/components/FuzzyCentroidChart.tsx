import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  evalOutputSet,
  FUZZY_OUTPUT_SETS,
  type FuzzyAlignmentResult,
  type FuzzyOutputSetName,
  type FuzzyRuleActivation,
} from '@/lib/kgRelevanceEngine';

interface Props {
  fuzzy: FuzzyAlignmentResult;
  highlightedRule?: FuzzyRuleActivation | null;
  compact?: boolean;
}

const SET_COLORS_LIGHT: Record<FuzzyOutputSetName, string> = {
  Distinct: '#94A3B8',
  Tangential: '#D9A066',
  Adjacent: '#C98478',
  Strong: '#5B9E91',
  Direct: '#5D84C4',
};

const SET_COLORS_DARK: Record<FuzzyOutputSetName, string> = {
  Distinct: '#9F9A90',
  Tangential: '#E0AF75',
  Adjacent: '#D97757',
  Strong: '#4EC4B4',
  Direct: '#74AEF7',
};

const SET_CENTERS: Record<FuzzyOutputSetName, number> = {
  Distinct: 9,
  Tangential: 33,
  Adjacent: 54,
  Strong: 76,
  Direct: 93,
};

/**
 * Interactive Mamdani Fuzzy Inference Visualization (Light Pastel + Claude Dark Mineral):
 * 1. Continuous fuzzy alignment gradient bar with Center of Gravity (z*) needle
 * 2. Interactive SVG aggregated membership envelope mu_agg(z) over z in [0, 100]
 */
export default function FuzzyCentroidChart({ fuzzy, highlightedRule = null, compact = false }: Props) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [hoverZ, setHoverZ] = useState<number | null>(null);
  const [isDark, setIsDark] = useState<boolean>(false);

  useEffect(() => {
    const sync = () => setIsDark(document.documentElement.dataset.theme === 'dark');
    sync();
    const obs = new MutationObserver(sync);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => obs.disconnect();
  }, []);

  const setColors = isDark ? SET_COLORS_DARK : SET_COLORS_LIGHT;

  const W = 440;
  const H = compact ? 132 : 162;
  const padL = 30;
  const padR = 14;
  const padT = 18;
  const padB = 26;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const toX = (z: number) => padL + (z / 100) * plotW;
  const toY = (mu: number) => padT + (1 - mu) * plotH;

  const refPaths = useMemo(() => {
    return FUZZY_OUTPUT_SETS.map((name) => {
      const pts: string[] = [];
      for (let z = 0; z <= 100; z += 2) {
        const mu = evalOutputSet(name, z);
        pts.push(`${z === 0 ? 'M' : 'L'}${toX(z).toFixed(1)},${toY(mu).toFixed(1)}`);
      }
      return { name, d: pts.join(' '), color: setColors[name] };
    });
  }, [plotW, plotH, setColors]);

  const aggAreaPath = useMemo(() => {
    const pts: string[] = [`M${toX(0).toFixed(1)},${toY(0).toFixed(1)}`];
    for (let z = 0; z <= 100; z++) {
      const mu = fuzzy.aggregatedCurve[z] ?? 0;
      pts.push(`L${toX(z).toFixed(1)},${toY(mu).toFixed(1)}`);
    }
    pts.push(`L${toX(100).toFixed(1)},${toY(0).toFixed(1)} Z`);
    return pts.join(' ');
  }, [fuzzy.aggregatedCurve, plotW, plotH]);

  const aggStrokePath = useMemo(() => {
    const pts: string[] = [];
    for (let z = 0; z <= 100; z++) {
      const mu = fuzzy.aggregatedCurve[z] ?? 0;
      pts.push(`${z === 0 ? 'M' : 'L'}${toX(z).toFixed(1)},${toY(mu).toFixed(1)}`);
    }
    return pts.join(' ');
  }, [fuzzy.aggregatedCurve, plotW, plotH]);

  const ruleHighlightPath = useMemo(() => {
    if (!highlightedRule) return '';
    const pts: string[] = [`M${toX(0).toFixed(1)},${toY(0).toFixed(1)}`];
    for (let z = 0; z <= 100; z++) {
      const mu = Math.min(highlightedRule.strength, evalOutputSet(highlightedRule.consequent, z));
      pts.push(`L${toX(z).toFixed(1)},${toY(mu).toFixed(1)}`);
    }
    pts.push(`L${toX(100).toFixed(1)},${toY(0).toFixed(1)} Z`);
    return pts.join(' ');
  }, [highlightedRule, plotW, plotH]);

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * W;
    const z = Math.round(((relX - padL) / plotW) * 100);
    setHoverZ(Math.max(0, Math.min(100, z)));
  };

  const inspectedZ = hoverZ !== null ? hoverZ : Math.round(fuzzy.centroidX);
  const inspectedMu = fuzzy.aggregatedCurve[inspectedZ] ?? 0;

  const activeMembershipsAtZ = useMemo(() => {
    return FUZZY_OUTPUT_SETS.map((name) => ({
      name,
      mu: evalOutputSet(name, inspectedZ),
      color: setColors[name],
    })).filter((m) => m.mu > 0.02);
  }, [inspectedZ, setColors]);

  const cx = toX(fuzzy.centroidX);
  const cy = toY(fuzzy.centroidY);

  const barGradient = isDark
    ? 'linear-gradient(90deg, #35332E 0%, #6E5438 28%, #7C4739 54%, #2E645C 76%, #355484 100%)'
    : 'linear-gradient(90deg, #E4E8EF 0%, #F5D7B8 28%, #EBB7AD 54%, #A9DCD1 76%, #A3C2F0 100%)';
  const needleColor = isDark ? '#F1EFE9' : '#334155';
  const gridStroke = isDark ? '#363430' : '#EDF2F7';
  const axisFill = isDark ? '#9F9A90' : '#94A3B8';
  const strokeBlue = isDark ? '#74AEF7' : '#5D84C4';
  const coralColor = isDark ? '#D97757' : '#C98478';
  const dropStroke = isDark ? '#D4CFC5' : '#475569';
  const dotOutline = isDark ? '#242320' : '#FFFFFF';

  return (
    <div className="space-y-3" data-fuzzy-centroid-chart="true">
      {/* 1. Continuous Fuzzy Relevance Gradient Bar with Centroid Marker */}
      <div className="space-y-1">
        <div className="relative pt-2 pb-1">
          <div
            className="h-3 w-full rounded-sm border"
            style={{
              borderColor: 'var(--rule)',
              background: barGradient,
            }}
            aria-label={`Fuzzy alignment gradient bar at ${fuzzy.centroidX.toFixed(1)}%`}
          />
          <div
            className="absolute top-0 bottom-0 flex flex-col items-center pointer-events-none transition-all duration-300"
            style={{ left: `calc(${Math.max(1, Math.min(99, fuzzy.centroidX))}% - 1px)` }}
          >
            <span
              className="w-0 h-0 border-l-[4px] border-r-[4px] border-t-[5px] border-l-transparent border-r-transparent"
              style={{ borderTopColor: needleColor }}
            />
            <span className="w-[2px] flex-1" style={{ backgroundColor: needleColor }} />
          </div>
        </div>
        <div className="flex items-center justify-between text-[9.5px] font-mono-data" style={{ color: 'var(--ink-muted)' }}>
          <span>Distinct</span>
          <span>Tangential</span>
          <span>Adjacent</span>
          <span>Strong</span>
          <span>Direct</span>
        </div>
      </div>

      {/* 2. Interactive SVG Mamdani Membership & Centroid Defuzzification Chart */}
      <div
        className="border p-2 space-y-1.5"
        style={{ borderColor: 'var(--rule)', backgroundColor: 'var(--bg-panel)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono-data">
          <span style={{ color: 'var(--ink-secondary)' }}>
            {hoverZ !== null ? (
              <>
                Inspecting <strong>z = {inspectedZ}%</strong> · μ<sub>agg</sub> ={' '}
                <strong>{inspectedMu.toFixed(2)}</strong>
              </>
            ) : (
              <>
                Centroid (CoG) <strong>z* = {fuzzy.centroidX.toFixed(1)}%</strong> · μ<sub>agg</sub>(z*) ={' '}
                <strong>{fuzzy.centroidY.toFixed(2)}</strong>
              </>
            )}
          </span>
          <span className="flex flex-wrap items-center gap-1.5">
            {activeMembershipsAtZ.map((m) => (
              <span key={m.name} style={{ color: m.color }}>
                {m.name}:{m.mu.toFixed(2)}
              </span>
            ))}
          </span>
        </div>

        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          className="block w-full h-auto cursor-crosshair select-none touch-none"
          role="img"
          aria-label={`Interactive Mamdani fuzzy membership chart with Center of Gravity centroid at ${fuzzy.centroidX.toFixed(1)} percent.`}
          onPointerMove={handlePointerMove}
          onPointerDown={handlePointerMove}
          onPointerLeave={() => setHoverZ(null)}
        >
          <defs>
            <linearGradient id="fuzzyPastelGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor={isDark ? '#4A4741' : '#CBD5E1'} stopOpacity={isDark ? '0.42' : '0.45'} />
              <stop offset="30%" stopColor={isDark ? '#9A7248' : '#F5D7B8'} stopOpacity={isDark ? '0.46' : '0.52'} />
              <stop offset="55%" stopColor={isDark ? '#B2604A' : '#EBB7AD'} stopOpacity={isDark ? '0.48' : '0.52'} />
              <stop offset="78%" stopColor={isDark ? '#3F8E83' : '#A9DCD1'} stopOpacity={isDark ? '0.50' : '0.56'} />
              <stop offset="100%" stopColor={isDark ? '#5482BF' : '#A3C2F0'} stopOpacity={isDark ? '0.54' : '0.60'} />
            </linearGradient>
          </defs>

          {[0, 0.5, 1].map((g) => (
            <g key={`gy-${g}`}>
              <line
                x1={padL}
                y1={toY(g)}
                x2={W - padR}
                y2={toY(g)}
                stroke={gridStroke}
                strokeWidth="1"
              />
              <text
                x={padL - 5}
                y={toY(g) + 3}
                textAnchor="end"
                fontSize="8.5"
                fill={axisFill}
                fontFamily="monospace"
              >
                {g.toFixed(1)}
              </text>
            </g>
          ))}

          {refPaths.map((rp) => (
            <g key={rp.name}>
              <path
                d={rp.d}
                fill="none"
                stroke={rp.color}
                strokeOpacity={isDark ? '0.62' : '0.52'}
                strokeWidth="1.2"
                strokeDasharray="3 2.5"
              />
              <text
                x={toX(SET_CENTERS[rp.name])}
                y={padT - 5}
                textAnchor="middle"
                fontSize="8"
                fill={rp.color}
                fontFamily="monospace"
              >
                {rp.name}
              </text>
            </g>
          ))}

          <path d={aggAreaPath} fill="url(#fuzzyPastelGrad)" />
          <path d={aggStrokePath} fill="none" stroke={strokeBlue} strokeWidth="1.5" />

          {ruleHighlightPath && (
            <path
              d={ruleHighlightPath}
              fill={isDark ? 'rgba(217, 119, 87, 0.34)' : 'rgba(235, 183, 173, 0.45)'}
              stroke={coralColor}
              strokeWidth="1.4"
            />
          )}

          {/* Centroid Drop-Line & Coral Marker */}
          <line
            x1={cx}
            y1={padT}
            x2={cx}
            y2={toY(0)}
            stroke={dropStroke}
            strokeWidth="1.3"
            strokeDasharray="3 2"
          />
          <circle cx={cx} cy={cy} r="4.2" fill={coralColor} stroke={dotOutline} strokeWidth="1.5" />

          {hoverZ !== null && (
            <g pointerEvents="none">
              <line
                x1={toX(hoverZ)}
                y1={padT}
                x2={toX(hoverZ)}
                y2={toY(0)}
                stroke={strokeBlue}
                strokeWidth="1"
                strokeOpacity="0.75"
              />
              <circle
                cx={toX(hoverZ)}
                cy={toY(inspectedMu)}
                r="3.2"
                fill={strokeBlue}
                stroke={dotOutline}
                strokeWidth="1.2"
              />
            </g>
          )}

          {[0, 25, 50, 75, 100].map((tick) => (
            <text
              key={`tx-${tick}`}
              x={toX(tick)}
              y={H - 7}
              textAnchor="middle"
              fontSize="8.5"
              fill={axisFill}
              fontFamily="monospace"
            >
              {tick}%
            </text>
          ))}
        </svg>

        <p className="m-0 text-[10px] font-ui" style={{ color: 'var(--ink-muted)' }}>
          Hover or drag across the curve to inspect membership degrees μ(z); hover any fired rule below to isolate its clipped output region.
        </p>
      </div>
    </div>
  );
}
