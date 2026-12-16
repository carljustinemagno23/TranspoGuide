# TranspoGuide Antique — Route Finder (Phase 6)

The Routes page searches recorded corridors between any two of Antique's 18 municipalities. It is built on `src/services/routeFinderService.ts`. See [`docs/ROUTE_FINDER.md`](../ROUTE_FINDER.md) for the matching rules and [`ROUTE_ENGINE.md`](./ROUTE_ENGINE.md) for the engine summary.

## URL search state

The submitted search is kept in the page URL, so a result can be refreshed, shared and navigated with Back and Forward.

| Parameter | Meaning | Example |
|---|---|---|
| `origin` | Origin municipality id | `MUN-12` |
| `destination` | Destination municipality id | `MUN-06` |
| `type` | Transportation type id, or `all` | `TYPE-BUS` |
| `direct` | Show direct routes (`1` or `0`) | `1` |
| `transfers` | Show routes with transfers (`1` or `0`) | `1` |
| `verified` | Verified corridors only (`1` or `0`) | `0` |
| `fare` | Has a fare record (`1` or `0`) | `0` |
| `schedule` | Has a schedule record (`1` or `0`) | `0` |
| `route` | Optional result key to open one route or transfer detail (`<route_id>:<forward\|reverse>`, transfer keys join two leg keys with `>`) | `RTE-SJB-CUL-BUS:forward` |

Example: `/routes?origin=MUN-12&destination=MUN-06&type=all&direct=1&transfers=1&verified=0&fare=0&schedule=0`

Rules:

- A URL with both `origin` and `destination` runs the search on load.
- A URL with one endpoint restores the form and lets validation ask for the missing endpoint.
- The first search on page load replaces the URL entry; later searches add a browser history entry.
- Clear search removes the query string.
- Unknown parameters are ignored. Missing or invalid filter flags fall back to defaults.
- The current page navigation in `App.tsx` is state-based. The Route Finder updates `window.location.search` on its own page, and opening a URL with origin/destination or route parameters starts on the Routes page.

## Search and filters

- Origin and destination use searchable comboboxes that cover all 18 municipalities, grouped by zone. Typing matches recorded names, aliases and zone names only.
- Each result card has "Open direct link". It adds the `route` parameter to the URL and shows only that result. "Show all results" returns to the previous result entry or replaces the URL when the detail link was opened directly, and removes the parameter. An unknown `route` value shows a notice and the full result list.
- Swap exchanges origin and destination.
- Quick picks and the documented-corridor browse list run a search.
- Transportation type buttons show only types with recorded routes.
- Result filters: direct routes, transfers, verified corridors only, has fare record, has schedule record.
- Duplicate search prevention: the Search button is disabled when the draft query equals the displayed query.
- Loading, empty, invalid and error states are separate.

## Missing data

Missing values are labelled, never estimated: `No fare record`, `Fare not verified`, `No schedule record`, `Departure times are unavailable`, `Not recorded`, `No structured intermediate stops recorded`, `No terminal record for {mode} in {municipality}`.

## Tests

`src/tests/routeFinder.test.ts` covers matching, transfers, filters, directions and all 324 ordered municipality pairs.
`src/tests/phase6RouteUrl.test.ts` covers URL serialisation, parsing, defaults, partial state and round-trips.
