import { useEffect, useState } from 'react';
import { PROGRESS_EVENT, loadProgress, toggleLessonCompleted } from '../lib/progress';

interface ProgressBadgeProps {
  lessonId: string;
}

export function ProgressBadge({ lessonId }: ProgressBadgeProps) {
  const [completed, setCompleted] = useState(false);

  useEffect(() => {
    const sync = () => {
      setCompleted(Boolean(loadProgress().completedLessons[lessonId]));
    };
    sync();
    window.addEventListener(PROGRESS_EVENT, sync);
    return () => window.removeEventListener(PROGRESS_EVENT, sync);
  }, [lessonId]);

  return (
    <button
      type="button"
      className={`runner-btn ${completed ? 'runner-btn--primary' : 'runner-btn--secondary'}`}
      aria-pressed={completed}
      onClick={() => toggleLessonCompleted(lessonId)}
      data-lesson-complete-toggle={lessonId}
    >
      {completed ? 'Completed' : 'Mark lesson complete'}
    </button>
  );
}
