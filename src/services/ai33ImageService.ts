import type {
  AspectRatio,
  ImageProvider,
  StoryScene,
  VisualRenderMode,
} from '../types/storyboard';

const AI33_API_BASE = 'https://api.ai33.pro';
const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

// In-memory cache so regenerating identical prompts/locations costs 0 tokens/credits
const imageResultCache = new Map<string, string>();

export function getSceneLocationKey(scene: StoryScene): string {
  return `${scene.setting}|${scene.timeOfDay}|${scene.locationLabel.trim().toLowerCase().slice(0, 32)}`;
}

export const GEMINI_IMAGE_MODELS = [
  { id: 'gemini-2.5-flash-image', label: 'Gemini 2.5 Flash Image (Nano Banana — Nhanh & Đẹp)' },
  { id: 'gemini-3-pro-image-preview', label: 'Gemini 3 Pro Image Preview (Chất lượng cao)' },
  { id: 'imagen-4.0-fast-generate-001', label: 'Imagen 4 Fast (Google)' },
  { id: 'imagen-4.0-generate-001', label: 'Imagen 4 Standard (Google)' },
  { id: 'imagen-3.0-generate-002', label: 'Imagen 3 (Google)' },
];

export const MUSE_BASE_PRESETS = [
  { url: 'https://muse-ai.pro', label: 'Muse AI Pro (muse-ai.pro)' },
  { url: 'https://api.meta.ai/v1', label: 'Meta Muse API (api.meta.ai/v1)' },
];

export const MUSE_IMAGE_MODELS = [
  { id: 'muse-image-2', label: 'Muse Image 2 (Chuẩn Stickman & Minh họa)' },
  { id: 'nano-banana', label: 'Nano Banana (Muse AI Pro)' },
  { id: 'flux-pro', label: 'Flux Pro (Muse AI)' },
  { id: 'seedream-3.0', label: 'Seedream 3.0 (Muse AI)' },
];

function wrapCorsSafeImageUrl(url: string): string {
  if (!url || url.startsWith('data:') || url.startsWith('blob:') || url.startsWith('/')) {
    return url;
  }
  // Proxy through local Vite middleware so MP4 canvas captureStream is never CORS-tainted
  if (typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
    return `/api/proxy-image?url=${encodeURIComponent(url)}`;
  }
  return url;
}

export function buildStickmanImagePrompt(
  scene: StoryScene,
  mode: VisualRenderMode,
): string {
  const timeWord =
    scene.timeOfDay === 'day'
      ? 'daytime natural lighting'
      : scene.timeOfDay === 'dusk'
        ? 'late afternoon dusk orange-blue lighting'
        : scene.timeOfDay === 'night'
          ? 'moody nighttime lighting with streetlamps'
          : 'dramatic indoor documentary lighting';

  const weatherWord =
    scene.weather === 'rain'
      ? ', falling rain and wet reflections'
      : scene.weather === 'fog'
        ? ', atmospheric light mist'
        : '';

  if (mode === 'ai_stickman_art') {
    return [
      'Clean 2D flat vector stickman documentary illustration, dark slate and crisp line-art comic style like YouTube True Crime / Cops stickman reconstruction videos.',
      'All people MUST be drawn as expressive minimalist white/light-gray 2D stickman figures wearing simple recognizable colored clothing/accessories matching their roles.',
      `Scene setting: ${scene.locationLabel} (${timeWord}${weatherWord}).`,
      `Action happening in this frame: ${scene.title}. ${scene.narration}`,
      'Cinematic 2D side-view framing, clean flat shading, high contrast, NO text, NO captions, NO speech bubbles, NO watermarks.',
    ].join(' ');
  }

  // ai_backdrop_hybrid: clean background with empty floor so our live animated 2D stickmen walk on top!
  return [
    'Clean 2D flat vector documentary background illustration for a YouTube stickman animation video.',
    `Location: ${scene.locationLabel} — ${scene.title} (${timeWord}${weatherWord}).`,
    '2D side-view perspective with clear flat ground/floor across the lower third so animated 2D characters can stand on it.',
    'Dark moody slate palette, crisp architectural vector shapes, absolutely NO people, NO characters, NO stickmen, NO text, NO letters, NO watermarks.',
  ].join(' ');
}

