import type { APIRoute } from 'astro';
import { EDUCATION, FEATURED_TALK, PATENTS, RESEARCH_THREADS, SITE } from '@/data/site';
import { getProfileData } from '@/lib/content';

export interface SiteSearchItem {
  id: string;
  category: 'Page' | 'Paper' | 'Research' | 'Teaching' | 'Update' | 'Patent';
  title: string;
  subtitle: string;
  url: string;
  text: string;
  keywords: string;
}

export const GET: APIRoute = () => {
  const profile = getProfileData();
  const items: SiteSearchItem[] = [];

  // 1. Home & Education
  items.push({
    id: 'page-home',
    category: 'Page',
    title: `${SITE.name} — Academic Homepage`,
    subtitle: `${SITE.role} · ${SITE.labName}, ${SITE.institution}`,
    url: '/',
    text: `${SITE.name}. ${SITE.role}, ${SITE.labName}, ${SITE.department}, ${SITE.institution}. ${SITE.introParagraph}`,
    keywords: 'home profile bio about email scholar github',
  });

  for (let i = 0; i < EDUCATION.length; i++) {
    const edu = EDUCATION[i];
    items.push({
      id: `edu-${i}`,
      category: 'Page',
      title: `${edu.degree} — ${edu.institution}`,
      subtitle: `Education (${edu.period})`,
      url: '/#patents-education',
      text: `${edu.degree}. ${edu.institution}. ${edu.period}. ${edu.detail}`,
      keywords: `education degree university ${edu.institution} ${edu.degree}`,
    });
  }

  // Section-title quick-jump entries across pages
  const SECTION_TITLES: SiteSearchItem[] = [
    {
      id: 'section-about',
      category: 'Page',
      title: 'About Me',
      subtitle: 'Home · Academic Profile & Bio',
      url: '/#home-about',
      text: `${SITE.name}. ${SITE.introParagraph}`,
      keywords: 'about me bio profile photo introduction',
    },
    {
      id: 'section-glance',
      category: 'Page',
      title: 'At a Glance (Publications, Knowledge Graph, Patents & Education)',
      subtitle: 'Home · Research & Credentials Overview',
      url: '/#home-glance',
      text: 'Selected Publications, Research Knowledge Graph, Patents, Education, and Work Experience at a glance.',
      keywords: 'at a glance overview publications knowledge graph patents education work experience',
    },
    {
      id: 'section-education',
      category: 'Page',
      title: 'Education',
      subtitle: 'Home · Academic Degrees',
      url: '/#patents-education',
      text: EDUCATION.map((e) => `${e.degree} ${e.institution} ${e.period}`).join(' '),
      keywords: 'education phd ms btech university alabama mississippi state',
    },
    {
      id: 'section-patents',
      category: 'Patent',
      title: 'Patents',
      subtitle: 'Home & Publications · Granted & Filed Patents',
      url: '/#patents-education',
      text: 'Patents: Selfie mask smart ATM vending machine, Smart Nutrient Tracking Casserole, Aspect category sentiment analysis, Smart cuisine selection.',
      keywords: 'patents granted intellectual property',
    },
    {
      id: 'section-selected-pubs',
      category: 'Page',
      title: 'Selected Publications',
      subtitle: 'Home · Citations, h-index & Spotlight Papers',
      url: '/#home-pubs',
      text: 'Selected Publications, Citations, h-index, and recent papers.',
      keywords: 'selected publications citations h-index papers',
    },
    {
      id: 'section-updates',
      category: 'Update',
      title: 'Updates & News',
      subtitle: 'Updates · Recent Talks, Workshops & Posts',
      url: '/news/',
      text: 'Chronological updates of recent talks, workshop presentations, papers, and LinkedIn posts.',
      keywords: 'updates news talks posts events',
    },
    {
      id: 'section-volunteering',
      category: 'Teaching',
      title: 'Community Teaching & Volunteering (Yogdaan Foundation)',
      subtitle: 'Teaching · High School Physics, Chemistry & Mathematics',
      url: '/teaching/#community-volunteering',
      text: 'Volunteering at Yogdaan Foundation Ramesh Nagar Branch New Delhi teaching high school Physics Chemistry and Mathematics to underprivileged children.',
      keywords: 'volunteering ngo yogdaan foundation teaching high school physics chemistry mathematics',
    },
  ];
  items.push(...SECTION_TITLES);

  // 2. Research Threads, Talk & Overview
  for (const thread of RESEARCH_THREADS) {
    items.push({
      id: `research-${thread.id}`,
      category: 'Research',
      title: thread.title,
      subtitle: `Research Area ${thread.index}`,
      url: '/research/',
      text: `${thread.title}. ${thread.summary}`,
      keywords: `research ${thread.key} ${thread.title}`,
    });
  }

  items.push({
    id: 'research-talk',
    category: 'Research',
    title: FEATURED_TALK.title,
    subtitle: `${FEATURED_TALK.venue} (${FEATURED_TALK.date})`,
    url: '/research/',
    text: `${FEATURED_TALK.title}. ${FEATURED_TALK.venue}. ${FEATURED_TALK.description}`,
    keywords: 'seminar talk youtube aiisc kaushik roy meta-cognition',
  });

  // 3. All Visible Publications (each routes to its dedicated /publications/<slug>/ page)
  for (const paper of profile.scholar) {
    items.push({
      id: `paper-${paper.id}`,
      category: 'Paper',
      title: paper.title,
      subtitle: `${paper.venue || (paper.arxiv_id ? `arXiv:${paper.arxiv_id}` : 'Publication')} · ${paper.year}`,
      url: `/publications/${paper.slug}/`,
      text: [
        paper.title,
        paper.summary,
        paper.abstract,
        paper.contribution,
        paper.limitation,
        paper.authorList.join(', '),
      ]
        .filter(Boolean)
        .join(' '),
      keywords: `${paper.pillar} ${paper.topicList.join(' ')} ${paper.venue} ${paper.year} ${paper.arxiv_id || ''} ${paper.doi || ''}`,
    });
  }

  // 4. Patents
  const patents = profile.patents && profile.patents.length > 0 ? profile.patents : PATENTS;
  for (let i = 0; i < patents.length; i++) {
    const pat = patents[i];
    items.push({
      id: `patent-${i}`,
      category: 'Patent',
      title: pat.title,
      subtitle: `Patent ${pat.number} · ${pat.status}`,
      url: '/publications/?tab=patents',
      text: `${pat.title}. Patent ${pat.number}. Status ${pat.status}.`,
      keywords: `patent ${pat.number} ${pat.status} ${pat.title}`,
    });
  }

  // 5. Teaching (videos, courses, workshops, assessments)
  items.push({
    id: 'page-teaching',
    category: 'Teaching',
    title: 'Teaching Philosophy & Classroom Approach',
    subtitle: 'Trace Before Abstracting · Hands-On Debugging & Notebooks',
    url: '/teaching/',
    text: 'My teaching focuses on turning complex computer science and AI systems into transparent, hands-on workflows that students can inspect and test themselves. Trace Before Abstracting. Hands-On Debugging & Notebooks. Research Applied to Instruction. ACE-TA, BarkPlug, and virtual teaching assistants for petroleum engineering.',
    keywords: 'teaching pedagogy ta professor classroom workshops advising admissions',
  });

  for (const t of profile.teaching || []) {
    items.push({
      id: `teaching-${t.id}`,
      category: 'Teaching',
      title: t.title,
      subtitle: `${t.role_or_instrument}${t.venue ? ` · ${t.venue}` : ''}`,
      url: '/teaching/',
      text: [t.title, t.role_or_instrument, t.venue, t.location, t.date, t.topics_taught, t.how_taught, t.score_or_profile]
        .filter(Boolean)
        .join(' '),
      keywords: `teaching ${t.entry_type} ${t.venue} ${t.role_or_instrument}`,
    });
  }

  // 6. News & Updates
  for (const item of profile.news) {
    items.push({
      id: `news-${item.id}`,
      category: 'Update',
      title: item.title,
      subtitle: `${item.date}${item.location ? ` · ${item.location}` : ''}`,
      url: '/news/',
      text: [item.title, item.summary, item.body, item.location].filter(Boolean).join(' '),
      keywords: `updates news ${item.category} ${item.date} ${item.location || ''}`,
    });
  }

  // 7. Curated Ontology KG Concepts & Methods (linking to primary paper or /research/)
  for (const node of profile.ontology.nodes) {
    const primaryPaper = node.relatedPapers[0];
    items.push({
      id: `kg-${node.id}`,
      category: 'Research',
      title: node.label,
      subtitle: `${node.node_type}${node.pillar ? ` · ${node.pillar}` : ''}`,
      url: primaryPaper ? `/publications/${primaryPaper.slug}/` : '/research/',
      text: [node.label, node.description, node.fix_or_direction].filter(Boolean).join(' '),
      keywords: `knowledge graph ${node.node_type} ${node.pillar} ${node.label}`,
    });
  }

  return new Response(JSON.stringify(items), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
};
