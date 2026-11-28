import type { DenseKnowledgeGraph, DenseKgNode } from '@/lib/content';

export interface MatchedNodeResult {
  nodeIdx: number;
  node: DenseKgNode;
  vectorSim: number;
  keywordScore: number;
  pprScore: number;
  mycinCF: number; // [-1, 1] Shortliffe & Buchanan Certainty Factor
  relationProb: number; // [0, 1] Prior-adjusted MYCIN posterior probability
  firedEvidence: ('Vector' | 'Keyword' | 'PPR')[];
}

export interface CalledPaperResult {
  slug: string;
  title: string;
  year: number;
  mycinCF: number;
  relationProb: number;
  supportingNodes: {
    nodeIdx: number;
    label: string;
    type: string;
    mycinCF: number;
    ruleWeight: number;
  }[];
}

export type FuzzyOutputSetName = 'Distinct' | 'Tangential' | 'Adjacent' | 'Strong' | 'Direct';

export const FUZZY_OUTPUT_SETS: readonly FuzzyOutputSetName[] = [
  'Distinct',
  'Tangential',
  'Adjacent',
  'Strong',
  'Direct',
] as const;

export interface FuzzyRuleActivation {
  ruleId: string;
  premise: string;
  consequent: FuzzyOutputSetName;
  strength: number; // [0, 1]
}

export interface FuzzyAlignmentResult {
  score: number; // 0..100 integer centroid-defuzzified relevance score
  centroidX: number; // exact continuous Center of Gravity z* in [0, 100]
  centroidY: number; // aggregated membership mu_agg(z*) at centroid
  aggregatedCurve: number[]; // length 101: mu_agg(z) for z = 0..100
  label: string;
  summary: string;
  inputs: {
    semantic: { crisp: number; low: number; moderate: number; high: number };
    graphSupport: { crisp: number; low: number; moderate: number; high: number };
    evidenceCertainty: { crisp: number; low: number; moderate: number; high: number };
  };
  firedRules: FuzzyRuleActivation[];
}

export interface IdeaAnalysisResult {
  query: string;
  matchedNodes: MatchedNodeResult[];
  calledPapers: CalledPaperResult[];
  fuzzy: FuzzyAlignmentResult;
  matchedNodeCFMap: Map<number, number>;
  totalMatchedNodeCount: number;
  signalBreakdown: {
    vectorCount: number;
    keywordCount: number;
    pprCount: number;
  };
  elapsedMs: number;
}

export interface ShortestPathStep {
  fromIdx: number;
  toIdx: number;
  relation: string;
  direction: 'forward' | 'reverse';
}

export interface ShortestPathResult {
  found: boolean;
  directed: boolean;
  startIdx: number;
  endIdx: number;
  nodeIndices: number[];
  steps: ShortestPathStep[];
}

export const ENGINE_SPECIFICATION = {
  retrievalAndScoring: [
    {
      stage: '1. Hybrid Lexical–Semantic Cosine Similarity',
      formula: 's_vec(q, i) = 0.44 · cos(c_q, c_i) + 0.30 · cos(tf_stem(q), tf_stem(i)) + 0.26 · cos(tf_char34(q), tf_char34(i))',
      detail:
        'Projects query and node context onto L2-normalized semantic concept axes, stemmed TF-IDF vectors, and character 3/4-gram subword vectors.',
    },
    {
      stage: '2. IDF-Weighted Keyword & Phrase Selection',
      formula: 's_kw(q, i) = clamp(0.85 · (Σ idf_matched / Σ idf_query) + phrase_bonus, 0, 1)',
      detail: 'Evaluates exact and stemmed token overlap weighted by corpus inverse document frequency.',
    },
    {
      stage: '3. Personalized PageRank (PPR)',
      formula: 'p^(t+1) = (1 - d) · v(q) + d · W^T p^(t),   d = 0.85,  22 iterations',
      detail:
        'Diffuses query-seeded teleportation vector v(q) across directed (weight 1.0) and reverse (weight 0.7) typed knowledge-graph edges.',
    },
    {
      stage: '4. Certainty-Factor Evidence Propagation (inspired by Shortliffe & Buchanan MYCIN)',
      formula: 'CF(a,b) = a + b(1 - a) [a,b >= 0];  P(H|E) = P(H) + CF · (1 - P(H)) with P(H) = 0.05',
      detail:
        'Combines Vector (w<=0.88), Keyword (w<=0.84), and PPR (w<=0.68) evidence rules per node, applies an MD = -0.35 disbelief guard against ungrounded hubs, and propagates node CFs weighted by entity type to call supporting publications.',
    },
  ],
  fuzzyMembershipFunctions: {
    inputs: {
      universe: '[0, 1]',
      Low: 'trapezoid(0.00, 0.00, 0.18, 0.44)',
      Moderate: 'triangle(0.20, 0.50, 0.80)',
      High: 'trapezoid(0.56, 0.78, 1.00, 1.00)',
    },
    outputs: {
      universe: '[0, 100]',
      Distinct: 'trapezoid(0, 0, 12, 26)',
      Tangential: 'triangle(18, 33, 48)',
      Adjacent: 'triangle(38, 54, 70)',
      Strong: 'triangle(62, 76, 89)',
      Direct: 'trapezoid(79, 91, 100, 100)',
    },
    defuzzification: 'Center of Gravity (Centroid): z* = Σ z · μ_agg(z) / Σ μ_agg(z) over z ∈ {0..100}',
  },
  mamdaniRules: [
    { id: 'R1', rule: 'IF LexicalSemantic IS High AND CertaintyFactor IS High THEN Alignment IS Direct' },
    { id: 'R2', rule: 'IF LexicalSemantic IS High AND GraphPPR IS High THEN Alignment IS Direct' },
    { id: 'R3', rule: 'IF LexicalSemantic IS Moderate AND CertaintyFactor IS High THEN Alignment IS Strong' },
    { id: 'R4', rule: 'IF LexicalSemantic IS High AND CertaintyFactor IS Moderate THEN Alignment IS Strong' },
    { id: 'R5', rule: 'IF LexicalSemantic IS Moderate AND GraphPPR IS High THEN Alignment IS Strong' },
    { id: 'R6', rule: 'IF LexicalSemantic IS Moderate AND CertaintyFactor IS Moderate THEN Alignment IS Adjacent' },
    { id: 'R7', rule: 'IF LexicalSemantic IS Low AND CertaintyFactor IS Moderate THEN Alignment IS Tangential' },
    { id: 'R8', rule: 'IF LexicalSemantic IS Low AND GraphPPR IS Moderate THEN Alignment IS Tangential' },
    { id: 'R9', rule: 'IF LexicalSemantic IS Low AND CertaintyFactor IS Low THEN Alignment IS Distinct' },
  ],
} as const;

const STOPWORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'but', 'if', 'then', 'else', 'when', 'at', 'by', 'for', 'with',
  'about', 'against', 'between', 'into', 'through', 'during', 'before', 'after', 'above', 'below',
  'to', 'from', 'up', 'down', 'in', 'out', 'on', 'off', 'over', 'under', 'again', 'further', 'once',
  'here', 'there', 'where', 'why', 'how', 'all', 'any', 'both', 'each', 'few', 'more', 'most',
  'other', 'some', 'such', 'no', 'nor', 'not', 'only', 'own', 'same', 'so', 'than', 'too', 'very',
  'can', 'will', 'just', 'should', 'now', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
  'have', 'has', 'had', 'do', 'does', 'did', 'of', 'as', 'it', 'its', 'this', 'that', 'these',
  'those', 'we', 'our', 'you', 'your', 'my', 'i', 'me', 'they', 'their', 'using', 'used', 'use',
  'via', 'based', 'approach', 'method', 'methods', 'study', 'paper', 'work', 'research', 'idea',
  'want', 'build', 'system', 'systems', 'model', 'models', 'data', 'new', 'like', 'also', 'make',
]);

/**
 * Curated semantic concept clusters projecting synonyms and related vocabulary
 * onto shared dense axes (so e.g. "boy" <-> "man", "doctor" <-> "clinical",
 * "blindly agreeing" <-> "sycophancy", "fabrication" <-> "hallucination" share cosine similarity).
 */
const SEMANTIC_CONCEPT_AXES: readonly { id: string; terms: readonly string[] }[] = [
  {
    id: 'clinical_care',
    terms: [
      'clinic', 'medic', 'health', 'healthcar', 'hospit', 'patient', 'doctor', 'physician', 'nurs',
      'clinician', 'icu', 'ehr', 'emr', 'diagnos', 'triag', 'treatment', 'therap', 'care', 'mimic',
      'bedsid', 'chart', 'note', 'discharg', 'chronic', 'diseas', 'symptom', 'prescrib', 'drug',
      'medicat', 'biomed', 'patholog', 'ward', 'emerg', 'selfcar', 'outpatient',
    ],
  },
  {
    id: 'sepsis_protocol',
    terms: [
      'sepsi', 'septic', 'bundl', 'protocol', 'guidelin', 'complianc', 'compliant', 'antibiot',
      'lactat', 'fluid', 'resuscit', 'vasopressor', 'ssc', 'infection', 'organ', 'dysfunct',
      'microbiolog', 'cultur', 'blood', 'hour', 'timelin', 'adher', 'checklist', 'escal',
    ],
  },
  {
    id: 'sycophancy_behavior',
    terms: [
      'sycophanc', 'sycophant', 'defer', 'agre', 'agreement', 'flatter', 'persuas', 'pressur',
      'manipul', 'acquiesc', 'pushback', 'mislead', 'nudg', 'bias', 'anchoring', 'overconfid',
      'capitulat', 'affirm', 'yield', 'conform', 'behav', 'behavior', 'trust', 'safeti',
    ],
  },
  {
    id: 'hallucination_grounding',
    terms: [
      'hallucinat', 'fabricat', 'confabulat', 'ground', 'factual', 'truth', 'unfaith', 'unsupport',
      'verif', 'evidenc', 'provenanc', 'citat', 'attribut', 'abstent', 'abstain', 'calibrat',
      'uncertaint', 'error', 'fals', 'incorrect', 'invent', 'claim', 'check',
    ],
  },
  {
    id: 'steering_mechanistic',
    terms: [
      'steer', 'activat', 'probe', 'linear', 'attent', 'head', 'layer', 'hidden', 'represent',
      'frozen', 'intervent', 'contrast', 'vector', 'mechanist', 'interpret', 'logit', 'circuit',
      'gate', 'gated', 'inferenc', 'turn', 'resid', 'subspac', 'weight', 'finetun', 'lora',
    ],
  },
  {
    id: 'neurosymbolic_fuzzy',
    terms: [
      'neurosymbol', 'symbol', 'fuzzi', 'logic', 'rule', 'ontolog', 'knowledg', 'graph', 'kg',
      'tripl', 'reason', 'infer', 'mycin', 'certaint', 'belief', 'membership', 'grad', 'graded',
      'explain', 'audita', 'determinist', 'formal', 'semant', 'normaliz', 'axiom', 'deduct',
    ],
  },
  {
    id: 'privacy_governance',
    terms: [
      'privac', 'secur', 'access', 'control', 'abac', 'rbac', 'hipaa', 'phi', 'pii', 'govern',
      'polici', 'boundar', 'permiss', 'leak', 'leakag', 'inject', 'promptinject', 'jailbreak',
      'adversar', 'anonym', 'encrypt', 'auth', 'authent', 'login', 'key', 'guardrail', 'compli',
      'redteam', 'attack', 'defens', 'zero', 'trust', 'audit',
    ],
  },
  {
    id: 'agentic_rag',
    terms: [
      'agent', 'agentic', 'multiag', 'rag', 'retriev', 'augment', 'tool', 'workflow', 'orchestrat',
      'plan', 'planner', 'autonom', 'memory', 'router', 'delegat', 'coordinat', 'pipeline',
      'context', 'chunk', 'search', 'index', 'embed', 'vector', 'rerank', 'swarm', 'copilot',
    ],
  },
  {
    id: 'world_models',
    terms: [
      'world', 'worldmodel', 'trajector', 'state', 'transit', 'simulat', 'counterfact', 'dynam',
      'temporal', 'longitudin', 'environment', 'causal', 'predict', 'forecast', 'horizon',
      'metacognit', 'generalis', 'generaliz', 'task', 'domain', 'abstrac', 'mental',
    ],
  },
  {
    id: 'entropy_reliability',
    terms: [
      'entrop', 'maxent', 'maximum', 'reliabil', 'cyberphys', 'cps', 'infrastructur', 'fault',
      'resili', 'failur', 'probabilit', 'distribut', 'informat', 'theor', 'bayesian', 'markov',
      'stochast', 'dependab', 'availabil', 'robust', 'stress', 'stresstest', 'uncertain',
    ],
  },
  {
    id: 'llm_nlp',
    terms: [
      'ai', 'artifici', 'intellig', 'ml', 'machin', 'deep', 'neural', 'llm', 'languag', 'nlp',
      'text', 'transform', 'gpt', 'llama', 'qwen', 'gemma', 'mistral', 'claude', 'gemini',
      'prompt', 'chat', 'conversat', 'dialog', 'benchmark', 'evaluat', 'metric', 'score',
      'sentiment', 'classif', 'extract', 'summar', 'token', 'generat', 'foundation', 'model',
    ],
  },
  {
    id: 'vision_hardware_iot',
    terms: [
      'vision', 'imag', 'underwat', 'subaquat', 'retinex', 'color', 'recover', 'cnn', 'detect',
      'mask', 'selfi', 'atm', 'vend', 'kiosk', 'iot', 'sensor', 'embed', 'hardwar', 'edg',
      'devic', 'camera', 'smart', 'wearabl', 'realtime', 'dataveillanc', 'surveill', 'radar',
      'pilot', 'combat', 'aircraft', 'flight', 'vehicl',
    ],
  },
  {
    id: 'education_engineering',
    terms: [
      'educat', 'student', 'learn', 'teach', 'curriculum', 'petroleu', 'petroleum', 'engin',
      'asee', 'classroom', 'pedagog', 'tutor', 'instruct', 'course', 'academ', 'univers',
    ],
  },
  {
    id: 'human_demographics',
    terms: [
      'boy', 'man', 'men', 'male', 'girl', 'woman', 'women', 'femal', 'child', 'kid', 'adult',
      'person', 'peopl', 'human', 'user', 'subject', 'individual', 'age', 'gender', 'demograph',
      'elder', 'pediatr', 'youth', 'senior',
    ],
  },
];

