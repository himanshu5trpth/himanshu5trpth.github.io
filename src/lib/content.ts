import fs from 'node:fs';
import path from 'node:path';
import { SITE } from '@/data/site';

export interface ScholarRecord {
  id: string;
  slug: string;
  title: string;
  authors: string;
  authorList: string[];
  year: number;
  status: 'published' | 'accepted' | 'preprint' | 'under_review' | 'in_preparation' | 'withdrawn';
  type: string;
  source_url: string;
  date_published: string;
  venue: string;
  venue_url: string;
  doi: string;
  arxiv_id: string;
  pdf_url: string;
  code_url: string;
  project_url: string;
  dataset_url: string;
  slides_url: string;
  video_url: string;
  pillar: 'Clinical AI' | 'LLM behavior' | 'Governed agents' | 'Earlier foundations' | '';
  topics: string;
  topicList: string[];
  summary: string;
  contribution: string;
  limitation: string;
  teaser_path: string;
  teaser_alt: string;
  bibtex: string;
  selected: boolean;
  selected_order: number | null;
  visible: boolean;
  updated_at: string;
  abstract: string;
  verified_at: string;
  related_work_id: string;
  relatedWork: {
    id: string;
    slug: string;
    title: string;
    venue: string;
    year: number;
  } | null;
}

export interface NewsRecord {
  id: string;
  title: string;
  date: string;
  category: string;
  summary: string;
  visible: boolean;
  body: string;
  external_url: string;
  link_label: string;
  linkedin_url: string;
  related_paper_id: string;
  relatedPaper: { id: string; slug: string; title: string } | null;
  location: string;
  event_start: string;
  event_end: string;
  image_path: string;
  image_alt: string;
  featured: boolean;
  updated_at: string;
  slug: string;
  event_timezone: string;
}

export type OntologyNodeType =
  | 'WorldType'
  | 'Domain'
  | 'Concept'
  | 'Method'
  | 'EvidenceGate'
  | 'Limitation'
  | 'Open Problem'
  | 'System';

export interface OntologyNode {
  id: string;
  label: string;
  node_type: OntologyNodeType;
  parentIds: string[];
  relation: string;
  description: string;
  fix_or_direction: string;
  pillar: string;
  updated_at: string;
  relatedPapers: {
    id: string;
    slug: string;
    title: string;
    venue: string;
    year: number;
  }[];
}

export interface OntologyEdge {
  source: string;
  target: string;
  relation: string;
}

export interface OntologyData {
  nodes: OntologyNode[];
  edges: OntologyEdge[];
}

export interface DenseKgNode {
  id: string;
  label: string;
  type: string;
  pillar: string;
  slug: string;
  sources: { title: string; slug: string; year: number }[];
}

export interface DenseKgEdge {
  source: string;
  target: string;
  relation: string;
}

export interface DenseKnowledgeGraph {
  nodes: DenseKgNode[];
  edges: DenseKgEdge[];
}

export interface ProfileMetrics {
  citations: number;
  hIndex: number;
  lastUpdated: string;
  sampleQueries?: string[];
  sampleEntities?: string[];
}

export interface PatentRecord {
  title: string;
  number: string;
  status: string;
}

export interface TeachingRecord {
  id: string;
  entry_type: 'video' | 'course' | 'workshop' | 'assessment';
  title: string;
  role_or_instrument: string;
  venue: string;
  location: string;
  date: string;
  topics_taught: string;
  how_taught: string;
  link_url: string;
  link_label: string;
  youtube_id: string;
  start_seconds: number;
  duration_label: string;
  score_or_profile: string;
  sort_order: number;
}

export interface ProfileData {
  meta: {
    asOf: string;
    buildHash: string;
    totalScholarRows: number;
    visibleScholarCount: number;
    selectedCount: number;
    visibleNewsCount: number;
    visibleOntologyNodeCount: number;
    visibleOntologyEdgeCount: number;
    knowledgeGraphNodeCount: number;
    knowledgeGraphEdgeCount: number;
    patentsCount?: number;
    teachingCount?: number;
    warnings: string[];
  };
  metrics?: ProfileMetrics;
  patents?: PatentRecord[];
  teaching?: TeachingRecord[];
  scholar: ScholarRecord[];
  selected: ScholarRecord[];
  news: NewsRecord[];
  ontology: OntologyData;
  knowledgeGraph: DenseKnowledgeGraph;
}

let cached: ProfileData | null = null;

export function getProfileData(): ProfileData {
  if (cached) return cached;
  const dataPath = path.resolve(process.cwd(), '.generated', 'profile-data.json');
  if (!fs.existsSync(dataPath)) {
    throw new Error('Missing .generated/profile-data.json. Run "npm run validate" first.');
  }
  cached = JSON.parse(fs.readFileSync(dataPath, 'utf8')) as ProfileData;
  return cached;
}

export function isSelfAuthor(author: string): boolean {
  const norm = author.trim().toLowerCase().replace(/\./g, '');
  return norm === 'himanshu tripathi' || norm === 'h tripathi';
}

export function formatStatusLabel(status: ScholarRecord['status'], type?: string): string {
  if (type === 'thesis') return 'M.S. Thesis';
  switch (status) {
    case 'published':
      return 'Published';
    case 'accepted':
      return 'Accepted';
    case 'preprint':
      return 'Preprint';
    case 'under_review':
      return 'Under review';
    case 'in_preparation':
      return 'In preparation';
    case 'withdrawn':
      return 'Withdrawn';
  }
}

