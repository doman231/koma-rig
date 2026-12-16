import {
  type ProviderEnv,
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
} from '../server/nanoBanana.js';

interface Fetcher {
  fetch(input: Request | string, init?: RequestInit): Promise<Response>;
}

interface WorkerEnv extends ProviderEnv {
  ASSETS: Fetcher;
}

interface WorkerExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
  passThroughOnException(): void;
}

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers':
    'Content-Type, x-api-provider, x-api-key, x-api-base-url, x-image-model, x-layer-model, x-vision-model',
};

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...CORS_HEADERS,
    },
  });
}

async function readJsonBody(request: Request): Promise<Record<string, any>> {
  try {
    return (await request.json()) as Record<string, any>;
  } catch {
    return {};
  }
}

export default {
  async fetch(
    request: Request,
    env: WorkerEnv,
    ctx: WorkerExecutionContext
  ): Promise<Response> {
    const url = new URL(request.url);
    const getHeader = (name: string) => request.headers.get(name);

    // Serve static frontend assets for any non-API request
    if (!url.pathname.startsWith('/api/')) {
      return env.ASSETS.fetch(request);
    }

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    // GET /api/health
    if (url.pathname === '/api/health' && request.method === 'GET') {
      const cfg = resolveProviderConfig(getHeader, env);
      const resolved = resolveEffectiveModels(cfg);
      return jsonResponse({
        ok: true,
        runtime: 'cloudflare-workers',
        provider: cfg.provider,
        model: resolved.imageModel,
        layerModel: resolved.layerModel,
        visionModel: resolved.visionModel,
        hasServerKey: hasServerApiKey(env),
        hasKey: Boolean(cfg.apiKey),
      });
    }

    // POST /api/test-connection
    if (url.pathname === '/api/test-connection' && request.method === 'POST') {
      const body = await readJsonBody(request);
      const cfg = resolveProviderConfig(getHeader, env, body);
      const configError = getProviderConfigError(cfg);
      if (configError) return jsonResponse({ ok: false, error: configError }, 400);

      try {
        const result = await testProviderConnection(cfg);
        return jsonResponse(result);
      } catch (err: any) {
        console.error('[CF /api/test-connection]', err);
        return jsonResponse(
          {
            ok: false,
            error: formatUpstreamError(
              err,
              'Connection test failed. Check the Base URL, API key and model names.'
            ),
          },
          500
        );
      }
    }

    // POST /api/generate-character
    if (url.pathname === '/api/generate-character' && request.method === 'POST') {
      const body = await readJsonBody(request);
      const cfg = resolveProviderConfig(getHeader, env, body);
      const configError = getProviderConfigError(cfg);
      if (configError) return jsonResponse({ error: configError }, 401);

      const { prompt, aspectRatio, imageSize } = body;
      if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
        return jsonResponse({ error: 'Enter a character description prompt.' }, 400);
      }

      try {
        const result = await generateCharacterWithNanoBanana3(cfg, {
          prompt: prompt.trim(),
          aspectRatio: aspectRatio || '3:4',
          imageSize: imageSize || '1K',
        });
        return jsonResponse(result);
      } catch (err: any) {
        console.error('[CF /api/generate-character]', err);
        return jsonResponse(
          {
            error: formatUpstreamError(
              err,
              'Character generation failed. Check the API settings, your credits and the network connection.'
            ),
          },
          500
        );
      }
    }

    // POST /api/remove-background
    if (url.pathname === '/api/remove-background' && request.method === 'POST') {
      const body = await readJsonBody(request);
      const cfg = resolveProviderConfig(getHeader, env, body);
      const configError = getProviderConfigError(cfg);
      if (configError) return jsonResponse({ error: configError }, 401);

      const { imageUrl, imageSize } = body;
      if (!imageUrl || typeof imageUrl !== 'string') {
        return jsonResponse({ error: 'Missing image data.' }, 400);
      }

      try {
        const transparentImageUrl = await isolateCharacterBackground(
          cfg,
          imageUrl,
          imageSize || '1K'
        );
        return jsonResponse({ imageUrl: transparentImageUrl });
      } catch (err: any) {
        console.error('[CF /api/remove-background]', err);
        return jsonResponse({ error: err?.message || 'Background removal failed.' }, 500);
      }
    }

    // POST /api/detect-landmarks
    if (url.pathname === '/api/detect-landmarks' && request.method === 'POST') {
      const body = await readJsonBody(request);
      const cfg = resolveProviderConfig(getHeader, env, body);
      const configError = getProviderConfigError(cfg);
      if (configError) return jsonResponse({ error: configError }, 401);

      const { imageUrl } = body;
      if (!imageUrl) {
        return jsonResponse({ error: 'Missing image data.' }, 400);
      }

      try {
        const result = await detectCharacterLandmarks(cfg, imageUrl);
        return jsonResponse(result);
      } catch (err: any) {
        console.error('[CF /api/detect-landmarks]', err);
        return jsonResponse({ error: err?.message || 'Landmark detection failed.' }, 500);
      }
    }

    // POST /api/decompose (SSE streaming)
    if (url.pathname === '/api/decompose' && request.method === 'POST') {
      const body = await readJsonBody(request);
      const cfg = resolveProviderConfig(getHeader, env, body);
      const configError = getProviderConfigError(cfg);
      if (configError) return jsonResponse({ error: configError }, 401);

      const {
        imageUrl,
        imageSize = '1K',
        removeBgFirst = false,
        aspectRatio,
        precomputedLandmarks,
        precomputedHasTwinTails,
        headRoi,
      } = body;
      if (!imageUrl || typeof imageUrl !== 'string') {
        return jsonResponse({ error: 'Missing source character image.' }, 400);
      }

      const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>();
      const writer = writable.getWriter();
      const encoder = new TextEncoder();

      const sendEvent = async (payload: Record<string, unknown>) => {
        try {
          await writer.write(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
        } catch {
          // client disconnected
        }
      };

      const keepaliveTimer = setInterval(() => {
        void writer.write(encoder.encode(': keepalive\n\n')).catch(() => {});
      }, 15_000);

      const pipelineTask = (async () => {
        try {
          let workingImage = imageUrl;
          if (removeBgFirst) {
            await sendEvent({
              step: 0,
              totalSteps: 12,
              stage: 'remove_bg',
              message: 'Removing the background with Nano Banana 3 native alpha...',
            });
            workingImage = await isolateCharacterBackground(cfg, imageUrl, imageSize);
            await sendEvent({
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
            (ev) => {
              void sendEvent(ev as unknown as Record<string, unknown>);
            }
          );

          await sendEvent({
            stage: 'complete',
            done: true,
            parts: result.parts,
            landmarks: result.landmarks,
            cleanSourceUrl: result.cleanSourceUrl,
            partRoiBoxes: result.partRoiBoxes,
          });
        } catch (err: any) {
          console.error('[CF /api/decompose]', err);
          await sendEvent({
            stage: 'error',
            error: formatUpstreamError(err, 'Nano Banana 3 decomposition failed.'),
          });
        } finally {
          clearInterval(keepaliveTimer);
          try {
            await writer.close();
          } catch {
            // already closed
          }
        }
      })();

      ctx.waitUntil(pipelineTask);

      return new Response(readable, {
        status: 200,
        headers: {
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache, no-transform',
          Connection: 'keep-alive',
          ...CORS_HEADERS,
        },
      });
    }

    // POST /api/regenerate-part
    if (url.pathname === '/api/regenerate-part' && request.method === 'POST') {
      const body = await readJsonBody(request);
      const cfg = resolveProviderConfig(getHeader, env, body);
      const configError = getProviderConfigError(cfg);
      if (configError) return jsonResponse({ error: configError }, 401);

      const {
        sourceImageUrl,
        role,
        landmarks,
        customInstruction,
        imageSize = '1K',
        aspectRatio,
      } = body;
      if (!sourceImageUrl || !role || !landmarks) {
        return jsonResponse({ error: 'Missing parameters for the part redraw.' }, 400);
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
        return jsonResponse({ part });
      } catch (err: any) {
        console.error('[CF /api/regenerate-part]', err);
        return jsonResponse(
          { error: formatUpstreamError(err, 'Failed to redraw part.') },
          500
        );
      }
    }

    return jsonResponse({ error: 'Not Found' }, 404);
  },
};
