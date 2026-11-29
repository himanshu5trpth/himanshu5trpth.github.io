import { useEffect, useState } from 'react';

export type CapsuleRouteKey = 'home' | 'research' | 'publications' | 'teaching' | 'updates' | 'other';

interface CapsuleItem {
  id: string;
  label: string;
  fullTitle: string;
  icon:
    | 'about'
    | 'graph'
    | 'patentsEdu'
    | 'papers'
    | 'updates'
    | 'areas'
    | 'talk'
    | 'workshops'
    | 'recent'
    | 'archive'
    | 'video'
    | 'experience'
    | 'impact'
    | 'volunteer';
}

const CAPSULE_SECTIONS: Record<Exclude<CapsuleRouteKey, 'updates' | 'other'>, CapsuleItem[]> = {
  home: [
    { id: 'home-about', label: 'About Me', fullTitle: 'About Me', icon: 'about' },
    { id: 'home-kg', label: 'Knowledge Graph', fullTitle: 'Research Knowledge Graph', icon: 'graph' },
    { id: 'patents-education', label: 'Edu & Patents', fullTitle: 'Education & Patents', icon: 'patentsEdu' },
    { id: 'home-pubs', label: 'Publications', fullTitle: 'Selected Publications', icon: 'papers' },
    { id: 'home-updates', label: 'Updates', fullTitle: 'Updates', icon: 'updates' },
  ],
  research: [
    { id: 'research-kg', label: 'Knowledge Graph', fullTitle: 'Research Knowledge Graph', icon: 'graph' },
    { id: 'research-areas', label: 'Research Areas', fullTitle: 'Research Areas', icon: 'areas' },
    { id: 'research-talk', label: 'Seminar Talk', fullTitle: 'Seminar Talk', icon: 'talk' },
    { id: 'research-workshops', label: 'Workshops', fullTitle: 'Workshops & Teaching', icon: 'workshops' },
  ],
  publications: [
    { id: 'recent-works-heading', label: '2024–2026', fullTitle: '2024–2026', icon: 'recent' },
    { id: 'earlier-works-heading', label: 'Earlier Works', fullTitle: 'Earlier Works (2021–2023)', icon: 'archive' },
  ],
  teaching: [
    { id: 'teaching-demos', label: 'Demos', fullTitle: 'Teaching Demonstrations & Recorded Walkthroughs', icon: 'video' },
    { id: 'teaching-experience', label: 'Experience', fullTitle: 'Teaching Experience & Hands-On Workshops', icon: 'experience' },
    { id: 'research-to-teaching', label: 'Research Impact', fullTitle: 'Research Impact on Teaching, Advising & Admissions', icon: 'impact' },
    { id: 'community-volunteering', label: 'Volunteering', fullTitle: 'Community Teaching & Volunteering', icon: 'volunteer' },
  ],
};

function CapsuleIcon({ icon }: { icon: CapsuleItem['icon'] }) {
  const common = {
    className: 'section-capsule-icon',
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
  };

  switch (icon) {
    case 'about':
      return (
        <svg {...common}>
          <circle cx="12" cy="8" r="4" />
          <path d="M4 20a8 8 0 0 1 16 0" />
        </svg>
      );
    case 'graph':
      return (
        <svg {...common}>
          <circle cx="6" cy="6" r="2.5" />
          <circle cx="18" cy="7" r="2.5" />
          <circle cx="12" cy="18" r="2.5" />
          <path d="M8.2 7.2 15.6 7" />
          <path d="M7.3 8.1 10.7 15.9" />
          <path d="M16.7 9.1 13.3 15.9" />
        </svg>
      );
    case 'patentsEdu':
      return (
        <svg {...common}>
          <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
          <path d="M6 12v5c3 3 9 3 12 0v-5" />
        </svg>
      );
    case 'papers':
    case 'recent':
      return (
        <svg {...common}>
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <path d="M14 2v6h6" />
          <path d="M8 13h8" />
          <path d="M8 17h5" />
        </svg>
      );
    case 'updates':
      return (
        <svg {...common}>
          <rect x="3" y="5" width="18" height="16" rx="2" />
          <path d="M16 3v4M8 3v4M3 10h18" />
        </svg>
      );
    case 'areas':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 3a14 14 0 0 1 0 18" />
          <path d="M3 12h18" />
        </svg>
      );
    case 'talk':
    case 'video':
      return (
        <svg {...common}>
          <rect x="2.5" y="5" width="19" height="14" rx="2.5" />
          <polygon points="10,9 16,12 10,15" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'workshops':
    case 'experience':
      return (
        <svg {...common}>
          <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
        </svg>
      );
    case 'archive':
      return (
        <svg {...common}>
          <rect x="3" y="4" width="18" height="4" rx="1" />
          <path d="M5 8v11a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8" />
          <path d="M10 12h4" />
        </svg>
      );
    case 'impact':
      return (
        <svg {...common}>
          <path d="M9 18h6" />
          <path d="M10 22h4" />
          <path d="M15.09 14c.18-.98.65-1.74 1.41-2.5A4.65 4.65 0 0 0 18 8 6 6 0 0 0 6 8c0 1 .23 2.23 1.5 3.5A4.61 4.61 0 0 1 8.91 14" />
        </svg>
      );
    case 'volunteer':
      return (
        <svg {...common}>
          <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
        </svg>
      );
  }
}

export default function SectionCapsuleNav({ routeKey }: { routeKey: CapsuleRouteKey }) {
  const items = routeKey === 'updates' || routeKey === 'other' ? null : CAPSULE_SECTIONS[routeKey];
  const [shrunk, setShrunk] = useState(false);
  const [activeId, setActiveId] = useState<string>(items?.[0]?.id ?? '');

  useEffect(() => {
    if (!items || items.length === 0) return;

    const onScroll = () => {
      setShrunk(window.scrollY > 72);

      // Update active section indicator based on viewport position
      let current = items[0].id;
      for (const item of items) {
        const el = document.getElementById(item.id);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= 180) {
          current = item.id;
        }
      }
      setActiveId(current);
    };

    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [items]);

  if (!items || items.length === 0) {
    return null;
  }

  function handleJump(item: CapsuleItem) {
    setActiveId(item.id);
    if (routeKey === 'publications') {
      window.dispatchEvent(new CustomEvent('ht-pubs-jump', { detail: { targetId: item.id } }));
      return;
    }
    const el = document.getElementById(item.id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  const belowHeadband = routeKey !== 'home' || shrunk;

  return (
    <nav
      className={`section-capsule-wrap no-print ${belowHeadband ? 'section-capsule-below-headband' : ''}`}
      aria-label="Page sections"
    >
      <div className={`section-capsule ${shrunk ? 'section-capsule-shrunk' : ''}`}>
        {items.map((item) => {
          const isActive = activeId === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleJump(item)}
              title={item.fullTitle}
              aria-label={item.fullTitle}
              aria-current={isActive ? 'location' : undefined}
              className={`section-capsule-item ${isActive ? 'section-capsule-item-active' : ''}`}
            >
              <CapsuleIcon icon={item.icon} />
              <span className="section-capsule-label">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
