import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

export const TRACK_SLUGS = [
  'foundations',
  'storage-and-modeling',
  'pipelines',
  'production',
  'career',
] as const;

export const DIFFICULTIES = ['beginner', 'intermediate', 'advanced'] as const;

const lessons = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './src/content/lessons' }),
  schema: z.object({
    title: z.string().min(3),
    description: z.string().min(10),
    track: z.enum(TRACK_SLUGS),
    module: z.string().min(2),
    moduleNumber: z.number().int().min(1).max(20),
    order: z.number().int().min(1),
    difficulty: z.enum(DIFFICULTIES),
    estimatedMinutes: z.number().int().min(5).max(180),
    prerequisites: z.array(z.string()).default([]),
    tags: z.array(z.string()).min(1),
    lastReviewed: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  }),
});

const problems = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './src/content/problems' }),
  schema: z.object({
    id: z.string().min(2),
    title: z.string().min(3),
    type: z.enum(['sql', 'python', 'modeling', 'system-design']),
    difficulty: z.enum(DIFFICULTIES),
    module: z.string().min(2),
    tags: z.array(z.string()).min(1),
    dataset: z.string().optional(),
    datasets: z.array(z.string()).optional(),
    prompt: z.string().min(10),
    starterCode: z.string().optional(),
    hints: z.array(z.string()).max(3).default([]),
    solution: z.string().min(1),
    explanation: z.string().min(10),
    expectedQuery: z.string().optional(),
    orderByMatters: z.boolean().optional(),
    tests: z.string().optional(),
    rubric: z.array(z.string()).optional(),
    tradeoffs: z.array(z.string()).optional(),
  }),
});

const labs = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './src/content/labs' }),
  schema: z.object({
    title: z.string().min(3),
    labNumber: z.number().int().min(1).max(20),
    module: z.string().min(2),
    difficulty: z.enum(DIFFICULTIES),
    estimatedMinutes: z.number().int().min(15).max(300),
    prerequisites: z.array(z.string()).default([]),
    folder: z.string().min(3),
    stack: z.array(z.string()).min(1),
    summary: z.string().min(10),
    lastReviewed: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  }),
});

const projects = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './src/content/projects' }),
  schema: z.object({
    title: z.string().min(3),
    capstoneNumber: z.number().int().min(1).max(10),
    difficulty: z.enum(DIFFICULTIES),
    estimatedHours: z.number().int().min(2).max(100),
    prerequisites: z.array(z.string()).default([]),
    stack: z.array(z.string()).min(1),
    summary: z.string().min(10),
    milestones: z.array(z.string()).min(1),
    rubric: z.array(
      z.object({
        criterion: z.string().min(2),
        weight: z.number().int().min(1).max(100),
        details: z.string().min(5),
      })
    ),
    lastReviewed: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  }),
});

export const collections = {
  lessons,
  problems,
  labs,
  projects,
};