// Lightweight Porter-inspired stemmer for crisp English normalization
function stemWord(raw: string): string {
  let w = raw.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (w.length <= 3) return w;
  if (w.endsWith('ies') && w.length > 4) w = `${w.slice(0, -3)}y`;
  else if (w.endsWith('ing') && w.length > 5) w = w.slice(0, -3);
  else if (w.endsWith('ation') && w.length > 7) w = w.slice(0, -5);
  else if (w.endsWith('tions') && w.length > 7) w = w.slice(0, -5);
  else if (w.endsWith('tion') && w.length > 6) w = w.slice(0, -4);
  else if (w.endsWith('ment') && w.length > 6) w = w.slice(0, -4);
  else if (w.endsWith('ness') && w.length > 6) w = w.slice(0, -4);
  else if (w.endsWith('ity') && w.length > 5) w = w.slice(0, -3);
  else if (w.endsWith('ical') && w.length > 6) w = w.slice(0, -4);
  else if (w.endsWith('ally') && w.length > 6) w = w.slice(0, -4);
  else if (w.endsWith('ed') && w.length > 4) w = w.slice(0, -2);
  else if (w.endsWith('es') && w.length > 4) w = w.slice(0, -2);
  else if (w.endsWith('s') && !w.endsWith('ss') && w.length > 3) w = w.slice(0, -1);
  return w;
}

function tokenize(text: string): { raw: string[]; stems: string[] } {
  const parts = text
    .toLowerCase()
    .replace(/[^a-z0-9\-/\s]/g, ' ')
    .split(/[\s/\-]+/)
    .filter((t) => t.length >= 2 && !STOPWORDS.has(t));
  const raw: string[] = [];
  const stems: string[] = [];
  for (const p of parts) {
    raw.push(p);
    stems.push(stemWord(p));
  }
  return { raw, stems };
}

function extractCharNgrams(stems: string[]): Map<string, number> {
  const grams = new Map<string, number>();
  for (const s of stems) {
    if (s.length < 3) continue;
    const padded = `_${s}_`;
    for (let i = 0; i <= padded.length - 3; i++) {
      const g3 = padded.slice(i, i + 3);
      grams.set(g3, (grams.get(g3) || 0) + 1);
    }
    if (s.length >= 4) {
      for (let i = 0; i <= padded.length - 4; i++) {
        const g4 = padded.slice(i, i + 4);
        grams.set(g4, (grams.get(g4) || 0) + 0.7);
      }
    }
  }
  return grams;
}

function projectConceptVector(stems: string[], rawTextLower: string): Float32Array {
  const vec = new Float32Array(SEMANTIC_CONCEPT_AXES.length);
  for (let a = 0; a < SEMANTIC_CONCEPT_AXES.length; a++) {
    const terms = SEMANTIC_CONCEPT_AXES[a].terms;
    let score = 0;
    for (const st of stems) {
      for (const ct of terms) {
        if (st === ct) {
          score += 1.4;
          break;
        }
        if (st.length >= 4 && ct.length >= 4 && (st.startsWith(ct) || ct.startsWith(st))) {
          score += 0.95;
          break;
        }
      }
    }
    // Check compound terms like "prompt injection", "world model", or "artificial intelligence"
    if (a === 6 && rawTextLower.includes('prompt injection')) score += 1.6;
    if (a === 5 && rawTextLower.includes('fuzzy logic')) score += 1.8;
    if (a === 5 && rawTextLower.includes('knowledge graph')) score += 1.5;
    if (a === 4 && rawTextLower.includes('activation steering')) score += 1.8;
    if (a === 8 && rawTextLower.includes('world model')) score += 1.8;
    if (a === 10 && rawTextLower.includes('artificial intelligence')) score += 1.5;
    if (a === 10 && rawTextLower.includes('machine learning')) score += 1.5;
    vec[a] = score > 0 ? Math.log1p(score) : 0;
  }
  let norm = 0;
  for (let i = 0; i < vec.length; i++) norm += vec[i] * vec[i];
  norm = Math.sqrt(norm);
  if (norm > 0) {
    for (let i = 0; i < vec.length; i++) vec[i] /= norm;
  }
  return vec;
}

