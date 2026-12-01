export type TeachingChartColor = 'blue' | 'green' | 'terracotta' | 'teal' | 'neutral' | 'lavender';

export interface AutobiographyQA {
  id: string;
  question: string;
  answer: string;
}

export interface ToolkitPerson {
  name: string;
  affiliation?: string;
  note: string;
}

export interface ToolkitLinkItem {
  label: string;
  href?: string;
  detail?: string;
}

export interface PhilosophyStatement {
  index: string;
  starter: string;
  body: string;
}

export interface CourseOutcomeRow {
  objective: string;
  outcome: string;
  evidence: string;
}

export interface CourseWeekRow {
  week: number;
  moduleKey: 'F' | 'S' | 'D' | 'U' | 'R' | 'E';
  module: string;
  color: TeachingChartColor;
  sessionA: string;
  sessionB: string;
  practice: string;
  outcomes: string;
}

export interface AssessmentRow {
  component: string;
  weight: number;
  purpose: string;
  outcomes: string;
  color: TeachingChartColor;
}

export interface SignatureAssignment {
  title: string;
  body: string;
  deliverables: string;
  outcomes: string;
  researchConnection: string;
}

export interface ClassTimelineBlock {
  id: string;
  minutes: string;
  duration: number;
  activity: string;
  studentWork: string;
  color: TeachingChartColor;
  category: string;
}

export interface SampleLessonRow {
  time: string;
  activity: string;
  whatHappens: string;
  evidence: string;
}

export interface InclusivePractice {
  title: string;
  body: string;
  linkLabel?: string;
  linkHref?: string;
}

export const TEACHING_HERO = {
  paragraphs: [
    'My interest in teaching stems from my experiences as a learner and from watching my mother teach children who had limited access to education. I began teaching science and mathematics during my undergraduate studies, and I continue to develop my approach through university teaching, technical workshops, and research.',
    'I prefer introducing a problem before presenting the method used to address it. I want students to question the approach, consider alternatives, and understand how they arrived at a solution. I consider it a success when a student can explain a better solution than the one I presented.',
  ],
  pillars: [
    {
      label: 'Trace before abstracting',
      detail: 'Start with a concrete example and examine how the method behaves before introducing the formal representation.',
    },
    {
      label: 'Learn by doing',
      detail: 'Work through runnable code, model traces, experiments, and guided exercises. Connect new material to earlier projects.',
    },
    {
      label: 'Develop independent judgment',
      detail: 'Formulate problems, compare solutions, and justify decisions with evidence.',
    },
  ],
};

export const AUTOBIOGRAPHY_QAS: AutobiographyQA[] = [
  {
    id: 'q1',
    question: 'How did I learn to teach?',
    answer:
      'I learned to teach by paying attention to the people who taught me. I remember which explanations helped me understand a subject, which left me with questions, and what I had to do on my own to understand the material. My teaching style draws on those experiences, with changes based on how students respond to the same methods.',
  },
  {
    id: 'q2',
    question: 'How has this helped me develop pedagogical content knowledge (PCK)?',
    answer:
      'I think of pedagogical content knowledge (PCK) as understanding both a subject and the ways in which a learner comes to understand it. When introducing an algorithm, for example, I want to know where students are likely to struggle, what they already understand, and which examples can help them move from intuition to the mathematical formulation. I continue to refine those explanations as I teach, paying attention to common misconceptions and the prior knowledge students need before I introduce a new concept.',
  },
  {
    id: 'q3',
    question: 'How will I continue to develop it?',
    answer:
      'I have spent years learning concepts that I found difficult at first. I draw on that experience, but I also recognize that a method that worked for me may not work for someone with a different educational background. I intend to adapt examples, the level of guidance, and the pace of instruction based on the questions and work of the students I teach. Feedback, peer observations, and educational scholarship help me evaluate those changes. I would keep a short record of the explanations I revise and how students respond to them.',
  },
];

