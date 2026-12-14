import { defineCollection } from 'astro:content';import { z } from 'astro/zod';
import { glob } from 'astro/loaders';
import { dates } from './lib/season';

const links = {
  days: z.array(z.string()).optional(),
  characters: z.array(z.string()).optional(),
  stories: z.array(z.string()).optional(),
  locations: z.array(z.string()).optional(),
  artifacts: z.array(z.string()).optional(),
};
const entry = { title: z.string().min(1), ...links };
const day = z.number().int().min(1).max(dates.length);
const asset = z.string().regex(/^(images|media)\/[\p{L}\p{N}_. /-]+$/u).refine(path => !path.split('/').includes('..'));
const loader = (name: string) => glob({ pattern: '**/*.md', base: `./content/${name}` });

export const collections = {
  days: defineCollection({ loader: loader('days'), schema: z.object({
    ...entry, day, endDay: day.optional(), host: z.string().optional(), morning: z.string(), format: z.string(),
    assignmentSummary: z.string().optional(),
    assignmentImage: z.object({ src: asset, caption: z.string() }).optional(),
    evening: z.string().optional(),
    summary: z.string().optional(),
    dreams: z.string().optional(),
    characterOutcomes: z.array(z.object({ name: z.string(), text: z.string() })).optional(),
    playlist: z.array(z.object({
      title: z.string(),
      url: z.url({ protocol: /^https$/ }),
      character: z.string(),
      explicit: z.boolean().default(false),
    })).default([]),
    media: z.array(z.object({ kind: z.enum(['image', 'audio', 'video', 'file']), src: asset, caption: z.string(), captionEmphasis: z.string().optional(), standaloneOnly: z.boolean().optional(), gallery: z.string().optional(), newTab: z.boolean().optional(), cover: asset.optional() })).default([]),
  }) }),
  characters: defineCollection({ loader: loader('characters'), schema: z.object({
    ...entry, nickname: z.string().optional(), player: z.object({ name: z.string(), telegram: z.string().regex(/^[A-Za-z0-9_]+$/).optional() }).optional(), portrait: asset.optional(), portraitCredit: z.string().optional(), portraitSource: z.url({ protocol: /^https$/ }).optional(), occupation: z.string(),
    bio: z.string(), trait: z.string().optional(), reason: z.string().optional(), goal: z.string().optional(),
    residence: z.string().optional(), workplace: z.string().optional(), relationships: z.array(z.string()).default([]),
  }) }),
  stories: defineCollection({ loader: loader('stories'), schema: z.object({
    ...entry, description: z.string(), status: z.enum(['active', 'dormant', 'resolved']), firstDay: day,
    questions: z.array(z.string()).default([]), timeline: z.array(z.string()).default([]),
  }) }),
  artifacts: defineCollection({ loader: loader('artifacts'), schema: z.object({ ...entry, description: z.string(), image: asset.optional() }) }),
  guides: defineCollection({ loader: loader('guides'), schema: z.object({ title: z.string() }) }),
};