function denseCosine(a: Float32Array, b: Float32Array): number {
  let dot = 0;
  for (let i = 0; i < a.length; i++) dot += a[i] * b[i];
  return dot;
}

function sparseCosine(a: Map<string, number>, normA: number, b: Map<string, number>, normB: number): number {
  if (normA === 0 || normB === 0) return 0;
  let dot = 0;
  const [smaller, larger] = a.size <= b.size ? [a, b] : [b, a];
  for (const [k, v] of smaller) {
    const ov = larger.get(k);
    if (ov !== undefined) dot += v * ov;
  }
  return dot / (normA * normB);
}

/**
 * Exact Shortliffe & Buchanan (1975) MYCIN Parallel Certainty Factor Combination.
 */
export function combineMycinCF(cf1: number, cf2: number): number {
  const a = Math.max(-0.999, Math.min(0.999, cf1));
  const b = Math.max(-0.999, Math.min(0.999, cf2));
  if (a >= 0 && b >= 0) return a + b * (1 - a);
  if (a < 0 && b < 0) return a + b * (1 + a);
  const denom = 1 - Math.min(Math.abs(a), Math.abs(b));
  return denom <= 1e-6 ? 0 : (a + b) / denom;
}

/**
 * MYCIN Prior-Adjusted Posterior Probability P(H|E) from CF with prior P(H) = 0.05.
 */
export function mycinCFToProbability(cf: number, prior = 0.05): number {
  if (cf >= 0) return Math.min(0.99, prior + cf * (1 - prior));
  return Math.max(0.01, prior * (1 + cf));
}

// Triangular & trapezoidal fuzzy membership primitives
function tri(x: number, a: number, b: number, c: number): number {
  if (x <= a || x >= c) return 0;
  if (x === b) return 1;
  return x < b ? (x - a) / (b - a) : (c - x) / (c - b);
}

function trap(x: number, a: number, b: number, c: number, d: number): number {
  if (x <= a || x >= d) return 0;
  if (x >= b && x <= c) return 1;
  return x < b ? (x - a) / Math.max(1e-6, b - a) : (d - x) / Math.max(1e-6, d - c);
}

function fuzzifyUnit(x: number): { low: number; moderate: number; high: number } {
  const v = Math.max(0, Math.min(1, x));
  return {
    low: trap(v, -0.01, 0, 0.18, 0.44),
    moderate: tri(v, 0.20, 0.50, 0.80),
    high: trap(v, 0.56, 0.78, 1.0, 1.01),
  };
}

export function evalOutputSet(setName: FuzzyOutputSetName, z: number): number {
  switch (setName) {
    case 'Distinct':
      return trap(z, -1, 0, 12, 26);
    case 'Tangential':
      return tri(z, 18, 33, 48);
    case 'Adjacent':
      return tri(z, 38, 54, 70);
    case 'Strong':
      return tri(z, 62, 76, 89);
    case 'Direct':
      return trap(z, 79, 91, 100, 101);
  }
}

const NODE_TYPE_PAPER_WEIGHT: Record<string, number> = {
  Paper: 0.94,
  Method: 0.82,
  Concept: 0.80,
  Limitation: 0.78,
  'Evidence Gate': 0.78,
  Finding: 0.78,
  Contribution: 0.78,
  'Open Problem': 0.75,
  'Open Direction': 0.72,
  'Dataset / Standard': 0.74,
  'World Type': 0.70,
  'Metric / Evidence': 0.68,
  System: 0.68,
  'Research Area': 0.52,
  'Technical Term': 0.54,
  Artifact: 0.56,
  Author: 0.36,
  Venue: 0.38,
  Timeline: 0.25,
};

interface IndexedNodeDoc {
  idx: number;
  labelLower: string;
  stemsSet: Set<string>;
  stemTfidf: Map<string, number>;
  stemNorm: number;
  ngramTfidf: Map<string, number>;
  ngramNorm: number;
  conceptVec: Float32Array;
}

export interface RelevanceIndex {
  graph: DenseKnowledgeGraph;
  docs: IndexedNodeDoc[];
  stemIdf: Map<string, number>;
  ngramIdf: Map<string, number>;
  // Weighted adjacency for Personalized PageRank (undirected + directional boost)
  pprOut: { to: number; weight: number }[][];
  pprOutWeightSum: Float32Array;
  paperBySlug: Map<string, { slug: string; title: string; year: number; nodeIdx: number | null }>;
  nodePaperLinks: Map<number, Set<string>>;
}

