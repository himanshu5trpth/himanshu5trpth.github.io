export const SITE = {
  name: 'Himanshu Tripathi',
  searchDisplayName: 'HIMANSHU TRIPATHI',
  domain: 'https://himanshu5trpth.github.io',
  repoUrl: 'https://github.com/himanshu5trpth/himanshu5trpth.github.io',
  role: 'Ph.D. Student in Computer Science',
  institution: 'The University of Alabama',
  department: 'Department of Computer Science',
  labName: 'PATENT Lab & BRAINS Lab',
  location: 'Tuscaloosa, Alabama',
  email: 'himanshu5triathi@gmail.com',
  portraitWebp: '/assets/public/portrait.webp',
  portraitJpg: '/assets/public/portrait.jpg',
  portraitCaption: 'Presenting A HIPAA-Compliant Architecture for Agentic Clinical AI Systems in San Jose, California (2026).',
  lastReviewed: 'November 2026',
  scholarMetrics: {
    citations: 176,
    hIndex: 5,
  },
  introParagraph:
    'I am a Ph.D. student in Computer Science at The University of Alabama, primarily affiliated with the PATENT Lab. My research examines why language models and multi-agent systems fail in high-stakes clinical workflows, focusing on inference-time representation control, neuro-symbolic reasoning, and policy-governed agent architectures that keep system behavior inspectable.',
  profiles: [
    {
      label: 'Google Scholar',
      href: 'https://scholar.google.com/citations?user=1m6a2tAAAAAJ&hl=en',
    },
    {
      label: 'GitHub',
      href: 'https://github.com/himanshu5trpth',
    },
    {
      label: 'Hugging Face',
      href: 'https://huggingface.co/himanshu5trpth',
    },
    {
      label: 'LinkedIn',
      href: 'https://www.linkedin.com/in/himanshu-tripathi-154a80274',
    },
    {
      label: 'ORCID',
      href: 'https://orcid.org/0009-0009-0380-0736',
    },
    {
      label: 'DBLP',
      href: 'https://dblp.org/pid/214/2915.html',
    },
    {
      label: 'OpenReview',
      href: 'https://openreview.net/profile?id=~Himanshu_Tripathi2',
    },
    {
      label: 'alphaXiv',
      href: 'https://www.alphaxiv.org/@himanshu-tripathi',
    },
    {
      label: 'AI Lounge',
      href: 'https://ai.lounge.ai/@himanshu5trpth',
    },
  ],
} as const;

export interface ResearchThread {
  id: string;
  key: 'Clinical AI' | 'LLM behavior' | 'Governed agents';
  index: string;
  title: string;
  summary: string;
  anchorSlugs: string[];
}

