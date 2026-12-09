import { Check } from 'lucide-react';

import type { Step } from '../lib/decision';

const steps = [
  { number: 1, name: 'Alternatif' },
  { number: 2, name: 'Bobot' },
  { number: 3, name: 'Hasil' },
] as const;

export function StepNavigation({
  step,
  reached,
  onNavigate,
}: {
  step: Step;
  reached: Step;
  onNavigate: (step: Step) => void;
}) {
  return (
    <nav aria-label="Langkah perbandingan" className="no-print">
      <ol className="step-rail">
        {steps.map(({ number, name }) => {
          const current = step === number;
          const previous = step > number;
          return (
            <li key={number} className="min-w-0">
              <button
                type="button"
                aria-current={current ? 'step' : undefined}
                disabled={number > reached || current}
                onClick={() => onNavigate(number)}
                className={`step-button ${current ? 'step-active' : ''}`}
              >
                <span className={`step-number ${previous ? 'step-done' : ''}`} aria-hidden="true">
                  {previous ? <Check className="size-4" /> : number}
                </span>
                {name}
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