export async function generateAi33SceneImage(
  scene: StoryScene,
  apiKey: string,
  aspectRatio: AspectRatio,
  mode: VisualRenderMode,
  customPrompt?: string,
  signal?: AbortSignal,
): Promise<{ imageUrl: string; prompt: string; creditCost?: number }> {
  const key = apiKey.trim();
  if (!key) {
    throw new Error('Vui lòng cấu hình API Key ai33.pro trước.');
  }

  const prompt = (customPrompt?.trim() || buildStickmanImagePrompt(scene, mode)).slice(0, 4800);

  const createRes = await fetch(`${AI33_API_BASE}/v3/image/generate`, {
    method: 'POST',
    headers: {
      'xi-api-key': key,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model_id: 'image-v3',
      prompt,
      aspect_ratio: aspectRatio === '9:16' ? '9:16' : '16:9',
      resolution: '1K',
      generations_count: 1,
    }),
    signal,
  });

  const createJson = await createRes.json().catch(() => ({}));
  if (!createRes.ok || !createJson?.success || !createJson?.task_id) {
    throw new Error(
      createJson?.message ||
        createJson?.error?.message ||
        `ai33.pro lỗi tạo ảnh (${createRes.status})`,
    );
  }

  const taskId: string = createJson.task_id;

  for (let attempt = 0; attempt < 40; attempt++) {
    if (signal?.aborted) throw new Error('Đã hủy tạo ảnh AI.');
    await new Promise((r) => setTimeout(r, 1500));

    const pollRes = await fetch(`${AI33_API_BASE}/v1/task/${encodeURIComponent(taskId)}`, {
      headers: { 'xi-api-key': key },
      signal,
    });
    if (!pollRes.ok) continue;
    const pollJson = await pollRes.json();

    if (pollJson?.status === 'done') {
      const imageUrl =
        pollJson?.metadata?.result_images?.[0]?.imageUrl ||
        pollJson?.metadata?.result_images?.[0]?.url ||
        pollJson?.metadata?.image_url;
      if (!imageUrl) {
        throw new Error('ai33.pro hoàn tất nhưng không trả về đường dẫn ảnh.');
      }
      return {
        imageUrl,
        prompt,
        creditCost: pollJson.credit_cost,
      };
    }

    if (pollJson?.status === 'error' || pollJson?.status === 'failed') {
      throw new Error(pollJson?.error?.message || pollJson?.message || 'ai33.pro tạo ảnh thất bại.');
    }
  }

  throw new Error('Quá thời gian chờ ai33.pro vẽ ảnh.');
}

/**
 * Generates a 2D Stickman illustration or background using Google Gemini API
 * (supports both native Gemini image models via :generateContent and Imagen models via :predict).
 */