export const RESEARCH_THREADS: ResearchThread[] = [
  {
    id: 'clinical-ai',
    key: 'Clinical AI',
    index: '01',
    title: 'Clinical AI & Neuro-Symbolic Workflows',
    summary:
      'In clinical informatics, neural fluency alone is insufficient when clinicians must audit guideline adherence. Restricting a local model (MedGemma-4B) to terminology normalization ahead of an 8-rule Sugeno fuzzy inference engine generated graded Surviving Sepsis Campaign scores across 2,438 MIMIC-IV v3.1 episodes (NeSy 2026, IEEE ICHI 2026). Earlier work (ClinicSum, IEEE BigData 2024) paired retrieval-based SOAP filtering with fine-tuned language models across 1,473 SME-validated dialogue pairs. Open questions center on hospital-to-hospital transfer under charting delays and undocumented pre-ICU care.',
    anchorSlugs: [
      'how-compliant-is-sepsis-treatment',
      'protocol-to-practice-sepsis-compliance',
      'clinicsum-clinical-summaries',
    ],
  },
  {
    id: 'llm-behavior',
    key: 'LLM behavior',
    index: '02',
    title: 'LLM Behavior & Inference-Time Steering',
    summary:
      'Clinical question-answering systems routinely hallucinate unsupported details or cave under user pressure (sycophancy), while naive weight fine-tuning can erode parametric knowledge in small models. Behavior-specific runtime gates over contrastive Inference-Time Intervention directions on causally verified attention heads helped frozen MedGemma-4B hold ground longer on 551 of 570 caving pressure trajectories across 15,900 EHR-grounded runs (arXiv:2608.23666). Companion diagnostic work (FiT, arXiv:2607.18725) forecasts parametric collapse before adapting 7B models, while role-restriction studies quantify cross-role disclosure tradeoffs.',
    anchorSlugs: [
      'gated-activation-steering-medical-qa',
      'find-before-you-fine-tune',
      'one-mind-many-roles-leakage',
    ],
  },
  {
    id: 'governed-agents',
    key: 'Governed agents',
    index: '03',
    title: 'Governed Agentic Systems & Security',
    summary:
      'Tool-using agents in healthcare and education must operate within explicit role, privacy, and lifecycle security constraints. Layering role-and-time Attribute-Based Access Control (ABAC), hybrid regex and neural PHI sanitization, and audit trails enforced access policies across 107,800 MIMIC-IV test configurations and cut Debug-Mode prompt-injection success from 21.0% to 1.1% (ACM CAIS 2026). Related work maps MITRE ATLAS threats across MLOps lifecycles (ACM T-AISP 2026) and builds grounded educational agents (ACE-TA, FLAIRS-39; BarkPlug, IEEE FIE 2024).',
    anchorSlugs: [
      'hipaa-compliant-agentic-clinical-ai',
      'ace-ta-agentic-teaching-assistant',
      'towards-secure-mlops',
    ],
  },
];

export const FEATURED_TALK = {
  title: 'Task-Dependent Meta-Cognition for General Classes of Problems',
  venue: 'AI Institute at the University of South Carolina (AIISC Seminar)',
  date: 'October 9, 2026',
  youtubeId: 'MC7jiLmDzu0',
  startSeconds: 813,
  startLabel: '13:33',
  watchUrl: 'https://youtu.be/MC7jiLmDzu0?t=13m33s',
  thumbnailUrl: 'https://i.ytimg.com/vi/MC7jiLmDzu0/hqdefault.jpg',
  description:
    'Invited AIISC seminar given by Dr. Kaushik Roy, who invited me to join and present a segment (starting at 13:33) on task-dependent meta-cognition, neuro-symbolic reasoning, and reliable problem-solving architectures.',
};

export const PATENTS = [
  {
    title: 'Selfie mask smart ATM vending machine',
    number: '202111013793',
    status: 'Granted',
  },
  {
    title: 'Smart Nutrient Tracking Casserole',
    number: '202111041327',
    status: 'Granted',
  },
  {
    title: 'Aspect category sentiment analysis based on Machine Learning',
    number: '202111006899',
    status: 'Published',
  },
  {
    title: 'Smart cuisine selection via sentiment analysis using machine learning techniques',
    number: '202111006900',
    status: 'Published',
  },
];

export const EDUCATION = [
  {
    degree: 'Ph.D. in Computer Science',
    institution: 'The University of Alabama',
    period: '2025 – Present',
    detail: 'Graduate Research Assistant, PATENT Lab.',
  },
  {
    degree: 'M.S. in Computer Science',
    institution: 'Mississippi State University',
    period: '2023 – 2025',
    detail: 'PATENT Lab (GPA 4.0/4.0). Thesis on estimating EV charging ecosystem reliability via the Principle of Maximum Entropy.',
  },
  {
    degree: 'B.Tech. in Computer Science and Engineering',
    institution: 'Raj Kumar Goel Institute of Technology (Dr. A.P.J. Abdul Kalam Technical University)',
    period: '2018 – 2022',
    detail: 'Undergraduate research in computer vision, deep reinforcement learning, and Siamese neural networks.',
  },
];

export interface WorkExperienceEntry {
  role: string;
  organization: string;
  location: string;
  period: string;
  summary: string;
  highlights: string[];
}

