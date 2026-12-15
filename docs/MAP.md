# Interactive map (Phase 5)

The Map page shows all 18 Antique municipalities on an OpenStreetMap base layer
and overlays only the geographic facts that exist in this repository. Anything
the dataset does not know — terminal coordinates, route geometry, landmark
positions, boarding-point coordinates — is visible as a labelled gap, not as a
plausible-looking pin or line.

- Page: `src/pages/MapPage.tsx`
- Map rendering: `src/components/map/MapCanvas.tsx`, `mapIcons.ts`
- Detail panel: `src/components/map/MapDetails.tsx`
- Data layer: `src/services/mapService.ts`
- Boundary snapshot: `src/data/geo/antique-municipalities.geo.json`
- Fetcher: `scripts/fetch-antique-geo.mjs`
- Tests: `src/tests/phase5Map.test.ts`

## 1. Mapping decision

| Option | Verdict |
|---|---|
| **Leaflet 1.9 + react-leaflet 5 + OSM standard tiles** | **Chosen.** No API key, no account, ~45 kB gzipped, first-class React bindings, GeoJSON/Polyline/Marker primitives, ODbL data compatible. |
| Google Maps JS API | Rejected: requires a billed API key and Google's terms restrict caching/storing geometry; the OSM-derived boundary snapshot would be awkward to keep. |
| Mapbox GL | Rejected: requires an access token, a billing account and a style contract; heavier than needed for polygon + marker rendering. |
| MapLibre GL + vector tiles | Viable later if tile volume grows, but requires a tile host and vector pipeline; unnecessary for 18 polygons and a few dozen markers. |
| Static image / no map | Rejected: the requirement is an interactive map with zoom, pan, filters and route selection. |

Leaflet's CSS is imported in `MapCanvas.tsx`; presentation-only rules live in
`src/pages/map.css`.

### Tile usage and attribution

- Tile URL: `https://tile.openstreetmap.org/{z}/{x}/{y}.png`
- Attribution is rendered by Leaflet on every map: `© OpenStreetMap contributors`
  linking to <https://www.openstreetmap.org/copyright>, plus an on-map notice for
  the boundary/label-point layer.
