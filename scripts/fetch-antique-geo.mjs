/**
 * Fetch the 18 Antique municipality boundaries from OpenStreetMap (Nominatim)
 * and write them as a simplified GeoJSON FeatureCollection for the interactive
 * map.
 *
 * Source: OpenStreetMap, ODbL 1.0. The script copies real mapped boundary
 * geometry only. It never invents coordinates. The marker point for each town
 * is the OSM place/label point returned by Nominatim, not a computed centroid
 * and not an official poblacion coordinate.
 *
 * Nominatim usage policy: one request per second, single run, valid
 * User-Agent. Run this script only when refreshing the boundary snapshot.
 *
 * Usage: node scripts/fetch-antique-geo.mjs
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const MUNICIPALITIES_PATH = path.join(ROOT, 'src/data/municipalities.json');
const OUTPUT_PATH = path.join(
  ROOT,
  'src/data/geo/antique-municipalities.geo.json'
);

const NOMINATIM_URL = 'https://nominatim.openstreetmap.org/search';
const USER_AGENT =
  'TranspoGuide-AntiqueMap-geo-fetch/1.0 (https://github.com/carljustinemagno23/TranspoGuide)';
const SIMPLIFY_TOLERANCE_DEG = 0.001;
const COORD_DECIMALS = 5;
const REQUEST_DELAY_MS = 1100;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function round(value) {
  const factor = 10 ** COORD_DECIMALS;
  return Math.round(value * factor) / factor;
}

function samePoint(a, b, epsilon = 1e-7) {
  return Math.abs(a[0] - b[0]) <= epsilon && Math.abs(a[1] - b[1]) <= epsilon;
}

function squaredDistanceToSegment(point, start, end) {
  let x = start[0];
  let y = start[1];
  let dx = end[0] - x;
  let dy = end[1] - y;
  if (dx !== 0 || dy !== 0) {
    const t =
      ((point[0] - x) * dx + (point[1] - y) * dy) / (dx * dx + dy * dy);
    if (t > 1) {
      x = end[0];
      y = end[1];
    } else if (t > 0) {
      x += dx * t;
      y += dy * t;
    }
  }
  dx = point[0] - x;
  dy = point[1] - y;
  return dx * dx + dy * dy;
}

/** Douglas-Peucker for a closed ring, preserving closure and a minimum of 4 points. */
function simplifyClosedRing(ring, tolerance) {
  if (ring.length <= 5) return ring;
  const open = ring.slice(0, -1);
  let farIndex = 0;
  let farDist = -1;
  for (let i = 1; i < open.length; i += 1) {
    const dx = open[i][0] - open[0][0];
    const dy = open[i][1] - open[0][1];
    const d = dx * dx + dy * dy;
    if (d > farDist) {
      farDist = d;
      farIndex = i;
    }
  }
  const simplifyLine = (points) => {
    if (points.length <= 2) return points.slice();
    const toleranceSq = tolerance * tolerance;
    let maxDist = toleranceSq;
    let index = 0;
    for (let i = 1; i < points.length - 1; i += 1) {
      const d = squaredDistanceToSegment(
        points[i],
        points[0],
        points[points.length - 1]
      );
      if (d > maxDist) {
        maxDist = d;
        index = i;
      }
    }
    if (index === 0) return [points[0], points[points.length - 1]];
    const left = simplifyLine(points.slice(0, index + 1));
    const right = simplifyLine(points.slice(index));
    return left.slice(0, -1).concat(right);
  };
  const first = open.slice(0, farIndex + 1);
  const second = open.slice(farIndex).concat([open[0]]);
  const a = simplifyLine(first);
  const b = simplifyLine(second);
  const merged = a.slice(0, -1).concat(b);
  return merged.length >= 4 ? merged : ring;
}

function simplifyRing(ring) {
  const simplified = simplifyClosedRing(
    ring.map(([lon, lat]) => [lon, lat]),
    SIMPLIFY_TOLERANCE_DEG
  ).map(([lon, lat]) => [round(lon), round(lat)]);
  if (!samePoint(simplified[0], simplified[simplified.length - 1])) {
    simplified.push(simplified[0].slice());
  }
  return simplified;
}

function normalizeGeometry(geojson) {
  if (geojson.type === 'Polygon') {
    return {
      type: 'Polygon',
      coordinates: geojson.coordinates
        .map(simplifyRing)
        .filter((ring) => ring.length >= 4),
    };
  }
  if (geojson.type === 'MultiPolygon') {
    return {
      type: 'MultiPolygon',
      coordinates: geojson.coordinates
        .map((polygon) =>
          polygon.map(simplifyRing).filter((ring) => ring.length >= 4)
        )
        .filter((polygon) => polygon.length > 0),
    };
  }
  throw new Error(`Unsupported geometry type: ${geojson.type}`);
}

function collectCoordinates(geometry, out = []) {
  if (geometry.type === 'Polygon') {
    for (const ring of geometry.coordinates) out.push(...ring);
  } else {
    for (const polygon of geometry.coordinates) {
      for (const ring of polygon) out.push(...ring);
    }
  }
  return out;
}

