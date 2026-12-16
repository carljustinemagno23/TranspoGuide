# Documentation

| Document | Contents |
|---|---|
| [SCHEMA_V2.md](./SCHEMA_V2.md) | Field-by-field schema v2 reference, verification model, relationships, validation rules, migration overview |
| [VERIFICATION.md](./VERIFICATION.md) | The three independent verification dimensions, their states and the rules for changing them |
| [VALIDATION.md](./VALIDATION.md) | Zod + relational validation rules, severities, how to run them, negative tests |
| [MIGRATION.md](./MIGRATION.md) | What the v1 → v2 migration changes, its guarantees, and how to roll forward |
| [DATA_COLLECTION.md](./DATA_COLLECTION.md) | Geographic fieldwork templates and collection rules |
| [ROUTE_FINDER.md](./ROUTE_FINDER.md) | Phase 3 route matching, transfers, filters and missing-data rules |
| [CHATBOT.md](./CHATBOT.md) | Phase 4 intent catalog, keyword/synonym dictionary, multilingual responses, matching pipeline, database integration, UI and testing report |
| [api/DATA_API.md](./api/DATA_API.md) | Read-only Netlify Function data API: endpoints, filters, local use and deploy notes |
| [supabase/SETUP.md](./supabase/SETUP.md) | Phase 8.1 Supabase connection: env vars, project, client, security rules |
| [database/SCHEMA_DESIGN.md](./database/SCHEMA_DESIGN.md) | Phase 8.2 normalized PostgreSQL schema design |
| [database/ROLLBACK.md](./database/ROLLBACK.md) | Phase 8.2 schema and data rollback |
| [database/MIGRATION_VALIDATION_REPORT.md](./database/MIGRATION_VALIDATION_REPORT.md) | Phase 8.2 migration validation report |
| [known-gaps.md](./known-gaps.md) | Exactly what the dataset does not know yet |
| [data-collection/](./data-collection/) | CSV templates: municipality coordinates, terminal coordinates, municipalities without terminals |
| [preview/](./preview/) | Interactive design previews (route finder) |

## Quick facts (schema v2)

- 18 municipalities, 6 transportation types, 22 routes (21 production + 1 demo).
- 15 verified corridors, **0** verified operational details, **0** verified fares.
- 8 terminals in 5 municipalities; 13 municipalities have none.
- Every coordinate, barangay, distance, travel time, geometry and structured
  contact field is `null`, awaiting fieldwork.
- Validation runs at startup and fails loudly on broken data.

```bash
npm run validate:data   # dataset check
npm test                # automated tests
npm run lint            # strict TypeScript
npm run build           # production bundle
```
