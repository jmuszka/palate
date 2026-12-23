# Palate

Every word has a journey. **Palate** is an interactive etymology explorer and language atlas — trace the roots, meanings, and geographic paths of English words. [EtymoMap](https://etymomap.com) is the live deployment.

## Features

- **Etymology tree** — Interactive graph visualization showing a word's ancestral lineage, built with React Flow and ELK.js. Click any node to explore that word's own etymology.
- **Language family sunburst chart** — See the proportional breakdown of a word's linguistic heritage (Germanic, Latin, Greek, etc.).
- **Interactive map** — MapLibre-powered globe renders the geographic regions where each ancestor language was spoken.
- **IPA pronunciation** — Phonetic transcription for each word.
- **Prose history** — Readable etymology narrative sourced from Etymonline.
- **Autocomplete search** — Search any of over 100,000 English words with instant prefix matching.
- **Blog** — Markdown articles fetched from the backend, with inline map markers that highlight geographic regions on the map as you read.
- **Glossary, changelog & about pages** — Static content rendered from JSON files in `src/content/`.
- **Feedback form** — Submits user feedback via Web3Forms.
- **SEO** — Per-page titles, descriptions, canonical URLs, Open Graph tags and JSON-LD, plus a build-time `sitemap.xml` and `robots.txt`.
- **Content Security Policy** — A CSP `<meta>` tag is injected into `index.html` at build time, allowing the configured backend URL.
- **Error handling** — A top-level error boundary and toast notifications for failed API requests.
- **Responsive layout** — Draggable split between map and content; adapts from desktop to mobile.

## Tech Stack

| Layer                | Technology                     |
| -------------------- | ------------------------------ |
| Framework            | React 19                       |
| Build tool           | Vite 8                         |
| Language             | TypeScript 6                   |
| Routing              | React Router v7                |
| Data fetching        | SWR                            |
| Styling              | Tailwind CSS v4                |
| Graph rendering      | @xyflow/react (React Flow)     |
| Graph layout         | ELK.js (Eclipse Layout Kernel) |
| Maps                 | MapLibre GL JS + Turf          |
| Charts               | Nivo (sunburst)                |
| Markdown             | react-markdown                 |
| Icons                | lucide-react                   |
| Testing              | Vitest + Testing Library       |
| Linting & formatting | oxlint + oxfmt                 |
| CI                   | GitHub Actions (Bun)           |

## Project Structure

```
src/
├── main.tsx                  # App entry point, providers & route definitions
├── index.css                 # Tailwind imports & global styles
├── components/
│   ├── BackButton.tsx        # Back navigation button
│   ├── ContentPanel.tsx      # Scrollable content wrapper & context provider
│   ├── ErrorBoundary.tsx     # Top-level error boundary
│   ├── EtymologyTree.tsx     # React Flow + ELK.js graph visualization
│   ├── FamilySunburst.tsx    # Language family sunburst chart
│   ├── Header.tsx            # Site header with responsive navigation
│   ├── Layout.tsx            # Responsive split layout with draggable divider
│   ├── Map.tsx               # MapLibre GL map with GeoJSON overlays
│   └── Toast.tsx             # Toast notification provider
├── pages/
│   ├── App.tsx               # Home page: search, suggestions, intro
│   ├── AboutPage/AboutPage.tsx
│   ├── Attributions/Attributions.tsx
│   ├── BlogPage/BlogPage.tsx
│   ├── BlogArticlePage/BlogArticlePage.tsx
│   ├── ChangelogPage/ChangelogPage.tsx
│   ├── ComingSoon/ComingSoon.tsx
│   ├── FeedbackPage/FeedbackPage.tsx
│   ├── GlossaryPage/GlossaryPage.tsx
│   └── WordPage/WordPage.tsx # Word detail: etymology tree, sunburst, map, IPA, history
├── lib/
│   ├── blog.ts               # Blog article types & date formatting
│   ├── etymologyTree.ts      # Etymology graph construction
│   ├── familyTree.ts         # Sunburst arc layout & family colors
│   ├── fetcher.ts            # SWR fetcher (adds bearer token) & ApiError
│   ├── geoMarkers.ts         # Parses inline map markers in blog content
│   ├── mapGeometry.ts        # Map geometry helpers
│   ├── seo.ts                # useSEO hook & site metadata
│   └── toast.ts              # Toast dispatch helper
├── content/                  # Static page content (about, attributions, changelog, glossary, home)
│   └── *.json
├── hooks/
│   └── useIsMobile.ts        # Responsive breakpoint hook
└── test/                     # Vitest test suites & setup
```

## Routes

| Path                   | Component         | Description                                 |
| ---------------------- | ----------------- | ------------------------------------------- |
| `/`                    | `App`             | Home page with word search                  |
| `/words/:word`         | `WordPage`        | Word detail (supports `?lang=` query param) |
| `/about`               | `AboutPage`       | About page                                  |
| `/blog/articles`       | `BlogPage`        | Blog article list                           |
| `/blog/articles/:slug` | `BlogArticlePage` | Individual blog article                     |
| `/games`               | `ComingSoon`      | Games (placeholder)                         |
| `/attributions`        | `Attributions`    | Data source credits                         |
| `/feedback`            | `FeedbackPage`    | Feedback form                               |
| `/changelog`           | `ChangelogPage`   | Release notes                               |
| `/glossary`            | `GlossaryPage`    | Glossary of terms                           |

## Getting Started

### Prerequisites

- [Bun](https://bun.sh) (recommended) or Node.js 20+
- A running instance of the [Larynx](https://github.com/anomalyco/larynx) backend API

### Setup

```bash
# Clone the repository
git clone <repo-url>
cd palate

# Install dependencies
bun install

# Configure environment variables
cp .env.example .env
# Edit .env and fill in the variables (see Environment Variables below)

# Start the dev server
bun run dev
```

The dev server starts at `http://localhost:5173` with HMR enabled.

### Build

```bash
bun run build      # Type-check + production build
bun run preview    # Preview the production build locally
```

When `VITE_SITE_URL` is set, the build also writes `sitemap.xml` and `robots.txt` to `dist/`. The build injects a Content Security Policy `<meta>` tag into `index.html` that permits connections to `VITE_SERVER_URL`, Web3Forms and the CARTO basemap tiles.

### Testing

```bash
bun run test            # Run the test suite once (Vitest)
bun run test:watch      # Run tests in watch mode
bun run test:coverage   # Run tests with V8 coverage (text + HTML report)
```

Tests run in a jsdom environment with Testing Library; they live in `src/test/`.

### Linting & Formatting

```bash
bun run lint           # oxlint
bun run format:write   # oxfmt (write)
bun run format:check   # oxfmt (check only)
```

A pre-commit hook (Husky) runs linting and formatting automatically. CI runs the build, tests, lint and format check on every push and pull request to `master`.

## API

Palate expects a backend API (referred to as **Larynx**) at the URL configured in `VITE_SERVER_URL`. The following endpoints are used:

| Endpoint                             | Used by                                            |
| ------------------------------------ | -------------------------------------------------- |
| `GET /api/v1/words?prefix={query}`   | Search autocomplete                                |
| `GET /api/v1/words/{word}/etymology` | Etymology tree + family chart + map geometry + IPA |
| `GET /api/v1/words/{word}/history`   | Prose etymology                                    |
| `GET /api/v1/blog/articles`          | Blog article list                                  |
| `GET /api/v1/blog/articles/{slug}`   | Blog article content                               |

The word endpoints accept an optional `?lang=` query parameter for language-specific results. Blog articles may embed map markers of the form `{/some/endpoint}`; the backend path inside the braces is fetched for GeoJSON to display on the map.

### Authentication

Every API request includes an `Authorization` header carrying a client-level bearer token:

```
Authorization: Bearer <token>
```

Set the token via the `VITE_BEARER_TOKEN` environment variable. The backend (Larynx) requires an approved bearer token on each request, so requests made without a valid token are rejected. This is a single, shared client credential — not per-user authentication — and it must be present on every call.

## Data Sources

- **Wiktionary** — Word database & etymological relationships
- **Etymonline** — Prose etymology narratives
- **Glottolog** — Language family hierarchy (Max Planck Institute)
- **Glottography** — GeoJSON spatial data for language regions
- **CARTO Positron** — Basemap tiles

See the [Attributions](/attributions) page for details.

## Environment Variables

| Variable               | Required | Description                                                         |
| ---------------------- | -------- | ------------------------------------------------------------------- |
| `VITE_SERVER_URL`      | Yes      | Base URL of the Larynx backend API                                  |
| `VITE_BEARER_TOKEN`    | Yes      | Bearer token sent on every API request                              |
| `VITE_WEB3_ACCESS_KEY` | No       | Web3Forms access key for the feedback form                          |
| `VITE_SITE_URL`        | No       | Public site URL for canonical URLs, Open Graph tags and sitemap.xml |
