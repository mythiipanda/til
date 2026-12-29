# TDILEARNED

[Open TDILEARNED](https://til-seven.vercel.app) · [Research pipeline](backend/app/services/research_graph.py) · [Interactive canvas](components/canvas/KnowledgeCanvas.tsx)

TDILEARNED turns a question into an interactive mind map. Follow a branch to read the story, check its sources or ask a follow-up. Pin useful answers to the map and export it as a PNG.

**Try the Fermi paradox.** Pick the telescope on the homepage, then follow the branch about the Great Filter. Ask how it could explain the silence from other civilizations.

[![TDILEARNED topic search and four illustrated starting points](screenshots/home.png)](https://til-seven.vercel.app)

## How a question becomes a map

1. **Choose a starting point.** The [topic browser](components/browse/HubBrowser.tsx) distinguishes existing maps from topics that need research. A [batch job](backend/app/services/precompute.py) prepared 1,000 maps so readers can open them without waiting for inference.
2. **Research a new question.** A [LangGraph workflow](backend/app/services/research_graph.py) breaks it into research angles. Parallel workers search the web and Wikipedia. The graph combines their findings, extracts references and writes a story with related topics.
3. **Show the work.** [FastAPI](backend/app/api/endpoints.py) streams search activity, sources and map nodes over server-sent events. [Zustand](lib/store/useMindMapStore.ts) updates the React Flow canvas and saves the map and its stories in the browser.
4. **Follow a thread.** The [chat agent](backend/app/services/chat_agent.py) uses the selected topic, recent conversation and available source material to answer follow-ups. Readers can pin an answer with its citations, copy a story as Markdown or share a public map through Supabase.

## Run locally

Use Node.js 22, npm, Python 3.11+ and [uv](https://docs.astral.sh/uv/). From the repository root, install the frontend dependencies and copy the configuration template.

```sh
npm ci
cp .env.example .env.local
```

Set `CEREBRAS_API_KEY` in `.env.local` for live research. Leave both Supabase settings blank for local storage, or configure a project with the [database schema](lib/supabase/schema.sql) for sign-in, cloud saves and public links. The production catalog is stored separately from the source code.

Start the API in one terminal.

```sh
cd backend
uv sync --locked
uv run uvicorn app.main:app --reload --port 8000
```

In a second terminal, run `npm run dev` from the repository root. Open [the app](http://localhost:3000) or browse the [interactive API reference](http://127.0.0.1:8000/docs).

## Checks

```sh
npm run typecheck
npm test
npm run build

cd backend
uv run ruff check app tests
uv run mypy app
uv run pytest -q
```

The [frontend tests](components/canvas/LandingState.test.tsx) cover exact topic matches, interrupted research and restoring a saved story. The [backend tests](backend/tests) exercise the research graph, source citations, provider selection and streaming endpoints.

## Deployment

The Next.js frontend runs on Vercel and FastAPI runs on Azure App Service. The [API gateway](cloudflare/api-gateway/src/index.ts) limits requests and the [media proxy](cloudflare/src/index.ts) caches images. To deploy your own copy, point `NEXT_PUBLIC_BACKEND_URL` at your API or gateway and `NEXT_PUBLIC_CF_PROXY_URL` at your media worker.

## License

MIT

## Illustration credits

The discovery page uses public-domain line drawings from Wikimedia Commons. Pearson Scott Foresman supplied the [radio telescope](https://commons.wikimedia.org/wiki/File:Radio_Telescope_(PSF).png), [emu](https://commons.wikimedia.org/wiki/File:Emu_(PSF).png) and [trireme](https://commons.wikimedia.org/wiki/File:Trireme_Ship_(PSF).png). The [printing press](https://commons.wikimedia.org/wiki/File:NIE_1905_Printing_-_old_common_press.jpg) comes from the 1905 *New International Encyclopædia*.
