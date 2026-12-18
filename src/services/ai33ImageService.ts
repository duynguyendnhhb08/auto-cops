import type {
  AISettings,
  AspectRatio,
  ImageProvider,
  MuseAccount,
  StoryScene,
  VisualRenderMode,
} from '../types/storyboard';

const AI33_API_BASE = 'https://api.ai33.pro';
const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

// In-memory cache cleared automatically on every new script / reset
const imageResultCache = new Map<string, string>();

export function clearImageResultCache() {
  imageResultCache.clear();
}

const SCENE_SHOT_ANGLES = [
  'wide establishing documentary shot showing full environment depth',
  'dynamic medium two-shot focusing on character interaction and gestures',
  'dramatic low-angle close-up emphasizing tension and facial expression',
  'over-the-shoulder perspective framing the subject and background action',
  'high-angle surveillance documentary composition with strong shadows',
  'side-tracking motion shot capturing energetic movement across the frame',
  'diagonal foreground-to-background depth composition with dramatic lighting',
  'tight cinematic reaction framing with high contrast rim lighting',
];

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

export const MUSE_LOGIN_PRESETS = [
  { url: 'https://www.meta.ai', label: 'Meta AI / Muse Spark (meta.ai)' },
  { url: 'https://muse-ai.pro', label: 'Muse AI Pro (muse-ai.pro)' },
  { url: 'https://muse-ai.art', label: 'Muse AI Art (muse-ai.art)' },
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
  sceneIndex = 0,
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

  const shotIdx = ((scene.visualVariant ?? sceneIndex) + sceneIndex) % SCENE_SHOT_ANGLES.length;
  const shotAngle = SCENE_SHOT_ANGLES[shotIdx];
  const settingReadable = scene.setting.replace(/_/g, ' ');
  const actorSummary =
    scene.actors.length > 0
      ? `Characters in frame: ${scene.actors
          .map((a) => `${a.endPose.replace(/_/g, ' ')}${a.prop !== 'none' ? ` holding ${a.prop.replace(/_/g, ' ')}` : ''}`)
          .join(', ')}.`
      : '';
  const vehicleSummary =
    scene.vehicles.length > 0
      ? `Vehicles present: ${scene.vehicles.map((v) => v.type.replace(/_/g, ' ')).join(', ')}.`
      : '';
  const creatureSummary =
    scene.creatures && scene.creatures.length > 0
      ? `Animals/creatures present: ${scene.creatures.map((c) => `${c.type.replace(/_/g, ' ')} (${c.behavior})`).join(', ')}.`
      : '';
  const cctvNote = scene.cctvMode ? 'Security CCTV camera angle with subtle wide-angle framing.' : '';

  if (mode === 'ai_stickman_art') {
    return [
      'Clean 2D flat vector stickman documentary illustration, dark slate and crisp line-art comic style like YouTube True Crime / Cops stickman reconstruction videos.',
      'All people MUST be drawn as expressive minimalist white/light-gray 2D stickman figures wearing simple recognizable colored clothing/accessories matching their roles.',
      `Unique Scene #${sceneIndex + 1} Camera Composition: ${shotAngle}.`,
      `Exact architectural setting: ${settingReadable} — ${scene.locationLabel} (${timeWord}${weatherWord}).`,
      actorSummary,
      vehicleSummary,
      creatureSummary,
      cctvNote,
      `Exact script event happening in this frame: ${scene.title}. ${scene.narration}`,
      'Distinct composition from any previous scene, clean flat shading, high contrast, NO text, NO captions, NO speech bubbles, NO watermarks.',
    ]
      .filter(Boolean)
      .join(' ');
  }

  // ai_backdrop_hybrid: clean background with empty floor so our live animated 2D stickmen walk on top!
  return [
    'Clean 2D flat vector documentary background illustration for a YouTube stickman animation video.',
    `Unique Scene #${sceneIndex + 1} Camera Framing: ${shotAngle}.`,
    `Exact architectural location: ${settingReadable} — ${scene.locationLabel} (${timeWord}${weatherWord}).`,
    `Specific scene moment: ${scene.title} — ${scene.narration.slice(0, 140)}`,
    '2D perspective with clear flat ground/floor across the lower third so animated 2D characters can stand on it.',
    'Distinct camera angle and architectural layout from previous scenes, dark moody slate palette, crisp vector shapes, absolutely NO people, NO characters, NO stickmen, NO text, NO letters, NO watermarks.',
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
        imageUrl: wrapCorsSafeImageUrl(imageUrl),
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

export function getReadyMuseAccounts(settings: AISettings): MuseAccount[] {
  const isElectron = Boolean(typeof window !== 'undefined' && window.desktopApp?.isElectron);
  const list = Array.isArray(settings.museAccounts) ? settings.museAccounts : [];
  const ready = list.filter((acc) => {
    if (!acc.enabled) return false;
    if (acc.authMode === 'browser_session') {
      // In Electron, user can run even if cookie detector is uncertain (the worker will verify & prompt if needed)
      return isElectron && Boolean(acc.loginUrl?.trim());
    }
    return Boolean(acc.apiKey?.trim());
  });

  if (ready.length > 0) return ready;

  // Legacy single API-key fallback
  if (settings.museApiKey?.trim()) {
    return [
      {
        id: 'legacy_muse',
        label: settings.museAccountEmail?.trim() || 'Muse AI (Legacy Key)',
        enabled: true,
        authMode: 'api_key',
        loginUrl: settings.museBaseUrl || 'https://muse-ai.pro',
        apiKey: settings.museApiKey.trim(),
        baseUrl: settings.museBaseUrl || 'https://muse-ai.pro',
        model: settings.museModel || 'muse-image-2',
      },
    ];
  }
  return [];
}

export async function generateWithMuseAccount(params: {
  scene: StoryScene;
  account: MuseAccount;
  aspectRatio: AspectRatio;
  mode: VisualRenderMode;
  showWorkerWindows?: boolean;
  customPrompt?: string;
  signal?: AbortSignal;
}): Promise<{ imageUrl: string; prompt: string; accountLabel: string }> {
  const { scene, account, aspectRatio, mode, showWorkerWindows, customPrompt, signal } = params;
  const prompt = (customPrompt?.trim() || buildStickmanImagePrompt(scene, mode)).slice(0, 4800);

  if (account.authMode === 'browser_session') {
    if (typeof window === 'undefined' || !window.desktopApp?.museGenerateImage) {
      throw new Error(
        'Đăng nhập trực tiếp Muse AI theo phiên trình duyệt chỉ chạy trên bản ứng dụng Desktop (.exe). Trên trình duyệt web, hãy dùng chế độ API Key hoặc tải bản .exe mới nhất.',
      );
    }
    const res = await window.desktopApp.museGenerateImage({
      accountId: account.id,
      label: account.label,
      loginUrl: account.loginUrl || 'https://www.meta.ai',
      prompt,
      aspectRatio,
      showWindow: Boolean(showWorkerWindows),
    });
    if (!res?.ok || !res.dataUrl) {
      throw new Error(
        `[${account.label}] ${res?.error || 'Không lấy được ảnh từ phiên đăng nhập Muse AI.'}`,
      );
    }
    return { imageUrl: res.dataUrl, prompt, accountLabel: account.label };
  }

  const apiRes = await generateMuseSceneImage(
    scene,
    {
      apiKey: account.apiKey || '',
      baseUrl: account.baseUrl || 'https://muse-ai.pro',
      model: account.model || 'muse-image-2',
    },
    aspectRatio,
    mode,
    prompt,
    signal,
  );
  return { ...apiRes, accountLabel: account.label };
}

export interface ParallelMuseTaskItem {
  taskKey: string;
  scene: StoryScene;
  sceneNumbers: number[]; // 1-based scene numbers sharing this visual
  customPrompt?: string;
}

export interface ParallelMuseProgress {
  completed: number;
  total: number;
  activeThreads: { accountLabel: string; sceneLabel: string }[];
  lastDone?: {
    taskKey: string;
    imageUrl: string;
    prompt: string;
    accountLabel: string;
    fromCache: boolean;
  };
}

/**
 * Multi-threaded parallel worker pool across multiple Muse AI accounts.
 * - Each browser_session account gets its own isolated Electron BrowserWindow running concurrently.
 * - API-key accounts can also run concurrently across all added accounts.
 * - Automatic failover: if one account fails/rate-limits, another healthy account retries the task!
 */
export async function runMuseParallelBatch(params: {
  tasks: ParallelMuseTaskItem[];
  accounts: MuseAccount[];
  maxConcurrency: number;
  aspectRatio: AspectRatio;
  mode: VisualRenderMode;
  showWorkerWindows?: boolean;
  onProgress?: (prog: ParallelMuseProgress) => void;
  signal?: AbortSignal;
}): Promise<{
  results: Map<string, { imageUrl: string; prompt: string; accountLabel: string; fromCache: boolean }>;
  apiCalls: number;
  cacheHits: number;
  errors: string[];
}> {
  const {
    tasks,
    accounts,
    maxConcurrency,
    aspectRatio,
    mode,
    showWorkerWindows,
    onProgress,
    signal,
  } = params;

  const results = new Map<
    string,
    { imageUrl: string; prompt: string; accountLabel: string; fromCache: boolean }
  >();
  const errors: string[] = [];
  let apiCalls = 0;
  let cacheHits = 0;
  let completed = 0;

  if (tasks.length === 0) {
    return { results, apiCalls, cacheHits, errors };
  }
  if (accounts.length === 0) {
    throw new Error('Chưa có tài khoản Muse AI nào đang bật. Hãy thêm & đăng nhập ít nhất 1 tài khoản Muse AI.');
  }

  // Build worker slots: 1 slot per browser_session account (clean 1:1 BrowserWindow), up to 2 slots per api_key account
  const workerAccounts: MuseAccount[] = [];
  const cap = Math.max(1, Math.min(maxConcurrency || accounts.length, 8));
  for (const acc of accounts) {
    if (workerAccounts.length < cap) workerAccounts.push(acc);
  }
  // If user requested higher concurrency than account count and has API key accounts, add 2nd thread for API key accounts
  for (const acc of accounts) {
    if (workerAccounts.length >= cap) break;
    if (acc.authMode === 'api_key') workerAccounts.push(acc);
  }

  let cursor = 0;
  const activeMap = new Map<number, { accountLabel: string; sceneLabel: string }>();

  const emitProgress = (lastDone?: ParallelMuseProgress['lastDone']) => {
    onProgress?.({
      completed,
      total: tasks.length,
      activeThreads: Array.from(activeMap.values()),
      lastDone,
    });
  };

  const runWorker = async (workerIdx: number, primaryAccount: MuseAccount) => {
    while (true) {
      if (signal?.aborted) return;
      const myIdx = cursor++;
      if (myIdx >= tasks.length) return;

      const task = tasks[myIdx];
      const prompt = (
        task.customPrompt?.trim() ||
        buildStickmanImagePrompt(task.scene, mode, (task.sceneNumbers[0] || 1) - 1)
      ).slice(0, 4800);
      const cacheKey = `muse|${task.taskKey}|${aspectRatio}|${mode}|${prompt}`;
      const cached = imageResultCache.get(cacheKey);
      if (cached) {
        cacheHits++;
        completed++;
        const entry = {
          imageUrl: cached,
          prompt,
          accountLabel: 'Cache',
          fromCache: true,
        };
        results.set(task.taskKey, entry);
        emitProgress({ taskKey: task.taskKey, ...entry });
        continue;
      }

      const sceneLabel =
        task.sceneNumbers.length === 1
          ? `Cảnh ${task.sceneNumbers[0]}`
          : `Cảnh ${task.sceneNumbers.join(',')}`;

      // Try primary account first, then failover to another account if multiple accounts exist
      const tryOrder: MuseAccount[] = [
        primaryAccount,
        ...accounts.filter((a) => a.id !== primaryAccount.id).slice(0, 1),
      ];

      let succeeded = false;
      let lastErr = '';
      for (const acc of tryOrder) {
        if (signal?.aborted) return;
        activeMap.set(workerIdx, { accountLabel: acc.label, sceneLabel });
        emitProgress();
        try {
          const res = await generateWithMuseAccount({
            scene: task.scene,
            account: acc,
            aspectRatio,
            mode,
            showWorkerWindows,
            customPrompt: prompt,
            signal,
          });
          imageResultCache.set(cacheKey, res.imageUrl);
          apiCalls++;
          completed++;
          const entry = {
            imageUrl: res.imageUrl,
            prompt: res.prompt,
            accountLabel: res.accountLabel,
            fromCache: false,
          };
          results.set(task.taskKey, entry);
          activeMap.delete(workerIdx);
          emitProgress({ taskKey: task.taskKey, ...entry });
          succeeded = true;
          break;
        } catch (err: any) {
          lastErr = err?.message || 'Lỗi tạo ảnh Muse AI';
        }
      }

      if (!succeeded) {
        activeMap.delete(workerIdx);
        completed++;
        errors.push(`${sceneLabel}: ${lastErr}`);
        emitProgress();
      }
    }
  };

  await Promise.all(workerAccounts.map((acc, idx) => runWorker(idx, acc)));
  return { results, apiCalls, cacheHits, errors };
}

export async function generateSceneImageUniversal(params: {
  scene: StoryScene;
  sceneIndex?: number;
  provider: ImageProvider;
  geminiApiKey: string;
  geminiImageModel: string;
  museAccount?: MuseAccount;
  museShowWorkerWindows?: boolean;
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
    params.customPrompt?.trim() ||
    buildStickmanImagePrompt(params.scene, params.mode, params.sceneIndex ?? 0)
  ).slice(0, 4800);
  const modelKey =
    params.provider === 'gemini'
      ? params.geminiImageModel
      : params.provider === 'muse'
        ? params.museAccount
          ? `${params.museAccount.authMode}:${params.museAccount.loginUrl}:${params.museAccount.model || ''}`
          : `${params.museBaseUrl || ''}:${params.museModel || ''}`
        : 'ai33-v3';
  const cacheKey = `${params.scene.id}|${params.provider}|${modelKey}|${params.aspectRatio}|${params.mode}|${prompt}`;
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
        ? params.museAccount
          ? await generateWithMuseAccount({
              scene: params.scene,
              account: params.museAccount,
              aspectRatio: params.aspectRatio,
              mode: params.mode,
              showWorkerWindows: params.museShowWorkerWindows,
              customPrompt: prompt,
              signal: params.signal,
            })
          : await generateMuseSceneImage(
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
