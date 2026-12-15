/**
 * Phase 6 follow-up — municipality search for the Route Finder comboboxes.
 *
 * Only matches values already in municipalities.json (names, aliases and zone
 * names). It never adds a place and never guesses a municipality.
 */
import type { Municipality } from '../types/database';

export const MUNICIPALITY_ZONES = [
  'Southern Antique',
  'Central Antique',
  'Northern Antique',
  'Island Municipality',
] as const;

export type MunicipalityZone = (typeof MUNICIPALITY_ZONES)[number];

function normalize(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Filters the supplied municipalities by name, alias or zone. A blank query
 * returns every municipality in its original order. Ranked matches come first;
 * ties are alphabetical by name.
 */
export function searchMunicipalities(
  all: readonly Municipality[],
  query: string
): Municipality[] {
  const needle = normalize(query);
  if (!needle) return [...all];

  const ranked: Array<{ municipality: Municipality; score: number }> = [];
  for (const municipality of all) {
    const name = normalize(municipality.municipality_name);
    const aliases = (municipality.aliases ?? []).map(normalize);
    const zone = normalize(municipality.district_zone ?? '');
    let score = -1;
    if (name === needle) score = 0;
    else if (name.startsWith(needle)) score = 1;
    else if (name.includes(needle)) score = 2;
    else if (aliases.some((alias) => alias === needle)) score = 3;
    else if (aliases.some((alias) => alias.startsWith(needle))) score = 4;
    else if (aliases.some((alias) => alias.includes(needle))) score = 5;
    else if (zone.includes(needle)) score = 6;
    if (score >= 0) ranked.push({ municipality, score });
  }

  return ranked
    .sort(
      (a, b) =>
        a.score - b.score ||
        a.municipality.municipality_name.localeCompare(
          b.municipality.municipality_name
        )
    )
    .map((entry) => entry.municipality);
}

/** Groups a municipality list by its recorded district zone, in display order. */
export function groupMunicipalitiesByZone(
  list: readonly Municipality[]
): Array<{ zone: string; municipalities: Municipality[] }> {
  const known: string[] = [...MUNICIPALITY_ZONES];
  for (const municipality of list) {
    const zone = municipality.district_zone ?? '';
    if (zone && !known.includes(zone)) known.push(zone);
  }
  return known
    .map((zone) => ({
      zone,
      municipalities: list.filter(
        (municipality) => (municipality.district_zone ?? '') === zone
      ),
    }))
    .filter((group) => group.municipalities.length > 0);
}
