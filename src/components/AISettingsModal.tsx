import {
  CheckCircle2,
  Cpu,
  ExternalLink,
  Eye,
  EyeOff,
  Image,
  Key,
  Layers,
  LogIn,
  LogOut,
  Mic,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  UserCircle2,
  X,
  Zap,
} from 'lucide-react';
import { useState } from 'react';
import {
  GEMINI_IMAGE_MODELS,
  MUSE_BASE_PRESETS,
  MUSE_IMAGE_MODELS,
  MUSE_LOGIN_PRESETS,
} from '../services/ai33ImageService';
import type { AISettings, MuseAccount } from '../types/storyboard';

interface Props {
  open: boolean;
  settings: AISettings;
  ai33VoiceHasKey?: boolean;
  onOpenVoiceSettings?: () => void;
  onChange: (next: AISettings) => void;
  onClose: () => void;
}

export function AISettingsModal({
  open,
  settings,
  ai33VoiceHasKey,
  onOpenVoiceSettings,
  onChange,
  onClose,
}: Props) {
  const [checkingId, setCheckingId] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  if (!open) return null;

  const isElectron = Boolean(typeof window !== 'undefined' && window.desktopApp?.isElectron);
  const accounts = settings.museAccounts || [];
  const enabledCount = accounts.filter((a) => a.enabled).length;

  const updateAccount = (id: string, patch: Partial<MuseAccount>) => {
    onChange({
      ...settings,
      museAccounts: accounts.map((a) => (a.id === id ? { ...a, ...patch } : a)),
    });
  };

  const addAccount = () => {
    const idx = accounts.length + 1;
    const newAcc: MuseAccount = {
      id: `muse_${Date.now().toString(36)}_${idx}`,
      label: `Muse #${idx}`,
      enabled: true,
      authMode: isElectron ? 'browser_session' : 'browser_session',
      loginUrl: 'https://www.meta.ai',
      sessionLoggedIn: false,
      cookieCount: 0,
      apiKey: '',
      baseUrl: 'https://muse-ai.pro',
      model: 'muse-image-2',
    };
    const nextList = [...accounts, newAcc];
    onChange({
      ...settings,
      museAccounts: nextList,
      museConcurrency: Math.min(8, Math.max(settings.museConcurrency || 1, nextList.filter((a) => a.enabled).length)),
    });
  };

  const deleteAccount = async (acc: MuseAccount) => {
    if (isElectron && window.desktopApp?.museLogout) {
      await window.desktopApp.museLogout({ accountId: acc.id }).catch(() => {});
    }
    const nextList = accounts.filter((a) => a.id !== acc.id);
    onChange({
      ...settings,
      museAccounts: nextList,
      museConcurrency: Math.max(1, Math.min(settings.museConcurrency || 1, Math.max(1, nextList.length))),
    });
  };

  const handleOpenLoginTab = async (acc: MuseAccount) => {
    const url = (acc.loginUrl || 'https://www.meta.ai').trim();
    if (isElectron && window.desktopApp?.museOpenLogin) {
      setStatusNote(
        `Đã mở tab đăng nhập riêng cho "${acc.label}". Hãy đăng nhập xong rồi đóng cửa sổ — phiên đăng nhập sẽ tự lưu vĩnh viễn!`,
      );
      await window.desktopApp.museOpenLogin({
        accountId: acc.id,
        label: acc.label,
        loginUrl: url,
      });
    } else {
      window.open(url, '_blank', 'noopener,noreferrer');
      setStatusNote(
        'Bạn đang chạy trên trình duyệt web nên tab mở ở ngoài. Để đăng nhập thẳng nhiều tài khoản Muse AI không cần API Key, hãy mở ứng dụng Desktop (.exe).',
      );
    }
  };

  const handleCheckSession = async (acc: MuseAccount) => {
    if (!isElectron || !window.desktopApp?.museCheckSession) return;
    setCheckingId(acc.id);
    try {
      const res = await window.desktopApp.museCheckSession({
        accountId: acc.id,
        loginUrl: acc.loginUrl || 'https://www.meta.ai',
      });
      updateAccount(acc.id, {
        sessionLoggedIn: res.loggedIn,
        cookieCount: res.cookieCount,
      });
      setStatusNote(
        res.loggedIn
          ? `"${acc.label}" đã có phiên đăng nhập sẵn sàng (${res.cookieCount} cookies)!`
          : `"${acc.label}" chưa có phiên đăng nhập. Hãy bấm "Mở Tab Đăng Nhập".`,
      );
    } finally {
      setCheckingId(null);
    }
  };

  const handleLogout = async (acc: MuseAccount) => {
    if (isElectron && window.desktopApp?.museLogout) {
      await window.desktopApp.museLogout({ accountId: acc.id });
    }
    updateAccount(acc.id, { sessionLoggedIn: false, cookieCount: 0 });
    setStatusNote(`Đã xóa phiên đăng nhập của "${acc.label}".`);
  };

  const handleToggleShowWorkers = (show: boolean) => {
    onChange({ ...settings, museShowWorkerWindows: show });
    if (isElectron && window.desktopApp?.museToggleWorkers) {
      window.desktopApp.museToggleWorkers(show).catch(() => {});
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-2xl rounded-2xl border border-slate-700/80 bg-[#0e1525] shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-pink-500/15 text-pink-400">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">
                Cấu hình Tài khoản Muse AI (Đa luồng) & AI Engine
              </h2>
              <p className="text-xs text-slate-400">
                Đăng nhập thẳng nhiều tài khoản Muse AI không cần API Key để vẽ song song cực nhanh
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

        <div className="max-h-[78vh] space-y-5 overflow-y-auto p-5">
          {/* Quick shortcut to AI33.pro / 33ai.pro Voice API */}
          {onOpenVoiceSettings && (
            <div className="flex items-center justify-between rounded-xl border border-emerald-500/35 bg-emerald-950/20 px-4 py-3">
              <div className="flex items-center gap-2.5">
                <Mic className="h-4 w-4 text-emerald-400" />
                <div>
                  <div className="text-xs font-bold text-emerald-200">
                    Giọng đọc AI (ai33.pro / 33ai.pro API)
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {ai33VoiceHasKey
                      ? 'Đã cấu hình API Key ai33.pro — sẵn sàng lồng tiếng đa luồng.'
                      : 'Chưa nhập API Key ai33.pro / 33ai.pro để tạo giọng đọc studio.'}
                  </div>
                </div>
              </div>
              <button
                onClick={() => {
                  onClose();
                  onOpenVoiceSettings();
                }}
                className="shrink-0 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-500"
              >
                {ai33VoiceHasKey ? 'Cấu hình Voice' : '+ Nhập API 33ai.pro'}
              </button>
            </div>
          )}

          {/* Section 1: Image Generation Engine */}
          <div className="space-y-3">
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
                <div className="flex items-center justify-between text-xs font-bold">
                  <span>Muse AI (Đa luồng)</span>
                  <span className="rounded bg-pink-500/25 px-1.5 py-0.5 text-[10px] text-pink-200">
                    {enabledCount} TK
                  </span>
                </div>
                <div className="mt-0.5 text-[10px] text-slate-400">
                  Mở tab đăng nhập thẳng, chạy nhiều nick song song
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
              <div className="space-y-3 rounded-xl border border-pink-500/35 bg-pink-950/15 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 text-xs font-bold text-pink-200">
                      <Layers className="h-4 w-4 text-pink-400" />
                      Danh sách Tài khoản Muse AI ({accounts.length} nick • {enabledCount} đang bật)
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      Mỗi tài khoản có 1 phiên trình duyệt độc lập hoàn toàn — đăng nhập 3 nick = vẽ 3 cảnh cùng lúc!
                    </p>
                  </div>
                  <button
                    onClick={addAccount}
                    className="flex items-center gap-1 rounded-lg bg-pink-600 px-3 py-1.5 text-xs font-bold text-white shadow hover:bg-pink-500"
                  >
                    <Plus className="h-3.5 w-3.5" /> Thêm tài khoản Muse
                  </button>
                </div>

                {/* Multi-Thread Controls */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2">
                  <div className="flex items-center gap-2 text-xs text-slate-200">
                    <Zap className="h-4 w-4 text-amber-400" />
                    <span className="font-semibold">Số luồng song song:</span>
                    <input
                      type="range"
                      min={1}
                      max={8}
                      value={settings.museConcurrency || 1}
                      onChange={(e) =>
                        onChange({ ...settings, museConcurrency: Number(e.target.value) })
                      }
                      className="w-24 accent-pink-500"
                    />
                    <span className="rounded bg-amber-500/20 px-2 py-0.5 font-mono text-xs font-bold text-amber-300">
                      {settings.museConcurrency || 1} luồng
                    </span>
                  </div>

                  <button
                    onClick={() => handleToggleShowWorkers(!settings.museShowWorkerWindows)}
                    className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                      settings.museShowWorkerWindows
                        ? 'border-blue-500/60 bg-blue-500/15 text-blue-200'
                        : 'border-slate-700 bg-slate-900 text-slate-300 hover:text-white'
                    }`}
                    title="Bật để xem trực tiếp các tab Muse AI đang tự động vẽ song song"
                  >
                    {settings.museShowWorkerWindows ? (
                      <Eye className="h-3.5 w-3.5" />
                    ) : (
                      <EyeOff className="h-3.5 w-3.5" />
                    )}
                    {settings.museShowWorkerWindows ? 'Đang hiện tab chạy' : 'Chạy ẩn tab'}
                  </button>
                </div>

                {!isElectron && (
                  <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200">
                    Mẹo: Chế độ <strong>Mở Tab Đăng Nhập trực tiếp không cần API Key</strong> hoạt động mạnh nhất trên ứng dụng Windows <code>.exe</code> (tự tách phiên cookie cho từng nick & tự gửi prompt song song).
                  </div>
                )}

                {statusNote && (
                  <div className="rounded-lg border border-blue-500/40 bg-blue-500/10 px-3 py-2 text-[11px] text-blue-200">
                    {statusNote}
                  </div>
                )}

                {/* Account List */}
                <div className="space-y-2.5">
                  {accounts.length === 0 && (
                    <div className="rounded-lg border border-dashed border-slate-700 p-4 text-center text-xs text-slate-400">
                      Chưa có tài khoản Muse AI nào. Bấm <strong>"+ Thêm tài khoản Muse"</strong> để bắt đầu.
                    </div>
                  )}

                  {accounts.map((acc, idx) => (
                    <div
                      key={acc.id}
                      className={`space-y-2.5 rounded-xl border p-3 transition ${
                        acc.enabled
                          ? 'border-slate-700/90 bg-slate-950/80'
                          : 'border-slate-800/60 bg-slate-950/35 opacity-60'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={acc.enabled}
                            onChange={(e) => updateAccount(acc.id, { enabled: e.target.checked })}
                            className="h-4 w-4 accent-pink-500"
                            title="Bật/tắt tài khoản này khi chạy đa luồng"
                          />
                          <UserCircle2 className="h-4 w-4 text-pink-400" />
                          <input
                            type="text"
                            value={acc.label}
                            onChange={(e) => updateAccount(acc.id, { label: e.target.value })}
                            placeholder={`Muse #${idx + 1}`}
                            className="w-36 rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs font-bold text-white focus:border-pink-500 focus:outline-none"
                          />
                          {acc.authMode === 'browser_session' ? (
                            acc.sessionLoggedIn ? (
                              <span className="flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                                <CheckCircle2 className="h-3 w-3" /> Đã đăng nhập
                                {acc.cookieCount ? ` (${acc.cookieCount})` : ''}
                              </span>
                            ) : (
                              <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
                                Chưa đăng nhập
                              </span>
                            )
                          ) : acc.apiKey?.trim() ? (
                            <span className="flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                              <CheckCircle2 className="h-3 w-3" /> Đã có API Key
                            </span>
                          ) : (
                            <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[10px] text-slate-400">
                              Chưa có Key
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5">
                          <select
                            value={acc.authMode}
                            onChange={(e) =>
                              updateAccount(acc.id, {
                                authMode: e.target.value as MuseAccount['authMode'],
                              })
                            }
                            className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] font-semibold text-slate-200"
                          >
                            <option value="browser_session">Đăng nhập trực tiếp (Mở tab)</option>
                            <option value="api_key">Dùng API Key</option>
                          </select>

                          <button
                            onClick={() => deleteAccount(acc)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-red-500/15 hover:text-red-400"
                            title="Xóa tài khoản này"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {acc.authMode === 'browser_session' ? (
                        <div className="space-y-2">
                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                            <select
                              value={
                                MUSE_LOGIN_PRESETS.some((p) => p.url === acc.loginUrl)
                                  ? acc.loginUrl
                                  : '__custom__'
                              }
                              onChange={(e) => {
                                if (e.target.value !== '__custom__') {
                                  updateAccount(acc.id, { loginUrl: e.target.value });
                                }
                              }}
                              className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
                            >
                              {MUSE_LOGIN_PRESETS.map((p) => (
                                <option key={p.url} value={p.url}>
                                  {p.label}
                                </option>
                              ))}
                              <option value="__custom__">Trang web Muse AI khác...</option>
                            </select>
                            <input
                              type="text"
                              value={acc.loginUrl}
                              onChange={(e) => updateAccount(acc.id, { loginUrl: e.target.value })}
                              placeholder="https://www.meta.ai"
                              className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-[11px] text-pink-200"
                            />
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              onClick={() => handleOpenLoginTab(acc)}
                              className="flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-pink-600 to-purple-600 px-3 py-1.5 text-xs font-bold text-white shadow hover:from-pink-500 hover:to-purple-500"
                            >
                              {isElectron ? (
                                <LogIn className="h-3.5 w-3.5" />
                              ) : (
                                <ExternalLink className="h-3.5 w-3.5" />
                              )}
                              {acc.sessionLoggedIn ? 'Mở lại Tab tài khoản' : 'Mở Tab Đăng Nhập Muse AI'}
                            </button>

                            {isElectron && (
                              <>
                                <button
                                  onClick={() => handleCheckSession(acc)}
                                  disabled={checkingId === acc.id}
                                  className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:border-slate-500"
                                >
                                  <RefreshCw
                                    className={`h-3 w-3 ${checkingId === acc.id ? 'animate-spin' : ''}`}
                                  />
                                  Kiểm tra phiên
                                </button>
                                {acc.sessionLoggedIn && (
                                  <button
                                    onClick={() => handleLogout(acc)}
                                    className="flex items-center gap-1 rounded-lg border border-red-500/30 bg-red-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-red-300 hover:bg-red-500/20"
                                  >
                                    <LogOut className="h-3 w-3" /> Đăng xuất
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                          <input
                            type="password"
                            value={acc.apiKey || ''}
                            onChange={(e) => updateAccount(acc.id, { apiKey: e.target.value })}
                            placeholder="API Key (sk-...)"
                            className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-xs text-white"
                          />
                          <select
                            value={
                              MUSE_BASE_PRESETS.some((p) => p.url === acc.baseUrl)
                                ? acc.baseUrl
                                : MUSE_BASE_PRESETS[0].url
                            }
                            onChange={(e) => updateAccount(acc.id, { baseUrl: e.target.value })}
                            className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-white"
                          >
                            {MUSE_BASE_PRESETS.map((p) => (
                              <option key={p.url} value={p.url}>
                                {p.label}
                              </option>
                            ))}
                          </select>
                          <select
                            value={acc.model || 'muse-image-2'}
                            onChange={(e) => updateAccount(acc.id, { model: e.target.value })}
                            className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-white"
                          >
                            {MUSE_IMAGE_MODELS.map((m) => (
                              <option key={m.id} value={m.id}>
                                {m.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {settings.imageProvider === 'gemini' && (
              <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-900/50 p-3">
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

          {/* Shared Gemini API Key Box */}
          <div className="space-y-2 rounded-xl border border-blue-500/30 bg-blue-950/15 p-3.5">
            <label className="flex items-center gap-1.5 text-xs font-bold text-blue-200">
              <Key className="h-3.5 w-3.5 text-blue-400" /> Gemini API Key (tùy chọn — dùng nếu chọn Gemini)
            </label>
            <input
              type="password"
              value={settings.geminiApiKey}
              onChange={(e) => onChange({ ...settings, geminiApiKey: e.target.value })}
              placeholder="AIzaSy..."
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
            />
          </div>

          {/* Section 2: Script Analysis Engine */}
          <div className="space-y-2.5 border-t border-slate-800 pt-4">
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-blue-300">
              <Cpu className="h-4 w-4" /> Engine Đọc & Phân tích Kịch bản
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'local', label: 'Offline Local', desc: 'Nhanh, miễn phí 0 token' },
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

        <div className="flex items-center justify-between border-t border-slate-800 px-5 py-3.5">
          <div className="flex items-center gap-1.5 text-[11px] text-emerald-300">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
            <span>
              Tự động lưu vĩnh viễn trên thiết bị — không bị mất khi thoát app hoặc cập nhật.
            </span>
          </div>
          <button
            onClick={onClose}
            className="shrink-0 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500"
          >
            Lưu & Đóng
          </button>
        </div>
      </div>
    </div>
  );
}
