<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# TranspoGuide

Multilingual transportation directory and rule-based FAQ chatbot covering the 18
municipalities of Antique Province, Philippines (English, Filipino, Kinaray-a).

## Run Locally

**Prerequisites:** Node.js 22+

1. Install dependencies:
   `npm install`
2. Run the app:
   `npm run dev` (http://localhost:3000)

No API key is required — the chatbot engine is fully deterministic and runs in
the browser.

## Deploy on Netlify

The site is a static Vite SPA. `netlify.toml` already sets the build command,
output directory, Node version, SPA fallback, and cache headers.

1. Netlify → **Add new site** → **Import an existing project** → GitHub →
   `carljustinemagno23/TranspoGuide`
2. Leave the detected settings as-is (`netlify.toml` overrides them)
3. **Deploy** — every push to `main` redeploys automatically

Build locally to verify before pushing: `npm run build` (output in `dist/`).

## Checks

```bash
npm run lint          # TypeScript (strict)
npm run validate:data # Zod + relational validation of every dataset
npm test              # automated data, verification and chatbot tests
npm run build         # production bundle
```

The app validates all datasets at startup. A broken foreign key, duplicate
identifier or malformed record fails loudly instead of rendering an empty card.

## Data model

Datasets live in `src/data/*.json` and follow **schema v2**, which records three
independent verification dimensions (corridor, operational, tariff) instead of a
single "Verified" badge. See:

- [Schema v2](docs/SCHEMA_V2.md)
- [Verification rules](docs/VERIFICATION.md)
- [Validation](docs/VALIDATION.md)
- [Migration process](docs/MIGRATION.md)
- [Geographic data collection](docs/DATA_COLLECTION.md)
- [Known gaps](docs/known-gaps.md)

No transportation fact, coordinate or contact detail in this repository is
invented. Unknown values are `null` and are tracked in
`docs/known-gaps.md`.

