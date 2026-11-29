import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { SiteSearchItem } from '@/pages/search-index.json';

declare global {
  interface Window {
    __htHighlightText?: (query: string) => void;
  }
}

interface ScoredResult {
  item: SiteSearchItem;
  score: number;
  snippet: string;
  highlightTerm: string;
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function extractHighlightTermAndSnippet(
  item: SiteSearchItem,
  rawQuery: string,
  tokens: string[]
): { snippet: string; highlightTerm: string } {
  const qLower = rawQuery.toLowerCase();
  const hay = item.text || item.title;
  const hayLower = hay.toLowerCase();

  let matchIdx = hayLower.indexOf(qLower);
  let matchLen = rawQuery.length;
  let highlightTerm = rawQuery;

  if (matchIdx < 0) {
    const sortedTokens = [...tokens].sort((a, b) => b.length - a.length);
    for (const tok of sortedTokens) {
      const idx = hayLower.indexOf(tok);
      if (idx >= 0) {
        matchIdx = idx;
        matchLen = tok.length;
        highlightTerm = hay.slice(idx, idx + tok.length);
        break;
      }
    }
  } else {
    highlightTerm = hay.slice(matchIdx, matchIdx + matchLen);
  }

  if (matchIdx < 0) {
    return {
      snippet: item.subtitle || hay.slice(0, 110),
      highlightTerm: rawQuery,
    };
  }

  const start = Math.max(0, matchIdx - 38);
  const end = Math.min(hay.length, matchIdx + matchLen + 68);
  const prefix = start > 0 ? '…' : '';
  const suffix = end < hay.length ? '…' : '';
  return {
    snippet: `${prefix}${hay.slice(start, end).trim()}${suffix}`,
    highlightTerm,
  };
}

function renderSnippetWithMark(snippet: string, term: string): React.ReactNode {
  const clean = term.trim();
  if (!clean) return snippet;
  const re = new RegExp(`(${escapeRegExp(clean)})`, 'i');
  const parts = snippet.split(re);
  if (parts.length === 1) return snippet;
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <mark
        key={i}
        className="px-0.5 rounded-sm font-medium"
        style={{ backgroundColor: 'var(--selection-bg)', color: 'var(--ink-primary)' }}
      >
        {part}
      </mark>
    ) : (
      <React.Fragment key={i}>{part}</React.Fragment>
    )
  );
}