export function buildRelevanceIndex(graph: DenseKnowledgeGraph): RelevanceIndex {
  const N = graph.nodes.length;
  const idToIdx = new Map<string, number>();
  const paperBySlug = new Map<string, { slug: string; title: string; year: number; nodeIdx: number | null }>();

  graph.nodes.forEach((node, i) => {
    idToIdx.set(node.id, i);
    if (node.type === 'Paper' && node.slug) {
      const yr = node.sources[0]?.year || 2026;
      paperBySlug.set(node.slug, { slug: node.slug, title: node.label, year: yr, nodeIdx: i });
    }
    for (const src of node.sources) {
      if (src.slug && !paperBySlug.has(src.slug)) {
        paperBySlug.set(src.slug, { slug: src.slug, title: src.title, year: src.year, nodeIdx: null });
      }
    }
  });

  // Build adjacency for PPR and contextual enrichment
  const pprOut: { to: number; weight: number }[][] = Array.from({ length: N }, () => []);
  const neighborLabels: string[][] = Array.from({ length: N }, () => []);
  const nodePaperLinks = new Map<number, Set<string>>();

  const addPaperLink = (idx: number, slug: string) => {
    if (!slug) return;
    let set = nodePaperLinks.get(idx);
    if (!set) {
      set = new Set<string>();
      nodePaperLinks.set(idx, set);
    }
    set.add(slug);
  };

  graph.nodes.forEach((node, i) => {
    if (node.slug) addPaperLink(i, node.slug);
    for (const src of node.sources) {
      if (src.slug) addPaperLink(i, src.slug);
    }
  });

  for (const e of graph.edges) {
    const s = idToIdx.get(e.source);
    const t = idToIdx.get(e.target);
    if (s === undefined || t === undefined || s === t) continue;
    pprOut[s].push({ to: t, weight: 1.0 });
    pprOut[t].push({ to: s, weight: 0.7 });
    if (neighborLabels[s].length < 8) neighborLabels[s].push(graph.nodes[t].label);
    if (neighborLabels[t].length < 8) neighborLabels[t].push(graph.nodes[s].label);

    if (graph.nodes[s].type === 'Paper' && graph.nodes[s].slug) {
      addPaperLink(t, graph.nodes[s].slug);
    }
    if (graph.nodes[t].type === 'Paper' && graph.nodes[t].slug) {
      addPaperLink(s, graph.nodes[t].slug);
    }
  }

  const pprOutWeightSum = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    let sum = 0;
    for (const edge of pprOut[i]) sum += edge.weight;
    pprOutWeightSum[i] = sum;
  }

  // First pass: collect term frequencies and document frequencies
  const rawDocs = graph.nodes.map((node, i) => {
    const primaryText = `${node.label} ${node.label} ${node.type} ${node.pillar}`;
    const contextText = `${node.description || ''} ${neighborLabels[i].slice(0, 4).join(' ')}`;
    const primaryTok = tokenize(primaryText);
    const contextTok = tokenize(contextText);

    const stemCounts = new Map<string, number>();
    for (const s of primaryTok.stems) stemCounts.set(s, (stemCounts.get(s) || 0) + 1.4);
    for (const s of contextTok.stems) stemCounts.set(s, (stemCounts.get(s) || 0) + 0.45);

    const ngramCounts = extractCharNgrams([...primaryTok.stems, ...contextTok.stems.slice(0, 12)]);
    const allLower = `${primaryText} ${contextText}`.toLowerCase();
    const conceptVec = projectConceptVector([...primaryTok.stems, ...contextTok.stems.slice(0, 14)], allLower);

    return {
      idx: i,
      labelLower: node.label.toLowerCase(),
      stemsSet: new Set(primaryTok.stems),
      stemCounts,
      ngramCounts,
      conceptVec,
    };
  });

  const stemDf = new Map<string, number>();
  const ngramDf = new Map<string, number>();
  for (const d of rawDocs) {
    for (const k of d.stemCounts.keys()) stemDf.set(k, (stemDf.get(k) || 0) + 1);
    for (const k of d.ngramCounts.keys()) ngramDf.set(k, (ngramDf.get(k) || 0) + 1);
  }

  const stemIdf = new Map<string, number>();
  for (const [k, df] of stemDf) stemIdf.set(k, Math.log((N + 1) / (df + 1)) + 1);
  const ngramIdf = new Map<string, number>();
  for (const [k, df] of ngramDf) ngramIdf.set(k, Math.log((N + 1) / (df + 1)) + 1);

  const docs: IndexedNodeDoc[] = rawDocs.map((d) => {
    const stemTfidf = new Map<string, number>();
    let sNormSq = 0;
    for (const [k, tf] of d.stemCounts) {
      const w = (1 + Math.log(tf)) * (stemIdf.get(k) || 1);
      stemTfidf.set(k, w);
      sNormSq += w * w;
    }

    const ngramTfidf = new Map<string, number>();
    let gNormSq = 0;
    for (const [k, tf] of d.ngramCounts) {
      const w = (1 + Math.log(tf)) * (ngramIdf.get(k) || 1);
      ngramTfidf.set(k, w);
      gNormSq += w * w;
    }

    return {
      idx: d.idx,
      labelLower: d.labelLower,
      stemsSet: d.stemsSet,
      stemTfidf,
      stemNorm: Math.sqrt(sNormSq),
      ngramTfidf,
      ngramNorm: Math.sqrt(gNormSq),
      conceptVec: d.conceptVec,
    };
  });

  return {
    graph,
    docs,
    stemIdf,
    ngramIdf,
    pprOut,
    pprOutWeightSum,
    paperBySlug,
    nodePaperLinks,
  };
}

/**
 * Full Neuro-Symbolic Relevance Pipeline:
 * 1. Hybrid Vector Cosine Similarity (Semantic Concept Axes + Subword N-grams + Stem TF-IDF)
 * 2. IDF-Weighted Keyword & Phrase Selection
 * 3. Personalized PageRank (PPR, d = 0.85) over the Knowledge Graph
 * 4. MYCIN Certainty Factor (MB/MD -> CF -> Posterior Probability) Propagation to Nodes & Papers
 * 5. Mamdani Fuzzy Logic Inference (Fuzzification -> IF-THEN Rule Base -> Centroid Defuzzification)
 */