export function getBibtex(rec: ScholarRecord): string {
  if (rec.bibtex && rec.bibtex.trim().length > 0) return rec.bibtex.trim();
  const keyFirst = (rec.authorList[0]?.split(/\s+/).pop() || 'tripathi').toLowerCase().replace(/[^a-z]/g, '');
  const keyWord = rec.slug.split('-')[0] || 'work';
  const entryType =
    rec.type === 'journal'
      ? 'article'
      : rec.type === 'thesis'
        ? 'mastersthesis'
        : rec.type === 'conference' || rec.type === 'workshop'
          ? 'inproceedings'
          : 'misc';
  const lines = [
    `@${entryType}{${keyFirst}${rec.year}${keyWord},`,
    `  title = {${rec.title}},`,
    `  author = {${rec.authorList.join(' and ')}},`,
    `  year = {${rec.year}},`,
  ];
  if (rec.venue) {
    const field =
      entryType === 'article'
        ? 'journal'
        : entryType === 'mastersthesis'
          ? 'school'
          : entryType === 'inproceedings'
            ? 'booktitle'
            : 'howpublished';
    lines.push(`  ${field} = {${rec.venue}},`);
  }
  if (rec.doi) lines.push(`  doi = {${rec.doi}},`);
  if (rec.arxiv_id) lines.push(`  eprint = {${rec.arxiv_id}},\n  archivePrefix = {arXiv},`);
  if (rec.source_url) lines.push(`  url = {${rec.source_url}}`);
  lines.push('}');
  return lines.join('\n');
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatReadableDate(dateStr: string): string {
  if (!dateStr || dateStr.length < 7) return dateStr || '';
  const y = dateStr.slice(0, 4);
  const mIdx = parseInt(dateStr.slice(5, 7), 10) - 1;
  if (mIdx >= 0 && mIdx < 12) return `${MONTHS[mIdx]} ${y}`;
  return y;
}

export function buildProfilePageJsonLd() {
  const portraitUrl = `${SITE.domain}${SITE.portraitJpg}`;
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      '@id': `${SITE.domain}/#website`,
      name: SITE.searchDisplayName,
      alternateName: SITE.name,
      url: `${SITE.domain}/`,
    },
    {
      '@context': 'https://schema.org',
      '@type': 'ProfilePage',
      name: SITE.searchDisplayName,
      url: `${SITE.domain}/`,
      thumbnailUrl: portraitUrl,
      primaryImageOfPage: {
        '@type': 'ImageObject',
        url: portraitUrl,
        contentUrl: portraitUrl,
        width: 800,
        height: 1000,
      },
      mainEntity: {
        '@type': 'Person',
        '@id': `${SITE.domain}/#person`,
        name: SITE.name,
        alternateName: SITE.searchDisplayName,
        jobTitle: SITE.role,
        url: `${SITE.domain}/`,
        image: portraitUrl,
        email: `mailto:${SITE.email}`,
        identifier: 'https://orcid.org/0009-0009-0380-0736',
        affiliation: {
          '@type': 'Organization',
          name: `${SITE.labName}, ${SITE.institution}`,
        },
        alumniOf: [
          { '@type': 'CollegeOrUniversity', name: 'Mississippi State University' },
          { '@type': 'CollegeOrUniversity', name: 'Dr. A.P.J. Abdul Kalam Technical University' },
        ],
        knowsAbout: [
          'Clinical AI',
          'LLM Safety and Alignment',
          'Gated Activation Steering',
          'Neuro-Symbolic AI',
          'Clinical Knowledge Graphs',
          'Governed Agentic Systems',
          'Healthcare NLP',
          'Secure MLOps',
        ],
        sameAs: SITE.profiles.map((p) => p.href),
      },
    },
  ];
}

export function buildScholarlyArticleJsonLd(rec: ScholarRecord) {
  const canonicalUrl = `${SITE.domain}/publications/${rec.slug}/`;
  const isOpen =
    Boolean(rec.arxiv_id) ||
    rec.source_url.includes('arxiv.org') ||
    rec.source_url.includes('pmc.ncbi.nlm.nih.gov') ||
    rec.source_url.includes('openreview.net') ||
    rec.source_url.includes('scholarsjunction.msstate.edu') ||
    rec.source_url.includes('journals.flvc.org');

  const obj: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'ScholarlyArticle',
    '@id': canonicalUrl,
    url: canonicalUrl,
    headline: rec.title,
    name: rec.title,
    author: rec.authorList.map((name) =>
      isSelfAuthor(name)
        ? { '@type': 'Person', '@id': `${SITE.domain}/#person`, name: SITE.name }
        : { '@type': 'Person', name }
    ),
    datePublished: rec.date_published || String(rec.year),
    abstract: rec.abstract || rec.summary,
    keywords: rec.topicList,
    sameAs: [rec.source_url, rec.doi ? `https://doi.org/${rec.doi}` : null].filter(Boolean),
  };

  if (rec.venue) {
    obj.isPartOf = { '@type': 'PublicationVolume', name: rec.venue };
  }
  if (rec.doi) {
    obj.identifier = `https://doi.org/${rec.doi}`;
  }
  if (isOpen) {
    obj.isAccessibleForFree = true;
  }
  return obj;
}
