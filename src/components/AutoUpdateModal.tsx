import {
  CheckCircle2,
  Download,
  ExternalLink,
  Loader2,
  RefreshCw,
  RotateCw,
  Sparkles,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';

export const GITHUB_REPO = 'duynguyendnhhb08/auto-cops';
export const FALLBACK_APP_VERSION = '1.3.0';

export interface DesktopUpdatePayload {
  state: 'idle' | 'checking' | 'available' | 'up-to-date' | 'downloading' | 'downloaded' | 'error';
  version?: string;
  percent?: number;
  releaseNotes?: string;
  downloadUrl?: string;
  message?: string;
}

export interface MuseSessionStatusPayload {
  accountId: string;
  loggedIn: boolean;
  cookieCount: number;
  totalCookies?: number;
  hasAuthToken?: boolean;
  currentUrl?: string;
}

export interface PersistedDesktopSettings {
  aiSettings?: any;
  voiceSettings?: any;
  renderOptions?: any;
  recoveredPartitionIds?: string[];
  settingsPath?: string;
  updatedAt?: string;
}

declare global {
  interface Window {
    desktopApp?: {
      isElectron: boolean;
      getVersion: () => Promise<string>;
      checkForUpdates: () => Promise<{ ok?: boolean; devMode?: boolean; version?: string; error?: string }>;
      downloadUpdate: () => Promise<{ ok?: boolean; error?: string }>;
      quitAndInstall: () => Promise<void>;
      openExternal: (url: string) => Promise<void>;
      onUpdateStatus: (cb: (payload: DesktopUpdatePayload) => void) => () => void;
      loadSettings?: () => Promise<PersistedDesktopSettings>;
      saveSettings?: (payload: {
        aiSettings?: any;
        voiceSettings?: any;
        renderOptions?: any;
      }) => Promise<{ ok: boolean; path?: string; error?: string }>;
      getSettingsPath?: () => Promise<string>;
      museOpenLogin?: (payload: {
        accountId: string;
        label: string;
        loginUrl: string;
      }) => Promise<{ ok: boolean; reused?: boolean }>;
      museCheckSession?: (payload: {
        accountId: string;
        loginUrl: string;
      }) => Promise<MuseSessionStatusPayload>;
      museLogout?: (payload: { accountId: string }) => Promise<{ ok: boolean }>;
      museGenerateImage?: (payload: {
        accountId: string;
        label: string;
        loginUrl: string;
        prompt: string;
        aspectRatio: '16:9' | '9:16';
        showWindow?: boolean;
      }) => Promise<{
        ok: boolean;
        dataUrl?: string;
        sourceUrl?: string;
        needsLogin?: boolean;
        error?: string;
      }>;
      museToggleWorkers?: (visible: boolean) => Promise<{ ok: boolean; count?: number }>;
      onMuseAccountStatus?: (cb: (payload: MuseSessionStatusPayload) => void) => () => void;
    };
  }
}

function compareSemver(a: string, b: string): number {
  const pa = a.replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) {
    if ((pa[i] || 0) > (pb[i] || 0)) return 1;
    if ((pa[i] || 0) < (pb[i] || 0)) return -1;
  }
  return 0;
}