export const TOOLKIT_PEOPLE: ToolkitPerson[] = [
  {
    name: 'My brother',
    note: 'My brother was my first teacher. Learning from him gave me some of my earliest experiences of education outside a formal classroom. When I develop an explanation, I often think back to the approaches that helped me understand an unfamiliar concept as a learner.',
  },
  {
    name: 'My mother',
    note: 'Growing up, I watched my mother teach children from underprivileged backgrounds who had limited access to educational opportunities. Her work shaped how I think about the responsibilities of an educator and the importance of considering the circumstances in which students learn.',
  },
  {
    name: 'Dr. Shahram Rahimi',
    affiliation: 'The University of Alabama',
    note: 'My advisor. During my master’s studies, the Machine Learning and Soft Computing course helped me appreciate the connection between mathematical concepts, research, and the way a subject is taught. I continue to learn from his experience in research and education.',
  },
];

export const TOOLKIT_JOURNALS: ToolkitLinkItem[] = [
  { label: 'College Teaching', href: 'https://www.tandfonline.com/journals/vcol20' },
  { label: 'Journal on Excellence in College Teaching', href: 'https://celt.miamioh.edu/index.php/JECT' },
  { label: 'Journal of the Scholarship of Teaching and Learning', href: 'https://scholarworks.iu.edu/journals/index.php/josotl' },
];

export const TOOLKIT_CONFERENCES: ToolkitLinkItem[] = [
  { label: 'Lilly Conference on College and University Teaching', href: 'https://www.lillyconferences.com/' },
  { label: 'IEEE Frontiers in Education (FIE)', href: 'https://fie-conference.org/' },
  { label: 'ACM SIGCSE Technical Symposium', href: 'https://sigcse.org/' },
];

export const TOOLKIT_BOOKS: ToolkitLinkItem[] = [
  {
    label: 'Elizabeth F. Barkley & Claire H. Major — Engaged Teaching: A Handbook for College Faculty (2nd ed.)',
    href: 'https://kpcrossacademy.org/',
    detail: 'K. Patricia Cross Academy companion resources.',
  },
  {
    label: 'Marilla Svinicki & Wilbert J. McKeachie — McKeachie’s Teaching Tips',
    href: 'https://discover.library.unt.edu/catalog/b4484490',
  },
  {
    label: 'Terry Doyle & Todd Zakrajsek — The New Science of Learning',
    href: 'https://books.google.com/books/about/The_New_Science_of_Learning.html?id=heNaAQAAQBAJ',
  },
];

export const TOOLKIT_RESOURCES: ToolkitLinkItem[] = [
  {
    label: 'K. Patricia Cross Academy',
    href: 'https://kpcrossacademy.org/',
    detail: 'Classroom techniques and engaged teaching resources.',
  },
  {
    label: 'UA Teaching Hub',
    href: 'https://teachinghub.barefield.ua.edu/',
    detail: 'Course development resources.',
  },
  {
    label: 'UA Center for Instructional Technology',
    href: 'https://cit.ua.edu/',
    detail: 'Instructional technology and syllabus tooling.',
  },
  {
    label: 'MIT Teaching + Learning Lab',
    href: 'https://tll.mit.edu/',
    detail: 'Evidence-based STEM teaching guides.',
  },
  {
    label: 'Harvard Bok Center',
    href: 'https://bokcenter.harvard.edu/',
    detail: 'Teaching resources across disciplines.',
  },
  {
    label: 'Princeton McGraw Center',
    href: 'https://mcgraw.princeton.edu/',
    detail: 'Course design and learning strategies.',
  },
  {
    label: 'NIST NICE Workforce Framework',
    href: 'https://www.nist.gov/itl/applied-cybersecurity/nice/nice-framework-resource-center',
    detail: 'Connecting computing and cybersecurity competencies to professional practice.',
  },
  {
    label: 'ChatGPT, Claude, and Google Gemini',
    detail: 'Drafting practice questions and examples; I verify the reasoning, answers, and instructional value before sharing with students.',
  },
];

