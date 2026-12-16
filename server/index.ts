import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  type ProviderConfig,
  getProviderConfigError,
  formatUpstreamError,
  hasServerApiKey,
  resolveEffectiveModels,
  resolveProviderConfig,
  testProviderConnection,
  generateCharacterWithNanoBanana3,
  isolateCharacterBackground,
  detectCharacterLandmarks,
  decomposeCharacterPipeline,
  regenerateSinglePartByRole,
} from './nanoBanana.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DIST_DIR = path.resolve(__dirname, '../dist');

function parsePortArg(): number {
  const idx = process.argv.indexOf('--port');
  if (idx !== -1 && process.argv[idx + 1]) {
    const parsed = Number(process.argv[idx + 1]);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  return Number(process.env.PORT || 3001);
}

const providerConfigFor = (req: express.Request): ProviderConfig =>
  resolveProviderConfig((name) => req.header(name), process.env, req.body);

const app = express();
const PORT = parsePortArg();

app.use(cors());
app.use(express.json({ limit: '40mb' }));

app.get('/api/health', (req, res) => {
  const cfg = providerConfigFor(req);
  const resolved = resolveEffectiveModels(cfg);

  res.json({
    ok: true,
    provider: cfg.provider,
    model: resolved.imageModel,
    layerModel: resolved.layerModel,
    visionModel: resolved.visionModel,
    hasServerKey: hasServerApiKey(process.env),
    hasKey: Boolean(cfg.apiKey),
  });
});

app.post('/api/test-connection', async (req, res) => {
  const cfg = providerConfigFor(req);
  const configError = getProviderConfigError(cfg);
  if (configError) {
    res.status(400).json({ ok: false, error: configError });
    return;
  }

  try {
    const result = await testProviderConnection(cfg);
    res.json(result);
  } catch (err: any) {
    console.error('[API /test-connection]', err);
    res.status(500).json({
      ok: false,
      error: formatUpstreamError(err, 'Connection test failed. Check the Base URL, API key and model names.'),
    });
  }
});

app.post('/api/generate-character', async (req, res) => {
  const cfg = providerConfigFor(req);
  const configError = getProviderConfigError(cfg);
  if (configError) {
    res.status(401).json({ error: configError });
    return;
  }

  const { prompt, aspectRatio, imageSize } = req.body || {};
  if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
    res.status(400).json({ error: 'Enter a character description prompt.' });
    return;
  }

  try {
    const result = await generateCharacterWithNanoBanana3(cfg, {
      prompt: prompt.trim(),
      aspectRatio: aspectRatio || '3:4',
      imageSize: imageSize || '1K',
    });
    res.json(result);
  } catch (err: any) {
    console.error('[API /generate-character]', err);
    res.status(500).json({
      error: formatUpstreamError(err, 'Character generation failed. Check the API settings, your credits and the network connection.'),
    });
  }
});

app.post('/api/remove-background', async (req, res) => {
  const cfg = providerConfigFor(req);
  const configError = getProviderConfigError(cfg);
  if (configError) {
    res.status(401).json({ error: configError });
    return;
  }

  const { imageUrl, imageSize } = req.body || {};
  if (!imageUrl || typeof imageUrl !== 'string') {
    res.status(400).json({ error: 'Missing image data.' });
    return;
  }

  try {
    const transparentImageUrl = await isolateCharacterBackground(cfg, imageUrl, imageSize || '1K');
    res.json({ imageUrl: transparentImageUrl });
  } catch (err: any) {
    console.error('[API /remove-background]', err);
    res.status(500).json({ error: err?.message || 'Background removal failed.' });
  }
});