export async function generateGeminiSceneImage(
  scene: StoryScene,
  apiKey: string,
  modelId: string,
  aspectRatio: AspectRatio,
  mode: VisualRenderMode,
  customPrompt?: string,
  signal?: AbortSignal,
): Promise<{ imageUrl: string; prompt: string }> {
  const key = apiKey.trim();
  if (!key) {
    throw new Error('Vui lòng nhập Gemini API Key trong mục Cài đặt AI để vẽ ảnh bằng Gemini.');
  }

  const model = (modelId || 'gemini-2.5-flash-image').trim();
  const prompt = (customPrompt?.trim() || buildStickmanImagePrompt(scene, mode)).slice(0, 4800);
  const ratio = aspectRatio === '9:16' ? '9:16' : '16:9';

  // Route 1: Imagen models (imagen-3.0-*, imagen-4.0-*) via :predict
  if (model.toLowerCase().startsWith('imagen-')) {
    const url = `${GEMINI_API_BASE}/${encodeURIComponent(model)}:predict?key=${encodeURIComponent(key)}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        instances: [{ prompt }],
        parameters: {
          sampleCount: 1,
          aspectRatio: ratio,
        },
      }),
      signal,
    });

    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(
        `Gemini Imagen lỗi (${res.status}): ${json?.error?.message || JSON.stringify(json).slice(0, 180)}`,
      );
    }

    const pred = json?.predictions?.[0];
    const b64 = pred?.bytesBase64Encoded;
    const mime = pred?.mimeType || 'image/png';
    if (!b64) {
      throw new Error('Gemini Imagen không trả về dữ liệu ảnh.');
    }
    return {
      imageUrl: `data:${mime};base64,${b64}`,
      prompt,
    };
  }

  // Route 2: Native Gemini multimodal image models (gemini-2.5-flash-image, gemini-3-pro-image-preview, ...)
  const url = `${GEMINI_API_BASE}/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`;

  const callGenerateContent = async (includeImageConfig: boolean) => {
    const generationConfig: Record<string, unknown> = {
      responseModalities: ['TEXT', 'IMAGE'],
    };
    if (includeImageConfig) {
      generationConfig.imageConfig = { aspectRatio: ratio };
    }

    return fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [{ text: prompt }],
          },
        ],
        generationConfig,
      }),
      signal,
    });
  };

  let res = await callGenerateContent(true);
  // Fallback if an older preview model rejects imageConfig
  if (res.status === 400) {
    const errBody = await res.clone().text();
    if (errBody.includes('imageConfig') || errBody.includes('aspectRatio')) {
      res = await callGenerateContent(false);
    }
  }

  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      `Gemini Image API lỗi (${res.status}): ${json?.error?.message || JSON.stringify(json).slice(0, 200)}`,
    );
  }

  const parts: any[] = json?.candidates?.[0]?.content?.parts || [];
  const imgPart = parts.find((p) => p?.inlineData?.data);
  if (!imgPart) {
    const textReply = parts.map((p) => p?.text).filter(Boolean).join(' ');
    throw new Error(
      textReply
        ? `Gemini không trả về ảnh: ${textReply.slice(0, 150)}`
        : 'Gemini không trả về dữ liệu ảnh (hãy thử model gemini-2.5-flash-image).',
    );
  }

  const mime = imgPart.inlineData.mimeType || 'image/png';
  const b64 = imgPart.inlineData.data;
  return {
    imageUrl: `data:${mime};base64,${b64}`,
    prompt,
  };
}

/**
 * Generates a 2D Stickman illustration or background using a connected Muse AI account/API
 * (supports both muse-ai.pro async `/api/v1/generate` + `/api/v1/status` and OpenAI/Meta `/v1/images/generations`).
 */
export async function generateMuseSceneImage(
  scene: StoryScene,
  config: { apiKey: string; baseUrl: string; model: string },
  aspectRatio: AspectRatio,
  mode: VisualRenderMode,
  customPrompt?: string,
  signal?: AbortSignal,
): Promise<{ imageUrl: string; prompt: string }> {
  const key = config.apiKey.trim();
  if (!key) {
    throw new Error('Vui lòng kết nối tài khoản Muse AI (nhập API Key) trong mục Cài đặt AI.');
  }

  const rawBase = (config.baseUrl.trim() || 'https://muse-ai.pro').replace(/\/$/, '');
  const model = (config.model.trim() || 'muse-image-2');
  const prompt = (customPrompt?.trim() || buildStickmanImagePrompt(scene, mode)).slice(0, 4800);
  const ratio = aspectRatio === '9:16' ? '9:16' : '16:9';

  // Use local Vite proxy for muse-ai.pro when running on localhost to prevent browser CORS blocks
  const isLocalhost =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
  const effectiveBase =
    isLocalhost && rawBase.includes('muse-ai.pro') ? '/api/muse-pro' : rawBase;

  const headers: Record<string, string> = {
    Authorization: `Bearer ${key}`,
    'Content-Type': 'application/json',
  };

  // Protocol B: OpenAI / Meta Model API compatible (`/v1/images/generations`)
  if (/\/v1$/i.test(rawBase)) {
    const res = await fetch(`${effectiveBase}/images/generations`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model,
        prompt,
        size: aspectRatio === '9:16' ? '768x1344' : '1344x768',
        n: 1,
      }),
      signal,
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(
        `Muse AI lỗi (${res.status}): ${json?.error?.message || json?.message || JSON.stringify(json).slice(0, 180)}`,
      );
    }
    const item = json?.data?.[0];
    if (item?.b64_json) {
      return { imageUrl: `data:image/png;base64,${item.b64_json}`, prompt };
    }
    if (item?.url) {
      return { imageUrl: wrapCorsSafeImageUrl(item.url), prompt };
    }
    throw new Error('Muse AI không trả về dữ liệu ảnh.');
  }

  // Protocol A: Muse AI Pro async task API (`/api/v1/generate` -> `/api/v1/status?task_id=...`)
  const createRes = await fetch(`${effectiveBase}/api/v1/generate`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model,
      prompt,
      aspect_ratio: ratio,
    }),
    signal,
  });

  const createJson = await createRes.json().catch(() => ({}));
  if (!createRes.ok) {
    throw new Error(
      `Muse AI lỗi (${createRes.status}): ${createJson?.message || createJson?.error?.message || JSON.stringify(createJson).slice(0, 180)}`,
    );
  }

  // Some Muse endpoints return immediate URL directly
  const directUrl =
    createJson?.data?.resultUrls?.[0] ||
    createJson?.data?.image_url ||
    createJson?.data?.url ||
    createJson?.resultUrls?.[0];
  if (directUrl) {
    return { imageUrl: wrapCorsSafeImageUrl(directUrl), prompt };
  }

  const taskId = createJson?.data?.task_id || createJson?.task_id || createJson?.id;
  if (!taskId) {
    throw new Error(createJson?.message || 'Muse AI không trả về task_id.');
  }

  for (let attempt = 0; attempt < 45; attempt++) {
    if (signal?.aborted) throw new Error('Đã hủy vẽ ảnh Muse AI.');
    await new Promise((r) => setTimeout(r, 1800));

    const pollRes = await fetch(
      `${effectiveBase}/api/v1/status?task_id=${encodeURIComponent(String(taskId))}`,
      { headers: { Authorization: `Bearer ${key}` }, signal },
    );
    if (!pollRes.ok) continue;
    const pollJson = await pollRes.json().catch(() => ({}));
    const st = String(pollJson?.data?.status || pollJson?.status || '').toUpperCase();

    if (st === 'SUCCESS' || st === 'DONE' || st === 'COMPLETED' || st === 'SUCCEEDED') {
      const url =
        pollJson?.data?.resultUrls?.[0] ||
        pollJson?.data?.result_urls?.[0] ||
        pollJson?.data?.image_url ||
        pollJson?.data?.url ||
        pollJson?.resultUrls?.[0];
      if (!url) {
        throw new Error('Muse AI hoàn tất nhưng không có URL ảnh kết quả.');
      }
      return { imageUrl: wrapCorsSafeImageUrl(url), prompt };
    }

    if (st === 'FAILED' || st === 'ERROR') {
      throw new Error(pollJson?.data?.error || pollJson?.message || 'Muse AI vẽ ảnh thất bại.');
    }
  }

  throw new Error('Quá thời gian chờ Muse AI vẽ ảnh.');
}

export async function generateSceneImageUniversal(params: {
  scene: StoryScene;
  provider: ImageProvider;
  geminiApiKey: string;
  geminiImageModel: string;
  museApiKey?: string;
  museBaseUrl?: string;
  museModel?: string;
  ai33ApiKey: string;
  aspectRatio: AspectRatio;
  mode: VisualRenderMode;
  customPrompt?: string;
  signal?: AbortSignal;
}): Promise<{ imageUrl: string; prompt: string; fromCache?: boolean }> {
  const prompt = (
    params.customPrompt?.trim() || buildStickmanImagePrompt(params.scene, params.mode)
  ).slice(0, 4800);
  const modelKey =
    params.provider === 'gemini'
      ? params.geminiImageModel
      : params.provider === 'muse'
        ? `${params.museBaseUrl || ''}:${params.museModel || ''}`
        : 'ai33-v3';
  const cacheKey = `${params.provider}|${modelKey}|${params.aspectRatio}|${params.mode}|${prompt}`;
  const cached = imageResultCache.get(cacheKey);
  if (cached) {
    return { imageUrl: cached, prompt, fromCache: true };
  }

  const res =
    params.provider === 'gemini'
      ? await generateGeminiSceneImage(
          params.scene,
          params.geminiApiKey,
          params.geminiImageModel,
          params.aspectRatio,
          params.mode,
          prompt,
          params.signal,
        )
      : params.provider === 'muse'
        ? await generateMuseSceneImage(
            params.scene,
            {
              apiKey: params.museApiKey || '',
              baseUrl: params.museBaseUrl || 'https://muse-ai.pro',
              model: params.museModel || 'muse-image-2',
            },
            params.aspectRatio,
            params.mode,
            prompt,
            params.signal,
          )
        : await generateAi33SceneImage(
            params.scene,
            params.ai33ApiKey,
            params.aspectRatio,
            params.mode,
            prompt,
            params.signal,
          );

  imageResultCache.set(cacheKey, res.imageUrl);
  return res;
}
