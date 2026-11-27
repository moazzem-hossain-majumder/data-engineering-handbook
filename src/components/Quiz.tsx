import { useState } from 'react';
import { saveQuizScore } from '../lib/progress';

export interface QuizOption {
  label: string;
  text: string;
  explanation: string;
}

export interface QuizQuestion {
  id: string;
  prompt: string;
  options: QuizOption[];
  correctIndex: number;
}

interface QuizProps {
  quizId: string;
  questions: QuizQuestion[];
}

export function Quiz({ quizId, questions }: QuizProps) {
  const [selected, setSelected] = useState<Record<string, number>>({});
  const [checked, setChecked] = useState<Record<string, boolean>>({});

  function selectOption(qId: string, optionIdx: number) {
    const nextSelected = { ...selected, [qId]: optionIdx };
    const nextChecked = { ...checked, [qId]: true };
    setSelected(nextSelected);
    setChecked(nextChecked);

    const score = questions.reduce((acc, q) => {
      return acc + (nextSelected[q.id] === q.correctIndex ? 1 : 0);
    }, 0);
    saveQuizScore(quizId, score, questions.length);
  }

  return (
    <div className="quiz-group" data-quiz-id={quizId}>
      {questions.map((q, qIdx) => {
        const picked = selected[q.id];
        const isChecked = Boolean(checked[q.id]);

        return (
          <fieldset key={q.id} className="quiz-card">
            <legend className="quiz-card__prompt">
              {qIdx + 1}. {q.prompt}
            </legend>

            <div className="quiz-options">
              {q.options.map((opt, idx) => {
                const isPicked = picked === idx;
                const isRight = idx === q.correctIndex;
                let cls = 'quiz-option';
                if (isChecked && isRight) cls += ' quiz-option--correct';
                else if (isChecked && isPicked && !isRight) cls += ' quiz-option--wrong';
                else if (isPicked) cls += ' quiz-option--selected';

                return (
                  <button
                    key={opt.label}
                    type="button"
                    className={cls}
                    aria-pressed={isPicked}
                    onClick={() => selectOption(q.id, idx)}
                  >
                    <strong>{opt.label}.</strong> {opt.text}
                  </button>
                );
              })}
            </div>

            {isChecked && (
              <div className="quiz-explanations" aria-live="polite">
                {q.options.map((opt, idx) => (
                  <p key={opt.label} className="quiz-explanation-row">
                    <strong>
                      {opt.label} ({idx === q.correctIndex ? 'Correct' : 'Incorrect'}):
                    </strong>{' '}
                    {opt.explanation}
                  </p>
                ))}
              </div>
            )}
          </fieldset>
        );
      })}
    </div>
  );
}