export const PHILOSOPHY_STATEMENTS: PhilosophyStatement[] = [
  {
    index: '01',
    starter: 'I believe students learn best when…',
    body: 'I believe students learn best when they can question an existing approach, formulate a problem in their own words, and work toward a solution independently. For instance, I would ask students to read a research paper and develop questions about the proposed method, even if they think they understand the solution. I would then ask them to formulate a problem and propose at least five possible approaches before selecting one to implement. Comparing those approaches helps students understand why a solution works and when it might fail. I would provide a worked example and a comparison framework when students encounter this type of task for the first time, then reduce the guidance as they gain experience.',
  },
  {
    index: '02',
    starter: 'As an educator, my role is to…',
    body: 'As an educator, my role is to prepare students to address problems that extend beyond the subject I teach. I want them to connect knowledge from different courses rather than treat each course as an isolated part of their education. For example, I would ask students to formulate a problem that draws on at least five subjects and explain how each contributes to the solution. In machine learning, a project could draw on algorithms, linear algebra, probability, databases, and software engineering. I would assess the relevance of each contribution, rather than reward the number of topics mentioned without a purpose. Students would identify the connections in a concept map or short written plan before beginning the implementation.',
  },
  {
    index: '03',
    starter: 'One way I connect course content to prior knowledge or experience is…',
    body: 'I would ask students to revisit a project from a previous course or a personal GitHub or Hugging Face repository, identify where a concept from my class could improve the implementation, and measure what changes. A student who built a library management system, for instance, could add a language model to interpret requests and symbolic rules to enforce borrowing policies. The student could compare the two implementations on a defined set of requests and explain where the new approach helps. For a machine learning course, a simpler example would be adding a book recommendation model and comparing it with a popularity baseline. Students without a previous project can work with a starter repository. I would ask each student to explain how the concept transfers to the new setting, including where the assumptions of the original method no longer hold.',
  },
  {
    index: '04',
    starter: 'I know meaningful learning has happened when…',
    body: 'I consider it an indication of meaningful learning when a student questions my reasoning and can defend a better solution to a problem I presented. For instance, a student may identify an algorithm with lower time complexity or propose a more appropriate evaluation method. I would ask the student to explain the improvement and demonstrate it with evidence. A student should also be able to apply the material to an unfamiliar problem, even when the answer differs from the one I had in mind. I would look for evidence of this in individual explanations, assignments, and new problem-solving tasks throughout the course.',
  },
  {
    index: '05',
    starter: 'I will continue to develop my teaching by…',
    body: 'I intend to learn from the responses of the students I teach. If a group struggles with a concept, I want to examine which parts of the explanation caused confusion and try a different approach in the next session. I would collect short responses during class, review common errors in assignments, and ask for anonymous feedback early in the semester and at midterm. After making a change, I would revisit the concept through a short exercise to see whether students understand it better.',
  },
];

export const COURSE_OUTCOMES: CourseOutcomeRow[] = [
  {
    objective: 'O1. Explain learning principles and derive representative algorithms.',
    outcome: 'LO1. Derive an objective function or update rule, state its assumptions, and explain the role of model parameters.',
    evidence: 'Written problems and midterm; proficiency >= 3/4 on reasoning and derivation rubric.',
  },
  {
    objective: 'O1. Explain learning principles and derive representative algorithms.',
    outcome: 'LO2. Implement supervised, unsupervised, and reinforcement learning methods and test the implementation against a baseline.',
    evidence: 'Labs 1–4; proficiency >= 3/4 on correctness and reproducibility.',
  },
  {
    objective: 'O2. Evaluate models and connect methods to practical problems.',
    outcome: 'LO3. Compare at least two methods using appropriate data splits, metrics, and error analysis.',
    evidence: 'Lab reports and project; proficiency >= 3/4 on evaluation rubric.',
  },
  {
    objective: 'O2. Evaluate models and connect methods to practical problems.',
    outcome: 'LO4. Formulate an interdisciplinary problem, justify a method, and document limitations.',
    evidence: 'Capstone and peer review; proficiency >= 3/4 on problem formulation and justification.',
  },
];

