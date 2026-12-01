import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { ScholarRecord } from '@/lib/content';

export interface PublicationItem extends ScholarRecord {
  renderedBibtex: string;
}

export interface PatentItem {
  title: string;
  number: string;
  status: string;
}

export interface PaperMetrics {
  citations: number;
  hIndex: number;
}

interface Props {
  papers: PublicationItem[];
  patents: PatentItem[];
  metrics: PaperMetrics;
}

const PILLAR_OPTIONS = ['All', 'Clinical AI', 'LLM behavior', 'Governed agents'] as const;

function isSelf(author: string): boolean {
  const norm = author.trim().toLowerCase().replace(/\./g, '');
  return norm === 'himanshu tripathi' || norm === 'h tripathi';
}

function sourceLabel(paper: PublicationItem): string {
  if (paper.source_url.includes('openreview.net')) return 'OpenReview';
  if (paper.source_url.includes('arxiv.org')) return 'arXiv';
  if (paper.doi) return 'Paper';
  return 'Record';
}

async function copyToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // fall through
    }
  }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  document.body.removeChild(ta);
  return ok;
}

function downloadBib(slug: string, bibtex: string) {
  const blob = new Blob([bibtex], { type: 'application/x-bibtex;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${slug}.bib`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export default function PublicationExplorer({ papers, patents, metrics }: Props) {
  const [activeTab, setActiveTab] = useState<'publications' | 'patents'>('publications');
  const [query, setQuery] = useState('');
  const [pillar, setPillar] = useState<string>('All');
  const [year, setYear] = useState<string>('All');
  const [showFoundations, setShowFoundations] = useState(false);
  const [openAbstracts, setOpenAbstracts] = useState<Record<string, boolean>>({});
  const [openBibs, setOpenBibs] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const hydratedRef = useRef(false);
  const searchRef = useRef<HTMLInputElement | null>(null);

  const years = useMemo(() => {
    const uniq = Array.from(new Set(papers.map((p) => p.year))).sort((a, b) => b - a);
    return ['All', ...uniq.map(String)];
  }, [papers]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const pTab = params.get('tab');
    const pPillar = params.get('pillar');
    const pYear = params.get('year');
    const pQuery = params.get('q');

    if (pTab === 'patents' || window.location.hash === '#patents') setActiveTab('patents');
    if (pPillar && (PILLAR_OPTIONS as readonly string[]).includes(pPillar)) setPillar(pPillar);
    if (pYear && years.includes(pYear)) setYear(pYear);
    if (pQuery) setQuery(pQuery);
    hydratedRef.current = true;
  }, [years]);

  useEffect(() => {
    if (!hydratedRef.current || typeof window === 'undefined') return;
    const currentParams = new URLSearchParams(window.location.search);
    const params = new URLSearchParams();
    if (activeTab === 'patents') params.set('tab', 'patents');
    if (pillar !== 'All') params.set('pillar', pillar);
    if (year !== 'All') params.set('year', year);
    if (query.trim()) params.set('q', query.trim());
    const fromParam = currentParams.get('from');
    if (fromParam) params.set('from', fromParam);

    const qs = params.toString();
    const nextUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
    window.history.replaceState(null, '', nextUrl);
  }, [activeTab, pillar, year, query]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        activeTab === 'publications' &&
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA' &&
        document.activeElement?.tagName !== 'SELECT'
      ) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeTab]);

  useEffect(() => {
    const onJump = (e: Event) => {
      const targetId = (e as CustomEvent<{ targetId?: string }>).detail?.targetId;
      if (!targetId) return;
      setActiveTab('publications');
      if (targetId === 'earlier-works-heading') {
        setShowFoundations(true);
      }
      window.setTimeout(() => {
        const el = document.getElementById(targetId);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 60);
    };
    window.addEventListener('ht-pubs-jump', onJump);
    return () => window.removeEventListener('ht-pubs-jump', onJump);
  }, []);

  const hasActiveFilters = pillar !== 'All' || year !== 'All' || query.trim().length > 0;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return papers.filter((p) => {
      if (pillar !== 'All' && p.pillar !== pillar) return false;
      if (year !== 'All' && String(p.year) !== year) return false;
      if (q) {
        const hay = [
          p.title,
          p.authors,
          p.venue,
          p.pillar,
          p.topics,
          p.summary,
          p.arxiv_id,
          p.doi,
          String(p.year),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [papers, pillar, year, query]);

  const primaryWorks = useMemo(() => filtered.filter((p) => p.year >= 2024), [filtered]);
  const foundationWorks = useMemo(() => filtered.filter((p) => p.year < 2024), [filtered]);
  const foundationsExpanded = showFoundations || hasActiveFilters;

  function resetFilters() {
    setQuery('');
    setPillar('All');
    setYear('All');
  }

  async function handleCopyBib(id: string, bibtex: string) {
    const ok = await copyToClipboard(bibtex);
    if (ok) {
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 1800);
    }
  }

  function renderEntry(paper: PublicationItem) {
    const absOpen = Boolean(openAbstracts[paper.id]);
    const bibOpen = Boolean(openBibs[paper.id]);
    const teaserSrc = paper.teaser_path
      ? paper.teaser_path.startsWith('/')
        ? paper.teaser_path
        : `/${paper.teaser_path}`
      : '';
    const hasTeaser = Boolean(teaserSrc);

    return (
      <article
        key={paper.id}
        className="py-5 border-b space-y-2"
        style={{ borderColor: 'var(--rule)' }}
      >
        <div className={hasTeaser ? 'grid grid-cols-1 gap-4 sm:grid-cols-12 sm:items-start' : ''}>
          {hasTeaser && (
            <div className="sm:col-span-4">
              <img
                src={teaserSrc}
                alt={paper.teaser_alt || `Figure for ${paper.title}`}
                loading="lazy"
                decoding="async"
                className="w-full aspect-video rounded-xl border object-cover"
                style={{ borderColor: 'var(--rule)', backgroundColor: 'var(--bg-subtle)' }}
              />
            </div>
          )}

          <div className={hasTeaser ? 'sm:col-span-8 space-y-1.5' : 'space-y-1.5'}>
            <h3 className="m-0 font-subheading text-[1.08rem] font-semibold leading-snug">
              <a
                href={`/publications/${paper.slug}/`}
                className="no-underline hover:underline underline-offset-3"
                style={{ color: 'var(--ink-primary)' }}
              >
                {paper.title}
              </a>
            </h3>

            <p className="m-0 text-[0.94rem] leading-snug" style={{ color: 'var(--ink-secondary)' }}>
              {paper.authorList.map((author, idx) => (
                <React.Fragment key={`${paper.id}-a-${idx}`}>
                  {idx > 0 && ', '}
                  {isSelf(author) ? (
                    <strong className="font-semibold" style={{ color: 'var(--ink-primary)' }}>
                      {author}
                    </strong>
                  ) : (
                    <span>{author}</span>
                  )}
                </React.Fragment>
              ))}
            </p>

            <p className="m-0 text-[0.92rem] leading-snug" style={{ color: 'var(--ink-muted)' }}>
              <em className="italic">
                {paper.venue || (paper.arxiv_id ? `arXiv:${paper.arxiv_id}` : 'Preprint')}
              </em>
              , {paper.year}
              {paper.arxiv_id && !paper.venue.includes(paper.arxiv_id) && (
                <span className="ml-2 font-mono-data text-xs">arXiv:{paper.arxiv_id}</span>
              )}
              {paper.doi && (
                <span className="ml-2 font-mono-data text-xs break-anywhere">DOI: {paper.doi}</span>
              )}
            </p>

            {paper.summary && (
              <p
                className="m-0 pt-1 text-[0.95rem] leading-relaxed prose-justified"
                style={{ color: 'var(--ink-secondary)' }}
              >
                {paper.summary}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 no-print">
              <a href={`/publications/${paper.slug}/`} className="action-link">
                Details
              </a>

              {paper.source_url && (
                <a
                  href={paper.source_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="action-link"
                >
                  {sourceLabel(paper)}
                </a>
              )}

              {paper.arxiv_id && !paper.source_url.includes('arxiv.org') && (
                <a
                  href={`https://arxiv.org/abs/${paper.arxiv_id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="action-link"
                >
                  arXiv
                </a>
              )}

              {paper.pdf_url && (
                <a
                  href={paper.pdf_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="action-link"
                >
                  PDF
                </a>
              )}

              {paper.code_url && (
                <a
                  href={paper.code_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="action-link"
                >
                  {paper.code_url.includes('huggingface.co') ? 'Model / Code' : 'Code'}
                </a>
              )}

              {paper.project_url && (
                <a
                  href={paper.project_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="action-link"
                >
                  Project
                </a>
              )}

              {paper.dataset_url && (
                <a
                  href={paper.dataset_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="action-link"
                >
                  Dataset
                </a>
              )}

              {(paper.abstract || paper.contribution) && (
                <button
                  type="button"
                  className="action-link"
                  aria-expanded={absOpen}
                  onClick={() =>
                    setOpenAbstracts((prev) => ({ ...prev, [paper.id]: !prev[paper.id] }))
                  }
                >
                  {absOpen ? 'Hide abstract' : 'Abstract'}
                </button>
              )}

              <button
                type="button"
                className="action-link"
                aria-expanded={bibOpen}
                onClick={() => setOpenBibs((prev) => ({ ...prev, [paper.id]: !prev[paper.id] }))}
              >
                {bibOpen ? 'Hide BibTeX' : 'BibTeX'}
              </button>
            </div>
          </div>
        </div>

        {absOpen && (
          <div
            className="mt-2 p-4 border text-[0.94rem] space-y-2"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              borderColor: 'var(--rule)',
              color: 'var(--ink-secondary)',
            }}
          >
            {paper.abstract && <p className="m-0 leading-relaxed prose-justified">{paper.abstract}</p>}
            {paper.contribution && (
              <p className="m-0 leading-relaxed prose-justified">
                <strong className="font-semibold" style={{ color: 'var(--ink-primary)' }}>
                  Contribution.
                </strong>{' '}
                {paper.contribution}
              </p>
            )}
            {paper.limitation && (
              <p className="m-0 leading-relaxed prose-justified">
                <strong className="font-semibold" style={{ color: 'var(--ink-primary)' }}>
                  Scope and limitations.
                </strong>{' '}
                {paper.limitation}
              </p>
            )}
          </div>
        )}

        {bibOpen && (
          <div className="mt-2 space-y-2 no-print">
            <pre className="bibtex-pre">
              <code>{paper.renderedBibtex}</code>
            </pre>
            <div className="flex flex-wrap gap-4">
              <button
                type="button"
                className="action-link text-xs"
                onClick={() => handleCopyBib(paper.id, paper.renderedBibtex)}
              >
                {copiedId === paper.id ? 'Copied' : 'Copy BibTeX'}
              </button>
              <button
                type="button"
                className="action-link text-xs"
                onClick={() => downloadBib(paper.slug, paper.renderedBibtex)}
              >
                Download .bib
              </button>
            </div>
          </div>
        )}
      </article>
    );
  }

  return (
    <div className="space-y-7">
      {/* Centered Horizontal Text-Only Tab Switcher Box ABOVE Paper Citations */}
      <div className="flex justify-center no-print">
        <div className="horizontal-tab-box" role="tablist" aria-label="Publications and Patents">
          <button
            type="button"
            role="tab"
            id="tab-publications"
            aria-selected={activeTab === 'publications'}
            aria-controls="panel-publications"
            onClick={() => setActiveTab('publications')}
            className={`horizontal-tab-btn ${activeTab === 'publications' ? 'horizontal-tab-btn-active' : ''}`}
          >
            Publications ({papers.length})
          </button>
          <button
            type="button"
            role="tab"
            id="tab-patents"
            aria-selected={activeTab === 'patents'}
            aria-controls="panel-patents"
            onClick={() => setActiveTab('patents')}
            className={`horizontal-tab-btn ${activeTab === 'patents' ? 'horizontal-tab-btn-active' : ''}`}
          >
            Patents ({patents.length})
          </button>
        </div>
      </div>

      {/* PUBLICATIONS PANEL */}
      {activeTab === 'publications' && (
        <div id="panel-publications" role="tabpanel" aria-labelledby="tab-publications" className="space-y-7">
          {/* Centered Citations & h-index Box (scoped strictly to Publications) */}
          <div className="flex justify-center">
            <div
              aria-label="Publication citation metrics"
              className="w-full max-w-lg rounded-2xl overflow-hidden border grid grid-cols-3 divide-x font-ui text-center"
              style={{ borderColor: 'var(--rule-strong)', backgroundColor: 'var(--bg-subtle)' }}
            >
              <div className="px-4 py-3" style={{ borderColor: 'var(--rule)' }}>
                <span className="block text-[11px] uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
                  Citations
                </span>
                <span className="block mt-0.5 font-mono-data text-2xl font-semibold" style={{ color: 'var(--accent-blue)' }}>
                  {metrics.citations}
                </span>
              </div>
              <div className="px-4 py-3" style={{ borderColor: 'var(--rule)' }}>
                <span className="block text-[11px] uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
                  h-index
                </span>
                <span className="block mt-0.5 font-mono-data text-2xl font-semibold" style={{ color: 'var(--accent-green)' }}>
                  {metrics.hIndex}
                </span>
              </div>
              <div className="px-4 py-3" style={{ borderColor: 'var(--rule)' }}>
                <span className="block text-[11px] uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
                  Papers
                </span>
                <span className="block mt-0.5 font-mono-data text-2xl font-semibold" style={{ color: 'var(--accent-terracotta)' }}>
                  {papers.length}
                </span>
              </div>
            </div>
          </div>

          <section
            aria-label="Filter publications"
            className="pb-5 border-b space-y-3 no-print font-ui"
            style={{ borderColor: 'var(--rule)' }}
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-12 sm:items-center">
              <div className="sm:col-span-9">
                <label htmlFor="pub-search" className="sr-only">
                  Search publications
                </label>
                <input
                  ref={searchRef}
                  id="pub-search"
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search title, author, venue, topic, or arXiv ID (press /)"
                  className="w-full min-h-[38px] rounded-xl border px-3 py-1.5 text-sm"
                  style={{
                    borderColor: 'var(--rule-strong)',
                    backgroundColor: 'var(--bg-panel)',
                    color: 'var(--ink-primary)',
                  }}
                />
              </div>

              <div className="sm:col-span-3">
                <label htmlFor="pub-year" className="sr-only">
                  Filter by year
                </label>
                <select
                  id="pub-year"
                  value={year}
                  onChange={(e) => setYear(e.target.value)}
                  className="w-full min-h-[38px] rounded-xl border px-2.5 py-1.5 text-sm"
                  style={{
                    borderColor: 'var(--rule-strong)',
                    backgroundColor: 'var(--bg-panel)',
                    color: 'var(--ink-primary)',
                  }}
                >
                  {years.map((y) => (
                    <option key={y} value={y}>
                      {y === 'All' ? 'All years' : y}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by research area">
                <span className="text-xs mr-1" style={{ color: 'var(--ink-muted)' }}>
                  Area:
                </span>
                {PILLAR_OPTIONS.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    aria-pressed={pillar === opt}
                    onClick={() => setPillar(opt)}
                    className={`quiet-control text-xs ${pillar === opt ? 'quiet-control-active' : ''}`}
                    style={{ minHeight: '28px', padding: '0.18rem 0.55rem' }}
                  >
                    {opt}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-3 text-xs" style={{ color: 'var(--ink-muted)' }}>
                <span aria-live="polite" className="font-mono-data">
                  {filtered.length} / {papers.length}
                </span>
                {hasActiveFilters && (
                  <button type="button" onClick={resetFilters} className="action-link text-xs">
                    Reset
                  </button>
                )}
              </div>
            </div>
          </section>

          {filtered.length === 0 && (
            <div className="py-8 space-y-2">
              <p className="m-0 font-medium" style={{ color: 'var(--ink-primary)' }}>
                No publications match the current filters.
              </p>
              <button type="button" onClick={resetFilters} className="action-link">
                Reset filters
              </button>
            </div>
          )}

          {primaryWorks.length > 0 && (
            <section aria-labelledby="recent-works-heading">
              <h2 id="recent-works-heading" className="mb-2 scroll-mt-28">
                2024–2026
              </h2>
              <div>{primaryWorks.map((paper) => renderEntry(paper))}</div>
            </section>
          )}

          {foundationWorks.length > 0 && (
            <section aria-labelledby="earlier-works-heading" className="pt-2 space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <h2 id="earlier-works-heading" className="m-0 scroll-mt-28">
                  Earlier Works (2021–2023)
                </h2>
                {!hasActiveFilters && (
                  <button
                    type="button"
                    aria-expanded={foundationsExpanded}
                    onClick={() => setShowFoundations((v) => !v)}
                    className="action-link no-print"
                  >
                    {foundationsExpanded
                      ? `Hide earlier works (${foundationWorks.length})`
                      : `Show earlier works (${foundationWorks.length})`}
                  </button>
                )}
              </div>
              {foundationsExpanded && <div>{foundationWorks.map((paper) => renderEntry(paper))}</div>}
            </section>
          )}
        </div>
      )}

      {/* PATENTS PANEL */}
      {activeTab === 'patents' && (
        <section
          id="panel-patents"
          role="tabpanel"
          aria-labelledby="tab-patents"
          className="space-y-4"
        >
          <p className="m-0 text-[0.96rem] leading-relaxed prose-justified" style={{ color: 'var(--ink-secondary)' }}>
            Granted patents and published patent applications spanning smart embedded kiosks, health-oriented IoT
            hardware, and machine-learning sentiment analysis.
          </p>
          <ul className="list-none m-0 p-0 divide-y border-t" style={{ borderColor: 'var(--rule)' }}>
            {patents.map((pat) => (
              <li
                key={pat.number}
                className="py-4 flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between"
                style={{ borderColor: 'var(--rule)' }}
              >
                <span className="font-subheading text-[1.06rem] font-semibold" style={{ color: 'var(--ink-primary)' }}>
                  {pat.title}
                </span>
                <span className="text-xs font-mono-data shrink-0" style={{ color: 'var(--ink-muted)' }}>
                  Application No. {pat.number} · {pat.status}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
