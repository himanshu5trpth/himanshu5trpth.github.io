import { useState } from 'react';

interface FeedbackStep {
  id: string;
  number: string;
  title: string;
  what: string;
  why: string;
  how: string;
}

const FEEDBACK_STEPS: FeedbackStep[] = [
  {
    id: 'ask',
    number: '1',
    title: 'Ask',
    what: 'Collect brief, targeted feedback from students during the semester rather than waiting for end-of-term evaluations.',
    why: 'Early signals reveal confusing explanations, pacing mismatches, or unclear assignment expectations while there is still time to act on them.',
    how: 'Use 2-minute end-of-class reflection prompts ("What is still unclear?") and an anonymous mid-semester check-in asking what helps learning and what needs adjustment.',
  },
  {
    id: 'review',
    number: '2',
    title: 'Review responses',
    what: 'Read and group student responses by recurring misconceptions, pacing bottlenecks, and concrete suggestions.',
    why: 'Sorting patterns separates isolated edge cases from structural gaps that affect a large portion of the class.',
    how: 'Summarize the top 2–3 themes before the next session, note which concepts need another worked example, and share a brief summary back with the class so students see their input is read.',
  },
  {
    id: 'adjust',
    number: '3',
    title: 'Adjust instruction',
    what: 'Modify upcoming examples, guided notes, lab scaffolding, or office-hour focus based on the patterns found.',
    why: 'Closing the loop turns feedback into visible instructional improvement and builds trust that student questions shape the course.',
    how: 'Open the next class with a 5-minute targeted walkthrough of the most common sticking point, revise ambiguous rubric language, or add a worked debugging example to the notebook.',
  },
  {
    id: 'check',
    number: '4',
    title: 'Check understanding again',
    what: 'Verify whether the instructional adjustment actually resolved the confusion.',
    why: 'Changing an explanation does not guarantee it landed; a quick follow-up confirms whether students can now apply the concept independently.',
    how: 'Follow up with a short retrieval question, paired trace exercise, or exit prompt on the revised topic and log what worked for future offerings of the course.',
  },
];

const LEARNING_STEPS: FeedbackStep[] = [
  {
    id: 'formulate',
    number: '1',
    title: 'Formulate',
    what: 'Restate the problem, its constraints, and what a failure looks like in the student’s own words before reaching for an algorithm.',
    why: 'Jumping straight to code or formulas hides unexamined assumptions; defining the problem clearly is half of engineering judgment.',
    how: 'Students read a concrete failure case or research method, write a concise problem statement, and list the inputs, constraints, and edge cases.',
  },
  {
    id: 'propose',
    number: '2',
    title: 'Propose alternatives',
    what: 'Generate multiple distinct ways to solve the problem rather than settling on the first method presented.',
    why: 'Comparing competing approaches reveals trade-offs in accuracy, complexity, interpretability, and failure modes.',
    how: 'In assignments such as "One problem, five solutions," students propose and compare several candidate methods using a structured comparison framework.',
  },
  {
    id: 'evaluate',
    number: '3',
    title: 'Evaluate',
    what: 'Test candidate solutions against empirical evidence, edge cases, and explicit evaluation criteria.',
    why: 'A method that looks clean on paper can fail under distribution shift, poor scaling, or noisy inputs.',
    how: 'Students run controlled experiments, inspect error traces and loss curves, and justify why one approach outperforms another under the given constraints.',
  },
  {
    id: 'revise',
    number: '4',
    title: 'Revise',
    what: 'Refine the chosen solution—or replace it with a stronger one—based on what the evaluation exposed.',
    why: 'Iteration turns mistakes into durable understanding and mirrors how real research and engineering systems improve.',
    how: 'Students revisit earlier work with new tools (e.g., "Revisiting an old project"), document what changed, and explain why the revised design is stronger.',
  },
];

type TabKey = 'what' | 'why' | 'how';

interface Props {
  variant?: 'feedback' | 'learning';
}

export default function FeedbackLoopExplorer({ variant = 'feedback' }: Props) {
  const STEPS = variant === 'learning' ? LEARNING_STEPS : FEEDBACK_STEPS;
  const [activeId, setActiveId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<TabKey>('what');

  const activeStep = STEPS.find((s) => s.id === activeId) ?? null;

  const handleSelectStep = (id: string) => {
    if (activeId === id) {
      setActiveId(null);
    } else {
      setActiveId(id);
      setActiveTab('what');
    }
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="group" aria-label="Feedback loop steps">
        {STEPS.map((step) => {
          const isOpen = activeId === step.id;
          return (
            <button
              key={step.id}
              type="button"
              onClick={() => handleSelectStep(step.id)}
              aria-expanded={isOpen}
              className="rounded-xl border px-3 py-2.5 text-center text-xs font-ui font-medium transition-all cursor-pointer"
              style={{
                borderColor: isOpen ? 'var(--accent-blue)' : 'var(--rule)',
                backgroundColor: isOpen ? 'var(--bg-subtle)' : 'var(--bg-panel)',
                color: isOpen ? 'var(--accent-blue)' : 'var(--ink-primary)',
                boxShadow: isOpen ? '0 0 0 1px var(--accent-blue)' : 'none',
              }}
            >
              {step.number}. {step.title}
            </button>
          );
        })}
      </div>

      {activeStep && (
        <div
          className="rounded-2xl border p-4 sm:p-5 space-y-3 transition-all"
          style={{
            borderColor: 'var(--rule-strong)',
            backgroundColor: 'var(--bg-panel)',
            boxShadow: '0 8px 24px var(--shadow-elevated)',
          }}
          role="region"
          aria-label={`${activeStep.title} details`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2.5" style={{ borderColor: 'var(--rule)' }}>
            <div className="flex items-center gap-2">
              <span className="micro-index">STEP {activeStep.number}</span>
              <h3 className="m-0 font-subheading text-base font-semibold" style={{ color: 'var(--ink-primary)' }}>
                {activeStep.title}
              </h3>
            </div>

            <div className="flex items-center gap-2">
              <div
                className="inline-flex items-center rounded-full border p-0.5"
                style={{ borderColor: 'var(--rule)', backgroundColor: 'var(--bg-page)' }}
                role="tablist"
                aria-label="What, Why, How"
              >
                {(['what', 'why', 'how'] as const).map((tab) => {
                  const selected = activeTab === tab;
                  return (
                    <button
                      key={tab}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => setActiveTab(tab)}
                      className="rounded-full px-3 py-1 text-xs font-ui capitalize transition-colors cursor-pointer"
                      style={{
                        backgroundColor: selected ? 'var(--accent-blue)' : 'transparent',
                        color: selected ? '#FFFFFF' : 'var(--ink-secondary)',
                        fontWeight: selected ? 600 : 500,
                      }}
                    >
                      {tab}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setActiveId(null)}
                aria-label="Close detail panel"
                className="rounded-full border px-2 py-0.5 text-xs font-ui cursor-pointer"
                style={{ borderColor: 'var(--rule)', color: 'var(--ink-muted)' }}
              >
                ✕
              </button>
            </div>
          </div>

          <p
            className="m-0 text-[0.98rem] leading-[1.74] prose-justified"
            style={{ color: 'var(--ink-secondary)', fontFamily: 'var(--font-body)' }}
          >
            {activeStep[activeTab]}
          </p>
        </div>
      )}
    </div>
  );
}