export async function checkGithubReleaseFallback(
  currentVersion: string,
): Promise<DesktopUpdatePayload> {
  try {
    const res = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/releases/latest`, {
      headers: { Accept: 'application/vnd.github+json' },
    });
    if (res.status === 404) {
      return {
        state: 'up-to-date',
        version: currentVersion,
        message: `Đang chạy phiên bản v${currentVersion} (chưa có bản phát hành mới hơn trên GitHub).`,
      };
    }
    if (!res.ok) {
      throw new Error(`GitHub API (${res.status})`);
    }
    const data = await res.json();
    const latestTag = String(data.tag_name || data.name || currentVersion).replace(/^v/i, '');
    const exeAsset = Array.isArray(data.assets)
      ? data.assets.find((a: any) => /\.exe$/i.test(String(a.name || '')))
      : null;

    if (compareSemver(latestTag, currentVersion) > 0) {
      return {
        state: 'available',
        version: latestTag,
        releaseNotes: typeof data.body === 'string' ? data.body : '',
        downloadUrl: exeAsset?.browser_download_url || data.html_url,
        message: `Đã có phiên bản mới v${latestTag} trên GitHub!`,
      };
    }

    return {
      state: 'up-to-date',
      version: currentVersion,
      downloadUrl: exeAsset?.browser_download_url || data.html_url,
      message: `Bạn đang dùng phiên bản mới nhất (v${currentVersion}).`,
    };
  } catch (err: any) {
    return {
      state: 'error',
      message: `Không kiểm tra được bản cập nhật: ${err?.message || 'Lỗi kết nối mạng'}`,
    };
  }
}

interface Props {
  open: boolean;
  appVersion: string;
  status: DesktopUpdatePayload;
  onStatusChange: (next: DesktopUpdatePayload) => void;
  onClose: () => void;
}

export function AutoUpdateModal({
  open,
  appVersion,
  status,
  onStatusChange,
  onClose,
}: Props) {
  const [busy, setBusy] = useState(false);

  const handleCheck = async () => {
    setBusy(true);
    onStatusChange({ state: 'checking', message: 'Đang kiểm tra phiên bản mới từ GitHub...' });
    try {
      if (window.desktopApp?.isElectron) {
        const res = await window.desktopApp.checkForUpdates();
        if (res?.devMode) {
          const fb = await checkGithubReleaseFallback(appVersion);
          onStatusChange(fb);
        }
      } else {
        const fb = await checkGithubReleaseFallback(appVersion);
        onStatusChange(fb);
      }
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (open && status.state === 'idle') {
      handleCheck();
    }
  }, [open]);

  if (!open) return null;

  const isElectron = Boolean(window.desktopApp?.isElectron);

  const openUrl = (url: string) => {
    if (window.desktopApp?.openExternal) {
      window.desktopApp.openExternal(url);
    } else {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-slate-700/80 bg-[#0e1525] shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
              <RefreshCw className={`h-5 w-5 ${status.state === 'checking' ? 'animate-spin' : ''}`} />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">Tự động cập nhật (Auto-Update)</h2>
              <p className="font-mono text-xs text-slate-400">
                Phiên bản hiện tại: v{appVersion} • {isElectron ? 'Windows Desktop' : 'Web Studio'}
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

        <div className="space-y-4 p-5">
          <div
            className={`rounded-xl border p-4 text-xs leading-relaxed ${
              status.state === 'available' || status.state === 'downloaded'
                ? 'border-emerald-500/45 bg-emerald-500/10 text-emerald-100'
                : status.state === 'error'
                  ? 'border-red-500/40 bg-red-500/10 text-red-200'
                  : 'border-slate-800 bg-slate-900/60 text-slate-200'
            }`}
          >
            <div className="flex items-center gap-2 font-bold">
              {status.state === 'checking' && <Loader2 className="h-4 w-4 animate-spin text-blue-400" />}
              {status.state === 'up-to-date' && <CheckCircle2 className="h-4 w-4 text-emerald-400" />}
              {(status.state === 'available' || status.state === 'downloaded') && (
                <Sparkles className="h-4 w-4 text-emerald-400" />
              )}
              <span>{status.message || `Sẵn sàng kiểm tra bản cập nhật mới cho v${appVersion}.`}</span>
            </div>

            {status.state === 'downloading' && (
              <div className="mt-3 space-y-1.5">
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-all"
                    style={{ width: `${status.percent || 0}%` }}
                  />
                </div>
                <div className="text-right font-mono text-[11px] text-emerald-300">
                  {status.percent || 0}%
                </div>
              </div>
            )}

            {status.releaseNotes && (
              <div className="mt-2.5 max-h-28 overflow-y-auto rounded-lg bg-black/30 p-2 text-[11px] whitespace-pre-wrap text-slate-300">
                {status.releaseNotes}
              </div>
            )}
          </div>

          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>Nguồn cập nhật: GitHub Releases</span>
            <button
              onClick={() => openUrl(`https://github.com/${GITHUB_REPO}/releases`)}
              className="flex items-center gap-1 text-blue-400 hover:underline"
            >
              {GITHUB_REPO} <ExternalLink className="h-3 w-3" />
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-slate-800 px-5 py-3.5">
          <button
            onClick={handleCheck}
            disabled={busy || status.state === 'checking' || status.state === 'downloading'}
            className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${status.state === 'checking' ? 'animate-spin' : ''}`} />
            Kiểm tra lại
          </button>

          <div className="flex items-center gap-2">
            {status.state === 'available' && isElectron && !status.downloadUrl && (
              <button
                onClick={() => window.desktopApp?.downloadUpdate()}
                className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-500"
              >
                <Download className="h-3.5 w-3.5" /> Tải bản v{status.version}
              </button>
            )}
            {status.state === 'available' && status.downloadUrl && (
              <button
                onClick={() => openUrl(status.downloadUrl!)}
                className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-500"
              >
                <Download className="h-3.5 w-3.5" /> Tải bản cài đặt .EXE
              </button>
            )}
            {status.state === 'downloaded' && isElectron && (
              <button
                onClick={() => window.desktopApp?.quitAndInstall()}
                className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-500"
              >
                <RotateCw className="h-3.5 w-3.5" /> Cài đặt & Khởi động lại
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
