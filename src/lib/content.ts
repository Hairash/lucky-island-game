import { getCollection } from 'astro:content';
import { dayId } from './season';
import { places } from './map';

export async function publishedDays() {
  const days = await getCollection('days');
  for (const { id, data } of days) {
    if (id !== dayId(data.day)) throw new Error(`Game day ${data.day} must use filename ${dayId(data.day)}.md`);
  }
  return days.sort((a, b) => b.data.day - a.data.day);
}

export async function linkIndex() {
  const [days, characters, stories, artifacts] = await Promise.all([
    publishedDays(), getCollection('characters'), getCollection('stories'), getCollection('artifacts'),
  ]);
  return {
    days: new Map(days.map(entry => [entry.id, entry.data.title])),
    characters: new Map(characters.map(entry => [entry.id, entry.data.title])),
    stories: new Map(stories.map(entry => [entry.id, entry.data.title])),
    artifacts: new Map(artifacts.map(entry => [entry.id, entry.data.title])),
    locations: new Map(places.map(place => [place.id, place.name_ru])),
  };
}

export type LinkIndex = Awaited<ReturnType<typeof linkIndex>>;
