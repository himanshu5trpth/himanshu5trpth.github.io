import React, { useEffect, useRef, useState } from 'react';
import type { RouteKey } from './AmbientDomainBackground';

interface Props {
  routeKey: RouteKey;
  authorName: string;
}

interface RouteMeta {
  label: string;
  href: string;
  hint: string;
}

const NEXT_ROUTE: Record<RouteKey, RouteMeta> = {
  home: {
    label: 'Research',
    href: '/research/',
    hint: 'Research areas, 3D knowledge graph & seminar talk',
  },
  research: {
    label: 'Publications',
    href: '/publications/',
    hint: 'Complete bibliography, BibTeX citations & patents',
  },
  publications: {
    label: 'Teaching',
    href: '/teaching/',
    hint: 'Teaching demonstrations, TA experience, workshops & educational AI',
  },
  teaching: {
    label: 'Updates',
    href: '/news/',
    hint: 'Recent talks, conference posts & LinkedIn highlights',
  },
  updates: {
    label: 'Home',
    href: '/',
    hint: 'Return to overview & research knowledge graph',
  },
};

const PREV_ROUTE: Record<RouteKey, RouteMeta | null> = {
  home: null,
  research: {
    label: 'Home',
    href: '/',
    hint: 'Return to overview',
  },
  publications: {
    label: 'Research',
    href: '/research/',
    hint: 'Return to research areas & knowledge graph',
  },
  teaching: {
    label: 'Publications',
    href: '/publications/',
    hint: 'Return to publications & patents',
  },
  updates: {
    label: 'Teaching',
    href: '/teaching/',
    hint: 'Return to teaching & pedagogy',
  },
};

const ACTIVE_TAB_TITLE: Record<RouteKey, string | null> = {
  home: null,
  research: 'Research',
  publications: 'Publications',
  teaching: 'Teaching',
  updates: 'Updates',
};

/**
 * Bi-Directional Page Flow Choreography:
 * - Shrinking "Himanshu Tripathi" sticky headband with active tab title neatly below it
 * - Persist-scrolling DOWN at the bottom charges tactile friction -> morphs into NEXT tab
 * - Persist-scrolling UP at the top of subpages charges tactile friction -> smoothly returns to PREVIOUS tab
 * - Direction-aware smooth glide transitions (down -> slide up; up -> slide down)
 */
