import zones from '../../data/map/zones.json';
import objects from '../../data/map/objects.json';
import chronicles from '../../data/map/chronicles.json';

interface Place {
  id: string;
  name_ru: string;
  description: string;
  image?: string;
  summary: string;
  labelLines?: string[];
  x: number;
  y: number;
  icon: string;
  labelX?: number;
  labelWidth?: number;
  labelY?: number;
  type?: string;
  zone?: string;
  scale?: number;
  zIndex?: number;
  firstDay?: number;
  lastDay?: number;
  days?: string[];
  chronicle: { day: string; text: string }[];
  stories?: string[];
  characters?: string[];
  locations?: string[];
}

const chronicleByPlace: Record<string, Record<string, string>> = chronicles;

export const places: Place[] = [...zones, ...objects].map(place => {
  const chronicle = Object.entries(chronicleByPlace[place.id] ?? {})
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([day, text]) => ({ day, text }));
  const days = [...new Set([...('days' in place ? place.days : []), ...chronicle.map(event => event.day)])];
  const summary = place.description.split(/\.\s+/)[0].replace(/\.$/, '') + '.';
  return { ...place, summary, days, chronicle };
});
export const mapLayers = [...places].sort((a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0));
