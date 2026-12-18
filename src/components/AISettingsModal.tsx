import { CheckCircle2, Cpu, Image, Key, Sparkles, UserCircle2, X } from 'lucide-react';
import {
  GEMINI_IMAGE_MODELS,
  MUSE_BASE_PRESETS,
  MUSE_IMAGE_MODELS,
} from '../services/ai33ImageService';
import type { AISettings } from '../types/storyboard';

interface Props {
  open: boolean;
  settings: AISettings;
  onChange: (next: AISettings) => void;
  onClose: () => void;
}

export function AISettingsModal({ open, settings, onChange, onClose }: Props) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-xl rounded-2xl border border-slate-700/80 bg-[#0e1525] shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-500/15 text-blue-400">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">Cấu hình AI Phân tích & Vẽ Hình</h2>
              <p className="text-xs text-slate-400">
                Nhập Gemini API Key để dùng chung cho cả đọc hiểu kịch bản lẫn vẽ hình Stickman 2D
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

        <div className="max-h-[75vh] space-y-5 overflow-y-auto p-5">
          {/* Shared Gemini API Key Box */}
          <div className="space-y-2 rounded-xl border border-blue-500/35 bg-blue-950/20 p-4">
            <label className="flex items-center gap-1.5 text-xs font-bold text-blue-200">
              <Key className="h-3.5 w-3.5 text-blue-400" /> Gemini API Key (Google AI Studio)
            </label>
            <input
              type="password"
              value={settings.geminiApiKey}
              onChange={(e) => onChange({ ...settings, geminiApiKey: e.target.value })}
              placeholder="AIzaSy..."
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
            />
            <p className="text-[11px] text-slate-400">
              Key chỉ lưu cục bộ trên trình duyệt của bạn, dùng được cho cả <strong>Phân tích kịch bản Gemini</strong> và <strong>Vẽ hình 2D Stickman bằng Gemini</strong>.
            </p>
          </div>

          {/* Section 1: Image Generation Engine */}
          <div className="space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-purple-300">
              <Image className="h-4 w-4" /> Engine Vẽ Hình 2D Stickman
            </div>
            <div className="grid grid-cols-3 gap-2">
              <button
                onClick={() => onChange({ ...settings, imageProvider: 'muse' })}
                className={`rounded-xl border p-2.5 text-left transition ${
                  settings.imageProvider === 'muse'
                    ? 'border-pink-500 bg-pink-500/15 text-white'
                    : 'border-slate-800 bg-slate-900/60 text-slate-300 hover:border-slate-700'
                }`}
              >
                <div className="text-xs font-bold">Muse AI (Tài khoản)</div>
                <div className="mt-0.5 text-[10px] text-slate-400">
                  Kết nối tài khoản Muse AI tạo Stickman
                </div>
              </button>
              <button
                onClick={() => onChange({ ...settings, imageProvider: 'gemini' })}
                className={`rounded-xl border p-2.5 text-left transition ${
                  settings.imageProvider === 'gemini'
                    ? 'border-purple-500 bg-purple-500/15 text-white'
                    : 'border-slate-800 bg-slate-900/60 text-slate-300 hover:border-slate-700'
                }`}
              >
                <div className="text-xs font-bold">Gemini API</div>
                <div className="mt-0.5 text-[10px] text-slate-400">
                  Gemini Flash Image / Imagen 4
                </div>
              </button>
              <button
                onClick={() => onChange({ ...settings, imageProvider: 'ai33' })}
                className={`rounded-xl border p-2.5 text-left transition ${
                  settings.imageProvider === 'ai33'
                    ? 'border-purple-500 bg-purple-500/15 text-white'
                    : 'border-slate-800 bg-slate-900/60 text-slate-300 hover:border-slate-700'
                }`}
              >
                <div className="text-xs font-bold">AI33.pro</div>
                <div className="mt-0.5 text-[10px] text-slate-400">
                  Imagen 3 dùng chung credit ai33
                </div>
              </button>
            </div>

            {settings.imageProvider === 'muse' && (
              <div className="space-y-2.5 rounded-xl border border-pink-500/35 bg-pink-950/15 p-3.5">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs font-bold text-pink-200">
                    <UserCircle2 className="h-4 w-4 text-pink-400" /> Kết nối Tài khoản Muse AI
                  </span>
                  {settings.museApiKey.trim() && (
                    <span className="flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                      <CheckCircle2 className="h-3 w-3" /> Đã thêm tài khoản
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                      Email / Tên tài khoản Muse AI
                    </label>
                    <input
                      type="text"
                      value={settings.museAccountEmail}
                      onChange={(e) => onChange({ ...settings, museAccountEmail: e.target.value })}
                      placeholder="tenban@gmail.com"
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white placeholder-slate-500 focus:border-pink-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                      API Key / Token Muse AI
                    </label>
                    <input
                      type="password"
                      value={settings.museApiKey}
                      onChange={(e) => onChange({ ...settings, museApiKey: e.target.value })}
                      placeholder="sk-..."
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-white placeholder-slate-500 focus:border-pink-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                      Nền tảng / Base URL Muse AI
                    </label>
                    <select
                      value={
                        MUSE_BASE_PRESETS.some((p) => p.url === settings.museBaseUrl)
                          ? settings.museBaseUrl
                          : '__custom__'
                      }
                      onChange={(e) => {
                        if (e.target.value !== '__custom__') {
                          onChange({ ...settings, museBaseUrl: e.target.value });
                        }
                      }}
                      className="mb-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-white"
                    >
                      {MUSE_BASE_PRESETS.map((p) => (
                        <option key={p.url} value={p.url}>
                          {p.label}
                        </option>
                      ))}
                      <option value="__custom__">URL Muse AI tùy chỉnh...</option>
                    </select>
                    <input
                      type="text"
                      value={settings.museBaseUrl}
                      onChange={(e) => onChange({ ...settings, museBaseUrl: e.target.value })}
                      placeholder="https://muse-ai.pro"
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 font-mono text-[11px] text-pink-200"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                      Model vẽ Stickman (Muse AI)
                    </label>
                    <select
                      value={
                        MUSE_IMAGE_MODELS.some((m) => m.id === settings.museModel)
                          ? settings.museModel
                          : '__custom__'
                      }
                      onChange={(e) => {
                        if (e.target.value !== '__custom__') {
                          onChange({ ...settings, museModel: e.target.value });
                        }
                      }}
                      className="mb-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-white"
                    >
                      {MUSE_IMAGE_MODELS.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.label}
                        </option>
                      ))}
                      <option value="__custom__">Model tùy chỉnh...</option>
                    </select>
                    <input
                      type="text"
                      value={settings.museModel}
                      onChange={(e) => onChange({ ...settings, museModel: e.target.value })}
                      placeholder="muse-image-2"
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 font-mono text-[11px] text-pink-200"
                    />
                  </div>
                </div>
                <p className="text-[10px] text-slate-400">
                  Lấy API Key từ tài khoản Muse AI của bạn (ví dụ <code>muse-ai.pro/settings/apikeys</code> hoặc <code>dev.meta.ai/api-keys</code>). Thông tin chỉ lưu cục bộ trên máy bạn.
                </p>
              </div>
            )}

            {settings.imageProvider === 'gemini' && (
              <div className="space-y-1.5 rounded-xl border border-slate-800 bg-slate-900/50 p-3">
                <label className="block text-[11px] font-semibold text-slate-300">
                  Model vẽ ảnh Gemini
                </label>
                <select
                  value={
                    GEMINI_IMAGE_MODELS.some((m) => m.id === settings.geminiImageModel)
                      ? settings.geminiImageModel
                      : '__custom__'
                  }
                  onChange={(e) => {
                    if (e.target.value !== '__custom__') {
                      onChange({ ...settings, geminiImageModel: e.target.value });
                    }
                  }}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white focus:border-purple-500 focus:outline-none"
                >
                  {GEMINI_IMAGE_MODELS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                  <option value="__custom__">Model tùy chỉnh bên dưới...</option>
                </select>
                <input
                  type="text"
                  value={settings.geminiImageModel}
                  onChange={(e) => onChange({ ...settings, geminiImageModel: e.target.value })}
                  placeholder="gemini-2.5-flash-image"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-purple-200 focus:border-purple-500 focus:outline-none"
                />
              </div>
            )}
          </div>

          {/* Section 2: Script Analysis Engine */}
          <div className="space-y-2.5 border-t border-slate-800 pt-4">
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-blue-300">
              <Cpu className="h-4 w-4" /> Engine Đọc & Phân tích Kịch bản
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'local', label: 'Offline Local', desc: 'Nhanh, miễn phí' },
                  { id: 'gemini', label: 'Gemini API', desc: 'Hiểu sâu tự do' },
                  { id: 'openai', label: 'OpenAI / Ollama', desc: 'Tương thích OpenAI' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => onChange({ ...settings, provider: opt.id })}
                  className={`rounded-xl border p-2.5 text-left transition ${
                    settings.provider === opt.id
                      ? 'border-blue-500 bg-blue-500/15 text-white'
                      : 'border-slate-800 bg-slate-900/60 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  <div className="text-xs font-bold">{opt.label}</div>
                  <div className="mt-0.5 text-[10px] text-slate-400">{opt.desc}</div>
                </button>
              ))}
            </div>

            {settings.provider === 'gemini' && (
              <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-3">
                <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                  Model đọc hiểu kịch bản Gemini
                </label>
                <input
                  type="text"
                  value={settings.geminiModel}
                  onChange={(e) => onChange({ ...settings, geminiModel: e.target.value })}
                  placeholder="gemini-2.5-flash"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 font-mono text-xs text-white focus:border-blue-500 focus:outline-none"
                />
              </div>
            )}

            {settings.provider === 'openai' && (
              <div className="space-y-2.5 rounded-xl border border-slate-800 bg-slate-900/50 p-3">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                    API Base URL (Ollama: http://localhost:11434/v1)
                  </label>
                  <input
                    type="text"
                    value={settings.openaiBaseUrl}
                    onChange={(e) => onChange({ ...settings, openaiBaseUrl: e.target.value })}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 font-mono text-xs text-white"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="password"
                    value={settings.openaiApiKey}
                    onChange={(e) => onChange({ ...settings, openaiApiKey: e.target.value })}
                    placeholder="API Key (sk-...)"
                    className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white"
                  />
                  <input
                    type="text"
                    value={settings.openaiModel}
                    onChange={(e) => onChange({ ...settings, openaiModel: e.target.value })}
                    placeholder="gpt-4o-mini"
                    className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 font-mono text-xs text-white"
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="flex justify-end border-t border-slate-800 px-5 py-3.5">
          <button
            onClick={onClose}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500"
          >
            Lưu & Đóng
          </button>
        </div>
      </div>
    </div>
  );
}