export default function PageFlowChoreography({ routeKey, authorName }: Props) {
  const next = NEXT_ROUTE[routeKey];
  const prev = PREV_ROUTE[routeKey];
  const currentSubhead = ACTIVE_TAB_TITLE[routeKey];

  const [showHeadband, setShowHeadband] = useState(routeKey !== 'home');
  const [fromHome, setFromHome] = useState(false);
  const [downFriction, setDownFriction] = useState(0);
  const [upFriction, setUpFriction] = useState(0);
  const [morphingTo, setMorphingTo] = useState<string | null>(null);

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      setFromHome(params.get('from') === 'home');
    } catch {
      setFromHome(false);
    }
  }, []);

  const downTensionRef = useRef(0);
  const upTensionRef = useRef(0);
  const decayTimerRef = useRef<number | null>(null);
  const navigatingRef = useRef(false);
  const touchStartYRef = useRef<number | null>(null);

  useEffect(() => {
    document.documentElement.dataset.frictionVisible = upFriction > 0.02 ? 'true' : 'false';
    return () => {
      delete document.documentElement.dataset.frictionVisible;
    };
  }, [upFriction]);

  const navigateSmoothly = (target: RouteMeta, direction: 'down' | 'up') => {
    if (navigatingRef.current) return;
    navigatingRef.current = true;
    setShowHeadband(true);
    setMorphingTo(target.label === 'Home' ? null : target.label);

    try {
      sessionStorage.setItem('ht-nav-dir', direction);
    } catch {
      // ignore
    }

    const mainEl = document.getElementById('main-content');
    if (mainEl) {
      mainEl.classList.remove('page-enter-down', 'page-enter-up');
      mainEl.classList.add(direction === 'down' ? 'page-exit-down' : 'page-exit-up');
    }

    window.setTimeout(() => {
      window.location.href = target.href;
    }, 310);
  };

  // Apply direction-aware smooth entrance glide on mount; when arriving via UP scroll, land cleanly at the bottom
  useEffect(() => {
    const mainEl = document.getElementById('main-content');
    let dir: string | null = null;
    try {
      dir = sessionStorage.getItem('ht-nav-dir');
      sessionStorage.removeItem('ht-nav-dir');
    } catch {
      // ignore
    }

    if (mainEl) {
      mainEl.classList.add(dir === 'up' ? 'page-enter-up' : 'page-enter-down');
    }

    if (dir === 'up') {
      const jumpToBottom = () => {
        const maxY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
        window.scrollTo({ top: maxY, behavior: 'instant' as ScrollBehavior });
      };
      jumpToBottom();
      const raf1 = window.requestAnimationFrame(() => {
        jumpToBottom();
        window.setTimeout(jumpToBottom, 120);
      });
      return () => window.cancelAnimationFrame(raf1);
    }
  }, []);

  // Show/hide sticky shrinking name headband
  useEffect(() => {
    const updateHeadbandVisibility = () => {
      if (routeKey !== 'home') {
        setShowHeadband(true);
      } else {
        setShowHeadband(window.scrollY > 110);
      }
    };

    updateHeadbandVisibility();
    window.addEventListener('scroll', updateHeadbandVisibility, { passive: true });
    return () => window.removeEventListener('scroll', updateHeadbandVisibility);
  }, [routeKey]);

  // Bi-directional deliberate overscroll gate (blocks edge-arrival inertia & tiny nudges; triggers on 1-2 decent extra scrolls)
  useEffect(() => {
    if (fromHome) return;
    const THRESHOLD = 340;
    const MAX_WHEEL_STEP = 140;
    const EDGE_REST_MS = 320;

    let lastScrollMoveTs = performance.now();
    let lastRecordedScrollY = window.scrollY;

    const isAtBottom = () => {
      const doc = document.documentElement;
      return window.scrollY + window.innerHeight >= doc.scrollHeight - 8;
    };

    const isAtTop = () => window.scrollY <= 2;

    const resetFriction = () => {
      downTensionRef.current = 0;
      upTensionRef.current = 0;
      setDownFriction(0);
      setUpFriction(0);
    };

    const onScrollTrack = () => {
      const curY = window.scrollY;
      if (Math.abs(curY - lastRecordedScrollY) >= 1) {
        lastScrollMoveTs = performance.now();
        lastRecordedScrollY = curY;
        // If the page actually scrolled, cancel any partial overscroll tension
        if (downTensionRef.current > 0 || upTensionRef.current > 0) {
          resetFriction();
        }
      }
    };

    const scheduleDecay = () => {
      if (decayTimerRef.current !== null) window.clearTimeout(decayTimerRef.current);
      decayTimerRef.current = window.setTimeout(() => {
        if (!navigatingRef.current) {
          resetFriction();
        }
      }, 1800);
    };

    const onWheel = (e: WheelEvent) => {
      if (navigatingRef.current) return;
      const now = performance.now();
      const restedAtEdge = now - lastScrollMoveTs >= EDGE_REST_MS;

      // Ignore normal scroll inertia right after arriving at top/bottom
      if (!restedAtEdge) {
        if (downTensionRef.current > 0 || upTensionRef.current > 0) resetFriction();
        return;
      }

      // Deliberate downward push after resting at bottom -> next section
      if (e.deltaY > 0 && isAtBottom()) {
        upTensionRef.current = 0;
        setUpFriction(0);
        downTensionRef.current = Math.min(THRESHOLD, downTensionRef.current + Math.min(MAX_WHEEL_STEP, e.deltaY));
        const pct = downTensionRef.current / THRESHOLD;
        setDownFriction(pct);
        scheduleDecay();
        if (pct >= 1) navigateSmoothly(next, 'down');
        return;
      }

      // Deliberate upward push after resting at top of subpages -> previous section
      if (e.deltaY < 0 && prev && isAtTop()) {
        downTensionRef.current = 0;
        setDownFriction(0);
        upTensionRef.current = Math.min(THRESHOLD, upTensionRef.current + Math.min(MAX_WHEEL_STEP, Math.abs(e.deltaY)));
        const pct = upTensionRef.current / THRESHOLD;
        setUpFriction(pct);
        scheduleDecay();
        if (pct >= 1) navigateSmoothly(prev, 'up');
        return;
      }

      if (downTensionRef.current > 0 || upTensionRef.current > 0) {
        resetFriction();
      }
    };

    const onTouchStart = (e: TouchEvent) => {
      touchStartYRef.current = e.touches[0]?.clientY ?? null;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (navigatingRef.current || touchStartYRef.current === null) return;
      if (performance.now() - lastScrollMoveTs < EDGE_REST_MS) return;
      const curY = e.touches[0]?.clientY ?? touchStartYRef.current;
      const dy = touchStartYRef.current - curY; // positive = swipe up (scroll down)

      if (dy > 10 && isAtBottom()) {
        downTensionRef.current = Math.min(THRESHOLD, downTensionRef.current + dy * 1.1);
        const pct = downTensionRef.current / THRESHOLD;
        setDownFriction(pct);
        touchStartYRef.current = curY;
        scheduleDecay();
        if (pct >= 1) navigateSmoothly(next, 'down');
      } else if (dy < -10 && prev && isAtTop()) {
        upTensionRef.current = Math.min(THRESHOLD, upTensionRef.current + Math.abs(dy) * 1.1);
        const pct = upTensionRef.current / THRESHOLD;
        setUpFriction(pct);
        touchStartYRef.current = curY;
        scheduleDecay();
        if (pct >= 1) navigateSmoothly(prev, 'up');
      }
    };

    const onTouchEnd = () => {
      touchStartYRef.current = null;
      scheduleDecay();
    };

    window.addEventListener('scroll', onScrollTrack, { passive: true });
    window.addEventListener('wheel', onWheel, { passive: true, capture: true });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });

    return () => {
      if (decayTimerRef.current !== null) window.clearTimeout(decayTimerRef.current);
      window.removeEventListener('scroll', onScrollTrack);
      window.removeEventListener('wheel', onWheel, { capture: true });
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
    };
  }, [routeKey, next, prev, fromHome]);

  const headbandSubLabel = morphingTo !== null ? morphingTo : currentSubhead;
  const pullY = morphingTo ? -22 : -Math.round(downFriction * 14);

  return (
    <>
      {/* Sticky Shrinking Name Headband */}
      <div
        className={`name-headband no-print ${showHeadband ? 'name-headband-visible' : 'name-headband-hidden'}`}
        aria-hidden={!showHeadband}
      >
        <div className="page-shell main-with-rail flex items-center justify-between gap-4">
          <a
            href="/"
            className="no-underline flex flex-col leading-tight group"
            tabIndex={showHeadband ? 0 : -1}
          >
            <span
              className="font-display text-[1.04rem] font-semibold tracking-tight transition-colors group-hover:text-[var(--accent-blue)]"
              style={{ color: 'var(--ink-primary)' }}
            >
              {authorName}
            </span>
            {headbandSubLabel && (
              <span
                key={headbandSubLabel}
                className="headband-subhead font-subheading text-[0.78rem] font-semibold tracking-wide"
                style={{ color: 'var(--accent-terracotta)' }}
              >
                {headbandSubLabel}
              </span>
            )}
          </a>

          <div className="flex items-center gap-4">
            {prev && (
              <button
                type="button"
                onClick={() => navigateSmoothly(prev, 'up')}
                className="action-link text-xs inline-flex items-center gap-1"
              >
                <svg
                  className="w-3.5 h-3.5 shrink-0"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="m12 19-7-7 7-7" />
                  <path d="M19 12H5" />
                </svg>
                <span>{prev.label}</span>
              </button>
            )}
            <span className="hidden sm:inline font-ui text-xs" style={{ color: 'var(--ink-muted)' }}>
              Clinical AI · Neuro-Symbolic &amp; Governed Agents
            </span>
          </div>
        </div>
      </div>

      {/* Top Upward-Scroll Friction Indicator (appears cleanly beneath headband when scrolling up at top) */}
      {!fromHome && prev && upFriction > 0.01 && (
        <div
          className="top-friction-banner no-print"
          role="status"
          data-top-friction-banner="true"
        >
          <div className="page-shell main-with-rail py-2 flex items-center justify-between gap-4 text-xs font-mono-data">
            <span style={{ color: 'var(--accent-terracotta)' }}>
              Keep scrolling up to return to {prev.label} ({Math.round(upFriction * 100)}%)
            </span>
            <button
              type="button"
              onClick={() => navigateSmoothly(prev, 'up')}
              className="action-link text-xs"
            >
              Go to {prev.label}
            </button>
          </div>
          <div className="h-[3px] w-full" style={{ backgroundColor: 'var(--bg-subtle)' }}>
            <div
              className="h-full transition-all duration-100"
              style={{
                width: `${Math.round(upFriction * 100)}%`,
                backgroundColor: upFriction > 0.72 ? 'var(--accent-terracotta)' : 'var(--accent-blue)',
              }}
            />
          </div>
        </div>
      )}

      {/* Bottom Interactive Next-Tab Teaser (or Back to Home when reached from Home tab) */}
      {fromHome ? (
        <section aria-label="Return to Home" className="no-print">
          <a
            href="/#home-glance"
            className="block w-full text-left floating-card apple-liquid-glass no-underline transition-all duration-200 group"
          >
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <div className="flex items-start gap-3">
                <svg
                  className="w-5 h-5 mt-1 shrink-0 transition-transform duration-150 group-hover:-translate-x-1"
                  style={{ color: 'var(--accent-blue)' }}
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M19 12H5" />
                  <path d="m12 19-7-7 7-7" />
                </svg>
                <div className="space-y-1">
                  <span
                    className="block font-mono-data text-[0.72rem] uppercase tracking-wider"
                    style={{ color: 'var(--accent-terracotta)' }}
                  >
                    Back to overview · Click to return
                  </span>
                  <span
                    className="block font-display text-2xl sm:text-3xl font-semibold tracking-tight transition-colors group-hover:text-[var(--accent-blue)]"
                    style={{ color: 'var(--ink-primary)' }}
                  >
                    Home
                  </span>
                  <span className="block font-ui text-sm" style={{ color: 'var(--ink-muted)' }}>
                    Return to About Me, Research, Knowledge Graph, Patents &amp; Education
                  </span>
                </div>
              </div>
            </div>
          </a>
        </section>
      ) : (
      <section aria-label={`Continue to ${next.label}`} className="no-print">
        <button
          type="button"
          onClick={() => navigateSmoothly(next, 'down')}
          className="w-full text-left floating-card apple-liquid-glass cursor-pointer transition-all duration-200 group"
          style={{
            borderColor: downFriction > 0.05 ? 'var(--accent-terracotta)' : 'var(--rule-strong)',
            transform: `translateY(${pullY}px)`,
            opacity: morphingTo ? 0.5 : 1,
          }}
        >
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div className="space-y-1">
              <span
                className="block font-mono-data text-[11px] uppercase tracking-wider"
                style={{ color: 'var(--accent-terracotta)' }}
              >
                {morphingTo
                  ? `Opening ${next.label}...`
                  : downFriction > 0.08
                    ? `Keep scrolling down to open ${next.label} (${Math.round(downFriction * 100)}%)`
                    : 'Next section · Click or keep scrolling down'}
              </span>
              <span
                className="block font-display text-2xl sm:text-3xl font-semibold tracking-tight transition-colors group-hover:text-[var(--accent-blue)]"
                style={{ color: 'var(--ink-primary)' }}
              >
                {next.label}
              </span>
              <span className="block font-ui text-sm" style={{ color: 'var(--ink-muted)' }}>
                {next.hint}
              </span>
            </div>

            <span
              className="font-ui text-xs font-medium shrink-0 self-start sm:self-end inline-flex items-center gap-1"
              style={{ color: 'var(--accent-blue)' }}
            >
              <span>Open {next.label}</span>
              <svg
                className="w-3.5 h-3.5 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M5 12h14" />
                <path d="m12 5 7 7-7 7" />
              </svg>
            </span>
          </div>

          <div
            className="mt-4 h-[3px] w-full overflow-hidden"
            style={{ backgroundColor: 'var(--bg-subtle)' }}
            aria-hidden="true"
          >
            <div
              className="h-full transition-all duration-100"
              style={{
                width: `${Math.round(downFriction * 100)}%`,
                backgroundColor: downFriction > 0.72 ? 'var(--accent-terracotta)' : 'var(--accent-blue)',
              }}
            />
          </div>
        </button>
      </section>
      )}
    </>
  );
}