export const COURSE_WEEKS: CourseWeekRow[] = [
  { week: 1, moduleKey: 'F', module: 'Foundations', color: 'green', sessionA: 'Problems, data, hypotheses, features', sessionB: 'Probability and linear algebra refresher', practice: 'Lab 0: reproducible environment, diagnostic quiz', outcomes: 'LO1, LO2' },
  { week: 2, moduleKey: 'F', module: 'Learning theory', color: 'green', sessionA: 'Loss, empirical risk, generalization', sessionB: 'Bias–variance, overfitting, validation', practice: 'Fit polynomial models and compare train/test error', outcomes: 'LO1, LO3' },
  { week: 3, moduleKey: 'S', module: 'Supervised learning', color: 'blue', sessionA: 'Linear regression and least squares', sessionB: 'Gradient descent and regularization', practice: 'Lab 1: implement regression, compare with library', outcomes: 'LO1, LO2' },
  { week: 4, moduleKey: 'S', module: 'Supervised learning', color: 'blue', sessionA: 'Logistic regression, classification', sessionB: 'Thresholds, confusion matrix, precision/recall', practice: 'Lab 1 continuation: compare thresholds', outcomes: 'LO2, LO3' },
  { week: 5, moduleKey: 'S', module: 'Supervised learning', color: 'blue', sessionA: 'k-nearest neighbors, decision trees', sessionB: 'Ensembles, model selection, cross-validation', practice: 'Compare models on a shared split', outcomes: 'LO2, LO3' },
  { week: 6, moduleKey: 'D', module: 'Neural networks', color: 'teal', sessionA: 'Perceptrons, multilayer networks', sessionB: 'Backpropagation and activation functions', practice: 'Lab 2: train a small neural network', outcomes: 'LO1, LO2' },
  { week: 7, moduleKey: 'D', module: 'Deep learning', color: 'teal', sessionA: 'Optimization, initialization, regularization', sessionB: 'CNNs and image classification', practice: 'Lab 2 continuation; inspect failure cases', outcomes: 'LO2, LO3' },
  { week: 8, moduleKey: 'E', module: 'Consolidation', color: 'neutral', sessionA: 'Review derivations, learning curves', sessionB: 'Individual midterm', practice: 'Midterm; return feedback', outcomes: 'LO1, LO3' },
  { week: 9, moduleKey: 'D', module: 'Deep learning', color: 'teal', sessionA: 'Sequence models, attention', sessionB: 'Embeddings and introductory transformer concepts', practice: 'Compare representations on a small text task', outcomes: 'LO2, LO3' },
  { week: 10, moduleKey: 'U', module: 'Unsupervised learning', color: 'terracotta', sessionA: 'Clustering, k-means, distance', sessionB: 'Cluster evaluation and failure cases', practice: 'Lab 3: clustering and sensitivity analysis', outcomes: 'LO1, LO2, LO3' },
  { week: 11, moduleKey: 'U', module: 'Unsupervised learning', color: 'terracotta', sessionA: 'PCA, dimensionality reduction', sessionB: 'Representation choices and anomaly detection', practice: 'Lab 3 continuation; compare feature spaces', outcomes: 'LO1, LO3' },
  { week: 12, moduleKey: 'R', module: 'Reinforcement learning', color: 'lavender', sessionA: 'MDPs, states, actions, rewards', sessionB: 'Bellman equations and dynamic programming', practice: 'Small gridworld, manual value update', outcomes: 'LO1, LO2' },
  { week: 13, moduleKey: 'R', module: 'Reinforcement learning', color: 'lavender', sessionA: 'Monte Carlo, temporal difference', sessionB: 'Q-learning and exploration', practice: 'Lab 4: compare learning curves and policies', outcomes: 'LO2, LO3' },
  { week: 14, moduleKey: 'E', module: 'Applied evaluation', color: 'neutral', sessionA: 'Leakage, uncertainty and distribution shift', sessionB: 'Interdisciplinary project design and limitations', practice: 'Capstone draft and peer feedback', outcomes: 'LO3, LO4' },
  { week: 15, moduleKey: 'E', module: 'Synthesis', color: 'neutral', sessionA: 'Project presentations', sessionB: 'Compare findings and reflect on methods', practice: 'Final capstone submission and individual defense', outcomes: 'LO1–LO4' },
];

export const ASSESSMENT_PLAN: AssessmentRow[] = [
  {
    component: 'Comparative hands-on labs',
    weight: 30,
    purpose: 'Implement core algorithms from scratch, compare multiple candidate methods, and justify choices with held-out evidence',
    outcomes: 'LO1–LO3',
    color: 'blue',
  },
  {
    component: 'Interdisciplinary capstone & defense',
    weight: 30,
    purpose: 'Formulate a multi-subject problem, run reproducible experiments, report limitations, and complete an individual defense',
    outcomes: 'LO2–LO4',
    color: 'green',
  },
  {
    component: 'Project revision & failure analysis',
    weight: 15,
    purpose: 'Revisit an earlier project or baseline, diagnose where prior assumptions fail, and document measurable improvements',
    outcomes: 'LO1–LO4',
    color: 'terracotta',
  },
  {
    component: 'In-class tracing & reflections',
    weight: 15,
    purpose: 'Opening predictions, guided note exercises, and closing minute papers used to diagnose misconceptions early',
    outcomes: 'LO1–LO4',
    color: 'teal',
  },
  {
    component: 'Peer critique & alternative review',
    weight: 10,
    purpose: 'Evaluate classmates’ approaches against a rubric and explain when an alternative method is stronger',
    outcomes: 'LO3, LO4',
    color: 'lavender',
  },
];

