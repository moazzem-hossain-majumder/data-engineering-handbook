import { getCollection, type CollectionEntry } from 'astro:content';

export type LessonEntry = CollectionEntry<'lessons'>;

export interface ResolvedLesson {
  entry: LessonEntry;
  trackSlug: string;
  moduleSlug: string;
  lessonSlug: string;
  href: string;
}

export async function getAllPublishedLessons(): Promise<ResolvedLesson[]> {
  const entries = await getCollection('lessons');
  return entries
    .map((entry) => {
      const parts = entry.id.split('/');
      const lessonSlug = parts[parts.length - 1].replace(/\.mdx?$/, '');
      return {
        entry,
        trackSlug: entry.data.track,
        moduleSlug: entry.data.module,
        lessonSlug,
        href: `/tracks/${entry.data.track}/${entry.data.module}/${lessonSlug}/`,
      };
    })
    .sort((a, b) => {
      if (a.entry.data.moduleNumber !== b.entry.data.moduleNumber) {
        return a.entry.data.moduleNumber - b.entry.data.moduleNumber;
      }
      return a.entry.data.order - b.entry.data.order;
    });
}

export function getLessonsForModule(
  lessons: ResolvedLesson[],
  moduleSlug: string
): ResolvedLesson[] {
  return lessons.filter((item) => item.moduleSlug === moduleSlug);
}
