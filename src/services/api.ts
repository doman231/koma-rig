import type { AvatarLandmarks, DecomposeProgressEvent, PartRole, RectNorm, RigPart } from '../types/rig';

export type ApiProviderMode = 'relay' | 'google';

export interface ApiConnectionConfig {
  provider: ApiProviderMode;
  apiKey: string;
  baseUrl: string;
  imageModel: string;
  layerModel: string;
  visionModel: string;
}

interface RelayProfile {
  apiKey: string;
  baseUrl: string;
  imageModel: string;
  layerModel: string;
  visionModel: string;
}

interface GoogleProfile {
  apiKey: string;
  imageModel: string;
  visionModel: string;
}

export interface StoredApiProfiles {
  activeProvider: ApiProviderMode;
  relay: RelayProfile;
  google: GoogleProfile;
}

const PROFILES_STORAGE = 'nano_live2d_api_profiles_v4';

export const PROVIDER_DEFAULTS: Record<
  ApiProviderMode,
  { baseUrl: string; layerModel: string; imageModel: string; visionModel: string; keyUrl: string }
> = {
  relay: {
    baseUrl: 'https://vibeshell.ai/v1',
    layerModel: 'google/nano-banana-3-layer-decomposition',
    imageModel: 'google/gemini-nano-banana-3',
    visionModel: 'deepseek/deepseek-v4.1-flash-1017',
    keyUrl: 'https://vibeshell.ai/relay/',
  },
  google: {
    baseUrl: 'https://generativelanguage.googleapis.com',
    layerModel: '',
    imageModel: 'gemini-nano-banana-3',
    visionModel: 'gemini-3.8-flash',
    keyUrl: 'https://aistudio.google.com/apikey',
  },
};

export function getDefaultProfiles(): StoredApiProfiles {
  return {
    activeProvider: 'relay',
    relay: {
      apiKey: '',
      baseUrl: PROVIDER_DEFAULTS.relay.baseUrl,
      layerModel: PROVIDER_DEFAULTS.relay.layerModel,
      imageModel: PROVIDER_DEFAULTS.relay.imageModel,
      visionModel: PROVIDER_DEFAULTS.relay.visionModel,
    },
    google: {
      apiKey: '',
      imageModel: PROVIDER_DEFAULTS.google.imageModel,
      visionModel: PROVIDER_DEFAULTS.google.visionModel,
    },
  };
}

export function getStoredApiProfiles(): StoredApiProfiles {
  const defaults = getDefaultProfiles();
  try {
    const raw = localStorage.getItem(PROFILES_STORAGE);
    if (raw) {
      const parsed = JSON.parse(raw);
      const relayBaseUrl =
        typeof parsed?.relay?.baseUrl === 'string' && parsed.relay.baseUrl.trim()
          ? parsed.relay.baseUrl
          : defaults.relay.baseUrl;
      const relayLayerModel =
        typeof parsed?.relay?.layerModel === 'string'
          ? parsed.relay.layerModel
          : relayBaseUrl.includes('vibeshell.ai')
          ? defaults.relay.layerModel
          : '';
      return {
        activeProvider: parsed?.activeProvider === 'google' ? 'google' : 'relay',
        relay: {
          apiKey: typeof parsed?.relay?.apiKey === 'string' ? parsed.relay.apiKey : '',
          baseUrl: relayBaseUrl,
          layerModel: relayLayerModel,
          imageModel:
            typeof parsed?.relay?.imageModel === 'string' && parsed.relay.imageModel.trim()
              ? parsed.relay.imageModel
              : defaults.relay.imageModel,
          visionModel:
            typeof parsed?.relay?.visionModel === 'string' && parsed.relay.visionModel.trim()
              ? parsed.relay.visionModel
              : defaults.relay.visionModel,
        },
        google: {
          apiKey: typeof parsed?.google?.apiKey === 'string' ? parsed.google.apiKey : '',
          imageModel:
            typeof parsed?.google?.imageModel === 'string' && parsed.google.imageModel.trim()
              ? parsed.google.imageModel
              : defaults.google.imageModel,
          visionModel:
            typeof parsed?.google?.visionModel === 'string' && parsed.google.visionModel.trim()
              ? parsed.google.visionModel
              : defaults.google.visionModel,
        },
      };
    }
  } catch {
    // ignore storage errors
  }
  return defaults;
}