export default function SiteSearchBar() {
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<SiteSearchItem[] | null>(null);
  const [open, setOpen] = useState(false);
  const [mobileExpanded, setMobileExpanded] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  const wrapRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const fetchingRef = useRef(false);

  const ensureIndexLoaded = () => {
    if (items !== null || fetchingRef.current) return;
    fetchingRef.current = true;
    fetch('/search-index.json')
      .then((r) => (r.ok ? r.json() : []))
      .then((data: SiteSearchItem[]) => {
        if (Array.isArray(data)) setItems(data);
      })
      .catch(() => {
        // ignore network hiccup
      })
      .finally(() => {
        fetchingRef.current = false;
      });
  };

  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      if (wrapRef.current && e.target instanceof Node && !wrapRef.current.contains(e.target)) {
        setOpen(false);
        setMobileExpanded(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        ensureIndexLoaded();
        setMobileExpanded(true);
        setOpen(true);
        window.setTimeout(() => inputRef.current?.focus(), 20);
      } else if (e.key === 'Escape' && (open || mobileExpanded)) {
        setOpen(false);
        setMobileExpanded(false);
        inputRef.current?.blur();
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, mobileExpanded]);

  const results: ScoredResult[] = useMemo(() => {
    const q = query.trim();
    if (q.length < 2 || !items) return [];
    const qLower = q.toLowerCase();
    const tokens = qLower
      .split(/\s+/)
      .map((t) => t.trim())
      .filter((t) => t.length >= 2);
    if (tokens.length === 0) return [];

    const scored: ScoredResult[] = [];
    for (const item of items) {
      const titleLower = item.title.toLowerCase();
      const subLower = item.subtitle.toLowerCase();
      const textLower = item.text.toLowerCase();
      const kwLower = item.keywords.toLowerCase();

      let score = 0;
      if (titleLower === qLower) score += 120;
      else if (titleLower.includes(qLower)) score += 70;
      if (subLower.includes(qLower)) score += 36;
      if (textLower.includes(qLower)) score += 45;
      if (kwLower.includes(qLower)) score += 28;

      let tokenHits = 0;
      for (const tok of tokens) {
        let hit = false;
        if (titleLower.includes(tok)) {
          score += 18;
          hit = true;
        }
        if (subLower.includes(tok)) {
          score += 10;
          hit = true;
        }
        if (textLower.includes(tok)) {
          score += 9;
          hit = true;
        }
        if (kwLower.includes(tok)) {
          score += 7;
          hit = true;
        }
        if (hit) tokenHits++;
      }

      if (tokenHits === 0) continue;
      if (tokenHits === tokens.length) score += 24;
      if (item.category === 'Paper') score += 3;

      const { snippet, highlightTerm } = extractHighlightTermAndSnippet(item, q, tokens);
      scored.push({ item, score, snippet, highlightTerm });
    }

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, 9);
  }, [query, items]);

  useEffect(() => {
    setActiveIndex(0);
  }, [results.length, query]);

  const navigateToResult = (res: ScoredResult) => {
    const targetUrl = new URL(res.item.url, window.location.origin);
    const currentUrl = new URL(window.location.href);
    const hlTerm = res.highlightTerm || query.trim();

    setOpen(false);
    setMobileExpanded(false);

    if (
      targetUrl.pathname === currentUrl.pathname &&
      targetUrl.search === currentUrl.search
    ) {
      if (typeof window.__htHighlightText === 'function') {
        window.__htHighlightText(hlTerm);
      }
      return;
    }

    targetUrl.searchParams.set('hl', hlTerm);
    window.location.href = targetUrl.pathname + targetUrl.search + targetUrl.hash;
  };

  return (
    <div ref={wrapRef} className="site-search-wrap" data-site-search="true">
      {/* Mobile trigger icon (< 640px when collapsed) */}
      {!mobileExpanded && (
        <button
          type="button"
          onClick={() => {
            ensureIndexLoaded();
            setMobileExpanded(true);
            setOpen(true);
            window.setTimeout(() => inputRef.current?.focus(), 20);
          }}
          className="site-search-mobile-btn sm:hidden"
          aria-label="Open site search"
          title="Search website"
          data-site-search-mobile-btn="true"
        >
          <svg
            className="w-4 h-4"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
        </button>
      )}

      {/* Search Input (Always visible on >= 640px desktop/tablet; expands cleanly on mobile) */}
      <div
        className={`site-search-input-shell ${
          mobileExpanded ? 'site-search-input-shell-mobile-open' : 'hidden sm:flex'
        }`}
      >
        <svg
          className="w-3.5 h-3.5 shrink-0"
          style={{ color: 'var(--ink-muted)' }}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        <input
          ref={inputRef}
          id="global-site-search"
          type="text"
          value={query}
          onFocus={() => {
            ensureIndexLoaded();
            setOpen(true);
          }}
          onChange={(e) => {
            ensureIndexLoaded();
            setQuery(e.target.value);
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' && results.length > 0) {
              e.preventDefault();
              setActiveIndex((i) => (i + 1) % results.length);
            } else if (e.key === 'ArrowUp' && results.length > 0) {
              e.preventDefault();
              setActiveIndex((i) => (i - 1 + results.length) % results.length);
            } else if (e.key === 'Enter' && results.length > 0) {
              e.preventDefault();
              navigateToResult(results[activeIndex] || results[0]);
            }
          }}
          placeholder="Search site, papers…"
          aria-label="Search entire website, papers, teaching, and updates"
          className="site-search-input"
          data-site-search-input="true"
        />
        {mobileExpanded && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setOpen(false);
              setMobileExpanded(false);
            }}
            className="sm:hidden text-[11px] font-ui px-1 border-0 bg-transparent cursor-pointer"
            style={{ color: 'var(--ink-muted)' }}
            aria-label="Close site search"
          >
            ✕
          </button>
        )}
      </div>

      {/* Results Dropdown */}
      {open && query.trim().length >= 2 && (
        <div
          className="site-search-dropdown"
          role="listbox"
          aria-label="Site search results"
          data-site-search-results="true"
        >
          {results.length === 0 ? (
            <p className="m-0 px-3 py-2.5 text-xs font-ui" style={{ color: 'var(--ink-muted)' }}>
              {items === null ? 'Loading site index…' : `No matching pages or papers found for "${query.trim()}".`}
            </p>
          ) : (
            <ul className="list-none m-0 p-1 divide-y" style={{ borderColor: 'var(--rule)' }}>
              {results.map((res, idx) => {
                const isSelected = idx === activeIndex;
                return (
                  <li key={res.item.id} style={{ borderColor: 'var(--rule)' }}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => navigateToResult(res)}
                      className="w-full text-left px-2.5 py-2 border-0 cursor-pointer transition-colors space-y-0.5 rounded-[5px]"
                      style={{
                        backgroundColor: isSelected ? 'var(--bg-subtle)' : 'transparent',
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="font-subheading text-[0.84rem] font-semibold leading-snug truncate"
                          style={{ color: 'var(--ink-primary)' }}
                        >
                          {res.item.title}
                        </span>
                        <span
                          className="shrink-0 font-mono-data text-[10px] px-1.5 py-0.5 rounded border"
                          style={{
                            borderColor: 'var(--rule)',
                            color: res.item.category === 'Paper' ? 'var(--accent-blue)' : 'var(--accent-terracotta)',
                            backgroundColor: 'var(--bg-panel)',
                          }}
                        >
                          {res.item.category}
                        </span>
                      </div>
                      <p className="m-0 text-[11px] font-ui leading-snug line-clamp-2" style={{ color: 'var(--ink-muted)' }}>
                        {renderSnippetWithMark(res.snippet, res.highlightTerm)}
                      </p>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
