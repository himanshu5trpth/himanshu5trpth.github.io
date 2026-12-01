import React, { Component, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import * as THREE from 'three';
import type { DenseKnowledgeGraph, DenseKgNode, OntologyData } from '@/lib/content';
import {
  analyzeIdeaAgainstKG,
  buildRelevanceIndex,
  ENGINE_SPECIFICATION,
  findShortestPath,
  type FuzzyRuleActivation,
  type IdeaAnalysisResult,
  type ShortestPathResult,
} from '@/lib/kgRelevanceEngine';
import FuzzyCentroidChart from '@/components/FuzzyCentroidChart';

interface Props {
  graph: DenseKnowledgeGraph;
  ontology?: OntologyData;
  sampleQueries?: string[];
  sampleEntities?: string[];
  compactTeaserOnly?: boolean;
}

const MYCIN_ARCHIVE_URL = 'https://www.shortliffe.net/Buchanan-Shortliffe-1984/MYCIN%20Book.htm';

const FILTER_TYPES = [
  'All',
  'Paper',
  'Method',
  'Concept',
  'Finding',
  'Limitation',
  'Evidence Gate',
  'Dataset / Standard',
  'World Type',
] as const;

const EXAMPLE_IDEAS = [
  'Preventing medical sycophancy and hallucination in clinical LLMs',
  'Neuro-symbolic fuzzy logic for ICU sepsis guideline compliance',
  'Attribute-based access control and privacy for clinical agents',
  'Maximum entropy reliability in cyber-physical infrastructure',
] as const;

const EXAMPLE_ENTITIES = [
  'MIMIC-IV',
  'Medical Sycophancy',
  'Sugeno fuzzy inference',
  'Gated Activation Steering (ITI)',
  'Agent Independence Index (AII)',
  'BarkPlug',
] as const;

const TYPE_HEX_LIGHT: Record<string, string> = {
  Paper: '#0B4EA2',
  'World Type': '#1D4ED8',
  'Research Area': '#1E3A8A',
  Concept: '#0F766E',
  Method: '#4F46E5',
  'Evidence Gate': '#7C3AED',
  Limitation: '#B91C1C',
  'Open Problem': '#B45309',
  'Open Direction': '#D97706',
  Finding: '#0369A1',
  Contribution: '#0284C7',
  'Dataset / Standard': '#047857',
  Artifact: '#475569',
  'Metric / Evidence': '#0E7490',
  'Technical Term': '#64748B',
  Author: '#6B7280',
  Venue: '#52525B',
  Timeline: '#71717A',
  System: '#334155',
};

const TYPE_HEX_DARK: Record<string, string> = {
  Paper: '#74AEF7',
  'World Type': '#60A5FA',
  'Research Area': '#818CF8',
  Concept: '#4EC4B4',
  Method: '#A5B4FC',
  'Evidence Gate': '#C084FC',
  Limitation: '#F87171',
  'Open Problem': '#FBBF24',
  'Open Direction': '#F59E0B',
  Finding: '#38BDF8',
  Contribution: '#7DD3FC',
  'Dataset / Standard': '#34D399',
  Artifact: '#CBD5E1',
  'Metric / Evidence': '#22D3EE',
  'Technical Term': '#94A3B8',
  Author: '#9CA3AF',
  Venue: '#A1A1AA',
  Timeline: '#A1A1AA',
  System: '#CBD5E1',
};

function getColorHex(type: string, isDark = false): string {
  const map = isDark ? TYPE_HEX_DARK : TYPE_HEX_LIGHT;
  return map[type] || (isDark ? '#CBD5E1' : '#475569');
}

interface ErrorBoundaryState {
  hasError: boolean;
}

class SphereErrorBoundary extends Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false };
  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

interface AdjacencyItem {
  nodeIdx: number;
  relation: string;
}

function createCircleSpriteTexture(): THREE.CanvasTexture {
  const size = 64;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2 - 2);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.68, 'rgba(255,255,255,0.95)');
  grad.addColorStop(0.88, 'rgba(255,255,255,0.35)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function computeFitCameraZ(width: number, height: number, fovDeg = 40, sphereRadius = 2.42): number {
  const aspect = Math.max(0.4, width / Math.max(1, height));
  const halfFovV = THREE.MathUtils.degToRad(fovDeg * 0.5);
  const halfFovH = Math.atan(Math.tan(halfFovV) * aspect);
  const distV = sphereRadius / Math.sin(halfFovV);
  const distH = sphereRadius / Math.sin(halfFovH);
  return Math.max(distV, distH) * 1.08;
}

const INITIAL_YAW = 0.4;
const INITIAL_PITCH = 0.16;

