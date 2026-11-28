import React, { useEffect, useState } from 'react';

export type RouteKey = 'home' | 'research' | 'publications' | 'updates';

interface Props {
  routeKey: RouteKey;
  githubUsername: string;
}

interface GitHubLive {
  repos: number;
  updated?: string;
}

export default function ScrollDomainTelemetry({ routeKey, githubUsername }: Props) {
  const [scrollPct, setScrollPct] = useState(0);
  const [activeSection, setActiveSection] = useState<string>('');
  const [labTime, setLabTime] = useState<string>('');
  const [ghLive, setGhLive] = useState<GitHubLive | null>(null);
  const [reducedMotion, setReducedMotion] = useState(false);

  // Live Tuscaloosa, AL (America/Chicago) lab clock updating every second
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (mq?.matches) setReducedMotion(true);

    const fmt = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Chicago',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
      timeZoneName: 'short',
    });

    const updateClock = () => setLabTime(fmt.format(new Date()));
    updateClock();
    const id = window.setInterval(updateClock, 1000);
    return () => window.clearInterval(id);
  }, []);

  // Real-time public GitHub status fetch (gracefully cached in sessionStorage)
  useEffect(() => {
    const cacheKey = `ht-gh-${githubUsername}`;
    try {
      const cached = sessionStorage.getItem(cacheKey);
      if (cached) {
        setGhLive(JSON.parse(cached) as GitHubLive);
        return;
      }
    } catch {
      // ignore
    }

    const controller = new AbortController();
    fetch(`https://api.github.com/users/${githubUsername}`, {
      signal: controller.signal,
      headers: { Accept: 'application/vnd.github+json' },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && typeof data.public_repos === 'number') {
          const val: GitHubLive = {
            repos: data.public_repos,
            updated: typeof data.updated_at === 'string' ? data.updated_at.slice(0, 10) : undefined,
          };
          setGhLive(val);
          try {
            sessionStorage.setItem(cacheKey, JSON.stringify(val));
          } catch {
            // ignore
          }
        }
      })
      .catch(() => {
        // stay silent offline or rate-limited
      });

    return () => controller.abort();
  }, [githubUsername]);

  // Real-time scroll progress & active heading tracker
  useEffect(() => {
    let ticking = false;

    const measure = () => {
      ticking = false;
      const doc = document.documentElement;
      const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
      const p = Math.min(1, Math.max(0, window.scrollY / maxScroll));
      setScrollPct(p);

      const headings = Array.from(document.querySelectorAll('main h1, main h2')) as HTMLElement[];
      let current = headings[0]?.textContent?.trim() || '';
      for (const h of headings) {
        const rect = h.getBoundingClientRect();
        if (rect.top <= 140) {
          current = h.textContent?.trim() || current;
        }
      }
      setActiveSection(current);
    };

    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(measure);
      }
    };

    measure();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  const pctInt = Math.round(scrollPct * 100);
  const phase = reducedMotion ? 0.35 : scrollPct;

  return (
    <div
      className="telemetry-bar sticky top-0 z-30 border-b no-print"
      style={{
        borderColor: 'var(--rule)',
        backgroundColor: 'var(--bg-page)',
      }}
    >
      {/* Top Whisper-Thin Real-Time Lab & Reading Telemetry Strip */}
      <div className="page-shell main-with-rail">
        <div
          className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-1.5 text-[11px] font-mono-data"
          style={{ color: 'var(--ink-muted)' }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="inline-block h-1.5 w-1.5 rounded-full shrink-0"
              style={{ backgroundColor: 'var(--kg-concept)' }}
              aria-hidden="true"
            />
            <span className="truncate">
              Tuscaloosa, AL {labTime || '--:--:-- CST'}
            </span>
            {ghLive && (
              <span className="hidden sm:inline" style={{ color: 'var(--ink-muted)' }}>
                | GitHub: {ghLive.repos} public repos
              </span>
            )}
          </div>

          <div className="flex items-center gap-3">
            {activeSection && (
              <span className="hidden md:inline truncate max-w-[240px]" style={{ color: 'var(--ink-secondary)' }}>
                {activeSection}
              </span>
            )}
            <span style={{ color: 'var(--accent-blue)' }}>{pctInt}%</span>
          </div>
        </div>

        {/* Per-Tab Scroll-Reactive Domain Signal Strip (moves cleanly with scroll) */}
        <div className="h-[26px] w-full overflow-hidden pb-1" aria-hidden="true">
          {routeKey === 'home' && <HomeTrajectoryStrip phase={phase} />}
          {routeKey === 'research' && <ResearchOntologyStrip phase={phase} />}
          {routeKey === 'publications' && <PublicationStreamStrip phase={phase} />}
          {routeKey === 'updates' && <UpdatesTimelineStrip phase={phase} />}
        </div>
      </div>
    </div>
  );
}