export const SIGNATURE_ASSIGNMENTS: SignatureAssignment[] = [
  {
    title: 'One problem, five solutions',
    body: 'Students formulate a machine learning problem and identify at least five plausible approaches (for example, logistic regression, k-nearest neighbors, a decision tree, an ensemble, and a neural network). Students state assumptions and tradeoffs, implement two or more approaches, and justify the final choice using held-out evidence. Before the independent assignment, I model a two-way comparison and have students practice explaining tradeoffs with a partner.',
    deliverables: 'Problem statement, comparison matrix, runnable notebook, short evaluation memo',
    outcomes: 'LO1–LO3',
    researchConnection: 'Prior work on model comparison and evaluation, including Siamese neural networks and language-model behavior.',
  },
  {
    title: 'Revisiting an old project',
    body: 'Students select a previous course or personal project and identify where machine learning could improve it (for example, adding a recommendation model to a library management app and comparing it against a popularity baseline). Students document the original implementation, define an evaluation criterion, implement the change, and reflect on which prior assumptions still hold. A starter repository is provided for students without a prior project.',
    deliverables: 'Baseline and revised code, fixed evaluation set, comparison, limitations',
    outcomes: 'LO2–LO4',
    researchConnection: 'Applying computational methods to practical systems, from early image restoration projects to clinical and educational AI.',
  },
  {
    title: 'Connecting five subjects',
    body: 'Students formulate a real-world problem that draws on knowledge from at least five subjects—for example, a synthetic clinical risk-prediction project integrating probability, linear algebra, algorithms, database design, and software engineering (for learning, not patient care). Students can choose another application domain. Team submissions require individual contribution statements and an individual defense.',
    deliverables: 'Interdisciplinary concept map, proposal, implementation, report and individual defense',
    outcomes: 'LO2–LO4',
    researchConnection: 'Clinical AI work integrating model behavior, symbolic reasoning, and policy constraints.',
  },
];

export const CLASS_50_BLOCKS: ClassTimelineBlock[] = [
  { id: '50-1', minutes: '0–5', duration: 5, activity: 'Opening review', studentWork: 'Recall the previous topic or predict an answer; identify any gap in prior knowledge.', color: 'green', category: 'Opening & closing' },
  { id: '50-2', minutes: '5–20', duration: 15, activity: 'Short lecture with guided notes', studentWork: 'Follow the example and fill missing steps in the notes.', color: 'blue', category: 'Short lecture' },
  { id: '50-3', minutes: '20–30', duration: 10, activity: 'Individual & paired problem-solving', studentWork: 'Attempt a related problem individually, compare reasoning with a partner, then share selected approaches.', color: 'teal', category: 'Discussion & practice' },
  { id: '50-4', minutes: '30–45', duration: 15, activity: 'Short lecture with guided notes', studentWork: 'Compare approaches and extend the concept.', color: 'blue', category: 'Short lecture' },
  { id: '50-5', minutes: '45–50', duration: 5, activity: 'Closing written reflection', studentWork: 'Explain a result or submit an unresolved question for the instructor to review.', color: 'green', category: 'Opening & closing' },
];