- This is the community tile service. It is acceptable for light, low-traffic
  use but is **not** a production CDN. Before any high-traffic deployment,
  switch `TileLayer` to a paid provider (MapTiler, Stadia, Thunderforest, …) or
  self-hosted tiles, keeping the same attribution obligations. Do not bulk
  download or scrape tiles; see the
  [OSM tile usage policy](https://operations.osmfoundation.org/policies/tiles/).
- The boundary GeoJSON is stored locally, so map polygons work even if tiles are
  unavailable; only the background raster needs the tile service.

## 2. Geographic data provenance

`src/data/geo/antique-municipalities.geo.json` is generated from OpenStreetMap
administrative relations through the Nominatim search API:

- 18 features, one per municipality, keyed by the existing `MUN-xx` identifiers.
- Each feature records `osm_relation_id`, `osm_url`, `label_point`,
  `label_point_source` and the zone from `municipalities.json`.
- Metadata records source, provider URL, fetch date, licence
  (**ODbL 1.0**), licence URL, attribution, simplification tolerance
  (0.001°) and coordinate precision (5 decimals).
- Geometry is simplified for display (875 boundary vertices in total). It is an
  OSM administrative boundary, **not** a surveyed cadastral boundary, and it may
  include mapped municipal waters. This is stated in the metadata and in the
  municipality detail panel.

Refresh the snapshot only when needed:

```bash
npm run geo:fetch   # node scripts/fetch-antique-geo.mjs
```

The fetcher makes one Nominatim request per second with a descriptive
User-Agent, validates that every municipality resolves to an administrative
relation with polygon geometry, and rewrites the file. Running it is a data
change: review the diff rather than committing it blindly.

### What the marker points are — and are not

`municipalities.json` still has `latitude: null` and `longitude: null` for every
town, because no official poblacion coordinates have been collected. The map
therefore places each municipality marker on the **OSM place/label point**
returned for its administrative relation. The metadata, the test suite and the
municipality panel all say this explicitly:

> the marker is an OSM label point, not a verified poblacion coordinate.

No value is written back into `municipalities.json`, so the dataset's honesty is
unchanged.

## 3. Honesty rules enforced by `mapService`

| Layer | Rule |
|---|---|
| Municipality boundary | OSM polygon, always drawn, provenance linked in the panel. |
| Municipality marker | OSM label point only. |
| Terminal / pickup point | Exact coordinates **only** when `terminal.latitude`/`longitude` are non-null and inside the Antique guard box. Otherwise the marker sits on the municipality label point, gets a dashed style, and the panel says the exact facility location is not recorded. |
| Route | Only production route records of supported modes; demo records (`RTE-DEMO-01`, sample fares/schedules) are excluded everywhere. |
| Route line | Drawn **only** from a valid recorded `LineString`. `null` geometry → no line, status `not_recorded`. Out-of-bounds or malformed geometry → rejected, status `invalid`, still no line. No straight-line or road-snapped fallback exists. |
| Route stops | Shown from `route.stops`. A stop with no coordinates is listed as a municipality-level position or as "no location recorded"; it never becomes a pin. |
| Boarding / drop-off | Displayed as the recorded text. Coordinates are not recorded, so no boarding pin is drawn (`boardingCoordinates`/`dropoffCoordinates` are always `null`). |
| Landmarks | Listed from `nearby_destinations` and searchable, but the dataset has no landmark coordinates. Selecting one highlights its municipality and states that no landmark pin exists. |

Current snapshot consequences (verified by tests):

- **0 of 6** supported-mode terminal records have exact coordinates → all
  terminals render at municipality precision.
- **0 of 18** supported-mode production routes have recorded geometry → selecting
  a route highlights origin/destination and lists stops, with a "geometry not
  recorded" notice.
- All municipality `latitude`/`longitude` fields remain `null`.

## 4. Supported transportation modes

A mode is shown only when its type is `Verified` **and** at least one production
route of that type has a `Verified` corridor dimension:

| Mode | Status on the map | Why |
|---|---|---|
| Jeepneys | Shown | 6 production routes, 4 verified corridors, 2 terminal records. |
| Public Buses | Shown | 10 production routes, 9 verified corridors, 2 terminal records. |
| Ferries & Water Transport | Shown | 2 production routes, both verified; Culasi–Mararison and Culasi–Caluya. |
| Tricycles | Not shown | 1 production route, 0 verified corridors. |
| Passenger Vans | Not shown | 2 production routes, 0 verified corridors. |
| Taxis | Not shown | Type is marked `Information unavailable`. |

Each mode has a distinct colour and SVG glyph in `mapIcons.ts` (jeepney, bus,
tricycle, van, taxi, ferry), so enabling a mode later needs no new artwork. The
excluded modes are named in the filter panel and the legend with the reason.

## 5. Features

- **Base map**: OSM raster tiles, zoom 7–18, pan/zoom, scale control, visible
  attribution, reset-to-province button.
- **Boundaries**: one polygon per municipality, colour-coded by district zone
  (Southern / Central / Northern Antique / Island), hover highlight, click to
  open details.
- **Markers**: 18 municipality label-point markers plus terminal markers with
  mode-specific glyphs and dashed styling for approximate positions.
- **Filters**: transportation-mode chips (all supported / individual) and a
  toggle for pending terminal records (still disclosed as pending).
- **Search**: municipalities, recorded terminals, recorded landmarks, and
  documented routes. Landmark results select the municipality and say the
  landmark coordinate is not recorded. Queries shorter than two characters
  return nothing.
- **Selection and details**: selection panel for municipality, terminal,
  landmark, direct route and two-leg journey; each shows verification badges,
  fare/schedule status, source, OSM relation link and the precision notices.
- **Legend**: zone colours, supported modes, origin/transfer/destination marks,
  approximate-terminal mark, and the "no line without geometry" rule.
- **Route Finder integration** (both directions):
  - *Route Finder → Map*: "View on map" on each direct route card, "View journey
    on map" on each transfer card, and "View this search on the map" in the
    results header. The hand-off carries origin, destination, the selected route
    or the two transfer legs, and the map re-runs the same documented match.
  - *Map → Route Finder*: "Open in Route Finder" (direct route) and "Open this
    leg in Route Finder" (transfer legs) pre-select the municipalities and run
    the search; same-municipality local crossings stay on the map because the
    finder requires two different municipalities.
- **Responsive layout**: map above the detail panel on narrow screens, two-column
  layout from `lg`; the navigation collapses to the drawer until `lg` so all six
  destinations fit.

## 6. Validation and tests

```bash
npm run validate:data   # dataset + geo snapshot validation
npm test                # 164 tests, including 35 Phase 5 tests
npm run lint            # strict TypeScript
npm run build           # production bundle
```

`validateMapGeoData` runs both in `npm run validate:data` and in the test suite.
It checks:

- exactly one feature for each of the 18 municipality ids, with matching names;
- unique, positive OSM relation ids and canonical relation URLs;
- closed rings with at least four coordinate pairs;
- every coordinate and label point inside the Antique guard box;
- valid dataset bbox;
- OSM source, ODbL licence, attribution, licence URL and fetch date in metadata.

The Phase 5 tests additionally prove that:

- demo routes and demo terminals never reach map data;
- only the three supported modes are drawn, with taxis/vans/tricycles excluded
  for the documented reasons;
- terminal records without coordinates never claim exact precision;
- a route without geometry produces no line, and invalid/malformed geometry is
  rejected rather than repaired;
- a valid recorded `LineString` is drawn as-is (no smoothing or snapping);
- transfer visuals mark missing leg geometry and do not join the legs with an
  invented connector;
- search results never invent landmark or terminal coordinates;
- Route Finder hand-offs select the requested route or the exact two legs, apply
  the mode filter, and invent nothing for unknown ids.

## 7. Known limitations

- The background is raster OSM; no offline tile bundle is shipped.
- Municipal boundaries are simplified and may include municipal waters.
- Municipality markers are label points, not official poblacion coordinates.
- No terminal, landmark, boarding-point, stop or route geometry is recorded yet;
  the map says so on screen instead of filling the gaps.
- Records that share a municipality point (Culasi has two ferry terminals) stack
  on that point. Reach them through the municipality panel or search rather than
  by clicking an obscured pin.
- Boundaries and label points are a snapshot; OSM may have changed since
  `metadata.fetched_on`.
- The map is read-only. Editing or adding records stays a dataset/fieldwork task.

See also [known-gaps.md](./known-gaps.md) and
[Geographic data collection](./DATA_COLLECTION.md).