/** Home: Neuro-symbolic clinical trajectory wave & attention routing nodes advancing on scroll */
function HomeTrajectoryStrip({ phase }: { phase: number }) {
  const cursorX = 24 + phase * 672;
  const pts: string[] = [];
  for (let i = 0; i <= 48; i++) {
    const x = 24 + (i / 48) * 672;
    const wave = Math.sin(i * 0.42 + phase * 5.2) * 5.2 + Math.cos(i * 0.19 - phase * 2.8) * 2.4;
    pts.push(`${x.toFixed(1)},${(12 + wave).toFixed(1)}`);
  }
  const nodes = [0.12, 0.3, 0.5, 0.72, 0.88];

  return (
    <svg viewBox="0 0 720 24" className="w-full h-full block" preserveAspectRatio="none">
      <line x1="24" y1="12" x2="696" y2="12" stroke="var(--rule)" strokeWidth="1" />
      <polyline
        fill="none"
        stroke="var(--accent-blue)"
        strokeOpacity="0.48"
        strokeWidth="1.2"
        points={pts.join(' ')}
      />
      {nodes.map((n, idx) => {
        const nx = 24 + n * 672;
        const active = phase >= n - 0.08;
        return (
          <circle
            key={idx}
            cx={nx}
            cy="12"
            r={active ? 3 : 2}
            fill={active ? 'var(--accent-terracotta)' : 'var(--rule-strong)'}
          />
        );
      })}
      <circle cx={cursorX} cy="12" r="3.4" fill="var(--accent-blue)" />
    </svg>
  );
}

/** Research: HWM-AEO Ontology Lattice layers (World -> Concept -> Method -> Gate -> Limitation) */
function ResearchOntologyStrip({ phase }: { phase: number }) {
  const stages = [
    { x: 40, label: 'WT' },
    { x: 185, label: 'CONCEPT' },
    { x: 360, label: 'MODULE' },
    { x: 535, label: 'GATE' },
    { x: 678, label: 'FIX' },
  ];
  const activeIdx = Math.min(stages.length - 1, Math.floor(phase * stages.length));

  return (
    <svg viewBox="0 0 720 24" className="w-full h-full block">
      {stages.slice(0, -1).map((s, i) => {
        const next = stages[i + 1];
        const lit = i < activeIdx;
        return (
          <line
            key={s.label}
            x1={s.x + 22}
            y1="12"
            x2={next.x - 22}
            y2="12"
            stroke={lit ? 'var(--accent-blue)' : 'var(--rule-strong)'}
            strokeWidth={lit ? '1.4' : '1'}
            strokeDasharray={lit ? undefined : '3 3'}
          />
        );
      })}
      {stages.map((s, i) => {
        const current = i === activeIdx;
        const passed = i <= activeIdx;
        return (
          <g key={s.label}>
            <circle
              cx={s.x - 16}
              cy="12"
              r={current ? 3.5 : 2.3}
              fill={current ? 'var(--accent-terracotta)' : passed ? 'var(--accent-blue)' : 'var(--rule-strong)'}
            />
            <text
              x={s.x - 8}
              y="15"
              fontSize="8.5"
              fontFamily="var(--font-mono)"
              fill={passed ? 'var(--ink-secondary)' : 'var(--ink-muted)'}
            >
              {s.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

/** Publications: 2021–2026 citation density & era marker shifting as you browse */
function PublicationStreamStrip({ phase }: { phase: number }) {
  const eras = [
    { yr: '2026', count: 11, x: 70 },
    { yr: '2025', count: 3, x: 200 },
    { yr: '2024', count: 3, x: 330 },
    { yr: '2023', count: 1, x: 460 },
    { yr: '2022', count: 5, x: 575 },
    { yr: '2021', count: 2, x: 670 },
  ];
  const cursorX = 50 + phase * 625;

  return (
    <svg viewBox="0 0 720 24" className="w-full h-full block">
      <line x1="40" y1="18" x2="690" y2="18" stroke="var(--rule)" strokeWidth="1" />
      {eras.map((e) => {
        const dist = Math.abs(cursorX - e.x);
        const near = dist < 75;
        const h = Math.max(4, Math.min(14, e.count * 1.25));
        return (
          <g key={e.yr}>
            <rect
              x={e.x - 14}
              y={18 - h}
              width="28"
              height={h}
              fill={near ? 'var(--accent-blue)' : 'var(--rule-strong)'}
              opacity={near ? 0.8 : 0.45}
            />
            <text
              x={e.x}
              y="15"
              textAnchor="middle"
              fontSize="7.5"
              fontFamily="var(--font-mono)"
              fill={near ? 'var(--bg-page)' : 'var(--ink-muted)'}
            >
              {e.yr}
            </text>
          </g>
        );
      })}
      <line x1={cursorX} y1="2" x2={cursorX} y2="21" stroke="var(--accent-terracotta)" strokeWidth="1.5" />
    </svg>
  );
}

/** Updates: Chronological activity pulse gliding smoothly along date milestones */
function UpdatesTimelineStrip({ phase }: { phase: number }) {
  const cursorX = 32 + phase * 656;
  const ticks = [0.05, 0.22, 0.4, 0.56, 0.72, 0.88, 0.96];
  return (
    <svg viewBox="0 0 720 24" className="w-full h-full block">
      <line x1="32" y1="12" x2="688" y2="12" stroke="var(--rule)" strokeWidth="1" />
      <line x1="32" y1="12" x2={cursorX} y2="12" stroke="var(--accent-blue)" strokeWidth="1.4" />
      {ticks.map((t, i) => {
        const tx = 32 + t * 656;
        const passed = phase >= t;
        return (
          <line
            key={i}
            x1={tx}
            y1="7"
            x2={tx}
            y2="17"
            stroke={passed ? 'var(--accent-terracotta)' : 'var(--rule-strong)'}
            strokeWidth="1.2"
          />
        );
      })}
      <circle cx={cursorX} cy="12" r="3.2" fill="var(--accent-terracotta)" />
    </svg>
  );
}
