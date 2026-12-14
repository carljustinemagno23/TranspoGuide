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
