import {
  CheckCircle2,
  Coins,
  Key,
  Loader2,
  Mic,
  RefreshCw,
  Volume2,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { audioEngine } from '../engine/audioEngine';
import {
  type Ai33VoiceItem,
  fetchAi33Credits,
  fetchAi33Voices,
  generateAi33Voice,
  PRESET_VOICES,
} from '../services/ai33VoiceService';
import type { Ai33Provider, SupportedLanguage, VoiceSettings } from '../types/storyboard';

interface Props {
  open: boolean;
  settings: VoiceSettings;
  language: SupportedLanguage;
  onChange: (next: VoiceSettings) => void;
  onClose: () => void;
}

const SAMPLE_LINES: Record<SupportedLanguage, string> = {
  vi: '23 giờ 14 phút, cảnh sát đã phát hiện dấu vết quan trọng ngay tại hiện trường.',
  en: 'At 11:14 PM, officers discovered a critical clue right at the scene.',
  ja: '午後11時14分、警察は現場で決定的な手がかりを発見しました。',
  ko: '밤 11시 14분, 경찰은 현장에서 결정적인 단서를 발견했습니다.',
  de: 'Um 23:14 Uhr entdeckte die Polizei eine entscheidende Spur direkt am Tatort.',
};

export function VoiceSettingsModal({ open, settings, language, onChange, onClose }: Props) {
  const [credits, setCredits] = useState<number | null>(null);
  const [loadingCredits, setLoadingCredits] = useState(false);
  const [voices, setVoices] = useState<Ai33VoiceItem[]>(PRESET_VOICES[settings.ai33Provider]);
  const [loadingVoices, setLoadingVoices] = useState(false);
  const [testingVoice, setTestingVoice] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadCredits = async (key: string) => {
    if (!key.trim()) {
      setCredits(null);
      return;
    }
    setLoadingCredits(true);
    setError(null);
    try {
      const c = await fetchAi33Credits(key);
      setCredits(c);
    } catch (err: any) {
      setCredits(null);
      setError(err?.message || 'Không kết nối được ai33.pro');
    } finally {
      setLoadingCredits(false);
    }
  };

  const loadVoices = async (key: string, provider: Ai33Provider) => {
    setLoadingVoices(true);
    try {
      const list = await fetchAi33Voices(key, provider);
      // Merge presets at top so best Vietnamese/storyteller voices are always easy to pick
      const presetIds = new Set(PRESET_VOICES[provider].map((p) => p.voice_id));
      const merged = [
        ...PRESET_VOICES[provider],
        ...list.filter((v) => !presetIds.has(v.voice_id)),
      ];
      setVoices(merged);
    } finally {
      setLoadingVoices(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    loadCredits(settings.ai33ApiKey);
    loadVoices(settings.ai33ApiKey, settings.ai33Provider);
  }, [open, settings.ai33Provider]);

  if (!open) return null;

  const handleProviderChange = (prov: Ai33Provider) => {
    const first = PRESET_VOICES[prov][0];
    onChange({
      ...settings,
      ai33Provider: prov,
      ai33VoiceId: first.voice_id,
      ai33VoiceName: first.name,
    });
  };

  const handleTestVoice = async () => {
    setTestingVoice(true);
    setError(null);
    try {
      const sample = SAMPLE_LINES[language] || SAMPLE_LINES.vi;
      const res = await generateAi33Voice(sample, settings, language);
      await audioEngine.playVoiceUrl(res.audioUrl);
      loadCredits(settings.ai33ApiKey);
    } catch (err: any) {
      setError(err?.message || 'Không thể phát thử giọng AI33.');
    } finally {
      setTestingVoice(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-xl rounded-2xl border border-slate-700/80 bg-[#0e1525] shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
              <Mic className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">Cấu hình Giọng đọc AI (ai33.pro)</h2>
              <p className="text-xs text-slate-400">
                Giọng đọc studio Vbee / ElevenLabs — phát trực tiếp & lồng thẳng vào video xuất ra
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="max-h-[75vh] space-y-4 overflow-y-auto p-5">
          {/* Engine Mode */}
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => onChange({ ...settings, mode: 'ai33' })}
              className={`rounded-xl border p-3 text-left transition ${
                settings.mode === 'ai33'
                  ? 'border-emerald-500 bg-emerald-500/15 text-white'
                  : 'border-slate-800 bg-slate-900/60 text-slate-300 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center gap-1.5 text-sm font-bold">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" /> AI33.pro Studio Voice
              </div>
              <div className="mt-0.5 text-[11px] text-slate-400">
                Giọng cực tự nhiên, tự động lồng vào file video HD
              </div>
            </button>
            <button
              onClick={() => onChange({ ...settings, mode: 'browser' })}
              className={`rounded-xl border p-3 text-left transition ${
                settings.mode === 'browser'
                  ? 'border-blue-500 bg-blue-500/15 text-white'
                  : 'border-slate-800 bg-slate-900/60 text-slate-300 hover:border-slate-700'
              }`}
            >
              <div className="text-sm font-bold">Browser Web Speech</div>
              <div className="mt-0.5 text-[11px] text-slate-400">
                Miễn phí trên trình duyệt (chỉ dùng khi xem trước)
              </div>
            </button>
          </div>

          {settings.mode === 'ai33' && (
            <>
              {/* API Key & Credits */}
              <div className="space-y-2.5 rounded-xl border border-slate-800 bg-slate-900/50 p-3.5">
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
                    <Key className="h-3.5 w-3.5 text-emerald-400" /> API Key ai33.pro
                  </label>
                  <div className="flex items-center gap-2">
                    {credits !== null && (
                      <span className="flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 font-mono text-[11px] font-bold text-amber-300">
                        <Coins className="h-3 w-3" /> {credits.toLocaleString()} credits
                      </span>
                    )}
                    <button
                      onClick={() => loadCredits(settings.ai33ApiKey)}
                      disabled={loadingCredits}
                      className="rounded bg-slate-800 p-1 text-slate-300 hover:bg-slate-700"
                      title="Kiểm tra lại credits"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${loadingCredits ? 'animate-spin' : ''}`} />
                    </button>
                  </div>
                </div>
                <input
                  type="password"
                  value={settings.ai33ApiKey}
                  onChange={(e) => onChange({ ...settings, ai33ApiKey: e.target.value })}
                  placeholder="sk_..."
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>

              {/* Voice Provider Selector */}
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                  Kho giọng đọc (Engine trên ai33.pro)
                </label>
                <div className="grid grid-cols-4 gap-1.5">
                  {(
                    [
                      { id: 'vbee', label: 'Vbee (VI)', desc: 'Chuẩn Việt' },
                      { id: 'elevenlabs', label: 'ElevenLabs', desc: 'Đa ngôn ngữ' },
                      { id: 'minimax', label: 'MiniMax', desc: 'Truyền cảm' },
                      { id: 'edge', label: 'Edge', desc: 'Nhanh / Rẻ' },
                    ] as const
                  ).map((p) => (
                    <button
                      key={p.id}
                      onClick={() => handleProviderChange(p.id)}
                      className={`rounded-lg border px-2 py-2 text-center transition ${
                        settings.ai33Provider === p.id
                          ? 'border-emerald-500 bg-emerald-500/15 text-white'
                          : 'border-slate-800 bg-slate-900/60 text-slate-400 hover:border-slate-700'
                      }`}
                    >
                      <div className="text-xs font-bold">{p.label}</div>
                      <div className="text-[10px] text-slate-400">{p.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Voice Picker */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-300">
                    Chọn giọng thuyết minh ({voices.length} giọng)
                  </label>
                  {loadingVoices && <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-400" />}
                </div>
                <select
                  value={settings.ai33VoiceId}
                  onChange={(e) => {
                    const found = voices.find((v) => v.voice_id === e.target.value);
                    onChange({
                      ...settings,
                      ai33VoiceId: e.target.value,
                      ai33VoiceName: found?.name || e.target.value,
                    });
                  }}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
                >
                  {voices.map((v) => (
                    <option key={v.voice_id} value={v.voice_id}>
                      {v.name} {v.gender ? `(${v.gender})` : ''} {v.category ? `• ${v.category}` : ''}
                    </option>
                  ))}
                </select>

                {settings.ai33Provider === 'elevenlabs' && (
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-400">
                      Model ElevenLabs
                    </label>
                    <select
                      value={settings.ai33ModelId}
                      onChange={(e) => onChange({ ...settings, ai33ModelId: e.target.value })}
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 font-mono text-xs text-slate-200"
                    >
                      <option value="eleven_multilingual_v2">
                        eleven_multilingual_v2 (Tốt nhất cho VI / EN / JP / KR / DE)
                      </option>
                      <option value="eleven_v3">eleven_v3 (Biểu cảm cao)</option>
                      <option value="eleven_flash_v2_5">eleven_flash_v2_5 (Siêu nhanh)</option>
                      <option value="eleven_v4">eleven_v4 (Mới nhất)</option>
                    </select>
                  </div>
                )}

                <label className="flex cursor-pointer items-center gap-2 pt-1 text-xs text-slate-300">
                  <input
                    type="checkbox"
                    checked={settings.autoSwitchMultilingual}
                    onChange={(e) =>
                      onChange({ ...settings, autoSwitchMultilingual: e.target.checked })
                    }
                    className="accent-emerald-500"
                  />
                  Tự động chuyển sang ElevenLabs Đa ngôn ngữ khi kịch bản là Tiếng Anh / Nhật / Hàn / Đức
                </label>
              </div>

              {/* Test Voice Button */}
              <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/60 p-3">
                <div className="text-xs text-slate-300">
                  Nghe thử giọng mẫu ({language.toUpperCase()}) trực tiếp từ ai33.pro
                </div>
                <button
                  onClick={handleTestVoice}
                  disabled={testingVoice}
                  className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-50"
                >
                  {testingVoice ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Volume2 className="h-3.5 w-3.5" />
                  )}
                  {testingVoice ? 'Đang tạo...' : 'Nghe thử giọng'}
                </button>
              </div>
            </>
          )}

          {error && (
            <div className="rounded-lg border border-red-500/40 bg-red-500/15 px-3 py-2 text-xs text-red-200">
              {error}
            </div>
          )}
        </div>

        <div className="flex justify-end border-t border-slate-800 px-5 py-3.5">
          <button
            onClick={onClose}
            className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500"
          >
            Lưu & Đóng
          </button>
        </div>
      </div>
    </div>
  );
}
