import { useMemo, useState } from 'react';
import type { CourseWeekRow, TeachingChartColor } from '@/data/teaching-portfolio';

interface Props {
  weeks: CourseWeekRow[];
}

const MODULE_LEGEND: { key: CourseWeekRow['moduleKey']; label: string; color: TeachingChartColor }[] = [
  { key: 'F', label: 'Foundations', color: 'blue' },
  { key: 'S', label: 'Supervised', color: 'green' },
  { key: 'D', label: 'Deep Learning', color: 'terracotta' },
  { key: 'U', label: 'Unsupervised', color: 'teal' },
  { key: 'R', label: 'Reliability & Ethics', color: 'lavender' },
  { key: 'E', label: 'Evaluation & Synthesis', color: 'neutral' },
];

const OUTCOME_FILTERS = ['All', 'LO1', 'LO2', 'LO3', 'LO4'] as const;

export default function CourseSchedule({ weeks }: Props) {
  const [view, setView] = useState<'map' | 'table'>('map');
  const [outcomeFilter, setOutcomeFilter] = useState<(typeof OUTCOME_FILTERS)[number]>('All');
  const [selectedWeekNum, setSelectedWeekNum] = useState<number>(3);

  const selectedWeek = useMemo(
    () => weeks.find((w) => w.week === selectedWeekNum) ?? weeks[0],
    [weeks, selectedWeekNum]
  );

  const firstHalf = useMemo(() => weeks.slice(0, 7), [weeks]);
  const secondHalf = useMemo(() => weeks.slice(7), [weeks]);

  const matchesOutcome = (w: CourseWeekRow) =>
    outcomeFilter === 'All' || w.outcomes.includes(outcomeFilter);

  return (
    <div className="space-y-4">
      {/* Controls bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="inline-flex items-center rounded-full border p-0.5"
          style={{ borderColor: 'var(--rule)', backgroundColor: 'var(--bg-panel)' }}
          role="group"
          aria-label="Course schedule view"
        >
          <button
            type="button"
            onClick={() => setView('map')}
            aria-pressed={view === 'map'}
            className="teaching-chip-btn border-0"
            style={{
              backgroundColor: view === 'map' ? 'var(--accent-soft)' : 'transparent',
              color: view === 'map' ? 'var(--accent)' : 'var(--ink-secondary)',
              fontWeight: view === 'map' ? 600 : 500,
            }}
          >
            Module map
          </button>
          <button
            type="button"
            onClick={() => setView('table')}
            aria-pressed={view === 'table'}
            className="teaching-chip-btn border-0"
            style={{
              backgroundColor: view === 'table' ? 'var(--accent-soft)' : 'transparent',
              color: view === 'table' ? 'var(--accent)' : 'var(--ink-secondary)',
              fontWeight: view === 'table' ? 600 : 500,
            }}
          >
            Weekly detail
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by learning outcome">
          <span className="text-xs font-ui mr-1" style={{ color: 'var(--ink-muted)' }}>
            Highlight:
          </span>
          {OUTCOME_FILTERS.map((lo) => {
            const active = outcomeFilter === lo;
            return (
              <button
                key={lo}
                type="button"
                onClick={() => setOutcomeFilter(lo)}
                aria-pressed={active}
                className="teaching-chip-btn"
                style={{
                  borderColor: active ? 'var(--accent)' : 'var(--rule)',
                  backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                  color: active ? 'var(--accent)' : 'var(--ink-secondary)',
                }}
              >
                {lo}
              </button>
            );
          })}
        </div>
      </div>

      {/* Compact legend */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-ui" style={{ color: 'var(--ink-muted)' }}>
        {MODULE_LEGEND.map((m) => (
          <span key={m.key} className="inline-flex items-center gap-1.5">
            <span
              className="inline-block h-2.5 w-2.5 rounded-sm border"
              style={{
                backgroundColor: `var(--teaching-chart-${m.color})`,
                borderColor: `var(--teaching-chart-${m.color}-stroke)`,
              }}
              aria-hidden="true"
            />
            <span>{m.label}</span>
          </span>
        ))}
      </div>

      {view === 'map' ? (
        <div className="space-y-3">
          {/* Row 1: Weeks 1–7 */}
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2">
            {firstHalf.map((w) => {
              const isSelected = w.week === selectedWeek.week;
              const isMatch = matchesOutcome(w);
              return (
                <button
                  key={w.week}
                  type="button"
                  onClick={() => setSelectedWeekNum(w.week)}
                  aria-pressed={isSelected}
                  className="text-left rounded-xl p-2.5 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2"
                  style={{
                    backgroundColor: `var(--teaching-chart-${w.color})`,
                    border: isSelected
                      ? `2px solid var(--teaching-chart-${w.color}-stroke)`
                      : `1px solid var(--teaching-chart-${w.color}-stroke)`,
                    color: 'var(--teaching-chart-ink)',
                    opacity: isMatch ? 1 : 0.35,
                    boxShadow: isSelected ? '0 2px 10px rgba(0,0,0,0.08)' : 'none',
                  }}
                >
                  <div className="flex items-center justify-between gap-1 text-[0.7rem] font-mono uppercase opacity-80">
                    <span>W{w.week}</span>
                    <span>{w.moduleKey}</span>
                  </div>
                  <div className="mt-1 text-xs font-semibold leading-snug line-clamp-2">
                    {w.sessionA}
                  </div>
                  <div className="mt-1 text-[0.68rem] font-mono opacity-75">{w.outcomes}</div>
                </button>
              );
            })}
          </div>

          {/* Row 2: Weeks 8–15 */}
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-8 gap-2">
            {secondHalf.map((w) => {
              const isSelected = w.week === selectedWeek.week;
              const isMatch = matchesOutcome(w);
              return (
                <button
                  key={w.week}
                  type="button"
                  onClick={() => setSelectedWeekNum(w.week)}
                  aria-pressed={isSelected}
                  className="text-left rounded-xl p-2.5 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2"
                  style={{
                    backgroundColor: `var(--teaching-chart-${w.color})`,
                    border: isSelected
                      ? `2px solid var(--teaching-chart-${w.color}-stroke)`
                      : `1px solid var(--teaching-chart-${w.color}-stroke)`,
                    color: 'var(--teaching-chart-ink)',
                    opacity: isMatch ? 1 : 0.35,
                    boxShadow: isSelected ? '0 2px 10px rgba(0,0,0,0.08)' : 'none',
                  }}
                >
                  <div className="flex items-center justify-between gap-1 text-[0.7rem] font-mono uppercase opacity-80">
                    <span>W{w.week}</span>
                    <span>{w.moduleKey}</span>
                  </div>
                  <div className="mt-1 text-xs font-semibold leading-snug line-clamp-2">
                    {w.sessionA}
                  </div>
                  <div className="mt-1 text-[0.68rem] font-mono opacity-75">{w.outcomes}</div>
                </button>
              );
            })}
          </div>

          {/* Selected week detail panel */}
          <div
            className="rounded-xl border p-4 space-y-2.5"
            style={{ borderColor: 'var(--rule)', backgroundColor: 'var(--bg-panel)' }}
            aria-live="polite"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className="inline-flex items-center rounded-md px-2 py-0.5 text-xs font-mono font-semibold border"
                  style={{
                    backgroundColor: `var(--teaching-chart-${selectedWeek.color})`,
                    borderColor: `var(--teaching-chart-${selectedWeek.color}-stroke)`,
                    color: 'var(--teaching-chart-ink)',
                  }}
                >
                  Week {selectedWeek.week}
                </span>
                <span className="font-subheading text-sm font-semibold" style={{ color: 'var(--ink-primary)' }}>
                  {selectedWeek.module}
                </span>
              </div>
              <span className="text-xs font-mono" style={{ color: 'var(--ink-muted)' }}>
                Outcomes: {selectedWeek.outcomes}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-sm">
              <div>
                <p className="m-0 text-xs font-ui uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
                  Session A
                </p>
                <p className="m-0 mt-0.5 leading-snug" style={{ color: 'var(--ink-primary)' }}>
                  {selectedWeek.sessionA}
                </p>
              </div>
              <div>
                <p className="m-0 text-xs font-ui uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
                  Session B
                </p>
                <p className="m-0 mt-0.5 leading-snug" style={{ color: 'var(--ink-primary)' }}>
                  {selectedWeek.sessionB}
                </p>
              </div>
              <div>
                <p className="m-0 text-xs font-ui uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
                  Practice &amp; evidence
                </p>
                <p className="m-0 mt-0.5 leading-snug" style={{ color: 'var(--ink-secondary)' }}>
                  {selectedWeek.practice}
                </p>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="teaching-table-wrap">
          <table className="teaching-table">
            <thead>
              <tr>
                <th scope="col">Week</th>
                <th scope="col">Module</th>
                <th scope="col">Session A</th>
                <th scope="col">Session B</th>
                <th scope="col">Practice / evidence</th>
                <th scope="col">Outcomes</th>
              </tr>
            </thead>
            <tbody>
              {weeks.map((w) => {
                const isMatch = matchesOutcome(w);
                return (
                  <tr key={w.week} style={{ opacity: isMatch ? 1 : 0.4 }}>
                    <td className="font-mono whitespace-nowrap">W{w.week}</td>
                    <td className="whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className="inline-block h-2 w-2 rounded-full"
                          style={{ backgroundColor: `var(--teaching-chart-${w.color}-stroke)` }}
                          aria-hidden="true"
                        />
                        {w.module}
                      </span>
                    </td>
                    <td>{w.sessionA}</td>
                    <td>{w.sessionB}</td>
                    <td style={{ color: 'var(--ink-secondary)' }}>{w.practice}</td>
                    <td className="font-mono text-xs whitespace-nowrap">{w.outcomes}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