export default function ResearchOntologySphere({
  graph,
  ontology,
  sampleQueries,
  sampleEntities,
  compactTeaserOnly = false,
}: Props) {
  const activeSampleQueries =
    sampleQueries && sampleQueries.length > 0 ? sampleQueries : [...EXAMPLE_IDEAS];
  const activeSampleEntities =
    sampleEntities && sampleEntities.length > 0 ? sampleEntities : [...EXAMPLE_ENTITIES];
  const shellRef = useRef<HTMLDivElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [filterType, setFilterType] = useState<string>('All');
  const [searchText, setSearchText] = useState<string>('');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [pinnedIdx, setPinnedIdx] = useState<number | null>(null);
  const [useFlatIndex, setUseFlatIndex] = useState<boolean>(false);
  const [webglFailed, setWebglFailed] = useState<boolean>(false);
  const [reducedMotion, setReducedMotion] = useState<boolean>(false);
  const [isDark, setIsDark] = useState<boolean>(false);
  const isDarkRef = useRef<boolean>(false);

  // Expanded modal & right-hand panel state
  const [isExpanded, setIsExpanded] = useState<boolean>(false);
  const [mobileControlsOpen, setMobileControlsOpen] = useState<boolean>(false);
  const [entitySuggestionsOpen, setEntitySuggestionsOpen] = useState<boolean>(false);
  const [ideaSuggestionsOpen, setIdeaSuggestionsOpen] = useState<boolean>(false);
  const entitySearchWrapRef = useRef<HTMLDivElement | null>(null);
  const ideaFormWrapRef = useRef<HTMLDivElement | null>(null);
  const [portalMounted, setPortalMounted] = useState<boolean>(false);
  const [studioMode, setStudioMode] = useState<'matcher' | 'path' | 'rules'>('matcher');
  const [rulesSubTab, setRulesSubTab] = useState<'rules' | 'fuzzy' | 'json'>('rules');
  const [copiedJson, setCopiedJson] = useState<boolean>(false);
  const [showInlinePath, setShowInlinePath] = useState<boolean>(false);

  // Idea Matcher state
  const [ideaInput, setIdeaInput] = useState<string>('');
  const [analysis, setAnalysis] = useState<IdeaAnalysisResult | null>(null);
  const [showFuzzyTrace, setShowFuzzyTrace] = useState<boolean>(true);
  const [hoveredRule, setHoveredRule] = useState<FuzzyRuleActivation | null>(null);
  const [activeResultTab, setActiveResultTab] = useState<'papers' | 'nodes'>('papers');

  // Shortest Path Finder state (Start A -> Target B, inspired by healthcare-world-model-kg)
  const [pathStartIdx, setPathStartIdx] = useState<number | null>(null);
  const [pathEndIdx, setPathEndIdx] = useState<number | null>(null);
  const [pathStartQuery, setPathStartQuery] = useState<string>('');
  const [pathEndQuery, setPathEndQuery] = useState<string>('');
  const [pathResult, setPathResult] = useState<ShortestPathResult | null>(null);

  useEffect(() => {
    setPortalMounted(true);
    const syncTheme = () => {
      const dark = document.documentElement.dataset.theme === 'dark';
      isDarkRef.current = dark;
      setIsDark(dark);
    };
    syncTheme();
    const obs = new MutationObserver(syncTheme);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setReducedMotion(true);
      setUseFlatIndex(true);
    }
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    if (!isExpanded || typeof window === 'undefined') return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsExpanded(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isExpanded]);

  useEffect(() => {
    if (!entitySuggestionsOpen && !ideaSuggestionsOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (entitySuggestionsOpen && entitySearchWrapRef.current && target && !entitySearchWrapRef.current.contains(target)) {
        setEntitySuggestionsOpen(false);
      }
      if (ideaSuggestionsOpen && ideaFormWrapRef.current && target && !ideaFormWrapRef.current.contains(target)) {
        setIdeaSuggestionsOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setEntitySuggestionsOpen(false);
        setIdeaSuggestionsOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [entitySuggestionsOpen, ideaSuggestionsOpen]);

  const indexed = useMemo(() => {
    const idToIdx = new Map<string, number>();
    graph.nodes.forEach((n, i) => idToIdx.set(n.id, i));

    const inAdj: AdjacencyItem[][] = Array.from({ length: graph.nodes.length }, () => []);
    const outAdj: AdjacencyItem[][] = Array.from({ length: graph.nodes.length }, () => []);
    const edgePairs: { s: number; t: number; relation: string }[] = [];

    for (const e of graph.edges) {
      const s = idToIdx.get(e.source);
      const t = idToIdx.get(e.target);
      if (s === undefined || t === undefined || s === t) continue;
      outAdj[s].push({ nodeIdx: t, relation: e.relation });
      inAdj[t].push({ nodeIdx: s, relation: e.relation });
      edgePairs.push({ s, t, relation: e.relation });
    }

    // Multi-shell spherical layout so zooming inside reveals concentric layers of entities & relations
    const positions = new Float32Array(graph.nodes.length * 3);
    const n = Math.max(1, graph.nodes.length);
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < graph.nodes.length; i++) {
      const degree = inAdj[i].length + outAdj[i].length;
      const radius = degree >= 8 ? 2.28 : degree >= 4 ? 2.08 : 1.88;
      const y = 1 - ((i + 0.5) / n) * 2;
      const rAtY = Math.sqrt(Math.max(0, 1 - y * y));
      const theta = goldenAngle * i;
      positions[i * 3] = Math.cos(theta) * rAtY * radius;
      positions[i * 3 + 1] = y * radius;
      positions[i * 3 + 2] = Math.sin(theta) * rAtY * radius;
    }

    // Pick ~88 evenly distributed directed edges for ambient travelling light pulses
    const pulseEdges: { s: number; t: number; phase: number; speed: number; paletteSlot: number }[] = [];
    const stride = Math.max(1, Math.floor(edgePairs.length / 88));
    for (let i = 0; i < edgePairs.length && pulseEdges.length < 88; i += stride) {
      const ep = edgePairs[i];
      const phase = ((i * 0.6180339887) % 1 + 1) % 1;
      const speed = 0.24 + ((i * 17) % 11) * 0.022;
      pulseEdges.push({ s: ep.s, t: ep.t, phase, speed, paletteSlot: pulseEdges.length % 3 });
    }

    return { idToIdx, inAdj, outAdj, edgePairs, positions, pulseEdges };
  }, [graph]);

  // Automatic BFS shortest path whenever both Start (A) and Target (B) are selected
  useEffect(() => {
    if (pathStartIdx !== null && pathEndIdx !== null) {
      const res = findShortestPath(indexed.inAdj, indexed.outAdj, pathStartIdx, pathEndIdx);
      setPathResult(res);
      if (res.found && res.nodeIndices.length > 0) {
        focusNodeRef.current(res.nodeIndices[Math.floor(res.nodeIndices.length / 2)]);
      }
    } else {
      setPathResult(null);
    }
  }, [pathStartIdx, pathEndIdx, indexed.inAdj, indexed.outAdj]);

  const relevanceIndexRef = useRef<ReturnType<typeof buildRelevanceIndex> | null>(null);
  const getRelevanceIndex = () => {
    if (!relevanceIndexRef.current) {
      relevanceIndexRef.current = buildRelevanceIndex(graph);
    }
    return relevanceIndexRef.current;
  };

  const activeIdx = hoveredIdx !== null ? hoveredIdx : pinnedIdx;
  const activeNode: DenseKgNode | null = activeIdx !== null ? graph.nodes[activeIdx] || null : null;

  const filterSearchMatches = (qRaw: string) => {
    const q = qRaw.trim().toLowerCase();
    if (!q) return [];
    const out: { idx: number; node: DenseKgNode }[] = [];
    for (let i = 0; i < graph.nodes.length; i++) {
      const nd = graph.nodes[i];
      if (nd.label.toLowerCase().includes(q) || nd.type.toLowerCase().includes(q)) {
        out.push({ idx: i, node: nd });
        if (out.length >= 8) break;
      }
    }
    return out;
  };

  const searchMatches = useMemo(() => filterSearchMatches(searchText), [graph.nodes, searchText]);
  const pathStartMatches = useMemo(() => filterSearchMatches(pathStartQuery), [graph.nodes, pathStartQuery]);
  const pathEndMatches = useMemo(() => filterSearchMatches(pathEndQuery), [graph.nodes, pathEndQuery]);

  const fitCamZRef = useRef<number>(7.6);
  const inViewRef = useRef<boolean>(true);
  const entrancePlayedRef = useRef<boolean>(false);

  const stateRef = useRef({
    targetYaw: INITIAL_YAW,
    currentYaw: INITIAL_YAW - 0.95,
    targetPitch: INITIAL_PITCH,
    currentPitch: 0.34,
    targetCamZ: 7.6,
    currentCamZ: 8.6,
    activeIdx: null as number | null,
    filterType: 'All',
    matchedSet: null as Map<number, number> | null,
    pathResult: null as ShortestPathResult | null,
    pathPickingActive: false,
    pathStartIdx: null as number | null,
    pathEndIdx: null as number | null,
  });

  const scheduleRenderRef = useRef<() => void>(() => {});
  const focusNodeRef = useRef<(idx: number) => void>(() => {});

  useEffect(() => {
    stateRef.current.activeIdx = activeIdx;
    scheduleRenderRef.current();
  }, [activeIdx]);

  useEffect(() => {
    stateRef.current.filterType = filterType;
    scheduleRenderRef.current();
  }, [filterType]);

  useEffect(() => {
    stateRef.current.matchedSet = analysis ? analysis.matchedNodeCFMap : null;
    scheduleRenderRef.current();
  }, [analysis]);

  useEffect(() => {
    stateRef.current.pathResult = pathResult;
    scheduleRenderRef.current();
  }, [pathResult]);

  useEffect(() => {
    stateRef.current.pathPickingActive = isExpanded ? studioMode === 'path' : showInlinePath;
    stateRef.current.pathStartIdx = pathStartIdx;
    stateRef.current.pathEndIdx = pathEndIdx;
  }, [isExpanded, studioMode, showInlinePath, pathStartIdx, pathEndIdx]);

  // Trigger inviting entrance rotation animation when the inline KG scrolls into view
  useEffect(() => {
    const el = shellRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const obs = new IntersectionObserver(
      (entries) => {
        const visible = entries[0]?.isIntersecting ?? true;
        inViewRef.current = visible;
        if (visible && !entrancePlayedRef.current) {
          entrancePlayedRef.current = true;
          stateRef.current.currentYaw = stateRef.current.targetYaw - 1.05;
          stateRef.current.currentPitch = 0.36;
          stateRef.current.currentCamZ = fitCamZRef.current * 1.15;
          scheduleRenderRef.current();
        } else if (visible) {
          scheduleRenderRef.current();
        }
      },
      { threshold: 0.15 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  // WebGL 3D Directed Knowledge Graph Renderer (with Auto-Fit, Fly-Inside Zoom, and Tapered Light Pulses)
  useEffect(() => {
    if (useFlatIndex || webglFailed) return;
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'low-power',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const initW = container.clientWidth || 860;
    const initH = container.clientHeight || 540;
    renderer.setPixelRatio(dpr);
    renderer.setSize(initW, initH);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = isExpanded ? 'none' : 'pan-y';
    renderer.domElement.style.cursor = 'grab';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, initW / initH, 0.05, 60);
    const fitZ = computeFitCameraZ(initW, initH, 40, 2.42);
    fitCamZRef.current = fitZ;

    // Trigger crisp entrance look-at-you spin whenever mounting or opening expanded mode
    stateRef.current.targetCamZ = fitZ;
    stateRef.current.currentCamZ = fitZ * 1.12;
    stateRef.current.currentYaw = stateRef.current.targetYaw - 0.85;
    stateRef.current.currentPitch = 0.32;
    camera.position.set(0, 0, stateRef.current.currentCamZ);

    const globeGroup = new THREE.Group();
    scene.add(globeGroup);

    const wireGeo = new THREE.SphereGeometry(1.9, 32, 20);
    const wireMat = new THREE.MeshBasicMaterial({
      color: isDarkRef.current ? 0x4a4741 : 0xcbd5e1,
      wireframe: true,
      transparent: true,
      opacity: isDarkRef.current ? 0.22 : 0.14,
    });
    globeGroup.add(new THREE.Mesh(wireGeo, wireMat));

    const { positions, edgePairs, inAdj, outAdj, pulseEdges } = indexed;
    const bgLinePos = new Float32Array(edgePairs.length * 6);
    for (let i = 0; i < edgePairs.length; i++) {
      const { s, t } = edgePairs[i];
      bgLinePos[i * 6] = positions[s * 3];
      bgLinePos[i * 6 + 1] = positions[s * 3 + 1];
      bgLinePos[i * 6 + 2] = positions[s * 3 + 2];
      bgLinePos[i * 6 + 3] = positions[t * 3];
      bgLinePos[i * 6 + 4] = positions[t * 3 + 1];
      bgLinePos[i * 6 + 5] = positions[t * 3 + 2];
    }
    const bgLineGeo = new THREE.BufferGeometry();
    bgLineGeo.setAttribute('position', new THREE.BufferAttribute(bgLinePos, 3));
    const bgLineMat = new THREE.LineBasicMaterial({
      color: isDarkRef.current ? 0x8c877c : 0x64748b,
      transparent: true,
      opacity: isDarkRef.current ? 0.17 : 0.13,
      depthWrite: false,
    });
    const bgLines = new THREE.LineSegments(bgLineGeo, bgLineMat);
    globeGroup.add(bgLines);

    // Dynamic highlight LineSegments (selected node edges, query subgraph, or shortest path)
    const MAX_HI_EDGES = 360;
    const hiPos = new Float32Array(MAX_HI_EDGES * 6);
    const hiColors = new Float32Array(MAX_HI_EDGES * 6);
    const hiGeo = new THREE.BufferGeometry();
    hiGeo.setAttribute('position', new THREE.BufferAttribute(hiPos, 3));
    hiGeo.setAttribute('color', new THREE.BufferAttribute(hiColors, 3));
    hiGeo.setDrawRange(0, 0);
    const hiMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    const hiLines = new THREE.LineSegments(hiGeo, hiMat);
    globeGroup.add(hiLines);

    // Pure Tapered Light Beams travelling asynchronously along directed edges (sharp luminous head fading smoothly along tail — ZERO circular ball!)
    const MAX_PULSES = 92;
    const TAIL_SEGS = 6;
    const pulsePos = new Float32Array(MAX_PULSES * TAIL_SEGS * 6);
    const pulseCols = new Float32Array(MAX_PULSES * TAIL_SEGS * 6);
    const pulseGeo = new THREE.BufferGeometry();
    pulseGeo.setAttribute('position', new THREE.BufferAttribute(pulsePos, 3));
    pulseGeo.setAttribute('color', new THREE.BufferAttribute(pulseCols, 3));
    pulseGeo.setDrawRange(0, 0);
    const pulseMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.94,
      depthWrite: false,
    });
    const pulseLines = new THREE.LineSegments(pulseGeo, pulseMat);
    globeGroup.add(pulseLines);

    const spriteTex = createCircleSpriteTexture();

    // GPU Point Sprites for ALL nodes
    const nodeColors = new Float32Array(graph.nodes.length * 3);
    const baseColors = new Float32Array(graph.nodes.length * 3);
    const tmpCol = new THREE.Color();

    const colIn = new THREE.Color();
    const colOut = new THREE.Color();
    const colHop2 = new THREE.Color();
    const colPath = new THREE.Color();
    const colQueryEdge = new THREE.Color();
    const colMuted = new THREE.Color();
    const colBgFade = new THREE.Color();
    const pHeadCol = new THREE.Color();
    const pInterpCol = new THREE.Color();

    const ptsGeo = new THREE.BufferGeometry();
    ptsGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    ptsGeo.setAttribute('color', new THREE.BufferAttribute(nodeColors, 3));
    const ptsMat = new THREE.PointsMaterial({
      size: 0.145,
      map: spriteTex,
      vertexColors: true,
      transparent: true,
      alphaTest: 0.15,
      sizeAttenuation: true,
    });
    const pointsMesh = new THREE.Points(ptsGeo, ptsMat);
    globeGroup.add(pointsMesh);

    const syncWebglTheme = () => {
      const dark = document.documentElement.dataset.theme === 'dark';
      isDarkRef.current = dark;
      wireMat.color.setHex(dark ? 0x4a4741 : 0xcbd5e1);
      wireMat.opacity = dark ? 0.22 : 0.14;
      bgLineMat.color.setHex(dark ? 0x8c877c : 0x64748b);
      colIn.set(dark ? '#4EC4B4' : '#0F766E');
      colOut.set(dark ? '#D97757' : '#B65437');
      colHop2.set(dark ? '#74AEF7' : '#0B4EA2');
      colPath.set(dark ? '#E3886B' : '#C96F4B');
      colQueryEdge.set(dark ? '#D97757' : '#C98478');
      colMuted.set(dark ? '#3E3C37' : '#CBD5E1');
      colBgFade.set(dark ? '#242320' : '#F5F7FA');
      for (let i = 0; i < graph.nodes.length; i++) {
        tmpCol.set(getColorHex(graph.nodes[i].type, dark));
        baseColors[i * 3] = tmpCol.r;
        baseColors[i * 3 + 1] = tmpCol.g;
        baseColors[i * 3 + 2] = tmpCol.b;
        nodeColors[i * 3] = tmpCol.r;
        nodeColors[i * 3 + 1] = tmpCol.g;
        nodeColors[i * 3 + 2] = tmpCol.b;
      }
      const colorAttr = ptsGeo.getAttribute('color') as THREE.BufferAttribute | undefined;
      if (colorAttr) colorAttr.needsUpdate = true;
    };
    syncWebglTheme();

    const webglThemeObs = new MutationObserver(() => {
      syncWebglTheme();
      scheduleRenderRef.current();
    });
    webglThemeObs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

    const beaconGeo = new THREE.SphereGeometry(0.085, 16, 16);
    const beaconMat = new THREE.MeshBasicMaterial({ color: isDarkRef.current ? 0xd97757 : 0xb65437 });
    const beaconMesh = new THREE.Mesh(beaconGeo, beaconMat);
    beaconMesh.visible = false;
    globeGroup.add(beaconMesh);

    function updatePulses(timeSec: number) {
      const s = stateRef.current;
      const pPosAttr = pulseGeo.getAttribute('position') as THREE.BufferAttribute;
      const pColAttr = pulseGeo.getAttribute('color') as THREE.BufferAttribute;

      const pathSteps = s.pathResult?.found ? s.pathResult.steps : null;
      const isNormalIdle = !pathSteps && s.activeIdx === null && (!s.matchedSet || s.matchedSet.size === 0);

      if (reducedMotion || (!isNormalIdle && !pathSteps)) {
        pulseGeo.setDrawRange(0, 0);
        return;
      }

      let segIdx = 0;

      const writeLightBeam = (fromIdx: number, toIdx: number, tHead: number, hex: string, tailLen: number) => {
        if (segIdx + TAIL_SEGS > MAX_PULSES * TAIL_SEGS) return;
        const ax = positions[fromIdx * 3];
        const ay = positions[fromIdx * 3 + 1];
        const az = positions[fromIdx * 3 + 2];
        const bx = positions[toIdx * 3];
        const by = positions[toIdx * 3 + 1];
        const bz = positions[toIdx * 3 + 2];

        pHeadCol.set(hex);

        // 6 smooth tapered beam segments: crisp glowing head at k=0 fading smoothly down to tail
        for (let k = 0; k < TAIL_SEGS; k++) {
          const f0 = Math.max(0, tHead - (k / TAIL_SEGS) * tailLen);
          const f1 = Math.max(0, tHead - ((k + 1) / TAIL_SEGS) * tailLen);
          const base = segIdx * 6;
          pulsePos[base] = ax + (bx - ax) * f0;
          pulsePos[base + 1] = ay + (by - ay) * f0;
          pulsePos[base + 2] = az + (bz - az) * f0;
          pulsePos[base + 3] = ax + (bx - ax) * f1;
          pulsePos[base + 4] = ay + (by - ay) * f1;
          pulsePos[base + 5] = az + (bz - az) * f1;

          const i0 = Math.pow(1 - k / TAIL_SEGS, 1.45);
          const i1 = Math.pow(1 - (k + 1) / TAIL_SEGS, 1.75);
          pInterpCol.copy(colBgFade).lerp(pHeadCol, i0);
          pulseCols[base] = pInterpCol.r;
          pulseCols[base + 1] = pInterpCol.g;
          pulseCols[base + 2] = pInterpCol.b;
          pInterpCol.copy(colBgFade).lerp(pHeadCol, i1);
          pulseCols[base + 3] = pInterpCol.r;
          pulseCols[base + 4] = pInterpCol.g;
          pulseCols[base + 5] = pInterpCol.b;
          segIdx++;
        }
      };

      if (pathSteps && pathSteps.length > 0) {
        const total = pathSteps.length;
        const pathHex = isDarkRef.current ? '#D97757' : '#B65437';
        for (let p = 0; p < 2; p++) {
          const globalT = ((timeSec * 0.55 + p * 0.5) % 1) * total;
          const stepNum = Math.min(total - 1, Math.floor(globalT));
          const localT = globalT - stepNum;
          const st = pathSteps[stepNum];
          writeLightBeam(st.fromIdx, st.toIdx, localT, pathHex, 0.38);
        }
      } else {
        const dark = isDarkRef.current;
        for (let i = 0; i < pulseEdges.length; i++) {
          const pe = pulseEdges[i];
          const t = (timeSec * pe.speed + pe.phase) % 1;
          const slotHex =
            pe.paletteSlot === 0
              ? dark
                ? '#74AEF7'
                : '#5D84C4'
              : pe.paletteSlot === 1
                ? dark
                  ? '#D97757'
                  : '#C98478'
                : dark
                  ? '#4EC4B4'
                  : '#5B9E91';
          writeLightBeam(pe.s, pe.t, t, slotHex, 0.30);
        }
      }

      pulseGeo.setDrawRange(0, segIdx * 2);
      pPosAttr.needsUpdate = true;
      pColAttr.needsUpdate = true;
    }

    function updateHighlights() {
      const s = stateRef.current;
      const colorAttr = ptsGeo.getAttribute('color') as THREE.BufferAttribute;
      const posAttr = hiGeo.getAttribute('position') as THREE.BufferAttribute;
      const hiColAttr = hiGeo.getAttribute('color') as THREE.BufferAttribute;

      const active = s.activeIdx;
      const matchedMap = s.matchedSet;
      const pathRes = s.pathResult;
      const neighborSet = new Set<number>();
      let segCount = 0;

      const pushEdge = (a: number, b: number, c: THREE.Color) => {
        if (segCount >= MAX_HI_EDGES) return;
        const base = segCount * 6;
        hiPos[base] = positions[a * 3];
        hiPos[base + 1] = positions[a * 3 + 1];
        hiPos[base + 2] = positions[a * 3 + 2];
        hiPos[base + 3] = positions[b * 3];
        hiPos[base + 4] = positions[b * 3 + 1];
        hiPos[base + 5] = positions[b * 3 + 2];
        hiColors[base] = c.r;
        hiColors[base + 1] = c.g;
        hiColors[base + 2] = c.b;
        hiColors[base + 3] = c.r;
        hiColors[base + 4] = c.g;
        hiColors[base + 5] = c.b;
        segCount++;
      };

      if (pathRes && pathRes.found && pathRes.nodeIndices.length > 0) {
        beaconMesh.visible = true;
        const endIdx = pathRes.endIdx;
        beaconMesh.position.set(positions[endIdx * 3], positions[endIdx * 3 + 1], positions[endIdx * 3 + 2]);
        beaconMat.color.set(isDarkRef.current ? '#D97757' : '#B65437');
        bgLineMat.opacity = 0.045;
        for (const ni of pathRes.nodeIndices) neighborSet.add(ni);
        for (const st of pathRes.steps) {
          pushEdge(st.fromIdx, st.toIdx, colPath);
        }
      } else if (active !== null && active >= 0 && active < graph.nodes.length) {
        beaconMesh.visible = true;
        beaconMesh.position.set(positions[active * 3], positions[active * 3 + 1], positions[active * 3 + 2]);
        beaconMat.color.set(getColorHex(graph.nodes[active].type, isDarkRef.current));
        bgLineMat.opacity = 0.055;

        neighborSet.add(active);
        for (const inc of inAdj[active]) {
          neighborSet.add(inc.nodeIdx);
          pushEdge(inc.nodeIdx, active, colIn);
        }
        for (const out of outAdj[active]) {
          neighborSet.add(out.nodeIdx);
          pushEdge(active, out.nodeIdx, colOut);
          for (const hop2 of outAdj[out.nodeIdx].slice(0, 2)) {
            neighborSet.add(hop2.nodeIdx);
            pushEdge(out.nodeIdx, hop2.nodeIdx, colHop2);
          }
        }
      } else if (matchedMap && matchedMap.size > 0) {
        beaconMesh.visible = false;
        bgLineMat.opacity = 0.05;
        for (const ep of edgePairs) {
          if (matchedMap.has(ep.s) && matchedMap.has(ep.t)) {
            pushEdge(ep.s, ep.t, colQueryEdge);
          }
        }
      } else {
        beaconMesh.visible = false;
        bgLineMat.opacity = s.filterType === 'All' ? 0.13 : 0.065;
      }

      hiGeo.setDrawRange(0, segCount * 2);
      posAttr.needsUpdate = true;
      hiColAttr.needsUpdate = true;

      for (let i = 0; i < graph.nodes.length; i++) {
        const matchesFilter = s.filterType === 'All' || graph.nodes[i].type === s.filterType;
        const isHighlighted =
          pathRes && pathRes.found
            ? neighborSet.has(i)
            : active !== null
              ? neighborSet.has(i)
              : matchedMap && matchedMap.size > 0
                ? matchedMap.has(i) && matchesFilter
                : matchesFilter;
        if (isHighlighted) {
          nodeColors[i * 3] = baseColors[i * 3];
          nodeColors[i * 3 + 1] = baseColors[i * 3 + 1];
          nodeColors[i * 3 + 2] = baseColors[i * 3 + 2];
        } else {
          nodeColors[i * 3] = colMuted.r;
          nodeColors[i * 3 + 1] = colMuted.g;
          nodeColors[i * 3 + 2] = colMuted.b;
        }
      }
      colorAttr.needsUpdate = true;
    }

    let rafId: number | null = null;
    let alive = true;

    function tick(nowMs: number) {
      rafId = null;
      if (!alive) return;

      const s = stateRef.current;
      const alpha = 0.13;
      s.currentYaw += (s.targetYaw - s.currentYaw) * alpha;
      s.currentPitch += (s.targetPitch - s.currentPitch) * alpha;
      s.currentCamZ += (s.targetCamZ - s.currentCamZ) * alpha;

      const delta =
        Math.abs(s.targetYaw - s.currentYaw) +
        Math.abs(s.targetPitch - s.currentPitch) +
        Math.abs(s.targetCamZ - s.currentCamZ);

      if (delta < 0.0008) {
        s.currentYaw = s.targetYaw;
        s.currentPitch = s.targetPitch;
        s.currentCamZ = s.targetCamZ;
      }

      globeGroup.rotation.y = s.currentYaw;
      globeGroup.rotation.x = s.currentPitch;
      camera.position.z = s.currentCamZ;

      updateHighlights();
      updatePulses(nowMs * 0.001);
      renderer.render(scene, camera);

      const needsPulseLoop =
        !reducedMotion &&
        (isExpanded || inViewRef.current) &&
        ((s.pathResult?.found ?? false) ||
          (s.activeIdx === null && (!s.matchedSet || s.matchedSet.size === 0)));

      if (delta >= 0.0008 || needsPulseLoop) {
        rafId = window.requestAnimationFrame(tick);
      }
    }

    scheduleRenderRef.current = () => {
      if (rafId === null && alive) rafId = window.requestAnimationFrame(tick);
    };

    focusNodeRef.current = (idx: number) => {
      const x = positions[idx * 3];
      const y = positions[idx * 3 + 1];
      const z = positions[idx * 3 + 2];
      const targetYaw = -Math.atan2(x, z);
      const horiz = Math.sqrt(x * x + z * z);
      const targetPitch = THREE.MathUtils.clamp(Math.atan2(y, horiz) * 0.72, -0.82, 0.82);
      const current = stateRef.current.targetYaw;
      let diff = ((targetYaw - current + Math.PI) % (Math.PI * 2)) - Math.PI;
      if (diff < -Math.PI) diff += Math.PI * 2;
      stateRef.current.targetYaw = current + diff;
      stateRef.current.targetPitch = targetPitch;
      scheduleRenderRef.current();
    };

    scheduleRenderRef.current();

    const raycaster = new THREE.Raycaster();
    raycaster.params.Points.threshold = 0.14;
    const pointer = new THREE.Vector2();
    let dragging = false;
    let movedPx = 0;
    let lastX = 0;
    let lastY = 0;
    let lastHoverTs = 0;
    let pinchDist = 0;

    const pickNodeAtEvent = (e: PointerEvent): number | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      globeGroup.updateMatrixWorld(true);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObject(pointsMesh, false);
      if (hits.length === 0) return null;
      for (const h of hits) {
        if (typeof h.index === 'number') return h.index;
      }
      return null;
    };

    const onPointerDown = (e: PointerEvent) => {
      dragging = true;
      movedPx = 0;
      lastX = e.clientX;
      lastY = e.clientY;
      renderer.domElement.setPointerCapture(e.pointerId);
      renderer.domElement.style.cursor = 'grabbing';
    };

    const onPointerMove = (e: PointerEvent) => {
      if (dragging) {
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        movedPx += Math.abs(dx) + Math.abs(dy);
        lastX = e.clientX;
        lastY = e.clientY;
        stateRef.current.targetYaw += dx * 0.008;
        stateRef.current.targetPitch = THREE.MathUtils.clamp(
          stateRef.current.targetPitch + dy * 0.006,
          -1.15,
          1.15
        );
        scheduleRenderRef.current();
        return;
      }

      const now = performance.now();
      if (now - lastHoverTs < 38) return;
      lastHoverTs = now;

      const hit = pickNodeAtEvent(e);
      renderer.domElement.style.cursor = hit !== null ? 'pointer' : 'grab';
      setHoveredIdx(hit);
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!dragging) return;
      dragging = false;
      try {
        renderer.domElement.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      renderer.domElement.style.cursor = 'grab';

      if (movedPx < 6) {
        const hit = pickNodeAtEvent(e);
        if (hit !== null) {
          // Click-to-trace directly on the 3D sphere when Path Search mode is active
          if (stateRef.current.pathPickingActive) {
            const label = graph.nodes[hit]?.label || '';
            const curStart = stateRef.current.pathStartIdx;
            const curEnd = stateRef.current.pathEndIdx;
            if (curStart === null || curEnd !== null) {
              setPathStartIdx(hit);
              setPathStartQuery(label);
              setPathEndIdx(null);
              setPathEndQuery('');
              setPathResult(null);
            } else {
              setPathEndIdx(hit);
              setPathEndQuery(label);
            }
          }
          setPinnedIdx(hit);
          focusNodeRef.current(hit);
        } else {
          setPinnedIdx(null);
        }
      }
    };

    const onPointerLeave = () => setHoveredIdx(null);

    // Wheel Zoom (always active in Expanded view; Ctrl/Alt+wheel in inline view so page scroll stays natural)
    const onCanvasWheel = (e: WheelEvent) => {
      if (!isExpanded && !e.ctrlKey && !e.altKey) return;
      e.preventDefault();
      const factor = e.deltaY > 0 ? 1.12 : 0.88;
      stateRef.current.targetCamZ = THREE.MathUtils.clamp(
        stateRef.current.targetCamZ * factor,
        0.35,
        13.0
      );
      scheduleRenderRef.current();
    };

    // Two-finger pinch zoom on touch devices
    const onTouchStartPinch = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        pinchDist = Math.hypot(dx, dy);
      }
    };

    const onTouchMovePinch = (e: TouchEvent) => {
      if (e.touches.length === 2 && pinchDist > 0) {
        e.preventDefault();
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        const nextDist = Math.hypot(dx, dy);
        const ratio = pinchDist / Math.max(10, nextDist);
        pinchDist = nextDist;
        stateRef.current.targetCamZ = THREE.MathUtils.clamp(
          stateRef.current.targetCamZ * ratio,
          0.35,
          13.0
        );
        scheduleRenderRef.current();
      }
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFailed(true);
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointercancel', onPointerUp);
    renderer.domElement.addEventListener('pointerleave', onPointerLeave);
    renderer.domElement.addEventListener('wheel', onCanvasWheel, { passive: false });
    renderer.domElement.addEventListener('touchstart', onTouchStartPinch, { passive: true });
    renderer.domElement.addEventListener('touchmove', onTouchMovePinch, { passive: false });
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(240, Math.floor(entry.contentRect.width));
      const h = Math.max(200, Math.floor(entry.contentRect.height));
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      const nextFit = computeFitCameraZ(w, h, 40, 2.42);
      const prevFit = fitCamZRef.current;
      fitCamZRef.current = nextFit;
      // Keep camera smoothly fitted if user hadn't zoomed inside
      if (Math.abs(stateRef.current.targetCamZ - prevFit) < 0.8) {
        stateRef.current.targetCamZ = nextFit;
      }
      scheduleRenderRef.current();
    });
    resizeObserver.observe(container);

    return () => {
      alive = false;
      webglThemeObs.disconnect();
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointercancel', onPointerUp);
      renderer.domElement.removeEventListener('pointerleave', onPointerLeave);
      renderer.domElement.removeEventListener('wheel', onCanvasWheel);
      renderer.domElement.removeEventListener('touchstart', onTouchStartPinch);
      renderer.domElement.removeEventListener('touchmove', onTouchMovePinch);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      wireGeo.dispose();
      wireMat.dispose();
      bgLineGeo.dispose();
      bgLineMat.dispose();
      hiGeo.dispose();
      hiMat.dispose();
      pulseGeo.dispose();
      pulseMat.dispose();
      ptsGeo.dispose();
      ptsMat.dispose();
      spriteTex.dispose();
      beaconGeo.dispose();
      beaconMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [graph, indexed, useFlatIndex, webglFailed, isExpanded, reducedMotion]);

  const incomingList = activeIdx !== null ? indexed.inAdj[activeIdx] || [] : [];
  const outgoingList = activeIdx !== null ? indexed.outAdj[activeIdx] || [] : [];

  const samplePath = useMemo(() => {
    if (activeIdx === null || !activeNode) return null;
    const prevEdge = incomingList[0];
    const nextEdge = outgoingList[0];
    if (prevEdge && nextEdge) {
      return {
        from: graph.nodes[prevEdge.nodeIdx].label,
        rel1: prevEdge.relation,
        mid: activeNode.label,
        rel2: nextEdge.relation,
        to: graph.nodes[nextEdge.nodeIdx].label,
      };
    }
    if (nextEdge) {
      const hop2 = indexed.outAdj[nextEdge.nodeIdx]?.[0];
      if (hop2) {
        return {
          from: activeNode.label,
          rel1: nextEdge.relation,
          mid: graph.nodes[nextEdge.nodeIdx].label,
          rel2: hop2.relation,
          to: graph.nodes[hop2.nodeIdx].label,
        };
      }
    }
    return null;
  }, [activeIdx, activeNode, incomingList, outgoingList, graph.nodes, indexed.outAdj]);

  const showList = useFlatIndex || webglFailed;

  const jumpToNode = (idx: number) => {
    setPinnedIdx(idx);
    setHoveredIdx(null);
    setSearchText('');
    setEntitySuggestionsOpen(false);
    setMobileControlsOpen(false);
    focusNodeRef.current(idx);
  };

  const jumpToEntityTerm = (term: string) => {
    const q = term.trim().toLowerCase();
    let idx = graph.nodes.findIndex((n) => n.label.toLowerCase() === q);
    if (idx < 0) idx = graph.nodes.findIndex((n) => n.label.toLowerCase().includes(q));
    if (idx >= 0) {
      setUseFlatIndex(false);
      jumpToNode(idx);
    } else {
      setSearchText(term);
    }
  };

  const adjustZoom = (factor: number) => {
    stateRef.current.targetCamZ = THREE.MathUtils.clamp(
      stateRef.current.targetCamZ * factor,
      0.35,
      13.0
    );
    scheduleRenderRef.current();
  };

  const flyInsideSphere = () => {
    stateRef.current.targetCamZ = 0.48;
    scheduleRenderRef.current();
  };

  const fitSphereToScreen = () => {
    stateRef.current.targetCamZ = fitCamZRef.current;
    scheduleRenderRef.current();
  };

  const runIdeaAnalysis = (textOverride?: string) => {
    const q = (textOverride !== undefined ? textOverride : ideaInput).trim();
    if (!q) {
      setAnalysis(null);
      return;
    }
    if (textOverride !== undefined) setIdeaInput(q);
    const res = analyzeIdeaAgainstKG(getRelevanceIndex(), q);
    setAnalysis(res);
    setPathStartIdx(null);
    setPathEndIdx(null);
    setPathResult(null);
    setHoveredRule(null);
    setPinnedIdx(null);
    setHoveredIdx(null);
    if (isExpanded) {
      setStudioMode('matcher');
      setMobileControlsOpen(false);
      setIdeaSuggestionsOpen(false);
    }
    if (res.matchedNodes.length > 0) {
      focusNodeRef.current(res.matchedNodes[0].nodeIdx);
    }
  };

  const resetGraphAll = () => {
    setFilterType('All');
    setSearchText('');
    setIdeaInput('');
    setAnalysis(null);
    setPathStartIdx(null);
    setPathEndIdx(null);
    setPathStartQuery('');
    setPathEndQuery('');
    setPathResult(null);
    setHoveredRule(null);
    setPinnedIdx(null);
    setHoveredIdx(null);
    stateRef.current.targetYaw = INITIAL_YAW;
    stateRef.current.targetPitch = INITIAL_PITCH;
    stateRef.current.targetCamZ = fitCamZRef.current;
    stateRef.current.matchedSet = null;
    stateRef.current.pathResult = null;
    stateRef.current.activeIdx = null;
    stateRef.current.filterType = 'All';
    scheduleRenderRef.current();
  };

  const ontologyJsonExport = useMemo(() => {
    return JSON.stringify(
      {
        ontology: ontology || { nodes: [], edges: [] },
        knowledgeGraphMeta: {
          nodeCount: graph.nodes.length,
          edgeCount: graph.edges.length,
          entityTypes: Array.from(new Set(graph.nodes.map((n) => n.type))),
        },
        engineSpecification: ENGINE_SPECIFICATION,
      },
      null,
      2
    );
  }, [ontology, graph]);

  const copyOntologyJson = async () => {
    try {
      await navigator.clipboard.writeText(ontologyJsonExport);
      setCopiedJson(true);
      window.setTimeout(() => setCopiedJson(false), 1800);
    } catch {
      // ignore
    }
  };

  const downloadOntologyJson = () => {
    const blob = new Blob([ontologyJsonExport], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'research-ontology-and-rules.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const activeNodeMatch =
    activeIdx !== null && analysis
      ? analysis.matchedNodes.find((m) => m.nodeIdx === activeIdx) || null
      : null;

  const scoreAccent =
    !analysis
      ? 'var(--ink-primary)'
      : analysis.fuzzy.score >= 60
        ? 'var(--accent-blue)'
        : analysis.fuzzy.score >= 35
          ? 'var(--accent-terracotta)'
          : 'var(--ink-muted)';

  // Reusable Entity Search Autocomplete Input + On-Focus Quick-Jump Terms
  const renderEntitySearch = (inputId: string, showQuickEntities = false) => (
    <div ref={showQuickEntities ? entitySearchWrapRef : undefined} className="relative flex-1 min-w-[190px]">
      <label htmlFor={inputId} className="sr-only">
        Search knowledge graph entities
      </label>
      <input
        id={inputId}
        type="search"
        value={searchText}
        onFocus={() => {
          if (showQuickEntities) setEntitySuggestionsOpen(true);
        }}
        onClick={() => {
          if (showQuickEntities) setEntitySuggestionsOpen(true);
        }}
        onChange={(e) => setSearchText(e.target.value)}
        placeholder="Search entity, method, dataset, finding, or limitation…"
        className="w-full min-h-[34px] rounded-xl border px-3 py-1 text-xs"
        style={{
          borderColor: 'var(--rule-strong)',
          backgroundColor: 'var(--bg-panel)',
          color: 'var(--ink-primary)',
        }}
      />
      {searchMatches.length > 0 && (
        <ul
          className="absolute left-0 right-0 top-full mt-1 z-40 rounded-xl border list-none m-0 p-1 shadow-lg max-h-56 overflow-y-auto backdrop-blur-md"
          style={{ borderColor: 'var(--glass-border)', backgroundColor: 'var(--glass-bg-elevated)' }}
        >
          {searchMatches.map(({ idx, node }) => (
            <li key={`${inputId}-${node.id}`}>
              <button
                type="button"
                onClick={() => jumpToNode(idx)}
                className="w-full text-left px-2 py-1.5 text-xs flex items-center justify-between gap-2 hover:bg-[var(--bg-subtle)] cursor-pointer border-0 bg-transparent"
                style={{ color: 'var(--ink-primary)' }}
              >
                <span className="truncate">{node.label}</span>
                <span className="text-[10px] shrink-0 font-mono-data" style={{ color: getColorHex(node.type, isDark) }}>
                  {node.type}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {showQuickEntities && entitySuggestionsOpen && searchMatches.length === 0 && (
        <div
          data-quick-entities="true"
          className="mt-1.5 lg:mt-0 lg:absolute lg:left-0 lg:right-0 lg:top-full lg:mt-1 z-40 rounded-xl border p-2.5 shadow-lg flex flex-wrap items-center gap-1.5 text-[11px] backdrop-blur-md"
          style={{ borderColor: 'var(--glass-border)', backgroundColor: 'var(--glass-bg-elevated)' }}
        >
          <span className="w-full text-[10.5px] font-medium" style={{ color: 'var(--ink-muted)' }}>
            Quick entities:
          </span>
          {activeSampleEntities.map((term) => (
            <button
              key={term}
              type="button"
              onClick={() => jumpToEntityTerm(term)}
              className="px-2.5 py-0.5 border rounded-full text-[11px] cursor-pointer transition-colors hover:bg-[var(--bg-subtle)] bg-transparent"
              style={{ borderColor: 'var(--rule)', color: 'var(--ink-secondary)' }}
            >
              {term}
            </button>
          ))}
        </div>
      )}
    </div>
  );

  // Reusable Idea Relevance Matcher Input Form (On-Focus Sample Queries)
  const renderIdeaForm = (inputId: string, showSamples: boolean) => (
    <div ref={showSamples ? ideaFormWrapRef : undefined} className="relative space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={inputId} className="text-[11px] font-medium" style={{ color: 'var(--ink-secondary)' }}>
          See how closely your idea, topic, or abstract matches my Research Work:
        </label>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          runIdeaAnalysis();
        }}
        className="flex flex-col sm:flex-row gap-2"
      >
        <input
          id={inputId}
          type="text"
          value={ideaInput}
          onFocus={() => {
            if (showSamples) setIdeaSuggestionsOpen(true);
          }}
          onClick={() => {
            if (showSamples) setIdeaSuggestionsOpen(true);
          }}
          onChange={(e) => setIdeaInput(e.target.value)}
          placeholder="Type any idea, topic, or abstract to measure how much it matches my Research Work…"
          className="flex-1 min-h-[34px] rounded-xl border px-3 py-1 text-xs sm:text-sm"
          style={{
            borderColor: 'var(--rule-strong)',
            backgroundColor: 'var(--bg-panel)',
            color: 'var(--ink-primary)',
          }}
        />
        <button
          type="submit"
          className="quiet-control quiet-control-active text-xs px-3.5 shrink-0"
          style={{ minHeight: '34px' }}
        >
          Match My Idea
        </button>
      </form>
      {showSamples && ideaSuggestionsOpen && (
        <div
          data-sample-queries="true"
          className="mt-1.5 lg:mt-0 lg:absolute lg:left-0 lg:right-0 lg:top-full lg:mt-1 z-40 border p-2 shadow-lg flex flex-wrap items-center gap-1.5 text-[11px]"
          style={{ borderColor: 'var(--rule-strong)', backgroundColor: 'var(--bg-panel)' }}
        >
          <span className="w-full text-[10.5px] font-medium" style={{ color: 'var(--ink-muted)' }}>
            Sample queries:
          </span>
          {activeSampleQueries.map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={() => runIdeaAnalysis(ex)}
              className="px-2 py-0.5 border rounded text-[11px] cursor-pointer transition-colors hover:bg-[var(--bg-subtle)] bg-transparent text-left"
              style={{ borderColor: 'var(--rule)', color: 'var(--ink-secondary)' }}
            >
              {ex}
            </button>
          ))}
        </div>
      )}
    </div>
  );

  // Docked Entity Inspector (NEVER floats over the 3D sphere!)
  const renderDockedNodeInspector = () => {
    if (!activeNode || activeIdx === null) {
      return (
        <div
          className="px-4 py-2.5 border-t text-xs font-ui flex flex-wrap items-center justify-between gap-2"
          style={{ borderColor: 'var(--rule)', backgroundColor: 'var(--bg-subtle)', color: 'var(--ink-muted)' }}
        >
          <span>Hover or click any node in the 3D graph to inspect provenance, directed edges, and set Path Start/End.</span>
        </div>
      );
    }

    return (
      <div
        data-docked-inspector="true"
        className="border-t p-3.5 sm:p-4 font-ui space-y-3"
        style={{ borderColor: 'var(--rule-strong)', backgroundColor: 'var(--bg-subtle)' }}
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-0.5 min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span
                className="inline-block h-2 w-2 rounded-full shrink-0"
                style={{ backgroundColor: getColorHex(activeNode.type, isDark) }}
              />
              <span className="font-semibold" style={{ color: getColorHex(activeNode.type, isDark) }}>
                {activeNode.type}
              </span>
              {activeNodeMatch && (
                <span
                  className="font-mono-data text-[10px] px-1.5 py-0.5 rounded border"
                  style={{ borderColor: 'var(--rule)', backgroundColor: 'var(--bg-panel)', color: 'var(--accent-terracotta)' }}
                >
                  CF +{activeNodeMatch.mycinCF.toFixed(2)} · P={Math.round(activeNodeMatch.relationProb * 100)}% ({activeNodeMatch.firedEvidence.join(' + ')})
                </span>
              )}
              {pinnedIdx !== null && hoveredIdx === null && (
                <span className="font-mono-data text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                  (pinned)
                </span>
              )}
            </div>
            <p className="m-0 font-subheading text-sm sm:text-base font-semibold leading-snug" style={{ color: 'var(--ink-primary)' }}>
              {activeNode.label}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setPathStartIdx(activeIdx);
                setPathStartQuery(activeNode.label);
                if (isExpanded) setStudioMode('path');
                else setShowInlinePath(true);
              }}
              className="quiet-control text-[11px]"
              style={{ minHeight: '26px', padding: '0.12rem 0.5rem' }}
            >
              Set Start (A)
            </button>
            <button
              type="button"
              onClick={() => {
                setPathEndIdx(activeIdx);
                setPathEndQuery(activeNode.label);
                if (isExpanded) setStudioMode('path');
                else setShowInlinePath(true);
              }}
              className="quiet-control text-[11px]"
              style={{ minHeight: '26px', padding: '0.12rem 0.5rem' }}
            >
              Set Target (B)
            </button>
            {pinnedIdx !== null && (
              <button
                type="button"
                onClick={() => setPinnedIdx(null)}
                className="quiet-control text-[11px]"
                style={{ minHeight: '26px', padding: '0.12rem 0.5rem' }}
                aria-label="Clear pinned entity"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          {/* Provenance */}
          <div className="rounded-xl border p-2.5 space-y-1" style={{ borderColor: 'var(--rule)', backgroundColor: 'var(--bg-panel)' }}>
            <span className="block text-[10px] font-semibold uppercase tracking-wide" style={{ color: 'var(--ink-muted)' }}>
              Provenance ({activeNode.sources.length})
            </span>
            {activeNode.sources.length === 0 ? (
              <span style={{ color: 'var(--ink-muted)' }}>Domain-level taxonomy entity</span>
            ) : (
              activeNode.sources.slice(0, 3).map((src) => (
                <a key={src.slug} href={`/publications/${src.slug}/`} className="block text-link truncate">
                  {src.title} ({src.year})
                </a>
              ))
            )}
          </div>

          {/* Incoming Edges */}
          <div className="rounded-xl border p-2.5 space-y-1" style={{ borderColor: 'var(--rule)', backgroundColor: 'var(--bg-panel)' }}>
            <span className="block text-[10px] font-semibold uppercase tracking-wide" style={{ color: 'var(--accent-teal)' }}>
              Incoming Edges ({incomingList.length})
            </span>
            {incomingList.length === 0 ? (
              <span style={{ color: 'var(--ink-muted)' }}>None</span>
            ) : (
              <ul className="list-none m-0 p-0 space-y-0.5">
                {incomingList.slice(0, 4).map((inc, i) => (
                  <li key={`in-${i}`} className="truncate">
                    <button type="button" onClick={() => jumpToNode(inc.nodeIdx)} className="action-link text-xs">
                      {graph.nodes[inc.nodeIdx].label}
                    </button>{' '}
                    <span className="font-mono-data text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                      [{inc.relation}]
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Outgoing Edges */}
          <div className="rounded-xl border p-2.5 space-y-1" style={{ borderColor: 'var(--rule)', backgroundColor: 'var(--bg-panel)' }}>
            <span className="block text-[10px] font-semibold uppercase tracking-wide" style={{ color: 'var(--accent-terracotta)' }}>
              Outgoing Edges ({outgoingList.length})
            </span>
            {outgoingList.length === 0 ? (
              <span style={{ color: 'var(--ink-muted)' }}>None</span>
            ) : (
              <ul className="list-none m-0 p-0 space-y-0.5">
                {outgoingList.slice(0, 4).map((out, i) => (
                  <li key={`out-${i}`} className="truncate">
                    <span className="font-mono-data text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                      [{out.relation}] -&gt;
                    </span>{' '}
                    <button type="button" onClick={() => jumpToNode(out.nodeIdx)} className="action-link text-xs">
                      {graph.nodes[out.nodeIdx].label}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {samplePath && (
          <div
            className="text-[11px] rounded-xl border px-3 py-2 leading-snug"
            style={{ borderColor: 'var(--rule)', backgroundColor: 'var(--bg-panel)', color: 'var(--ink-secondary)' }}
          >
            <strong className="text-[10px] uppercase tracking-wide mr-1.5" style={{ color: 'var(--accent-blue)' }}>
              2-Hop Directed Walk:
            </strong>
            <span>{samplePath.from}</span>{' '}
            <span className="font-mono-data text-[10px]" style={{ color: 'var(--ink-muted)' }}>
              [{samplePath.rel1}] -&gt;
            </span>{' '}
            <strong className="font-semibold" style={{ color: 'var(--ink-primary)' }}>{samplePath.mid}</strong>{' '}
            <span className="font-mono-data text-[10px]" style={{ color: 'var(--ink-muted)' }}>
              [{samplePath.rel2}] -&gt;
            </span>{' '}
            <span>{samplePath.to}</span>
          </div>
        )}
      </div>
    );
  };

  // Node-to-Node Shortest Path Finder UI (inspired by healthcare-world-model-kg)
  const renderPathFinderPanel = () => (
    <section
      data-path-finder="true"
      aria-label="Node-to-node shortest path search"
      className="rounded-2xl border p-4 space-y-3 font-ui"
      style={{ borderColor: 'var(--rule-strong)', backgroundColor: 'var(--bg-subtle)' }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="block font-mono-data text-[10.5px] uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
            Shortest-Path Graph Search (BFS)
          </span>
          <p className="m-0 font-subheading text-sm font-semibold" style={{ color: 'var(--ink-primary)' }}>
            Trace how any two entities connect across my research graph
          </p>
          <p className="m-0 text-[11px]" style={{ color: 'var(--accent-blue)' }}>
            {pathStartIdx === null
              ? 'Click any node on the 3D graph (or search below) to set Start Entity (A).'
              : pathEndIdx === null
                ? 'Start (A) selected — now click a 2nd node on the 3D graph to trace the path to Target (B).'
                : 'Path traced! Click any node on the 3D graph to start a new trace.'}
          </p>
        </div>
        {(pathStartIdx !== null || pathEndIdx !== null) && (
          <button
            type="button"
            onClick={() => {
              setPathStartIdx(null);
              setPathEndIdx(null);
              setPathStartQuery('');
              setPathEndQuery('');
              setPathResult(null);
            }}
            className="action-link text-xs"
          >
            Clear path
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {/* Start Node (A) */}
        <div className="relative space-y-1">
          <label htmlFor="path-start-input" className="block text-[11px] font-medium" style={{ color: 'var(--ink-secondary)' }}>
            Start Entity (A)
          </label>
          <input
            id="path-start-input"
            type="search"
            value={pathStartQuery}
            onChange={(e) => {
              setPathStartQuery(e.target.value);
              if (pathStartIdx !== null) setPathStartIdx(null);
            }}
            placeholder="Pick start node (e.g., Medical Sycophancy)…"
            className="w-full min-h-[32px] border px-2.5 py-1 text-xs"
            style={{ borderColor: 'var(--rule-strong)', backgroundColor: 'var(--bg-panel)', color: 'var(--ink-primary)' }}
          />
          {pathStartIdx === null && pathStartMatches.length > 0 && (
            <ul
              className="absolute left-0 right-0 top-full mt-1 z-40 border list-none m-0 p-1 shadow-md max-h-48 overflow-y-auto"
              style={{ borderColor: 'var(--rule-strong)', backgroundColor: 'var(--bg-panel)' }}
            >
              {pathStartMatches.map(({ idx, node }) => (
                <li key={`ps-${node.id}`}>
                  <button
                    type="button"
                    onClick={() => {
                      setPathStartIdx(idx);
                      setPathStartQuery(node.label);
                    }}
                    className="w-full text-left px-2 py-1.5 text-xs flex items-center justify-between gap-2 hover:bg-[var(--bg-subtle)] cursor-pointer border-0 bg-transparent"
                    style={{ color: 'var(--ink-primary)' }}
                  >
                    <span className="truncate">{node.label}</span>
                    <span className="text-[10px] shrink-0 font-mono-data" style={{ color: getColorHex(node.type, isDark) }}>
                      {node.type}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Target Node (B) */}
        <div className="relative space-y-1">
          <label htmlFor="path-end-input" className="block text-[11px] font-medium" style={{ color: 'var(--ink-secondary)' }}>
            Target Entity (B)
          </label>
          <input
            id="path-end-input"
            type="search"
            value={pathEndQuery}
            onChange={(e) => {
              setPathEndQuery(e.target.value);
              if (pathEndIdx !== null) setPathEndIdx(null);
            }}
            placeholder="Pick target node (e.g., MIMIC-IV)…"
            className="w-full min-h-[32px] border px-2.5 py-1 text-xs"
            style={{ borderColor: 'var(--rule-strong)', backgroundColor: 'var(--bg-panel)', color: 'var(--ink-primary)' }}
          />
          {pathEndIdx === null && pathEndMatches.length > 0 && (
            <ul
              className="absolute left-0 right-0 top-full mt-1 z-40 border list-none m-0 p-1 shadow-md max-h-48 overflow-y-auto"
              style={{ borderColor: 'var(--rule-strong)', backgroundColor: 'var(--bg-panel)' }}
            >
              {pathEndMatches.map(({ idx, node }) => (
                <li key={`pe-${node.id}`}>
                  <button
                    type="button"
                    onClick={() => {
                      setPathEndIdx(idx);
                      setPathEndQuery(node.label);
                    }}
                    className="w-full text-left px-2 py-1.5 text-xs flex items-center justify-between gap-2 hover:bg-[var(--bg-subtle)] cursor-pointer border-0 bg-transparent"
                    style={{ color: 'var(--ink-primary)' }}
                  >
                    <span className="truncate">{node.label}</span>
                    <span className="text-[10px] shrink-0 font-mono-data" style={{ color: getColorHex(node.type, isDark) }}>
                      {node.type}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Quick Example Path Pair */}
      {!pathResult && (
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <span style={{ color: 'var(--ink-muted)' }}>Example path:</span>
          <button
            type="button"
            onClick={() => {
              const idxA = graph.nodes.findIndex((n) => n.label.toLowerCase().includes('sycophancy'));
              const idxB = graph.nodes.findIndex((n) => n.label.toLowerCase().includes('sepsis'));
              if (idxA >= 0 && idxB >= 0) {
                setPathStartIdx(idxA);
                setPathStartQuery(graph.nodes[idxA].label);
                setPathEndIdx(idxB);
                setPathEndQuery(graph.nodes[idxB].label);
              }
            }}
            className="px-2 py-0.5 border rounded text-[11px] cursor-pointer bg-transparent hover:bg-[var(--bg-panel)]"
            style={{ borderColor: 'var(--rule)', color: 'var(--ink-secondary)' }}
          >
            Sycophancy -&gt; Sepsis Compliance
          </button>
        </div>
      )}

      {/* Shortest Path Hop Chain Result */}
      {pathResult && (
        <div
          data-path-result="true"
          className="border p-3 space-y-2"
          style={{ borderColor: 'var(--rule)', backgroundColor: 'var(--bg-panel)' }}
        >
          {!pathResult.found ? (
            <p className="m-0 text-xs" style={{ color: 'var(--ink-muted)' }}>
              No connecting path exists between these two entities in the current graph.
            </p>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2 text-[11px] font-mono-data">
                <span style={{ color: 'var(--accent-blue)' }}>
                  Shortest path found: <strong>{pathResult.steps.length} hop{pathResult.steps.length === 1 ? '' : 's'}</strong>{' '}
                  ({pathResult.directed ? 'directed' : 'undirected walk'})
                </span>
              </div>
              <ol className="list-none m-0 p-0 space-y-1.5 text-xs">
                {pathResult.steps.map((st, i) => (
                  <li key={`hop-${i}`} className="flex flex-wrap items-center gap-1.5 leading-snug">
                    <span className="font-mono-data text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                      {i + 1}.
                    </span>
                    <button
                      type="button"
                      onClick={() => jumpToNode(st.fromIdx)}
                      className="action-link text-xs font-medium"
                    >
                      {graph.nodes[st.fromIdx].label}
                    </button>
                    <span className="font-mono-data text-[10px] px-1 py-0.5 rounded" style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--accent-terracotta)' }}>
                      {st.direction === 'forward' ? `--[${st.relation}]-->` : `<--[${st.relation}]--`}
                    </span>
                    <button
                      type="button"
                      onClick={() => jumpToNode(st.toIdx)}
                      className="action-link text-xs font-medium"
                    >
                      {graph.nodes[st.toIdx].label}
                    </button>
                  </li>
                ))}
              </ol>
            </>
          )}
        </div>
      )}
    </section>
  );

  // Rules, Fuzzy Rules & Full Ontology JSON Inspector (Expanded View)
  const renderRulesAndJsonPanel = () => (
    <div data-rules-json-panel="true" className="space-y-4 font-ui">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2" style={{ borderColor: 'var(--rule)' }}>
        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Engine rules and ontology JSON">
          {(
            [
              ['rules', 'Inference Rules'],
              ['fuzzy', 'Fuzzy Rule Base'],
              ['json', 'Ontology & KG JSON'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={rulesSubTab === key}
              onClick={() => setRulesSubTab(key)}
              className={`quiet-control text-xs ${rulesSubTab === key ? 'quiet-control-active' : ''}`}
            >
              {label}
            </button>
          ))}
        </div>
        <button type="button" onClick={() => setStudioMode('matcher')} className="action-link text-xs">
          Back to Idea Matcher
        </button>
      </div>

      {rulesSubTab === 'rules' && (
        <div className="space-y-3">
          {ENGINE_SPECIFICATION.retrievalAndScoring.map((item) => (
            <div
              key={item.stage}
              className="border p-3 space-y-1.5"
              style={{ borderColor: 'var(--rule)', backgroundColor: 'var(--bg-subtle)' }}
            >
              <p className="m-0 font-subheading text-sm font-semibold" style={{ color: 'var(--ink-primary)' }}>
                {item.stage}
              </p>
              <pre
                className="m-0 p-2 border text-[10.5px] font-mono-data overflow-x-auto"
                style={{ borderColor: 'var(--rule)', backgroundColor: 'var(--bg-panel)', color: 'var(--accent-blue)' }}
              >
                {item.formula}
              </pre>
              <p className="m-0 text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                {item.detail}
              </p>
            </div>
          ))}
          <p className="m-0 text-xs" style={{ color: 'var(--ink-muted)' }}>
            Reference:{' '}
            <a href={MYCIN_ARCHIVE_URL} target="_blank" rel="noopener noreferrer" className="text-link">
              Rule-Based Expert Systems: The MYCIN Experiments of the Stanford Heuristic Programming Project (Buchanan &amp; Shortliffe, 1984)
            </a>
          </p>
        </div>
      )}

      {rulesSubTab === 'fuzzy' && (
        <div className="space-y-3">
          <div className="border p-3 space-y-1.5" style={{ borderColor: 'var(--rule)', backgroundColor: 'var(--bg-subtle)' }}>
            <p className="m-0 font-subheading text-sm font-semibold" style={{ color: 'var(--ink-primary)' }}>
              Mamdani Membership Functions
            </p>
            <pre
              className="m-0 p-2 border text-[10.5px] font-mono-data overflow-x-auto"
              style={{ borderColor: 'var(--rule)', backgroundColor: 'var(--bg-panel)', color: 'var(--ink-secondary)' }}
            >
              {JSON.stringify(ENGINE_SPECIFICATION.fuzzyMembershipFunctions, null, 2)}
            </pre>
          </div>

          <div className="border p-3 space-y-1.5" style={{ borderColor: 'var(--rule)', backgroundColor: 'var(--bg-subtle)' }}>
            <p className="m-0 font-subheading text-sm font-semibold" style={{ color: 'var(--ink-primary)' }}>
              9-Rule Mamdani IF–THEN Rule Base
            </p>
            <ul className="list-none m-0 p-0 space-y-1 font-mono-data text-[10.5px]" style={{ color: 'var(--ink-secondary)' }}>
              {ENGINE_SPECIFICATION.mamdaniRules.map((r) => (
                <li
                  key={r.id}
                  className="border px-2 py-1"
                  style={{ borderColor: 'var(--rule)', backgroundColor: 'var(--bg-panel)' }}
                >
                  <strong>{r.id}:</strong> {r.rule}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {rulesSubTab === 'json' && (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span style={{ color: 'var(--ink-muted)' }}>
              Live ontology schema ({ontology?.nodes.length ?? 0} curated ontology nodes, {ontology?.edges.length ?? 0} ontology edges) + KG metadata &amp; rules
            </span>
            <div className="flex items-center gap-2">
              <button type="button" onClick={copyOntologyJson} className="quiet-control text-xs">
                {copiedJson ? 'Copied JSON' : 'Copy JSON'}
              </button>
              <button type="button" onClick={downloadOntologyJson} className="quiet-control text-xs">
                Download .json
              </button>
            </div>
          </div>
          <pre
            className="m-0 p-3 border text-[10.5px] font-mono-data max-h-[380px] overflow-auto"
            style={{ borderColor: 'var(--rule-strong)', backgroundColor: 'var(--bg-subtle)', color: 'var(--ink-primary)' }}
          >
            <code>{ontologyJsonExport}</code>
          </pre>
        </div>
      )}
    </div>
  );

  // Reusable Analysis Results Panel (Soft Pastel Fuzzy Chart + Multi-System Signal Breakdown + Called Papers + Matched Entities)
  const renderAnalysisResults = (compactChart: boolean) => {
    if (!analysis) return null;
    return (
      <div className="space-y-4 font-ui">
        <section
          aria-label="Mamdani fuzzy relevance inference"
          className="rounded-2xl border p-4 space-y-3"
          style={{ borderColor: 'var(--rule-strong)', backgroundColor: 'var(--bg-subtle)' }}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-0.5">
              <span className="block font-mono-data text-[10.5px] uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
                Match Against My Research Work · Mamdani Fuzzy Inference
              </span>
              <p className="m-0 font-subheading text-base font-semibold" style={{ color: 'var(--ink-primary)' }}>
                {analysis.fuzzy.label}
              </p>
            </div>
            <div className="text-right shrink-0">
              <span
                className="block font-mono-data text-2xl sm:text-3xl font-semibold leading-none"
                style={{ color: scoreAccent }}
                data-fuzzy-score={analysis.fuzzy.score}
              >
                {analysis.fuzzy.score}%
              </span>
              <span className="block text-[10px] font-mono-data mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                z*={analysis.fuzzy.centroidX.toFixed(1)} · {analysis.elapsedMs.toFixed(1)} ms
              </span>
            </div>
          </div>

          <FuzzyCentroidChart
            fuzzy={analysis.fuzzy}
            highlightedRule={hoveredRule}
            compact={compactChart}
          />

          <p className="m-0 text-xs leading-relaxed prose-justified" style={{ color: 'var(--ink-secondary)' }}>
            {analysis.fuzzy.summary}
          </p>

          {/* Transparent Multi-System Match Coverage Breakdown */}
          <div
            className="rounded-xl border px-3 py-2 text-[11px] font-mono-data flex flex-wrap items-center justify-between gap-2"
            style={{ borderColor: 'var(--rule)', backgroundColor: 'var(--bg-panel)', color: 'var(--ink-secondary)' }}
          >
            <span>
              Highlighted subgraph: <strong>{analysis.totalMatchedNodeCount}</strong> / {graph.nodes.length} entities ·{' '}
              <strong>{analysis.calledPapers.length}</strong> called papers
            </span>
            <span style={{ color: 'var(--ink-muted)' }}>
              Signals: Vector ({analysis.signalBreakdown.vectorCount}) · Keyword ({analysis.signalBreakdown.keywordCount}) · PPR ({analysis.signalBreakdown.pprCount})
            </span>
          </div>

          {/* 3 Crisp Fuzzified Inputs */}
          <div className="grid grid-cols-3 gap-2 text-center font-mono-data">
            {[
              { label: 'Lexical–Semantic', val: analysis.fuzzy.inputs.semantic.crisp },
              { label: 'Graph PPR', val: analysis.fuzzy.inputs.graphSupport.crisp },
              { label: 'Evidence Certainty', val: analysis.fuzzy.inputs.evidenceCertainty.crisp },
            ].map((m) => (
              <div
                key={m.label}
                className="rounded-xl border px-2.5 py-2"
                style={{ borderColor: 'var(--rule)', backgroundColor: 'var(--bg-panel)' }}
              >
                <span className="block text-[9.5px] uppercase" style={{ color: 'var(--ink-muted)' }}>
                  {m.label}
                </span>
                <span className="text-xs font-semibold" style={{ color: 'var(--ink-primary)' }}>
                  {Math.round(m.val * 100)}%
                </span>
              </div>
            ))}
          </div>

          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setShowFuzzyTrace((v) => !v)}
                className="action-link text-xs"
              >
                {showFuzzyTrace
                  ? `Hide fired Mamdani rules (${analysis.fuzzy.firedRules.length})`
                  : `Inspect fired Mamdani rules (${analysis.fuzzy.firedRules.length})`}
              </button>
              <span className="text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                Certainty-factor propagation inspired by{' '}
                <a href={MYCIN_ARCHIVE_URL} target="_blank" rel="noopener noreferrer" className="text-link">
                  Stanford&apos;s MYCIN
                </a>
              </span>
            </div>

            {showFuzzyTrace && (
              <ul
                className="list-none m-0 p-2 border space-y-1 font-mono-data text-[10.5px]"
                style={{ borderColor: 'var(--rule)', backgroundColor: 'var(--bg-panel)', color: 'var(--ink-secondary)' }}
              >
                {analysis.fuzzy.firedRules.map((r) => (
                  <li
                    key={r.ruleId}
                    onMouseEnter={() => setHoveredRule(r)}
                    onMouseLeave={() => setHoveredRule(null)}
                    className="flex items-baseline justify-between gap-2 px-1.5 py-0.5 rounded transition-colors cursor-default"
                    style={{
                      backgroundColor:
                        hoveredRule?.ruleId === r.ruleId ? 'rgba(217, 119, 87, 0.18)' : 'transparent',
                    }}
                  >
                    <span>
                      <strong>{r.ruleId}:</strong> {r.premise} =&gt; <strong>{r.consequent}</strong>
                    </span>
                    <span className="shrink-0" style={{ color: 'var(--accent-terracotta)' }}>
                      α={r.strength.toFixed(2)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2" style={{ borderColor: 'var(--rule)' }}>
          <div className="flex items-center gap-1.5" role="tablist" aria-label="Matched papers and entities">
            <button
              type="button"
              role="tab"
              aria-selected={activeResultTab === 'papers'}
              onClick={() => setActiveResultTab('papers')}
              className={`quiet-control text-xs ${activeResultTab === 'papers' ? 'quiet-control-active' : ''}`}
            >
              Called Publications ({analysis.calledPapers.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeResultTab === 'nodes'}
              onClick={() => setActiveResultTab('nodes')}
              className={`quiet-control text-xs ${activeResultTab === 'nodes' ? 'quiet-control-active' : ''}`}
            >
              Matched Entities ({analysis.matchedNodes.length})
            </button>
          </div>
          {!isExpanded && (
            <button type="button" onClick={() => setIsExpanded(true)} className="action-link text-xs">
              Open full-screen view
            </button>
          )}
        </div>

        {activeResultTab === 'papers' && (
          <div className={compactChart ? 'grid grid-cols-1 md:grid-cols-2 gap-2.5' : 'space-y-2.5'}>
            {analysis.calledPapers.length === 0 ? (
              <p className="m-0 text-xs" style={{ color: 'var(--ink-muted)' }}>
                No publications crossed the certainty-factor activation threshold for this query.
              </p>
            ) : (
              analysis.calledPapers.slice(0, compactChart ? 4 : 8).map((p) => (
                <article
                  key={p.slug}
                  className="border p-3 space-y-1.5"
                  style={{ borderColor: 'var(--rule)', backgroundColor: 'var(--bg-panel)' }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <a
                      href={`/publications/${p.slug}/`}
                      className="font-subheading text-sm font-semibold leading-snug text-link"
                    >
                      {p.title}
                    </a>
                    <span
                      className="shrink-0 font-mono-data text-[11px] font-semibold px-1.5 py-0.5 rounded"
                      style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--accent-blue)' }}
                      title={`Combined Certainty Factor CF = +${p.mycinCF.toFixed(2)}`}
                    >
                      P={Math.round(p.relationProb * 100)}%
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-[10.5px] font-mono-data" style={{ color: 'var(--ink-muted)' }}>
                    <span>{p.year}</span>
                    <span>·</span>
                    <span>CF +{p.mycinCF.toFixed(2)}</span>
                  </div>
                  {p.supportingNodes.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {p.supportingNodes.map((sn) => (
                        <button
                          key={`${p.slug}-${sn.nodeIdx}`}
                          type="button"
                          onClick={() => jumpToNode(sn.nodeIdx)}
                          className="px-1.5 py-0.5 border text-[10.5px] cursor-pointer bg-transparent hover:bg-[var(--bg-subtle)] truncate max-w-[200px]"
                          style={{ borderColor: 'var(--rule)', color: 'var(--ink-secondary)' }}
                        >
                          <span
                            className="inline-block h-1.5 w-1.5 rounded-full mr-1"
                            style={{ backgroundColor: getColorHex(sn.type, isDark) }}
                          />
                          {sn.label}
                        </button>
                      ))}
                    </div>
                  )}
                </article>
              ))
            )}
          </div>
        )}

        {activeResultTab === 'nodes' && (
          <div className={compactChart ? 'grid grid-cols-1 md:grid-cols-2 gap-2' : 'space-y-2'}>
            {analysis.matchedNodes.length === 0 ? (
              <p className="m-0 text-xs" style={{ color: 'var(--ink-muted)' }}>
                No graph entities crossed the certainty-factor threshold for this query.
              </p>
            ) : (
              analysis.matchedNodes.slice(0, compactChart ? 8 : 18).map((mn) => (
                <button
                  key={`mn-${mn.node.id}`}
                  type="button"
                  onClick={() => jumpToNode(mn.nodeIdx)}
                  className="w-full text-left border p-2.5 space-y-1 cursor-pointer bg-transparent hover:bg-[var(--bg-subtle)] transition-colors"
                  style={{
                    borderColor: pinnedIdx === mn.nodeIdx ? 'var(--accent-terracotta)' : 'var(--rule)',
                  }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-semibold leading-snug" style={{ color: 'var(--ink-primary)' }}>
                      <span
                        className="inline-block h-2 w-2 rounded-full mr-1.5 align-middle"
                        style={{ backgroundColor: getColorHex(mn.node.type, isDark) }}
                      />
                      {mn.node.label}
                    </span>
                    <span
                      className="shrink-0 font-mono-data text-[11px] font-semibold"
                      style={{ color: 'var(--accent-terracotta)' }}
                    >
                      P={Math.round(mn.relationProb * 100)}%
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] font-mono-data" style={{ color: 'var(--ink-muted)' }}>
                    <span style={{ color: getColorHex(mn.node.type, isDark) }}>{mn.node.type}</span>
                    <span>CF +{mn.mycinCF.toFixed(2)}</span>
                    <span>cos {mn.vectorSim.toFixed(2)}</span>
                    <span>kw {mn.keywordScore.toFixed(2)}</span>
                    <span>PPR {mn.pprScore.toFixed(2)}</span>
                    <span style={{ color: 'var(--accent-teal)' }}>[{mn.firedEvidence.join('+')}]</span>
                  </div>
                </button>
              ))
            )}
          </div>
        )}
      </div>
    );
  };

  // Unobstructed 3D Canvas Stage (with Zoom / Fly-Inside Controls + Legend, ZERO blocking overlay!)
  const renderCanvasStage = (heightClass: string) => (
    <div
      className={`relative w-full ${heightClass}`}
      style={{ backgroundColor: isDark ? 'var(--bg-page)' : '#FFFFFF' }}
    >
      <SphereErrorBoundary
        fallback={
          <div className="p-6 text-sm font-ui" style={{ color: 'var(--ink-muted)' }}>
            WebGL is unavailable in this browser. Switch to Index view above to explore the knowledge graph.
          </div>
        }
      >
        <div
          ref={containerRef}
          className="w-full h-full"
          role="img"
          aria-label="Interactive 3D Directed Heterogeneous Knowledge Graph. Drag to orbit, zoom in to fly inside, and hover or click nodes to inspect provenance and directed paths below."
        />
      </SphereErrorBoundary>

      {/* Bottom-left Camera Zoom & Fly-Inside Controls */}
      {(!compactTeaserOnly || isExpanded) && (
        <div
          className="absolute bottom-3 left-3 z-10 flex items-center gap-1 px-1.5 py-1 rounded-full border font-mono-data text-[11px] backdrop-blur-md"
          style={{ backgroundColor: 'var(--glass-bg-elevated)', borderColor: 'var(--glass-border)' }}
        >
          <button
            type="button"
            onClick={() => adjustZoom(0.76)}
            data-kg-zoom-in="true"
            title="Zoom in"
            className="px-2 py-0.5 border-0 bg-transparent hover:bg-[var(--bg-subtle)] cursor-pointer font-semibold"
            style={{ color: 'var(--ink-primary)' }}
          >
            +
          </button>
          <button
            type="button"
            onClick={() => adjustZoom(1.28)}
            data-kg-zoom-out="true"
            title="Zoom out"
            className="px-2 py-0.5 border-0 bg-transparent hover:bg-[var(--bg-subtle)] cursor-pointer font-semibold"
            style={{ color: 'var(--ink-primary)' }}
          >
            −
          </button>
          <button
            type="button"
            onClick={flyInsideSphere}
            data-kg-zoom-inside="true"
            title="Fly inside the 3D sphere"
            className="px-2 py-0.5 border-l bg-transparent hover:bg-[var(--bg-subtle)] cursor-pointer"
            style={{ borderColor: 'var(--rule)', color: 'var(--accent-blue)' }}
          >
            Inside
          </button>
          <button
            type="button"
            onClick={fitSphereToScreen}
            data-kg-zoom-fit="true"
            title="Fit whole graph to viewport"
            className="px-2 py-0.5 border-l bg-transparent hover:bg-[var(--bg-subtle)] cursor-pointer"
            style={{ borderColor: 'var(--rule)', color: 'var(--ink-secondary)' }}
          >
            Fit
          </button>
        </div>
      )}

      {/* Bottom-right concise legend */}
      {(!compactTeaserOnly || isExpanded) && (
        <div
          className="pointer-events-none absolute bottom-3 right-3 hidden sm:flex flex-wrap items-center gap-3 px-3 py-1 rounded-full border text-[10.5px] font-mono-data backdrop-blur-md"
          style={{
            backgroundColor: 'var(--glass-bg-elevated)',
            borderColor: 'var(--glass-border)',
            color: 'var(--ink-muted)',
          }}
        >
          <span className="inline-flex items-center gap-1">
            <span className="inline-block h-1.5 w-3" style={{ backgroundColor: 'var(--accent-teal)' }} />
            incoming
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="inline-block h-1.5 w-3" style={{ backgroundColor: 'var(--accent-terracotta)' }} />
            {pathResult?.found
              ? 'shortest path'
              : analysis && activeIdx === null
                ? 'query-induced subgraph'
                : 'outgoing'}
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="inline-block h-1.5 w-3" style={{ backgroundColor: 'var(--accent-blue)' }} />
            2-hop walk
          </span>
          <span>{isExpanded ? 'Drag orbit · Wheel zoom' : 'Drag orbit · Ctrl+Wheel zoom'}</span>
        </div>
      )}
    </div>
  );

  // Expanded Full-Viewport Studio Portal
  const expandedModal =
    isExpanded && portalMounted
      ? createPortal(
          <div
            className="fixed inset-0 z-[95] flex items-center justify-center p-0 sm:p-4 font-ui backdrop-blur-md"
            style={{ backgroundColor: isDark ? 'rgba(10, 9, 8, 0.66)' : 'rgba(15, 23, 42, 0.44)' }}
            role="dialog"
            aria-modal="true"
            aria-label="Expanded Directed Heterogeneous Knowledge Graph and Relevance Explorer"
            onClick={(e) => {
              if (e.target === e.currentTarget) setIsExpanded(false);
            }}
          >
            <div
              className="w-full h-full max-w-[1520px] max-h-[100dvh] sm:max-h-[95dvh] sm:rounded-3xl border shadow-2xl flex flex-col overflow-hidden"
              style={{ borderColor: 'var(--glass-border)', backgroundColor: isDark ? 'var(--bg-panel)' : '#FFFFFF' }}
            >
              {/* Modal Top Bar: Title + Close always pinned on top row on mobile; tools wrap cleanly */}
              <div
                className="flex flex-wrap md:flex-nowrap items-center justify-between gap-2 px-3 sm:px-5 py-2.5 border-b shrink-0"
                style={{ borderColor: 'var(--rule)', backgroundColor: 'var(--bg-subtle)' }}
              >
                <div className="min-w-0 flex-1 flex items-baseline gap-2.5 order-1">
                  <h2 className="m-0 font-display text-base sm:text-lg font-semibold leading-tight truncate">
                    Research Knowledge Graph
                  </h2>
                  <span className="hidden xl:inline text-[11px] truncate" style={{ color: 'var(--ink-muted)' }}>
                    Lexical–Semantic Cosine · PPR (d=0.85) · Certainty Factors · Mamdani Fuzzy
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 w-full md:w-auto order-3 md:order-2">
                  <button
                    type="button"
                    onClick={() => setMobileControlsOpen((v) => !v)}
                    data-toggle-mobile-search="true"
                    className={`quiet-control mobile-only-control text-xs lg:hidden ${mobileControlsOpen ? 'quiet-control-active' : ''}`}
                    style={{ minHeight: '30px', padding: '0.18rem 0.6rem' }}
                  >
                    {mobileControlsOpen ? 'Hide Search' : 'Search & Idea'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setStudioMode((m) => (m === 'path' ? 'matcher' : 'path'))}
                    data-open-path-search="true"
                    className={`quiet-control text-xs ${studioMode === 'path' ? 'quiet-control-active' : ''}`}
                    style={{ minHeight: '30px', padding: '0.18rem 0.6rem' }}
                  >
                    Path Search
                  </button>
                  <button
                    type="button"
                    onClick={() => setStudioMode((m) => (m === 'rules' ? 'matcher' : 'rules'))}
                    data-open-rules-json="true"
                    className={`quiet-control text-xs ${studioMode === 'rules' ? 'quiet-control-active' : ''}`}
                    style={{ minHeight: '30px', padding: '0.18rem 0.6rem' }}
                  >
                    Rules &amp; JSON
                  </button>
                  <button
                    type="button"
                    onClick={resetGraphAll}
                    data-kg-reset="true"
                    className="quiet-control text-xs"
                    style={{ minHeight: '30px', padding: '0.18rem 0.6rem' }}
                  >
                    Reset
                  </button>
                  <button
                    type="button"
                    onClick={() => setUseFlatIndex((v) => !v)}
                    className="quiet-control text-xs hidden sm:inline-flex"
                    style={{ minHeight: '30px', padding: '0.18rem 0.6rem' }}
                  >
                    {showList ? '3D view' : 'Index'}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setIsExpanded(false)}
                  data-close-expanded-kg="true"
                  className="quiet-control quiet-control-active text-xs shrink-0 order-2 md:order-3"
                  style={{ minHeight: '30px', padding: '0.18rem 0.7rem' }}
                  aria-label="Close expanded knowledge graph"
                >
                  Close
                </button>
              </div>

              {/* Clean Top-Aligned Dual Controls Strip: Always shown on Desktop (lg+); toggled drawer on Mobile so 3D graph dominates viewport */}
              <div
                data-expanded-controls="true"
                className={`${mobileControlsOpen ? 'block max-h-[42dvh] overflow-y-auto' : 'hidden'} lg:block lg:max-h-none lg:overflow-visible px-4 sm:px-5 py-2.5 border-b shrink-0`}
                style={{ borderColor: 'var(--rule)', backgroundColor: 'var(--bg-panel)' }}
              >
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
                  <div className="lg:col-span-4 space-y-1.5">
                    <span className="block text-[11px] font-medium" style={{ color: 'var(--ink-secondary)' }}>
                      Jump to a specific graph entity:
                    </span>
                    {renderEntitySearch('kg-search-expanded', true)}
                  </div>
                  <div className="lg:col-span-8">{renderIdeaForm('kg-idea-query-expanded', true)}</div>
                </div>
              </div>

              {/* Expanded Workspace Body */}
              <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-y-auto lg:overflow-hidden">
                {/* Left 7 cols: 100% Unobstructed Interactive 3D Knowledge Graph */}
                <div
                  className="lg:col-span-7 flex flex-col min-h-[380px] lg:min-h-0 border-b lg:border-b-0 lg:border-r"
                  style={{ borderColor: 'var(--rule)' }}
                >
                  <div
                    className="flex items-center gap-1.5 px-3 sm:px-4 py-2 border-b overflow-x-auto sm:flex-wrap"
                    style={{ borderColor: 'var(--rule)', backgroundColor: 'var(--bg-subtle)' }}
                  >
                    {FILTER_TYPES.map((t) => {
                      const active = filterType === t;
                      return (
                        <button
                          key={`exp-${t}`}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setFilterType(t)}
                          className={`quiet-control text-[11px] shrink-0 ${active ? 'quiet-control-active' : ''}`}
                          style={{ minHeight: '24px', padding: '0.1rem 0.45rem' }}
                        >
                          {t !== 'All' && (
                            <span
                              aria-hidden="true"
                              className="inline-block h-1.5 w-1.5 rounded-full"
                              style={{ backgroundColor: active ? 'var(--bg-panel)' : getColorHex(t, isDark) }}
                            />
                          )}
                          {t}
                        </button>
                      );
                    })}
                  </div>

                  {showList ? (
                    <div className="flex-1 overflow-y-auto p-4 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {graph.nodes
                        .filter((n) => filterType === 'All' || n.type === filterType)
                        .slice(0, 140)
                        .map((node) => {
                          const idx = indexed.idToIdx.get(node.id) ?? 0;
                          return (
                            <button
                              key={`el-${node.id}`}
                              type="button"
                              onClick={() => {
                                setPinnedIdx(idx);
                                setUseFlatIndex(false);
                              }}
                              className="text-left px-2.5 py-1.5 text-xs flex items-center justify-between gap-2 border cursor-pointer bg-transparent hover:bg-[var(--bg-subtle)]"
                              style={{ borderColor: 'var(--rule)', color: 'var(--ink-primary)' }}
                            >
                              <span className="truncate">{node.label}</span>
                              <span className="text-[10px] shrink-0 font-mono-data" style={{ color: getColorHex(node.type, isDark) }}>
                                {node.type}
                              </span>
                            </button>
                          );
                        })}
                    </div>
                  ) : (
                    renderCanvasStage('flex-1 min-h-[360px]')
                  )}
                </div>

                {/* Right 5 cols: Docked Entity Inspector + Studio Panel (Idea Matcher / Path Search / Rules & JSON) */}
                <div className="lg:col-span-5 lg:overflow-y-auto flex flex-col bg-[var(--bg-panel)]">
                  {/* Docked Node Inspector in Right Panel (never covers the 3D sphere!) */}
                  {activeNode && <div className="shrink-0">{renderDockedNodeInspector()}</div>}

                  <div className="p-4 sm:p-5 space-y-4 flex-1">
                    {studioMode === 'rules' ? (
                      renderRulesAndJsonPanel()
                    ) : studioMode === 'path' ? (
                      renderPathFinderPanel()
                    ) : !analysis ? (
                      <div className="space-y-4">
                        <div className="rounded-2xl border p-4 space-y-2.5" style={{ borderColor: 'var(--rule)', backgroundColor: 'var(--bg-subtle)' }}>
                          <p className="m-0 font-subheading text-base font-semibold" style={{ color: 'var(--ink-primary)' }}>
                            How Your Idea Is Matched Against My Research Work
                          </p>
                          <ol className="m-0 pl-4 space-y-1.5 text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                            <li>
                              <strong>Hybrid Lexical–Semantic Vectorization &amp; Keyword Selection:</strong> Projects text onto normalized concept axes, character 3/4-gram subword vectors, and IDF-weighted stemmed keywords.
                            </li>
                            <li>
                              <strong>Personalized PageRank (d = 0.85):</strong> Diffuses query teleportation probability across typed graph edges to score structurally central multi-hop entities.
                            </li>
                            <li>
                              <strong>Certainty-Factor Evidence Propagation:</strong> Combines lexical–semantic, keyword, and PPR evidence rules via a certainty-factor algebra inspired by{' '}
                              <a href={MYCIN_ARCHIVE_URL} target="_blank" rel="noopener noreferrer" className="text-link">
                                Stanford&apos;s MYCIN expert system
                              </a>{' '}
                              to estimate each entity&apos;s posterior relevance probability and call supporting publications.
                            </li>
                            <li>
                              <strong>Mamdani Fuzzy Inference &amp; Centroid Defuzzification:</strong> Evaluates membership functions through an IF–THEN rule base and computes the Center of Gravity (z*) on 0–100%.
                            </li>
                          </ol>
                        </div>
                        {renderPathFinderPanel()}
                      </div>
                    ) : (
                      renderAnalysisResults(false)
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )
      : null;

  if (compactTeaserOnly) {
    return (
      <>
        <div
          ref={shellRef}
          className="kg-sphere-shell relative flex-1 min-h-[180px] md:min-h-[120px] rounded-2xl overflow-hidden border shadow-sm"
          style={{ borderColor: 'var(--glass-border)', backgroundColor: isDark ? 'var(--bg-page)' : '#FFFFFF' }}
        >
          <button
            type="button"
            onClick={() => setIsExpanded(true)}
            data-expand-kg="true"
            className="quiet-control text-xs absolute top-3 right-3 z-20 backdrop-blur-md"
            style={{
              minHeight: '32px',
              backgroundColor: 'var(--glass-bg-elevated)',
              borderColor: 'var(--glass-border)',
              color: 'var(--accent-blue)',
              boxShadow: 'var(--glass-highlight), 0 4px 12px var(--shadow-elevated)',
            }}
          >
            <svg
              viewBox="0 0 24 24"
              className="w-3.5 h-3.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <polyline points="15 3 21 3 21 9" />
              <polyline points="9 21 3 21 3 15" />
              <line x1="21" y1="3" x2="14" y2="10" />
              <line x1="3" y1="21" x2="10" y2="14" />
            </svg>
            Expand View
          </button>
          {!isExpanded && renderCanvasStage('h-full min-h-[180px] md:min-h-[120px]')}
        </div>
        {expandedModal}
      </>
    );
  }

  return (
    <>
      <div
        ref={shellRef}
        className="kg-sphere-shell rounded-2xl overflow-hidden border shadow-sm"
        style={{ borderColor: 'var(--glass-border)', backgroundColor: 'var(--bg-panel)' }}
      >
        {/* Top Controls Bar: Entity Search + Idea Matcher + Pulse A/B Toggle + Path Search + Reset + Expand */}
        <div
          className="flex flex-col gap-2.5 px-4 py-3 border-b font-ui"
          style={{ borderColor: 'var(--rule)', backgroundColor: 'var(--bg-subtle)' }}
        >
          {/* Row 1: Entity Search + Action Buttons */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            {renderEntitySearch('kg-search-inline')}

            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <button
                type="button"
                onClick={() => setShowInlinePath((v) => !v)}
                className={`quiet-control text-xs ${showInlinePath ? 'quiet-control-active' : ''}`}
                style={{ minHeight: '32px' }}
              >
                Path Search
              </button>
              <button
                type="button"
                onClick={resetGraphAll}
                data-kg-reset="true"
                className="quiet-control text-xs"
                style={{ minHeight: '32px' }}
              >
                Reset
              </button>
              <button
                type="button"
                onClick={() => setUseFlatIndex((v) => !v)}
                className="quiet-control text-xs"
                style={{ minHeight: '32px' }}
              >
                {showList ? '3D sphere view' : 'Index view'}
              </button>
              <button
                type="button"
                onClick={() => setIsExpanded(true)}
                data-expand-kg="true"
                className="quiet-control text-xs"
                style={{
                  minHeight: '32px',
                  borderColor: 'var(--accent-blue)',
                  color: 'var(--accent-blue)',
                }}
              >
                <svg
                  viewBox="0 0 24 24"
                  className="w-3.5 h-3.5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <polyline points="15 3 21 3 21 9" />
                  <polyline points="9 21 3 21 3 15" />
                  <line x1="21" y1="3" x2="14" y2="10" />
                  <line x1="3" y1="21" x2="10" y2="14" />
                </svg>
                Expand View
              </button>
            </div>
          </div>

          {/* Row 2: Inline Idea Relevance Matcher */}
          {renderIdeaForm('kg-idea-query-inline', false)}

          {/* Row 3: Entity Type Filter Pills */}
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter entity types">
            {FILTER_TYPES.map((t) => {
              const active = filterType === t;
              return (
                <button
                  key={t}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFilterType(t)}
                  className={`quiet-control text-xs ${active ? 'quiet-control-active' : ''}`}
                  style={{ minHeight: '26px', padding: '0.15rem 0.5rem' }}
                >
                  {t !== 'All' && (
                    <span
                      aria-hidden="true"
                      className="inline-block h-2 w-2 rounded-full"
                      style={{ backgroundColor: active ? 'var(--bg-panel)' : getColorHex(t, isDark) }}
                    />
                  )}
                  {t}
                </button>
              );
            })}
          </div>
        </div>

        {/* INLINE FULL-WIDTH UNOBSTRUCTED 3D GRAPH STAGE */}
        {isExpanded ? (
          <div className="w-full h-[460px] sm:h-[520px] lg:h-[560px] flex items-center justify-center font-ui text-xs" style={{ color: 'var(--ink-muted)' }}>
            Expanded view open…
          </div>
        ) : showList ? (
          <div className="p-4 max-h-[480px] overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1.5 font-ui">
            {graph.nodes
              .filter((n) => filterType === 'All' || n.type === filterType)
              .slice(0, 120)
              .map((node) => {
                const idx = indexed.idToIdx.get(node.id) ?? 0;
                return (
                  <button
                    key={node.id}
                    type="button"
                    onClick={() => {
                      setPinnedIdx(idx);
                      setUseFlatIndex(false);
                    }}
                    className="text-left px-2.5 py-1.5 text-xs flex items-center justify-between gap-2 border cursor-pointer bg-transparent hover:bg-[var(--bg-subtle)]"
                    style={{ borderColor: 'var(--rule)', color: 'var(--ink-primary)' }}
                  >
                    <span className="truncate">{node.label}</span>
                    <span className="text-[10px] shrink-0 font-mono-data" style={{ color: getColorHex(node.type, isDark) }}>
                      {node.type}
                    </span>
                  </button>
                );
              })}
          </div>
        ) : (
          renderCanvasStage('h-[420px] sm:h-[500px] lg:h-[540px]')
        )}

        {/* DOCKED NODE INSPECTOR DIRECTLY BELOW CANVAS (NEVER COVERS THE GRAPH!) */}
        {!isExpanded && renderDockedNodeInspector()}

        {/* OPTIONAL INLINE SHORTEST PATH FINDER */}
        {!isExpanded && showInlinePath && (
          <div className="p-4 border-t" style={{ borderColor: 'var(--rule)', backgroundColor: 'var(--bg-panel)' }}>
            {renderPathFinderPanel()}
          </div>
        )}

        {/* INLINE IDEA MATCHER RESULTS */}
        {!isExpanded && analysis && (
          <div className="p-4 border-t" style={{ borderColor: 'var(--rule)', backgroundColor: 'var(--bg-panel)' }}>
            {renderAnalysisResults(true)}
          </div>
        )}
      </div>

      {expandedModal}
    </>
  );
}
