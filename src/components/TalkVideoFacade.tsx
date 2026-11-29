import React, { useState } from 'react';

interface Props {
  youtubeId: string;
  startSeconds: number;
  startLabel: string;
  title: string;
  venue: string;
  thumbnailUrl: string;
}

/**
 * Lightweight click-to-play YouTube facade:
 * - Zero third-party iframe overhead or dark blocked-frame artifacts on page load
 * - Graceful light-surface fallback if external thumbnail is unreachable
 * - Loads youtube-nocookie.com embed starting at the exact speaking timestamp on click
 */
export default function TalkVideoFacade({
  youtubeId,
  startSeconds,
  startLabel,
  title,
  venue,
  thumbnailUrl,
}: Props) {
  const [playing, setPlaying] = useState(false);
  const [thumbFailed, setThumbFailed] = useState(false);

  if (playing) {
    return (
      <div
        className="relative w-full aspect-video rounded-2xl border overflow-hidden shadow-sm"
        style={{ borderColor: 'var(--rule-strong)', backgroundColor: '#111827' }}
      >
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${youtubeId}?start=${startSeconds}&autoplay=1&rel=0`}
          title={`${title} (starts at ${startLabel})`}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          className="block w-full h-full border-0"
        />
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => setPlaying(true)}
      aria-label={`Play ${title} starting at ${startLabel}`}
      className="group relative block w-full aspect-video rounded-2xl border overflow-hidden text-left cursor-pointer p-0 shadow-sm transition-shadow hover:shadow-md"
      style={{ borderColor: 'var(--rule-strong)', backgroundColor: 'var(--bg-subtle)' }}
    >
      {!thumbFailed ? (
        <img
          src={thumbnailUrl}
          alt={`${title} video thumbnail`}
          loading="lazy"
          decoding="async"
          onError={() => setThumbFailed(true)}
          className="block w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
        />
      ) : (
        <div
          className="w-full h-full flex flex-col justify-between p-4 sm:p-5"
          style={{
            background:
              'linear-gradient(135deg, var(--bg-subtle) 0%, var(--bg-panel) 55%, var(--bg-subtle) 100%)',
          }}
        >
          <span className="font-mono-data text-[11px] uppercase tracking-wider" style={{ color: 'var(--accent-terracotta)' }}>
            {venue}
          </span>
          <span className="font-subheading text-base sm:text-lg font-semibold leading-snug pr-8" style={{ color: 'var(--ink-primary)' }}>
            {title}
          </span>
          <span className="font-ui text-xs" style={{ color: 'var(--ink-muted)' }}>
            Click to load YouTube video at {startLabel}
          </span>
        </div>
      )}

      {/* Subtle scrim only when photo thumbnail loaded */}
      {!thumbFailed && (
        <div
          className="pointer-events-none absolute inset-0 transition-opacity duration-200"
          style={{
            background: 'linear-gradient(to top, rgba(15, 23, 42, 0.72) 0%, rgba(15, 23, 42, 0.16) 55%, rgba(15, 23, 42, 0.08) 100%)',
          }}
        />
      )}

      {/* Center Play Button */}
      <span
        className="absolute inset-0 flex items-center justify-center"
        aria-hidden="true"
      >
        <span
          className="flex h-12 w-12 items-center justify-center rounded-full border shadow-sm transition-transform duration-200 group-hover:scale-105"
          style={{
            backgroundColor: 'var(--bg-overlay)',
            borderColor: 'var(--rule-strong)',
            color: 'var(--accent-terracotta)',
          }}
        >
          <svg viewBox="0 0 24 24" className="w-5 h-5 ml-0.5" fill="currentColor">
            <polygon points="6,4 20,12 6,20" />
          </svg>
        </span>
      </span>

      {/* Timestamp Badge */}
      <span
        className="absolute bottom-2.5 right-2.5 px-2 py-0.5 rounded font-mono-data text-[11px] font-medium"
        style={{
          backgroundColor: 'rgba(15, 23, 42, 0.86)',
          color: '#FFFFFF',
        }}
      >
        Starts at {startLabel}
      </span>
    </button>
  );
}