app.post('/api/detect-landmarks', async (req, res) => {
  const cfg = providerConfigFor(req);
  const configError = getProviderConfigError(cfg);
  if (configError) {
    res.status(401).json({ error: configError });
    return;
  }

  const { imageUrl } = req.body || {};
  if (!imageUrl) {
    res.status(400).json({ error: 'Missing image data.' });
    return;
  }

  try {
    const result = await detectCharacterLandmarks(cfg, imageUrl);
    res.json(result);
  } catch (err: any) {
    console.error('[API /detect-landmarks]', err);
    res.status(500).json({ error: err?.message || 'Landmark detection failed.' });
  }
});

app.post('/api/decompose', async (req, res) => {
  const cfg = providerConfigFor(req);
  const configError = getProviderConfigError(cfg);
  if (configError) {
    res.status(401).json({ error: configError });
    return;
  }

  const {
    imageUrl,
    imageSize = '1K',
    removeBgFirst = false,
    aspectRatio,
    precomputedLandmarks,
    precomputedHasTwinTails,
    headRoi,
  } = req.body || {};
  if (!imageUrl || typeof imageUrl !== 'string') {
    res.status(400).json({ error: 'Missing source character image.' });
    return;
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  const sendEvent = (payload: Record<string, unknown>) => {
    if (!res.writableEnded) {
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    }
  };

  // Emit periodic SSE comments while long multi-layer decomposition runs (~90s)
  // so proxies, browsers, and edge gateways never close idle SSE streams.
  const keepaliveTimer = setInterval(() => {
    if (!res.writableEnded) {
      res.write(': keepalive\n\n');
    }
  }, 15_000);

  try {
    let workingImage = imageUrl;
    if (removeBgFirst) {
      sendEvent({
        step: 0,
        totalSteps: 12,
        stage: 'remove_bg',
        message: 'Removing the background with Nano Banana 3 native alpha...',
      });
      workingImage = await isolateCharacterBackground(cfg, imageUrl, imageSize);
      sendEvent({
        step: 0,
        totalSteps: 12,
        stage: 'clean_source',
        message: 'Background removed',
        cleanSourceUrl: workingImage,
      });
    }

    const result = await decomposeCharacterPipeline(
      cfg,
      workingImage,
      {
        imageSize,
        aspectRatio,
        precomputedLandmarks,
        precomputedHasTwinTails,
        headRoi,
      },
      (ev) => sendEvent(ev)
    );

    sendEvent({
      stage: 'complete',
      done: true,
      parts: result.parts,
      landmarks: result.landmarks,
      cleanSourceUrl: result.cleanSourceUrl,
      partRoiBoxes: result.partRoiBoxes,
    });
  } catch (err: any) {
    console.error('[API /decompose]', err);
    sendEvent({
      stage: 'error',
      error: formatUpstreamError(err, 'Nano Banana 3 decomposition failed.'),
    });
  } finally {
    clearInterval(keepaliveTimer);
    res.end();
  }
});

app.post('/api/regenerate-part', async (req, res) => {
  const cfg = providerConfigFor(req);
  const configError = getProviderConfigError(cfg);
  if (configError) {
    res.status(401).json({ error: configError });
    return;
  }

  const {
    sourceImageUrl,
    role,
    landmarks,
    customInstruction,
    imageSize = '1K',
    aspectRatio,
  } = req.body || {};
  if (!sourceImageUrl || !role || !landmarks) {
    res.status(400).json({ error: 'Missing parameters for the part redraw.' });
    return;
  }

  try {
    const part = await regenerateSinglePartByRole(
      cfg,
      sourceImageUrl,
      role,
      landmarks,
      customInstruction,
      imageSize,
      aspectRatio
    );
    res.json({ part });
  } catch (err: any) {
    console.error('[API /regenerate-part]', err);
    res.status(500).json({ error: formatUpstreamError(err, 'Failed to redraw part.') });
  }
});

// Serve production static frontend from dist/ when built
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get(/^(?!\/api\/).*/, (_req, res) => {
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(
    `[KomaRig] Listening on http://0.0.0.0:${PORT} (static: ${fs.existsSync(DIST_DIR) ? 'dist/' : 'api-only'})`
  );
});