export const WORK_EXPERIENCE: WorkExperienceEntry[] = [
  {
    role: 'Graduate Research Assistant',
    organization: 'The University of Alabama',
    location: 'Tuscaloosa, AL, USA',
    period: 'Aug 2025 – Present',
    summary: 'Neuro-symbolic clinical reasoning, HIPAA-compliant agentic AI, and grounded educational systems.',
    highlights: [
      'Designed and implemented a neuro-symbolic pipeline for clinical sepsis bundle compliance evaluation using MedGemma, regex-based classification, and a Sugeno fuzzy inference system on MIMIC-IV patient data.',
      'Developed a HIPAA-compliant Agentic AI framework integrating Attribute-Based Access Control (ABAC), hybrid PHI sanitization (regex + ClinicalBERT), and audit trail logging for secure healthcare AI deployment.',
      'Built ACE-TA, an AI-powered intelligent tutoring system incorporating Retrieval-Augmented Generation (RAG), adaptive assessment, and code coaching modules for personalized CS education.',
      'Engineered a multi-stage RAG pipeline using FAISS, BM25, and CrossEncoder reranking for high-precision retrieval in healthcare and educational AI applications.',
    ],
  },
  {
    role: 'Graduate Research Assistant & Graduate Teaching Assistant',
    organization: 'Mississippi State University (PATENT Lab)',
    location: 'Starkville, MS, USA',
    period: 'Sept 2023 – Aug 2025',
    summary: 'LLM efficiency, SecMLOps, maximum-entropy reliability modeling, and CS instruction.',
    highlights: [
      'Graduate Research Assistant (Aug 2024 – Aug 2025): Enhanced patient journey knowledge graphs with LLMs; systematized MITRE ATLAS mapping and guardrails for SecMLOps; and developed maximum-entropy reliability estimation for EV charging networks.',
      'Graduate Research & Teaching Assistant (Jan 2024 – Aug 2024): Optimized local-domain LLM workflows and supported undergraduate/graduate students as GTA for Data Communication and Networking.',
      'Student Worker (Sept 2023 – Dec 2023): Built LLM data-extraction workflows and contributed to BarkPlug (LangChain, ChromaDB, Streamlit) for university student support.',
    ],
  },
  {
    role: 'Software Engineer',
    organization: 'Wipro',
    location: 'Noida, India',
    period: 'May 2022 – July 2023',
    summary: 'Large-scale ML optimization, production data science, and generative AI engineering.',
    highlights: [
      'Designed and optimized AI, machine learning, and data science models to improve system performance and operational efficiency.',
      'Solved a large-scale prediction problem over 50+ million records, achieving 91% accuracy while optimizing the pipeline to reduce RAM consumption from 2000 GB to 248 GB.',
      'Built hands-on production workflows with generative AI technologies.',
    ],
  },
];

export const INTERNSHIPS: WorkExperienceEntry[] = [
  {
    role: 'AI Research Fellow',
    organization: 'Centre for Development of Advanced Computing (C-DAC), Ministry of Electronics and Information Technology',
    location: 'Noida, India',
    period: 'Jul 2021 – Oct 2021',
    summary: 'Semantic sentence matching with Siamese deep neural networks.',
    highlights: [
      'Researched and implemented the N.L.T.P. model to overcome existing semantic sentence-matching drawbacks when sentences share no common words.',
    ],
  },
  {
    role: 'AI Research Fellow',
    organization: 'Institute for Systems Studies and Analyses (I.S.S.A.), Defence R&D Organization (DRDO), Ministry of Defence',
    location: 'Delhi, India',
    period: 'Aug 2020 – Oct 2020',
    summary: 'Deep reinforcement learning & wargaming simulation.',
    highlights: [
      'Implemented a mathematical wargaming model simulating pilot behavior in air-to-air and air-to-ground combat environments.',
    ],
  },
];

export interface TeachingVideo {
  id: string;
  title: string;
  venue: string;
  date: string;
  youtubeId: string;
  startSeconds: number;
  startLabel: string;
  durationLabel: string;
  watchUrl: string;
  thumbnailUrl: string;
  overview: string;
  walkthroughPoints: { label: string; timestamp: string; detail: string }[];
  pedagogicalTakeaway: string;
}

