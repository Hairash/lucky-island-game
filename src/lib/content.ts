import { getCollection } from 'astro:content';
import { dayId } from './season';
import { places } from './map';

export async function publishedDays() {
  const days = await getCollection('days');
  for (const { id, data } of days) {
    if (id !== dayId(data.day)) throw new Error(`Game day ${data.day} must use filename ${dayId(data.day)}.md`);
  }
  const ordered = [...days].sort((a, b) => a.data.day - b.data.day);
  for (const [i, { data }] of ordered.entries()) {
    const endDay = data.endDay ?? data.day;
    if (endDay < data.day || endDay >= (ordered[i + 1]?.data.day ?? Infinity)) {
      throw new Error(`Invalid or overlapping date range for game day ${data.day}`);
    }
  }
  return days.sort((a, b) => b.data.day - a.data.day);
}

const groups = ['days', 'characters', 'stories', 'artifacts', 'locations'] as const;
export type LinkGroup = typeof groups[number];
type LinkSource = Partial<Record<LinkGroup, string[]>>;
type RelatedLink = { group: LinkGroup; id: string; title: string };

function allowsRelatedLink(from: LinkGroup, to: LinkGroup) {
  if (from === 'days' || to === 'days') {
    const other = from === 'days' ? to : from;
    return other === 'locations' || other === 'stories';
  }
  if (from === 'characters' || to === 'characters') {
    const other = from === 'characters' ? to : from;
    return other === 'locations' || other === 'stories' || other === 'characters';
  }
  return true;
}

export async function linkIndex() {
  const [days, characters, stories, artifacts] = await Promise.all([
    publishedDays(), getCollection('characters'), getCollection('stories'), getCollection('artifacts'),
  ]);
  const entries = {
    days: days.map(({ id, data }) => ({ id, title: data.title, source: data })),
    characters: characters.map(({ id, data }) => ({ id, title: data.title, source: data })),
    stories: stories.map(({ id, data }) => ({ id, title: data.title, source: data })),
    artifacts: artifacts.map(({ id, data }) => ({ id, title: data.title, source: data })),
    locations: places.map(place => ({
      id: place.id,
      title: place.name_ru,
      source: { ...place, locations: [...(place.zone ? [place.zone] : []), ...(place.locations ?? [])] },
    })),
  };

  const records = groups.flatMap(group => entries[group].map(entry => ({
    ...entry,
    group,
    key: `${group}/${entry.id}`,
    source: entry.source as LinkSource,
  })));
  const byKey = new Map(records.map(record => [record.key, record]));
  const neighbors = new Map(records.map(record => [record.key, new Set<string>()]));
  for (const record of records) {
    for (const group of groups) {
      if (!allowsRelatedLink(record.group, group)) continue;
      for (const id of record.source[group] ?? []) {
        const target = `${group}/${id}`;
        if (target === record.key || !byKey.has(target)) continue;
        neighbors.get(record.key)!.add(target);
        neighbors.get(target)!.add(record.key);
      }
    }
  }

  return new Map(records.map(record => [
    record.key,
    Array.from(neighbors.get(record.key)!, key => {
      const { group, id, title } = byKey.get(key)!;
      return { group, id, title } satisfies RelatedLink;
    }),
  ]));
}

export type LinkIndex = Awaited<ReturnType<typeof linkIndex>>;
