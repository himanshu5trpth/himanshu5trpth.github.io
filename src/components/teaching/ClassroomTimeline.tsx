import { useState } from 'react';
import type { ClassTimelineBlock } from '@/data/teaching-portfolio';

interface Props {
  blocks50: ClassTimelineBlock[];
  blocks75: ClassTimelineBlock[];
}

export default function ClassroomTimeline({ blocks50, blocks75 }: Props) {
  const [duration, setDuration] = useState<'50' | '75'>('75');
  const blocks = duration === '75' ? blocks75 : blocks50;
  const [selectedId, setSelectedId] = useState<string>(blocks75[0]?.id ?? '');

  const activeBlock = blocks.find((b) => b.id === selectedId) ?? blocks[0];
  const gridTemplateColumns = blocks.map((b) => `${b.duration}fr`).join(' ');

  const handleSwitch = (next: '50' | '75') => {
    setDuration(next);
    const nextBlocks = next === '75' ? blocks75 : blocks50;
    setSelectedId(nextBlocks[0]?.id ?? '');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="inline-flex items-center rounded-full border p-0.5"
          style={{ borderColor: 'var(--rule)', backgroundColor: 'var(--bg-panel)' }}
          role="group"
          aria-label="Class duration format"
        >
          <button
            type="button"
            onClick={() => handleSwitch('50')}
            aria-pressed={duration === '50'}
            className="teaching-chip-btn border-0"
            style={{
              backgroundColor: duration === '50' ? 'var(--accent-soft)' : 'transparent',
              color: duration === '50' ? 'var(--accent)' : 'var(--ink-secondary)',
              fontWeight: duration === '50' ? 600 : 500,
            }}
          >
            50 min
          </button>
          <button
            type="button"
            onClick={() => handleSwitch('75')}
            aria-pressed={duration === '75'}
            className="teaching-chip-btn border-0"
            style={{
              backgroundColor: duration === '75' ? 'var(--accent-soft)' : 'transparent',
              color: duration === '75' ? 'var(--accent)' : 'var(--ink-secondary)',
              fontWeight: duration === '75' ? 600 : 500,
            }}
          >
            75 min
          </button>
        </div>

        <span className="text-xs font-ui" style={{ color: 'var(--ink-muted)' }}>
          Select any segment to inspect student work
        </span>
      </div>

      {/* Desktop proportional horizontal timeline */}
      <div
        className="hidden md:grid gap-1.5"
        style={{ gridTemplateColumns }}
        role="list"
        aria-label={`${duration}-minute class timeline`}
      >
        {blocks.map((block) => {
          const isSelected = block.id === activeBlock.id;
          return (
            <button
              key={block.id}
              type="button"
              onClick={() => setSelectedId(block.id)}
              aria-pressed={isSelected}
              className="rounded-xl p-3 text-left transition-all cursor-pointer flex flex-col justify-between min-h-[96px]"
              style={{
                backgroundColor: `var(--teaching-chart-${block.color})`,
                border: isSelected
                  ? `2px solid var(--teaching-chart-${block.color}-stroke)`
                  : `1px solid var(--teaching-chart-${block.color}-stroke)`,
                color: 'var(--teaching-chart-ink)',
                boxShadow: isSelected ? '0 2px 10px rgba(0,0,0,0.08)' : 'none',
              }}
            >
              <div className="flex items-baseline justify-between gap-1">
                <span className="text-xs font-mono font-bold">{block.duration} min</span>
                <span className="text-[0.65rem] font-mono opacity-75">Min {block.minutes}</span>
              </div>
              <span className="text-xs font-semibold leading-snug mt-1">{block.activity}</span>
              <span className="text-[0.68rem] font-ui opacity-75 mt-1">{block.category}</span>
            </button>
          );
        })}
      </div>

      {/* Mobile vertical timeline */}
      <div className="grid grid-cols-1 gap-2 md:hidden" role="list" aria-label={`${duration}-minute class timeline`}>
        {blocks.map((block) => {
          const isSelected = block.id === activeBlock.id;
          return (
            <button
              key={block.id}
              type="button"
              onClick={() => setSelectedId(block.id)}
              aria-pressed={isSelected}
              className="rounded-xl p-3 text-left transition-all cursor-pointer flex items-center justify-between gap-3"
              style={{
                backgroundColor: `var(--teaching-chart-${block.color})`,
                border: isSelected
                  ? `2px solid var(--teaching-chart-${block.color}-stroke)`
                  : `1px solid var(--teaching-chart-${block.color}-stroke)`,
                color: 'var(--teaching-chart-ink)',
              }}
            >
              <div>
                <div className="text-[0.72rem] font-mono opacity-80">
                  {block.minutes} min · {block.category}
                </div>
                <div className="text-sm font-semibold mt-0.5">{block.activity}</div>
              </div>
              <span className="text-xs font-mono shrink-0">{block.duration}m</span>
            </button>
          );
        })}
      </div>

      {/* Active segment detail */}
      {activeBlock && (
        <div
          className="rounded-xl border p-4 space-y-1.5"
          style={{ borderColor: 'var(--rule)', backgroundColor: 'var(--bg-panel)' }}
          aria-live="polite"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-subheading text-sm font-semibold" style={{ color: 'var(--ink-primary)' }}>
              {activeBlock.activity}
            </span>
            <span className="text-xs font-mono" style={{ color: 'var(--ink-muted)' }}>
              Minutes {activeBlock.minutes} ({activeBlock.duration} min) · {activeBlock.category}
            </span>
          </div>
          <p className="m-0 text-sm leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
            {activeBlock.studentWork}
          </p>
        </div>
      )}

      {/* Accessible table alternative */}
      <details className="text-sm">
        <summary className="cursor-pointer font-ui text-xs" style={{ color: 'var(--ink-muted)' }}>
          View {duration}-minute structure as table
        </summary>
        <div className="teaching-table-wrap mt-2">
          <table className="teaching-table">
            <thead>
              <tr>
                <th scope="col">Minutes</th>
                <th scope="col">Segment</th>
                <th scope="col">Activity</th>
                <th scope="col">Student work</th>
              </tr>
            </thead>
            <tbody>
              {blocks.map((b) => (
                <tr key={b.id}>
                  <td className="font-mono whitespace-nowrap">{b.minutes}</td>
                  <td className="whitespace-nowrap">{b.category}</td>
                  <td className="font-medium">{b.activity}</td>
                  <td style={{ color: 'var(--ink-secondary)' }}>{b.studentWork}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
