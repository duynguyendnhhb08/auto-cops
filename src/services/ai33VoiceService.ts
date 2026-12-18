import type {
  Ai33Provider,
  SupportedLanguage,
  VoiceSettings,
} from '../types/storyboard';

export const DEFAULT_AI33_BASE_URL = 'https://api.ai33.pro';

export function resolveAi33BaseUrl(raw?: string): string {
  const cleaned = (raw || '').trim().replace(/\/+$/, '');
  if (!cleaned) return DEFAULT_AI33_BASE_URL;
  // Users often type ai33.pro or 33ai.pro — map cleanly to the official API endpoint
  if (/^https?:\/\/(www\.)?(ai33|33ai)\.pro$/i.test(cleaned)) {
    return DEFAULT_AI33_BASE_URL;
  }
  if (/^(www\.)?(ai33|33ai)\.pro$/i.test(cleaned)) {
    return DEFAULT_AI33_BASE_URL;
  }
  return /^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned}`;
}

export const DEFAULT_AI33_API_KEY =
  (import.meta as any).env?.VITE_AI33_API_KEY || '';

export const DEFAULT_VOICE_SETTINGS: VoiceSettings = {
  mode: 'ai33',
  ai33ApiKey: DEFAULT_AI33_API_KEY,
  ai33BaseUrl: DEFAULT_AI33_BASE_URL,
  ai33Provider: 'vbee',
  ai33VoiceId: 'vbee_hn_male_phuthang_stor_24k-stl',
  ai33VoiceName: 'Anh Khôi nâng cao (Kể chuyện VI)',
  ai33ModelId: 'eleven_multilingual_v2',
  autoSwitchMultilingual: true,
};

export interface Ai33VoiceItem {
  voice_id: string;
  name: string;
  description?: string | null;
  gender?: string | null;
  language?: string | null;
  category?: string | null;
}

export const PRESET_VOICES: Record<Ai33Provider, Ai33VoiceItem[]> = {
  vbee: [
    {
      voice_id: 'vbee_hn_male_phuthang_stor_24k-stl',
      name: 'Anh Khôi nâng cao (Nam kể chuyện - Rất hợp vụ án)',
      gender: 'male',
      language: 'Vietnamese',
      category: 'story',
    },
    {
      voice_id: 'vbee_hn_female_ngochuyen_full_48k-fhg',
      name: 'HN - Ngọc Huyền (Nữ review phim nổi tiếng)',
      gender: 'female',
      language: 'Vietnamese',
      category: 'review',
    },
    {
      voice_id: 'vbee_hn_male_minhquan_yt-stable',
      name: 'HN - Minh Quân (Nam YouTube tài liệu)',
      gender: 'male',
      language: 'Vietnamese',
      category: 'advertise',
    },
    {
      voice_id: 'vbee_sg_male_anhtu_yt_24k-pre',
      name: 'Anh Tú Pro (Nam miền Nam)',
      gender: 'male',
      language: 'Vietnamese',
      category: 'book',
    },
    {
      voice_id: 'vbee_sg_female_thanhmai_yt_24k-pre',
      name: 'Thanh Mai Pro (Nữ miền Nam)',
      gender: 'female',
      language: 'Vietnamese',
      category: 'book',
    },
  ],
  elevenlabs: [
    {
      voice_id: 'elevenlabs_JBFqnCBsd6RMkjVDRZzb',
      name: 'George - Captivating Storyteller (Đa ngôn ngữ VI/EN/JP/KR/DE)',
      gender: 'male',
      language: 'Multilingual',
      category: 'narrative_story',
    },
    {
      voice_id: 'elevenlabs_hpp4J3VqNfWAUOO0d1Us',
      name: 'Bella - Professional, Bright, Warm (Đa ngôn ngữ)',
      gender: 'female',
      language: 'Multilingual',
      category: 'informative',
    },
    {
      voice_id: 'elevenlabs_IKne3meq5aSn9XLyUdCD',
      name: 'Charlie - Deep, Confident (Đa ngôn ngữ)',
      gender: 'male',
      language: 'Multilingual',
      category: 'conversational',
    },
    {
      voice_id: 'elevenlabs_EXAVITQu4vr4xnSDxMaL',
      name: 'Sarah - Mature, Confident (Đa ngôn ngữ)',
      gender: 'female',
      language: 'Multilingual',
      category: 'entertainment',
    },
    {
      voice_id: 'elevenlabs_N2lVS1w4EtoT3dr4eOWO',
      name: 'Callum - Husky Dramatic (Đa ngôn ngữ)',
      gender: 'male',
      language: 'Multilingual',
      category: 'characters',
    },
  ],
  minimax: [
    {
      voice_id: 'minimax_209533299589198',
      name: 'Captivating Storyteller (MiniMax)',
      gender: 'male',
      language: 'Multilingual',
    },
  ],
  edge: [
    {
      voice_id: 'edge_vi-VN-NamMinhNeural',
      name: 'vi-VN-NamMinhNeural (Edge VI Nam)',
      gender: 'male',
      language: 'vi-VN',
    },
    {
      voice_id: 'edge_ja-JP-KeitaNeural',
      name: 'ja-JP-KeitaNeural (Edge JA Nam)',
      gender: 'male',
      language: 'ja-JP',
    },
    {
      voice_id: 'edge_ko-KR-InJoonNeural',
      name: 'ko-KR-InJoonNeural (Edge KO Nam)',
      gender: 'male',
      language: 'ko-KR',
    },
    {
      voice_id: 'edge_de-DE-ConradNeural',
      name: 'de-DE-ConradNeural (Edge DE Nam)',
      gender: 'male',
      language: 'de-DE',
    },
  ],
};

export async function fetchAi33Credits(apiKey: string, baseUrl?: string): Promise<number> {
  const apiBase = resolveAi33BaseUrl(baseUrl);
  const res = await fetch(`${apiBase}/v1/credits`, {
    headers: { 'xi-api-key': apiKey.trim() },
  });
  if (!res.ok) {
    throw new Error(`Không kiểm tra được credits ai33.pro (${res.status})`);
  }
  const data = await res.json();
  if (!data?.success) {
    throw new Error(data?.message || 'API key ai33.pro không hợp lệ.');
  }
  return Number(data.credits ?? 0);
}

export async function fetchAi33Voices(
  apiKey: string,
  provider: Ai33Provider,
  baseUrl?: string,
): Promise<Ai33VoiceItem[]> {
  try {
    const apiBase = resolveAi33BaseUrl(baseUrl);
    const res = await fetch(
      `${apiBase}/v3/voices?provider=${encodeURIComponent(provider)}&limit=30`,
      {
        headers: { 'xi-api-key': apiKey.trim() },
      },
    );
    if (!res.ok) return PRESET_VOICES[provider];
    const json = await res.json();
    const list: Ai33VoiceItem[] = Array.isArray(json?.data)
      ? json.data.map((v: any) => ({
          voice_id: String(v.voice_id),
          name: String(v.name || v.voice_id),
          description: v.description ?? null,
          gender: v.gender ?? null,
          language: v.language ?? null,
          category: v.category ?? null,
        }))
      : [];
    return list.length > 0 ? list : PRESET_VOICES[provider];
  } catch {
    return PRESET_VOICES[provider];
  }
}

export function resolveEffectiveVoiceId(
  settings: VoiceSettings,
  language: SupportedLanguage,
): { voiceId: string; modelId?: string } {
  const isVbee = settings.ai33VoiceId.startsWith('vbee_');

  // If script is EN/JA/KO/DE and user has a Vietnamese-only Vbee voice selected,
  // auto-switch to ElevenLabs Multilingual v2 George so it speaks JA/KO/DE/EN naturally!
  if (settings.autoSwitchMultilingual && isVbee && language !== 'vi') {
    return {
      voiceId: 'elevenlabs_JBFqnCBsd6RMkjVDRZzb',
      modelId: settings.ai33ModelId || 'eleven_multilingual_v2',
    };
  }

  return {
    voiceId: settings.ai33VoiceId,
    modelId: settings.ai33VoiceId.startsWith('elevenlabs_')
      ? settings.ai33ModelId || 'eleven_multilingual_v2'
      : undefined,
  };
}

export function makeVoiceCacheKey(
  text: string,
  settings: VoiceSettings,
  language: SupportedLanguage,
): string {
  const { voiceId, modelId } = resolveEffectiveVoiceId(settings, language);
  return `${voiceId}|${modelId || ''}|${text.trim()}`;
}

export async function generateAi33Voice(
  text: string,
  settings: VoiceSettings,
  language: SupportedLanguage,
  signal?: AbortSignal,
): Promise<{ audioUrl: string; creditCost?: number; voiceKey: string }> {
  const cleanText = text.trim();
  if (!cleanText) {
    throw new Error('Nội dung lời dẫn trống.');
  }
  const key = settings.ai33ApiKey.trim();
  if (!key) {
    throw new Error('Vui lòng nhập API Key của ai33.pro.');
  }

  const { voiceId, modelId } = resolveEffectiveVoiceId(settings, language);
  const voiceKey = makeVoiceCacheKey(cleanText, settings, language);

  const payload: Record<string, unknown> = {
    voice_id: voiceId,
    text: cleanText,
  };
  if (modelId) {
    payload.model_id = modelId;
  }

  const apiBase = resolveAi33BaseUrl(settings.ai33BaseUrl);
  const createRes = await fetch(`${apiBase}/v3/text-to-speech`, {
    method: 'POST',
    headers: {
      'xi-api-key': key,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
    signal,
  });

  const createJson = await createRes.json().catch(() => ({}));
  if (!createRes.ok || !createJson?.success || !createJson?.task_id) {
    throw new Error(
      createJson?.message ||
        createJson?.error?.message ||
        `ai33.pro lỗi tạo voice (${createRes.status})`,
    );
  }

  const taskId: string = createJson.task_id;

  // Poll /v1/task/{task_id} until done
  for (let attempt = 0; attempt < 35; attempt++) {
    if (signal?.aborted) {
      throw new Error('Đã hủy tạo voice.');
    }
    await new Promise((r) => setTimeout(r, attempt < 4 ? 900 : 1300));

    const pollRes = await fetch(`${apiBase}/v1/task/${encodeURIComponent(taskId)}`, {
      headers: { 'xi-api-key': key },
      signal,
    });
    if (!pollRes.ok) continue;
    const pollJson = await pollRes.json();

    if (pollJson?.status === 'done') {
      const audioUrl = pollJson?.metadata?.audio_url;
      if (!audioUrl) {
        throw new Error('ai33.pro hoàn tất nhưng không trả về audio_url.');
      }
      return {
        audioUrl,
        creditCost: pollJson.credit_cost,
        voiceKey,
      };
    }

    if (pollJson?.status === 'error' || pollJson?.status === 'failed') {
      throw new Error(pollJson?.error?.message || pollJson?.message || 'ai33.pro tạo voice thất bại.');
    }
  }

  throw new Error('Quá thời gian chờ ai33.pro xử lý giọng đọc.');
}