export function analyzeIdeaAgainstKG(index: RelevanceIndex, rawQuery: string): IdeaAnalysisResult {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const query = rawQuery.trim();
  const N = index.docs.length;
  const queryLower = query.toLowerCase();
  const { raw: qRaw, stems: qStems } = tokenize(query);

  // Build query vectors
  const qStemCounts = new Map<string, number>();
  for (const s of qStems) qStemCounts.set(s, (qStemCounts.get(s) || 0) + 1);
  const qStemTfidf = new Map<string, number>();
  let qStemNormSq = 0;
  for (const [k, tf] of qStemCounts) {
    const idf = index.stemIdf.get(k) ?? Math.log(N + 1);
    const w = (1 + Math.log(tf)) * idf;
    qStemTfidf.set(k, w);
    qStemNormSq += w * w;
  }
  const qStemNorm = Math.sqrt(qStemNormSq);

  const qNgramCounts = extractCharNgrams(qStems);
  const qNgramTfidf = new Map<string, number>();
  let qNgramNormSq = 0;
  for (const [k, tf] of qNgramCounts) {
    const idf = index.ngramIdf.get(k) ?? Math.log(N + 1) * 0.7;
    const w = (1 + Math.log(tf)) * idf;
    qNgramTfidf.set(k, w);
    qNgramNormSq += w * w;
  }
  const qNgramNorm = Math.sqrt(qNgramNormSq);
  const qConceptVec = projectConceptVector(qStems, queryLower);
  const hasConceptSignal = qConceptVec.some((v) => v > 0);

  // 1. Vector Similarity & Keyword Selection for all N nodes
  const vecScores = new Float32Array(N);
  const kwScores = new Float32Array(N);
  const teleport = new Float32Array(N);
  let teleportSum = 0;

  const uniqueQStems = Array.from(new Set(qStems));
  const totalQIdf = uniqueQStems.reduce((acc, s) => acc + (index.stemIdf.get(s) ?? 3.5), 0) || 1;

  for (let i = 0; i < N; i++) {
    const doc = index.docs[i];
    const stemCos = sparseCosine(qStemTfidf, qStemNorm, doc.stemTfidf, doc.stemNorm);
    const ngramCos = sparseCosine(qNgramTfidf, qNgramNorm, doc.ngramTfidf, doc.ngramNorm);
    const conceptCos = hasConceptSignal ? denseCosine(qConceptVec, doc.conceptVec) : 0;

    // Hybrid vector cosine similarity
    const vecSim = Math.min(
      1,
      hasConceptSignal
        ? 0.44 * conceptCos + 0.30 * stemCos + 0.26 * ngramCos
        : 0.56 * stemCos + 0.44 * ngramCos
    );
    vecScores[i] = vecSim;

    // Explicit keyword & phrase score
    let matchedIdf = 0;
    let hits = 0;
    for (const s of uniqueQStems) {
      if (doc.stemsSet.has(s)) {
        matchedIdf += index.stemIdf.get(s) ?? 3.0;
        hits++;
      }
    }
    let kw = hits > 0 ? Math.min(1, (matchedIdf / totalQIdf) * 0.85 + Math.min(0.25, hits * 0.08)) : 0;
    // Exact phrase bonus when query term appears directly inside node label
    if (queryLower.length >= 4 && doc.labelLower.includes(queryLower)) {
      kw = Math.min(1, kw + 0.45);
    } else {
      for (const tok of qRaw) {
        if (tok.length >= 4 && doc.labelLower.includes(tok)) {
          kw = Math.min(1, kw + 0.14);
          break;
        }
      }
    }
    kwScores[i] = kw;

    const seed = 0.62 * vecSim + 0.38 * kw;
    if (seed > 0.13) {
      const w = Math.pow(seed, 1.7);
      teleport[i] = w;
      teleportSum += w;
    }
  }

  // 2. Personalized PageRank (PPR, damping d = 0.85, 22 power iterations)
  const pprScores = new Float32Array(N);
  let rawPprPeak = 0;
  let activeSeedRatio = 0;

  if (teleportSum > 0) {
    const v = new Float32Array(N);
    let activeSeeds = 0;
    for (let i = 0; i < N; i++) {
      if (teleport[i] > 0) {
        v[i] = teleport[i] / teleportSum;
        activeSeeds++;
      }
    }
    activeSeedRatio = Math.min(1, activeSeeds / 32);

    const damping = 0.85;
    let rank = new Float32Array(v);
    let nextRank = new Float32Array(N);

    for (let iter = 0; iter < 22; iter++) {
      nextRank.fill(0);
      let dangling = 0;
      for (let i = 0; i < N; i++) {
        const ri = rank[i];
        if (ri === 0) continue;
        const outSum = index.pprOutWeightSum[i];
        if (outSum <= 0) {
          dangling += ri;
          continue;
        }
        const scale = (damping * ri) / outSum;
        const edges = index.pprOut[i];
        for (let k = 0; k < edges.length; k++) {
          nextRank[edges[k].to] += scale * edges[k].weight;
        }
      }
      const teleFactor = 1 - damping + damping * dangling;
      for (let i = 0; i < N; i++) {
        nextRank[i] += teleFactor * v[i];
      }
      const swap = rank;
      rank = nextRank;
      nextRank = swap;
    }

    for (let i = 0; i < N; i++) {
      if (rank[i] > rawPprPeak) rawPprPeak = rank[i];
    }
    // Scale PPR relative to peak & overall query grounding strength
    const globalStrength = Math.min(1, teleportSum / 2.2);
    if (rawPprPeak > 0) {
      for (let i = 0; i < N; i++) {
        pprScores[i] = Math.min(1, Math.pow(rank[i] / rawPprPeak, 0.58) * globalStrength);
      }
    }
  }

  // 3. Node-Level MYCIN Certainty Factor Combination
  const allNodeResults: MatchedNodeResult[] = [];
  const matchedNodeCFMap = new Map<number, number>();

  for (let i = 0; i < N; i++) {
    const vs = vecScores[i];
    const ks = kwScores[i];
    const ps = pprScores[i];
    const firedEvidence: ('Vector' | 'Keyword' | 'PPR')[] = [];

    let cf = 0;
    if (vs >= 0.14) {
      const cfVec = Math.min(0.88, Math.pow(vs, 0.88) * 0.88);
      cf = combineMycinCF(cf, cfVec);
      firedEvidence.push('Vector');
    }
    if (ks >= 0.12) {
      const cfKw = Math.min(0.84, Math.pow(ks, 0.85) * 0.84);
      cf = combineMycinCF(cf, cfKw);
      firedEvidence.push('Keyword');
    }
    if (ps >= 0.14 && (vs >= 0.08 || ks >= 0.08 || ps >= 0.34)) {
      const cfPpr = Math.min(0.68, ps * 0.68);
      cf = combineMycinCF(cf, cfPpr);
      firedEvidence.push('PPR');
    }

    // Disbelief (MD) guard against purely structural noise on weakly grounded nodes
    if (vs < 0.10 && ks < 0.08 && cf > 0) {
      cf = combineMycinCF(cf, -0.35);
    }

    if (cf >= 0.14) {
      const relationProb = mycinCFToProbability(cf, 0.05);
      matchedNodeCFMap.set(i, cf);
      allNodeResults.push({
        nodeIdx: i,
        node: index.graph.nodes[i],
        vectorSim: vs,
        keywordScore: ks,
        pprScore: ps,
        mycinCF: cf,
        relationProb,
        firedEvidence,
      });
    }
  }

  allNodeResults.sort((a, b) => b.mycinCF - a.mycinCF || b.pprScore - a.pprScore);
  const topNodes = allNodeResults.slice(0, 18);

  // 4. Rule-Based Paper Calling via MYCIN Propagation from Matched KG Nodes
  const paperEvidence = new Map<
    string,
    { nodeIdx: number; label: string; type: string; mycinCF: number; ruleWeight: number }[]
  >();

  for (const nr of allNodeResults.slice(0, 90)) {
    const slugs = index.nodePaperLinks.get(nr.nodeIdx);
    if (!slugs || slugs.size === 0) continue;
    const ruleWeight = NODE_TYPE_PAPER_WEIGHT[nr.node.type] ?? 0.55;
    for (const slug of slugs) {
      let arr = paperEvidence.get(slug);
      if (!arr) {
        arr = [];
        paperEvidence.set(slug, arr);
      }
      arr.push({
        nodeIdx: nr.nodeIdx,
        label: nr.node.label,
        type: nr.node.type,
        mycinCF: nr.mycinCF,
        ruleWeight,
      });
    }
  }

  const calledPapers: CalledPaperResult[] = [];
  for (const [slug, evList] of paperEvidence) {
    const meta = index.paperBySlug.get(slug);
    if (!meta) continue;
    evList.sort((a, b) => b.mycinCF * b.ruleWeight - a.mycinCF * a.ruleWeight);

    // Combine top 5 distinct node rules per paper with rank attenuation to avoid saturation
    const topEv = evList.slice(0, 5);
    let combinedCF = 0;
    const decay = [0.92, 0.58, 0.36, 0.24, 0.16];
    for (let k = 0; k < topEv.length; k++) {
      const attenuated = topEv[k].mycinCF * topEv[k].ruleWeight * decay[k];
      combinedCF = combineMycinCF(combinedCF, attenuated);
    }

    if (combinedCF >= 0.18) {
      calledPapers.push({
        slug: meta.slug,
        title: meta.title,
        year: meta.year,
        mycinCF: combinedCF,
        relationProb: mycinCFToProbability(combinedCF, 0.05),
        supportingNodes: topEv.filter((e) => e.type !== 'Paper').slice(0, 4),
      });
    }
  }
  calledPapers.sort((a, b) => b.mycinCF - a.mycinCF);

  // 5. Mamdani Fuzzy Logic Relevance Inference (calibrated with corpus breadth so narrow 1-2 node hits cannot over-claim)
  const top5Nodes = allNodeResults.slice(0, 5);
  let vectorCount = 0;
  let keywordCount = 0;
  let pprCount = 0;
  for (const nr of allNodeResults) {
    if (nr.firedEvidence.includes('Vector')) vectorCount++;
    if (nr.firedEvidence.includes('Keyword')) keywordCount++;
    if (nr.firedEvidence.includes('PPR')) pprCount++;
  }

  const peakSem = top5Nodes.length > 0 ? Math.max(...top5Nodes.map((n) => 0.6 * n.vectorSim + 0.4 * n.keywordScore)) : 0;
  const meanSem =
    top5Nodes.length > 0
      ? top5Nodes.reduce((acc, n) => acc + (0.6 * n.vectorSim + 0.4 * n.keywordScore), 0) / top5Nodes.length
      : 0;
  const breadthFactor = Math.min(1, 0.55 + 0.45 * Math.min(1, allNodeResults.length / 24));
  const crispSemantic = Math.min(1, (0.52 * peakSem + 0.48 * meanSem) * breadthFactor);

  const meanTopPpr =
    top5Nodes.length > 0 ? top5Nodes.reduce((acc, n) => acc + n.pprScore, 0) / top5Nodes.length : 0;
  const paperBreadth = Math.min(1, calledPapers.length / 5);
  const crispGraphSupport = Math.min(1, 0.45 * meanTopPpr + 0.30 * activeSeedRatio + 0.25 * paperBreadth);

  const topPaperCF = calledPapers.length > 0 ? calledPapers[0].mycinCF : 0;
  const top3NodeCF =
    top5Nodes.length > 0 ? top5Nodes.slice(0, 3).reduce((acc, n) => acc + n.mycinCF, 0) / Math.min(3, top5Nodes.length) : 0;
  const crispCertainty = Math.min(1, (0.55 * topPaperCF + 0.45 * top3NodeCF) * Math.min(1, 0.6 + 0.4 * paperBreadth));

  const fSem = fuzzifyUnit(crispSemantic);
  const fPpr = fuzzifyUnit(crispGraphSupport);
  const fCf = fuzzifyUnit(crispCertainty);

  const rules: {
    ruleId: string;
    premise: string;
    consequent: FuzzyOutputSetName;
    strength: number;
  }[] = [
    {
      ruleId: 'R1',
      premise: 'IF LexicalSemantic IS High AND CertaintyFactor IS High',
      consequent: 'Direct',
      strength: Math.min(fSem.high, fCf.high),
    },
    {
      ruleId: 'R2',
      premise: 'IF LexicalSemantic IS High AND GraphPPR IS High',
      consequent: 'Direct',
      strength: Math.min(fSem.high, fPpr.high),
    },
    {
      ruleId: 'R3',
      premise: 'IF LexicalSemantic IS Moderate AND CertaintyFactor IS High',
      consequent: 'Strong',
      strength: Math.min(fSem.moderate, fCf.high),
    },
    {
      ruleId: 'R4',
      premise: 'IF LexicalSemantic IS High AND CertaintyFactor IS Moderate',
      consequent: 'Strong',
      strength: Math.min(fSem.high, fCf.moderate),
    },
    {
      ruleId: 'R5',
      premise: 'IF LexicalSemantic IS Moderate AND GraphPPR IS High',
      consequent: 'Strong',
      strength: Math.min(fSem.moderate, fPpr.high),
    },
    {
      ruleId: 'R6',
      premise: 'IF LexicalSemantic IS Moderate AND CertaintyFactor IS Moderate',
      consequent: 'Adjacent',
      strength: Math.min(fSem.moderate, fCf.moderate),
    },
    {
      ruleId: 'R7',
      premise: 'IF LexicalSemantic IS Low AND CertaintyFactor IS Moderate',
      consequent: 'Tangential',
      strength: Math.min(fSem.low, fCf.moderate),
    },
    {
      ruleId: 'R8',
      premise: 'IF LexicalSemantic IS Low AND GraphPPR IS Moderate',
      consequent: 'Tangential',
      strength: Math.min(fSem.low, fPpr.moderate),
    },
    {
      ruleId: 'R9',
      premise: 'IF LexicalSemantic IS Low AND CertaintyFactor IS Low',
      consequent: 'Distinct',
      strength: Math.min(fSem.low, fCf.low),
    },
  ];

  // Centroid (Center of Gravity) defuzzification on z in [0, 100]
  const aggregatedCurve: number[] = new Array(101);
  let num = 0;
  let den = 0;
  for (let z = 0; z <= 100; z++) {
    let muAgg = 0;
    for (const r of rules) {
      if (r.strength <= 0) continue;
      const mu = Math.min(r.strength, evalOutputSet(r.consequent, z));
      if (mu > muAgg) muAgg = mu;
    }
    aggregatedCurve[z] = muAgg;
    num += z * muAgg;
    den += muAgg;
  }

  const centroidX = den > 1e-6 ? num / den : 0;
  const defuzzScore = Math.round(centroidX);
  const centroidY = aggregatedCurve[Math.max(0, Math.min(100, defuzzScore))] ?? 0;

  let label = 'Outside Current Research Scope';
  let summary =
    'Minimal lexical–semantic, Personalized PageRank, and certainty-factor support across the indexed corpus; this topic lies outside current published threads.';
  if (defuzzScore >= 78) {
    label = 'Direct Research Fit';
    summary =
      'High lexical–semantic cosine alignment, dense Personalized PageRank diffusion, and strong combined certainty factors across core publications.';
  } else if (defuzzScore >= 60) {
    label = 'Strong Methodological Overlap';
    summary =
      'Substantial overlap in methods, failure modes, or problem formulation backed by multiple linked publications in the knowledge graph.';
  } else if (defuzzScore >= 42) {
    label = 'Adjacent Interdisciplinary Synergy';
    summary =
      'Moderate conceptual and graph-neighborhood alignment bridging related methods, benchmarks, or domain formulations.';
  } else if (defuzzScore >= 22) {
    label = 'Tangential Connection';
    summary =
      'Light partial overlap with isolated entities or background topics rather than a primary research thread.';
  }

  const firedRules = rules
    .filter((r) => r.strength > 0.02)
    .sort((a, b) => b.strength - a.strength)
    .slice(0, 6)
    .map((r) => ({
      ruleId: r.ruleId,
      premise: r.premise,
      consequent: r.consequent,
      strength: r.strength,
    }));

  const elapsedMs = Math.max(0.1, (typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0);

  return {
    query,
    matchedNodes: topNodes,
    calledPapers: calledPapers.slice(0, 8),
    fuzzy: {
      score: defuzzScore,
      centroidX,
      centroidY,
      aggregatedCurve,
      label,
      summary,
      inputs: {
        semantic: { crisp: crispSemantic, ...fSem },
        graphSupport: { crisp: crispGraphSupport, ...fPpr },
        evidenceCertainty: { crisp: crispCertainty, ...fCf },
      },
      firedRules,
    },
    matchedNodeCFMap,
    totalMatchedNodeCount: allNodeResults.length,
    signalBreakdown: {
      vectorCount,
      keywordCount,
      pprCount,
    },
    elapsedMs,
  };
}

/**
 * Shortest-path BFS between any two knowledge-graph nodes (inspired by healthcare-world-model-kg).
 * Attempts directed path first; falls back to shortest undirected walk with explicit edge direction tags.
 */
export function findShortestPath(
  inAdj: { nodeIdx: number; relation: string }[][],
  outAdj: { nodeIdx: number; relation: string }[][],
  startIdx: number,
  endIdx: number
): ShortestPathResult {
  if (startIdx === endIdx) {
    return { found: true, directed: true, startIdx, endIdx, nodeIndices: [startIdx], steps: [] };
  }

  const runBfs = (allowReverse: boolean): ShortestPathResult | null => {
    const visited = new Set<number>([startIdx]);
    const parent = new Map<number, { prev: number; relation: string; direction: 'forward' | 'reverse' }>();
    const queue: number[] = [startIdx];

    while (queue.length > 0) {
      const cur = queue.shift()!;
      for (const e of outAdj[cur] || []) {
        if (!visited.has(e.nodeIdx)) {
          visited.add(e.nodeIdx);
          parent.set(e.nodeIdx, { prev: cur, relation: e.relation, direction: 'forward' });
          if (e.nodeIdx === endIdx) {
            return reconstruct(parent, startIdx, endIdx, !allowReverse);
          }
          queue.push(e.nodeIdx);
        }
      }
      if (allowReverse) {
        for (const e of inAdj[cur] || []) {
          if (!visited.has(e.nodeIdx)) {
            visited.add(e.nodeIdx);
            parent.set(e.nodeIdx, { prev: cur, relation: e.relation, direction: 'reverse' });
            if (e.nodeIdx === endIdx) {
              return reconstruct(parent, startIdx, endIdx, false);
            }
            queue.push(e.nodeIdx);
          }
        }
      }
    }
    return null;
  };

  const reconstruct = (
    parent: Map<number, { prev: number; relation: string; direction: 'forward' | 'reverse' }>,
    start: number,
    end: number,
    directed: boolean
  ): ShortestPathResult => {
    const nodeIndices: number[] = [end];
    const steps: ShortestPathStep[] = [];
    let cur = end;
    while (cur !== start) {
      const info = parent.get(cur);
      if (!info) break;
      steps.push({
        fromIdx: info.prev,
        toIdx: cur,
        relation: info.relation,
        direction: info.direction,
      });
      nodeIndices.push(info.prev);
      cur = info.prev;
    }
    nodeIndices.reverse();
    steps.reverse();
    return { found: true, directed, startIdx: start, endIdx: end, nodeIndices, steps };
  };

  return (
    runBfs(false) ||
    runBfs(true) || {
      found: false,
      directed: false,
      startIdx,
      endIdx,
      nodeIndices: [],
      steps: [],
    }
  );
}