function validateFeature(feature) {
  const { geometry, properties } = feature;
  const polygons =
    geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
  if (polygons.length === 0) {
    throw new Error(`${properties.municipality_name}: empty geometry`);
  }
  for (const polygon of polygons) {
    for (const ring of polygon) {
      if (ring.length < 4) {
        throw new Error(
          `${properties.municipality_name}: ring has fewer than 4 points`
        );
      }
      if (!samePoint(ring[0], ring[ring.length - 1])) {
        throw new Error(`${properties.municipality_name}: ring is not closed`);
      }
      for (const [lon, lat] of ring) {
        if (!Number.isFinite(lon) || !Number.isFinite(lat)) {
          throw new Error(
            `${properties.municipality_name}: non-finite coordinate`
          );
        }
        if (lon < 121.0 || lon > 123.0 || lat < 10.0 || lat > 12.6) {
          throw new Error(
            `${properties.municipality_name}: coordinate outside Antique bounds (${lon}, ${lat})`
          );
        }
      }
    }
  }
  const [lon, lat] = properties.label_point;
  if (!Number.isFinite(lon) || !Number.isFinite(lat)) {
    throw new Error(`${properties.municipality_name}: invalid label point`);
  }
  if (lon < 121.0 || lon > 123.0 || lat < 10.0 || lat > 12.6) {
    throw new Error(
      `${properties.municipality_name}: label point outside Antique bounds`
    );
  }
  return collectCoordinates(geometry).length;
}

async function fetchMunicipality(name) {
  const url = new URL(NOMINATIM_URL);
  url.searchParams.set('q', `${name}, Antique, Philippines`);
  url.searchParams.set('format', 'jsonv2');
  url.searchParams.set('polygon_geojson', '1');
  url.searchParams.set('limit', '10');
  url.searchParams.set('countrycodes', 'ph');
  url.searchParams.set('addressdetails', '1');

  const response = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
  if (response.status === 429) {
    await sleep(5000);
    return fetchMunicipality(name);
  }
  if (!response.ok) {
    throw new Error(`${name}: Nominatim HTTP ${response.status}`);
  }
  const results = await response.json();
  const match = results.find(
    (result) =>
      result.osm_type === 'relation' &&
      result.category === 'boundary' &&
      result.type === 'administrative' &&
      result.name === name &&
      typeof result.display_name === 'string' &&
      result.display_name.includes('Antique') &&
      result.geojson &&
      (result.geojson.type === 'Polygon' ||
        result.geojson.type === 'MultiPolygon')
  );
  if (!match) {
    throw new Error(`${name}: no OSM administrative boundary result found`);
  }
  return match;
}

async function main() {
  const municipalities = JSON.parse(
    await readFile(MUNICIPALITIES_PATH, 'utf8')
  );

  const features = [];
  const baseTimestamp = new Date().toISOString();
  for (let index = 0; index < municipalities.length; index += 1) {
    const municipality = municipalities[index];
    if (index > 0) await sleep(REQUEST_DELAY_MS);
    const result = await fetchMunicipality(municipality.municipality_name);
    const geometry = normalizeGeometry(result.geojson);
    const labelPoint = [round(Number(result.lon)), round(Number(result.lat))];
    features.push({
      type: 'Feature',
      id: municipality.municipality_id,
      properties: {
        municipality_id: municipality.municipality_id,
        municipality_name: municipality.municipality_name,
        district_zone: municipality.district_zone,
        osm_relation_id: result.osm_id,
        osm_url: `https://www.openstreetmap.org/relation/${result.osm_id}`,
        label_point: labelPoint,
        label_point_source:
          'OSM place/label point returned by Nominatim for the administrative relation; not an official poblacion coordinate.',
      },
      geometry,
    });
    console.log(
      `Fetched ${municipality.municipality_id} ${municipality.municipality_name} (relation ${result.osm_id})`
    );
  }
  features.sort((a, b) =>
    a.properties.municipality_id.localeCompare(b.properties.municipality_id)
  );

  const ids = new Set(features.map((feature) => feature.properties.municipality_id));
  if (ids.size !== municipalities.length || features.length !== municipalities.length) {
    throw new Error('Duplicate or missing municipality feature');
  }

  let pointCount = 0;
  for (const feature of features) pointCount += validateFeature(feature);

  const all = features.flatMap((feature) =>
    collectCoordinates(feature.geometry)
  );
  const lons = all.map(([lon]) => lon);
  const lats = all.map(([, lat]) => lat);
  const bbox = [
    round(Math.min(...lons)),
    round(Math.min(...lats)),
    round(Math.max(...lons)),
    round(Math.max(...lats)),
  ];

  const output = {
    type: 'FeatureCollection',
    metadata: {
      name: 'Antique Province municipality boundaries',
      description:
        'Boundaries of the 18 municipalities of Antique Province, Philippines, derived from OpenStreetMap administrative relations via Nominatim.',
      source: 'OpenStreetMap',
      source_url: 'https://www.openstreetmap.org/relation/1506746',
      provider_url: NOMINATIM_URL,
      fetched_on: baseTimestamp.slice(0, 10),
      license: 'Open Database License (ODbL) 1.0',
      license_url: 'https://opendatacommons.org/licenses/odbl/1-0/',
      attribution: '© OpenStreetMap contributors',
      simplification_tolerance_deg: SIMPLIFY_TOLERANCE_DEG,
      coordinate_precision_decimals: COORD_DECIMALS,
      label_point_note:
        'label_point values are OSM place/label points for each administrative relation, used only to place municipality markers. They are not official poblacion coordinates and do not replace the null latitude/longitude fields in municipalities.json.',
      geometry_note:
        'Boundary geometry is copied from OpenStreetMap administrative relations (which may include mapped municipal waters) and simplified for display. It is not a surveyed cadastral boundary.',
      municipality_relation_ids: Object.fromEntries(
        features.map((feature) => [
          feature.properties.municipality_id,
          feature.properties.osm_relation_id,
        ])
      ),
    },
    bbox,
    features,
  };

  await mkdir(path.dirname(OUTPUT_PATH), { recursive: true });
  await writeFile(OUTPUT_PATH, `${JSON.stringify(output)}\n`, 'utf8');
  console.log(
    `Wrote ${features.length} municipality features, ${pointCount} boundary vertices, bbox ${bbox.join(', ')}`
  );
  console.log(path.relative(ROOT, OUTPUT_PATH));
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