export const CLASS_75_BLOCKS: ClassTimelineBlock[] = [
  { id: '75-1', minutes: '0–5', duration: 5, activity: 'Quiz or review', studentWork: 'Retrieve concepts from the previous class.', color: 'green', category: 'Opening & closing' },
  { id: '75-2', minutes: '5–20', duration: 15, activity: 'Story & short lecture with guided notes', studentWork: 'Examine a scenario, take guided notes, and learn the necessary concepts.', color: 'blue', category: 'Short lecture' },
  { id: '75-3', minutes: '20–25', duration: 5, activity: 'Problem formulation', studentWork: 'Describe the problem within the scenario in their own words before discussing it.', color: 'terracotta', category: 'Problem & reflection' },
  { id: '75-4', minutes: '25–40', duration: 15, activity: 'Short lecture & structured discussion', studentWork: 'Develop or examine possible methods using guided questions and selected student responses.', color: 'teal', category: 'Discussion & practice' },
  { id: '75-5', minutes: '40–50', duration: 10, activity: 'Break / brief learning activity', studentWork: 'Rest briefly or complete a low-stakes activity; actual instruction time must meet UA requirements.', color: 'neutral', category: 'Break' },
  { id: '75-6', minutes: '50–65', duration: 15, activity: 'Solution discussion & short lecture', studentWork: 'Compare solutions and extend the mathematical explanation.', color: 'blue', category: 'Short lecture' },
  { id: '75-7', minutes: '65–70', duration: 5, activity: 'Comparative reflection', studentWork: 'Identify the strengths and limitations of the approaches.', color: 'terracotta', category: 'Problem & reflection' },
  { id: '75-8', minutes: '70–75', duration: 5, activity: 'Closing written reflection', studentWork: 'Write what they learned and a remaining question; submit the response to guide the next class.', color: 'green', category: 'Opening & closing' },
];

export const SAMPLE_LESSON_ROWS: SampleLessonRow[] = [
  { time: '0–5', activity: 'Opening quiz', whatHappens: 'Predict the direction of an update given the sign of a derivative.', evidence: 'Retrieval answer' },
  { time: '5–20', activity: 'Scenario and short lecture', whatHappens: 'Examine a model whose loss rises. Derive the update for a quadratic.', evidence: 'Guided notes' },
  { time: '20–25', activity: 'Problem formulation', whatHappens: 'Students write the problem, list possible causes and select a test.', evidence: 'Short written formulation' },
  { time: '25–40', activity: 'Hands-on notebook exercise', whatHappens: 'Students predict individually, vary learning rate, compare results with a partner, then share an explanation.', evidence: 'Loss curves, individual prediction, partner discussion' },
  { time: '40–50', activity: 'Flexible learning activity / pause', whatHappens: 'Provide a brief rest and guided worksheet or reflection, as needed to meet instructional time.', evidence: 'Worksheet or question' },
  { time: '50–65', activity: 'Solution discussion', whatHappens: 'Compare stable, oscillating and diverging trajectories; relate the example to ML optimization.', evidence: 'Explanations and corrected predictions' },
  { time: '65–70', activity: 'Comparative reflection', whatHappens: 'Compare smaller step sizes, normalization, and adaptive approaches as possible next steps; distinguish what the example establishes.', evidence: 'Written comparison' },
  { time: '70–75', activity: 'Closing written reflection', whatHappens: 'State a convergent learning-rate interval for the given example and one remaining question. Instructor reviews responses before the next class.', evidence: 'Individual answer' },
];

export const INCLUSIVE_PRACTICES: InclusivePractice[] = [
  {
    title: 'Different starting points.',
    body: 'I would provide optional refresher material and examples that draw on the prior knowledge of students from different educational backgrounds. Students without a previous coding project can use a supplied starter repository.',
  },
  {
    title: 'Accessible instruction.',
    body: 'I would provide written guides, readable notebooks, captions and transcripts for recorded material, and alternatives to activities that depend on a particular device. I would follow accommodation procedures through the ',
    linkLabel: 'UA Office of Disability Services',
    linkHref: 'https://ods.ua.edu/',
  },
  {
    title: 'Transparent assessment.',
    body: 'Students receive criteria before beginning assignments. I would assess the reasoning, evidence, and reproducibility of an approach alongside the correctness of the output.',
  },
  {
    title: 'Participation and respectful disagreement.',
    body: 'Students can ask questions in class or submit them in writing. In group work, roles rotate so each student has an opportunity to practice and explain the material. I would give groups a shared task and retain an individual component so that each student can demonstrate understanding. At the start of a course, I would discuss expectations for respectful disagreement and participation with the class.',
  },
  {
    title: 'Responsible use of AI and data.',
    body: 'I would specify when AI assistance is permitted, require students to document its use when appropriate, and expect them to verify generated code and explanations. Teaching datasets must respect privacy and institutional requirements; clinical examples are educational and not for patient care.',
  },
  {
    title: 'Feedback and improvement.',
    body: 'I would share how recurring questions and anonymous feedback inform changes to instruction, and check whether those changes help students understand the material.',
  },
];