export function setStoredApiProfiles(profiles: StoredApiProfiles): void {
  try {
    const defaults = getDefaultProfiles();
    const cleaned: StoredApiProfiles = {
      activeProvider: profiles.activeProvider === 'google' ? 'google' : 'relay',
      relay: {
        apiKey: profiles.relay.apiKey.trim(),
        baseUrl: profiles.relay.baseUrl.trim() || defaults.relay.baseUrl,
        layerModel: (profiles.relay.layerModel ?? '').trim(),
        imageModel: profiles.relay.imageModel.trim() || defaults.relay.imageModel,
        visionModel: profiles.relay.visionModel.trim() || defaults.relay.visionModel,
      },
      google: {
        apiKey: profiles.google.apiKey.trim(),
        imageModel: profiles.google.imageModel.trim() || defaults.google.imageModel,
        visionModel: profiles.google.visionModel.trim() || defaults.google.visionModel,
      },
    };
    localStorage.setItem(PROFILES_STORAGE, JSON.stringify(cleaned));
  } catch {
    // ignore storage errors
  }
}

export function getActiveApiConfig(profiles?: StoredApiProfiles): ApiConnectionConfig {
  const p = profiles || getStoredApiProfiles();
  if (p.activeProvider === 'google') {
    return {
      provider: 'google',
      apiKey: p.google.apiKey,
      baseUrl: PROVIDER_DEFAULTS.google.baseUrl,
      layerModel: '',
      imageModel: p.google.imageModel,
      visionModel: p.google.visionModel,
    };
  }
  return {
    provider: 'relay',
    apiKey: p.relay.apiKey,
    baseUrl: p.relay.baseUrl,
    layerModel: p.relay.layerModel ?? '',
    imageModel: p.relay.imageModel,
    visionModel: p.relay.visionModel,
  };
}

function buildHeaders(override?: ApiConnectionConfig): HeadersInit {
  const cfg = override || getActiveApiConfig();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'x-api-provider': cfg.provider,
  };
  if (cfg.apiKey.trim()) headers['x-api-key'] = cfg.apiKey.trim();
  if (cfg.baseUrl.trim()) headers['x-api-base-url'] = cfg.baseUrl.trim();
  if (cfg.layerModel?.trim()) headers['x-layer-model'] = cfg.layerModel.trim();
  if (cfg.imageModel.trim()) headers['x-image-model'] = cfg.imageModel.trim();
  if (cfg.visionModel.trim()) headers['x-vision-model'] = cfg.visionModel.trim();
  return headers;
}

export interface HealthResponse {
  ok: boolean;
  provider: ApiProviderMode;
  model: string;
  layerModel?: string | null;
  visionModel: string;
  hasServerKey: boolean;
  hasKey: boolean;
}

export async function checkApiHealth(): Promise<HealthResponse> {
  const res = await fetch('/api/health', { headers: buildHeaders() });
  if (!res.ok) throw new Error('API service unavailable');
  return res.json();
}

export async function testConnectionApi(cfg: ApiConnectionConfig): Promise<{
  ok: boolean;
  provider: ApiProviderMode;
  imageModel: string;
  layerModel?: string | null;
  visionModel: string;
  latencyMs: number;
  message: string;
}> {
  const res = await fetch('/api/test-connection', {
    method: 'POST',
    headers: buildHeaders(cfg),
    body: JSON.stringify({ _overrideConfig: cfg }),
  });
  const data = await res.json();
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error || 'Connection test failed');
  }
  return data;
}

export async function generateCharacterApi(params: {
  prompt: string;
  aspectRatio?: '3:4' | '1:1' | '2:3';
  imageSize?: '1K' | '2K';
}): Promise<{ imageUrl: string; text?: string; model: string }> {
  const res = await fetch('/api/generate-character', {
    method: 'POST',
    headers: buildHeaders(),
    body: JSON.stringify(params),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || 'Failed to generate character art');
  }
  return data;
}