export interface TeachingAssessment {
  instrument: string;
  scoreLabel: string;
  profile: string;
  summary: string;
}

export const TEACHING_VIDEOS: TeachingVideo[] = [
  {
    id: 'aiisc-neurosymbolic-walkthrough-2026',
    title: 'Task-Dependent Meta-Cognition and Applied Neuro-Symbolic AI Walkthrough',
    venue: 'AI Institute at the University of South Carolina (AIISC Seminar)',
    date: 'October 9, 2026',
    youtubeId: 'MC7jiLmDzu0',
    startSeconds: 838,
    startLabel: '13:58',
    durationLabel: '44-minute technical presentation (13:58 to 57:22)',
    watchUrl: 'https://youtu.be/MC7jiLmDzu0?t=13m58s',
    thumbnailUrl: 'https://i.ytimg.com/vi/MC7jiLmDzu0/hqdefault.jpg',
    overview:
      'In the second half of this seminar led by Dr. Kaushik Roy, I delivered a 44-minute technical walkthrough showing how pattern recognition in neural networks connects to structured, explainable reasoning in symbolic systems (14:36). Rather than presenting abstract theory alone, the session steps through concrete clinical and reliability architectures so listeners can trace every design boundary.',
    walkthroughPoints: [
      {
        label: 'Healthcare Compliance for Sepsis Treatment',
        timestamp: '15:26, 32:27',
        detail:
          'Walked through two studies evaluating sepsis treatment protocols with a neuro-symbolic pipeline that combines language-model clinical text normalization with fuzzy logic to produce graded guideline compliance scores.',
      },
      {
        label: 'Transformer Brain',
        timestamp: '15:47, 46:11',
        detail:
          'Presented ongoing work on making black-box transformer models inspectable and fair by distilling learned internal representations into interpretable clinical concepts.',
      },
      {
        label: 'Check JSON',
        timestamp: '16:02, 51:41',
        detail:
          'Demonstrated how neuro-symbolic validation rules detect and repair malformed tool calls produced by language models to improve reliability in automated workflows.',
      },
    ],
    pedagogicalTakeaway:
      'The unifying lesson across the 44-minute session is a disciplined division of responsibility. Neural components handle irregular real-world inputs, while symbolic rules enforce deterministic validation and keep system behavior inspectable for learners and practitioners.',
  },
];

// Ready for future teaching-style assessment instruments and scores (renders automatically once populated)
export const TEACHING_ASSESSMENTS: TeachingAssessment[] = [];

export const TEACHING_RESEARCH_IMPACT_SLUGS = [
  'ace-ta-agentic-teaching-assistant',
  'virtual-teaching-assistants-petroleum-engineering',
  'barkplug-2-and-beyond',
  'questions-to-insightful-answers-barkplug',
];

export const WORKSHOPS_AND_TEACHING = [
  {
    title: 'Agentic Retrieval-Augmented Generation (RAG) for Chronic Disease Self-Care Management',
    role: 'Co-Organizer & Live Demo Lead',
    venue: '16th ACM Conference on Bioinformatics, Computational Biology, and Health Informatics (ACM-BCB 2025)',
    location: 'Philadelphia, PA',
    date: 'October 2025',
    detail:
      'Co-organized and delivered a half-day technical demonstration workshop featuring an Agentic RAG heart-failure self-care assistant with hands-on GitHub and Colab materials covering privacy and clinical safety.',
    link: 'https://github.com/Shumit07/ACM-BCB-Workshop/',
    linkLabel: 'Workshop materials on GitHub',
  },
  {
    title: 'Data Communication and Networking',
    role: 'Graduate Teaching Assistant',
    venue: 'Department of Computer Science and Engineering, Mississippi State University',
    location: 'Starkville, MS',
    date: 'January – August 2024',
    detail:
      'Led instructional office hours, lab guidance, and technical assessment for undergraduate and graduate networking coursework.',
  },
];
