import zones from '../../data/map/zones.json';
import objects from '../../data/map/objects.json';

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
  stories?: string[];
  characters?: string[];
  locations?: string[];
}

export const places: Place[] = [...zones, ...objects].map(place => ({ ...place, summary: place.description.split(/\.\s+/)[0].replace(/\.$/, '') + '.' }));
export const mapLayers = [...places].sort((a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0));