async function ensureImageDataUrl(url: string): Promise<string> {
  if (!url || url.startsWith('data:')) return url;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Could not read the source image (${res.status})`);
  const blob = await res.blob();
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not encode the source image'));
    reader.readAsDataURL(blob);
  });
}

export async function removeBackgroundApi(
  payload: {
    imageUrl: string;
    imageSize?: '1K' | '2K';
  },
  signal?: AbortSignal
): Promise<{ imageUrl: string }> {
  const encodedImageUrl = await ensureImageDataUrl(payload.imageUrl);
  const res = await fetch('/api/remove-background', {
    method: 'POST',
    headers: buildHeaders(),
    body: JSON.stringify({ ...payload, imageUrl: encodedImageUrl }),
    signal,
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || 'Background removal failed');
  }
  return data;
}

export async function detectLandmarksApi(
  payload: { imageUrl: string },
  signal?: AbortSignal
): Promise<{
  landmarks: AvatarLandmarks;
  hasTwinTails: boolean;
  hasLongBackHair: boolean;
  isFallback?: boolean;
}> {
  const encodedImageUrl = await ensureImageDataUrl(payload.imageUrl);
  const res = await fetch('/api/detect-landmarks', {
    method: 'POST',
    headers: buildHeaders(),
    body: JSON.stringify({ imageUrl: encodedImageUrl }),
    signal,
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || 'Landmark detection failed');
  }
  return data;
}

export async function decomposeCharacterStreamApi(
  payload: {
    imageUrl: string;
    imageSize?: '1K' | '2K';
    removeBgFirst?: boolean;
    aspectRatio?: string;
    precomputedLandmarks?: AvatarLandmarks;
    precomputedHasTwinTails?: boolean;
    headRoi?: {
      imageUrl: string;
      box: RectNorm;
      landmarks?: AvatarLandmarks;
    };
  },
  onEvent: (
    ev: DecomposeProgressEvent & {
      parts?: RigPart[];
      cleanSourceUrl?: string;
      roiBox?: RectNorm;
      partRoiBoxes?: Record<string, RectNorm>;
    }
  ) => void,
  signal?: AbortSignal
): Promise<{
  parts: RigPart[];
  landmarks: AvatarLandmarks;
  cleanSourceUrl: string;
  partRoiBoxes?: Record<string, RectNorm>;
}> {
  const encodedImageUrl = await ensureImageDataUrl(payload.imageUrl);
  const res = await fetch('/api/decompose', {
    method: 'POST',
    headers: buildHeaders(),
    body: JSON.stringify({ ...payload, imageUrl: encodedImageUrl }),
    signal,
  });

  if (!res.ok) {
    let errMsg = 'Decomposition request failed';
    try {
      const json = await res.json();
      if (json?.error) errMsg = json.error;
    } catch {
      // ignore
    }
    throw new Error(errMsg);
  }

  const reader = res.body?.getReader();
  if (!reader) throw new Error('Could not read the server response stream');

  const decoder = new TextDecoder();
  let buffer = '';
  let finalResult: {
    parts: RigPart[];
    landmarks: AvatarLandmarks;
    cleanSourceUrl: string;
    partRoiBoxes?: Record<string, RectNorm>;
  } | null = null;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const chunks = buffer.split('\n\n');
    buffer = chunks.pop() || '';

    for (const chunk of chunks) {
      const line = chunk.trim();
      if (!line.startsWith('data:')) continue;
      const jsonStr = line.slice(5).trim();
      if (!jsonStr) continue;
      const ev = JSON.parse(jsonStr);
      onEvent(ev);

      if (ev.stage === 'error' || ev.error) {
        throw new Error(ev.error || 'Nano Banana 3 decomposition failed');
      }
      if (ev.stage === 'complete' && ev.parts && ev.landmarks) {
        finalResult = {
          parts: ev.parts,
          landmarks: ev.landmarks,
          cleanSourceUrl: ev.cleanSourceUrl || payload.imageUrl,
          partRoiBoxes: ev.partRoiBoxes,
        };
      }
    }
  }

  if (!finalResult) {
    throw new Error('The decomposition stream ended early without a complete result.');
  }
  return finalResult;
}

export async function regeneratePartApi(
  payload: {
    sourceImageUrl: string;
    role: PartRole;
    landmarks: AvatarLandmarks;
    customInstruction?: string;
    imageSize?: '1K' | '2K';
    aspectRatio?: string;
  },
  signal?: AbortSignal
): Promise<{ part: RigPart }> {
  const encodedSourceUrl = await ensureImageDataUrl(payload.sourceImageUrl);
  const res = await fetch('/api/regenerate-part', {
    method: 'POST',
    headers: buildHeaders(),
    body: JSON.stringify({ ...payload, sourceImageUrl: encodedSourceUrl }),
    signal,
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || 'Failed to redraw part');
  }
  return data;
}
