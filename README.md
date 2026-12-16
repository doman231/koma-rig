<div align="center">

# KomaRig

**AI-powered 2D character layer decomposition, real-time rigging and physics workbench**

[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-7-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)](https://vite.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Gemini](https://img.shields.io/badge/Model-Gemini_Nano_Banana_3-4285F4?logo=googlegemini&logoColor=white)](https://ai.google.dev/)
[![License: MIT](https://img.shields.io/badge/License-MIT-22C55E.svg)](./LICENSE)

<br />

![KomaRig main studio](./docs/screenshots/hero-studio.png)

</div>

> English-only personal fork of [haskaomni/koma-rig](https://github.com/haskaomni/koma-rig).

---

## Overview

**KomaRig** (from the Japanese animation term *koma*, "frame", plus *rig*) is an open-source web workbench for anime character art and virtual avatars.

Upload a static 2D character illustration, or generate a transparent-background portrait from a prompt, and KomaRig uses **Gemini Nano Banana 3** to split it into pixel-aligned RGBA layers (hair, twin-tails, head base, eyes, closed-eye and open-mouth variants, eyebrows, body). The layers are then driven in the browser by real-time mesh deformation and a spring physics engine, and can be exported as a structured rig bundle.

> **Works without an API key.** Three pre-decomposed demo characters are built in, and a local silhouette decomposer runs entirely in the browser, so head tracking, hair physics, expressions and landmark calibration can all be tried with no key.

Demo recording (994×1080, 30 fps, 11.9 s): [docs/koma-rig-promo.mp4](./docs/koma-rig-promo.mp4)

---

## Features

* **AI character generation and decomposition**
  * Upload, drag and drop, or paste (`Ctrl+V` / `⌘V`) character art, or generate a transparent-background character from a prompt.
  * Two decomposition modes:
    1. **Nano Banana 3 auto-decompose** (up to 12 layers): structure, facial and expression layers extracted in parallel, pixel-aligned 1:1, with occluded areas filled in and an automatic alignment check.
    2. **Local silhouette preview** (no API key): detects the character outline and neck position in the browser and binds basic physics sway.
* **Real-time 2.5D mesh deformation and physics stage**
  * Three-axis head rotation (`AngleX / AngleY / AngleZ`), gaze tracking, auto blink, breathing, pointer follow and click-to-bounce.
  * Spring physics for twin-tails and long hair, ambient wind, and body sway.
  * Expression presets (**Normal / Tsun / Blush / Wink / Surprised / Sleepy**) and motion presets (**Nod / Tilt / Talk / Breeze / Bounce**).
  * Five stage backdrops: **Paper**, **Checker**, **Chroma** green, **Ink Dark** and **Alpha** (transparent, for OBS).
* **Lip-sync, recording and OBS**
  * Drive the mouth from a live microphone or a local audio file.
  * Record the stage to a tightly framed video file.
  * OBS clean mode hides all UI; copy a ready-made Browser Source URL (`?obs=1&bg=transparent|chroma&preset=rose|gothic|cyber`).
* **Landmark calibration and layer management**
  * Show each part's deformation mesh, and highlight a part's mesh by hovering its layer.
  * Drag pins to calibrate the eyes, head center, mouth, neck pivot, hair roots and bust physics point.
  * Toggle parts, reorder them, and redraw a single part with AI.
* **Local history and bundle import / export**
  * Uploaded source images and decomposed or imported characters are saved to browser IndexedDB and **restored on reload**, with switching, search, rename and delete.
  * Export a character as a `.zip` bundle (`rig.model.json` + `source.png` + transparent RGBA part PNGs), as a grouped multi-layer `.psd` for Photoshop / Live2D Cubism, or export **all history** as one backup (`komarig_history_*.zip`).
  * Import `.zip` bundles or history backups from the Import button or by drag and drop.

---

## Screenshots

<table>
  <tr>
    <td width="50%">
      <img src="./docs/screenshots/mesh-calibration.png" alt="Mesh deformation and landmark calibration" />
      <p align="center"><b>Live mesh deformation and landmark calibration</b></p>
    </td>
    <td width="50%">
      <img src="./docs/screenshots/ink-stage.png" alt="Ink Dark stage with an expression preset" />
      <p align="center"><b>Ink Dark backdrop, Blush expression and the parameter inspector</b></p>
    </td>
  </tr>
  <tr>
    <td colspan="2">
      <img src="./docs/screenshots/ai-creator.png" alt="AI character generation and decomposition studio" />
      <p align="center"><b>AI character generation and auto-decomposition studio</b></p>
    </td>
  </tr>
</table>

---

## Quick start

### Requirements

* Node.js `>= 20`
* npm `>= 10`

### 1. Clone and install

```bash
git clone https://github.com/doman231/koma-rig.git
cd koma-rig
npm install
```

### 2. Configure environment variables (optional)

You can enter keys in the **API Setup** dialog in the app (top right), or set them once on the server with `.env`:

```bash
cp .env.example .env
```

Edit `.env` as needed:

```env
# Provider: relay (VibeShell or any OpenAI-compatible relay) or google (official Gemini API)
API_PROVIDER=relay

# Option 1: VibeShell (default) or another OpenAI-compatible relay
API_BASE_URL=https://vibeshell.ai/v1
RELAY_API_KEY=your_relay_api_key

# Option 2: official Google Gemini API (https://aistudio.google.com/apikey)
GEMINI_API_KEY=your_gemini_api_key

# Optional: custom image and vision model IDs
IMAGE_MODEL=
# If the vision model (landmark detection) fails, the server falls back to
# deepseek/deepseek-v4.1-flash-1017, so an unsupported model ID does not abort a decomposition.
VISION_MODEL=
# Relay only: multi-layer decomposition model (auto-set on VibeShell)
LAYER_MODEL=

# API server port. The Vite dev proxy forwards /api to 3001.
PORT=3001

# Upstream concurrency guard: relays cap simultaneous image jobs and answer 429 above the cap.
# Max simultaneous upstream image requests (hard ceiling 2; can only be lowered)
UPSTREAM_MAX_CONCURRENCY=2
# Max retries on 429 / 5xx / network errors
UPSTREAM_MAX_ATTEMPTS=5
# Retry backoff base in ms (doubles per attempt with jitter, capped at 30 s)
UPSTREAM_RETRY_BASE_MS=2000
```

### 3. Start the dev servers

```bash
npm run dev
```

The frontend runs at `http://localhost:5173` and the API server at `http://localhost:3001`.

### 4. Build and run in production (Node.js)

```bash
npm run build
npm start
```

In production, Express serves the static `dist/` build and the `/api/*` routes from one process (set the port with `--port 9000` or the `PORT` variable).

> A decomposition sends several image jobs to the relay at once. Upstreams usually cap concurrency (429 / `concurrency limit` above the cap), so the server holds **at most 2 requests in flight** (`UPSTREAM_MAX_CONCURRENCY`, hard ceiling 2) and retries 429 / 5xx / network errors with exponential backoff. A failed layer is skipped; it does not abort the whole decomposition.

### 5. Deploy to Cloudflare Workers

The repo includes a **Cloudflare Workers + Static Assets** adapter ([`worker/index.ts`](./worker/index.ts) + [`wrangler.jsonc`](./wrangler.jsonc)):

* Static assets and the preset models are served from Cloudflare's edge and do not consume Worker invocations.
* The `/api/*` routes (including the SSE stream from `/api/decompose`) run on Workers and reuse the core logic in `server/nanoBanana.ts`.
* The default is **bring your own key**: users enter their own key in API Setup, so no shared key needs to live on the server.
* `wrangler.jsonc` has no custom domain, so it deploys to your `*.workers.dev` address. Add a `routes` entry to use your own domain.

```bash
# Log in to Cloudflare (or set CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID)
npx wrangler login

# Build the frontend and deploy
npm run deploy:cf

# Optional: set a server-side default key
npx wrangler secret put RELAY_API_KEY
# or
npx wrangler secret put GEMINI_API_KEY
```

The GitHub Actions workflow in `.github/workflows/deploy-cf.yml` typechecks and builds on every push to `main`, and deploys only when the `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` repository secrets are set.

---

## Bundle format

**Export** produces `<avatar_name>_parts.zip`. **Import** (or dropping the `.zip` on the history drawer) restores it as-is. History backups (`komarig_history_*.zip`) are imported the same way.

```text
<avatar_name>_parts.zip
├── rig.model.json          # KomaRig rig description (schema: komarig/v1)
├── source.png              # Original transparent-background character art
└── parts/
    ├── 14_twin_tail_l.png  # Transparent RGBA part layers, numbered by zIndex
    ├── 15_twin_tail_r.png
    ├── 25_body.png
    ├── 40_head_base.png
    └── ...
```

`rig.model.json` holds the canvas size, face and physics landmark coordinates (`landmarks`), and per-part metadata (`zIndex`, `depth`, `pivot`, `followHead`, `physicsWeight`, `meshCols` / `meshRows`), so the rig can be reused in other 2D rendering pipelines.

> **External player.** A `komarig/v1` bundle (or a layered `public/presets/` directory) can be dropped into the open-source WebGL2 [LivLiv Player](https://github.com/livliv-dev/player) [import page](https://livliv-dev.github.io/player/example/import.html) (`@livliv-dev/player/import`, Apache-2.0) for playback, audio / text lip-sync and MediaPipe face capture, or exported as a `.livliv` file.

---

## Project structure

```text
koma-rig/
├── docs/                      # README screenshots and demo recording
├── public/presets/gothic/     # Built-in "Gothic Twin-Tail Girl" 12-layer demo assets
├── public/presets/cyber/      # Built-in "Cyber Silver-Haired Girl" 10-layer demo assets
├── public/presets/rose/       # Built-in "Rose Gothic Girl" 12-layer demo assets
├── server/
│   ├── index.ts               # Node.js Express API server (local dev and self-hosting)
│   └── nanoBanana.ts          # Gemini SDK + OpenAI-compatible relay adapter and decomposition pipeline
├── worker/
│   └── index.ts               # Cloudflare Workers API entry (with SSE streaming)
├── wrangler.jsonc             # Cloudflare Workers + Static Assets config
├── src/
│   ├── components/
│   │   ├── Live2DStage.tsx    # Interactive WebGL rig stage and landmark pin calibration
│   │   ├── PartsLayerRail.tsx # Left part-layer stack (visibility, highlight, single-part redraw)
│   │   ├── ParamSidebar.tsx   # Right rig / expression / physics parameter inspector
│   │   ├── HistoryDrawer.tsx  # Local history drawer and bulk import / export
│   │   ├── CreatorModal.tsx   # AI art generation and decomposition wizard
│   │   └── ApiSettingsModal.tsx # Provider settings and connection test
│   ├── engine/
│   │   ├── live2dRenderer.ts  # Real-time 2.5D WebGL mesh deformation renderer
│   │   ├── physics.ts         # Hair / body spring physics, breathing and blinking
│   │   ├── organicIdle.ts     # Always-on idle sway
│   │   ├── localDecomposer.ts # Local no-key silhouette decomposer
│   │   ├── presets.ts         # Expression, motion and prompt presets
│   │   ├── defaultPreset.ts   # Built-in preset registry and default demo model
│   │   └── rosePreset.ts      # "Rose Gothic Girl" model, landmarks and physics parameters
│   ├── i18n/
│   │   ├── strings.ts         # UI string table (English)
│   │   └── index.ts           # String lookup helpers (`useI18n`)
│   ├── services/
│   │   ├── api.ts             # Frontend API client and local provider settings
│   │   └── historyStorage.ts  # IndexedDB character history and source-image storage
│   ├── types/rig.ts           # Core type definitions
│   └── utils/
│       ├── rigArchive.ts      # Single-character and history-backup ZIP / JSON import and export
│       ├── psdExport.ts       # Multi-layer PSD export
│       ├── partRegistration.ts # Part alignment checks and head close-up cropping
│       ├── audioLipSync.ts    # Microphone / audio-file lip-sync
│       └── stageRecorder.ts   # Stage video recording
├── .env.example
├── index.html
├── package.json
└── vite.config.ts
```

---

## Tech stack

* **Frontend**: React 19 · TypeScript · Vite 8 · Tailwind CSS 4 · Lucide Icons · JSZip · ag-psd
* **Rendering and physics**: WebGL mesh deformation + spring-damper physics
* **Backend**: Express 5 · Server-Sent Events (SSE) · `@google/genai`

---

## License and notices

* Released under the [MIT License](./LICENSE). Original work by [haskaomni](https://github.com/haskaomni/koma-rig).
* *Live2D* is a registered trademark of Live2D Inc. KomaRig is an independent open-source 2D decomposition and Live2D-style rigging workbench and is not affiliated with Live2D Inc.
