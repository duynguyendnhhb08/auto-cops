import { Download, FileJson, Film, Loader2, Mic, Monitor, RotateCcw, Smartphone, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { exportProjectToVideo, type ExportProgress } from '../engine/videoExporter';
import type {
  AspectRatio,
  CrimeCaseProject,
  RenderOptions,
  StoryScene,
  VoiceSettings,
} from '../types/storyboard';

interface Props {
  open: boolean;
  project: CrimeCaseProject;
  renderOptions: RenderOptions;
  voiceSettings: VoiceSettings;
  onChangeAspectRatio: (ratio: AspectRatio) => void;
  onScenesUpdated: (scenes: StoryScene[]) => void;
  onResetProject: () => void;
  onClose: () => void;
}

export function ExportModal({
  open,
  project,
  renderOptions,
  voiceSettings,
  onChangeAspectRatio,
  onScenesUpdated,
  onResetProject,
  onClose,
}: Props) {
  const [exporting, setExporting] = useState(false);
  const [includeAiVoice, setIncludeAiVoice] = useState(true);
  const [progress, setProgress] = useState<ExportProgress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [resultFilename, setResultFilename] = useState<string>('stickman-video.mp4');
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      if (resultUrl) URL.revokeObjectURL(resultUrl);
    };
  }, [resultUrl]);

  if (!open) return null;

  const totalSec = project.scenes.reduce((s, sc) => s + sc.duration, 0);

  const handleStartExport = async () => {
    setError(null);
    if (resultUrl) {
      URL.revokeObjectURL(resultUrl);
      setResultUrl(null);
    }
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setExporting(true);
    setProgress({
      percent: 0,
      sceneIndex: 0,
      totalScenes: project.scenes.length,
      statusText: 'Đang khởi tạo bộ ghi hình HD 720p...',
    });

    try {
      const { blob, filename } = await exportProjectToVideo(
        project,
        renderOptions,
        (p) => setProgress(p),
        ctrl.signal,
        {
          voiceSettings,
          includeAiVoice: includeAiVoice && voiceSettings.mode === 'ai33',
          onScenesUpdated,
        },
      );
      const url = URL.createObjectURL(blob);
      setResultUrl(url);
      setResultFilename(filename);
    } catch (err: any) {
      setError(err?.message || 'Lỗi khi xuất video.');
    } finally {
      setExporting(false);
    }
  };

  const handleCancel = () => {
    abortRef.current?.abort();
    setExporting(false);
  };

  const handleDownloadJson = () => {
    const blob = new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.caseNumber.replace(/[^a-z0-9]/gi, '_')}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="w-full max-w-xl rounded-2xl border border-slate-700/80 bg-[#0e1525] shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-red-500/15 text-red-400">
              <Film className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">Xuất Video MP4 Mô Phỏng</h2>
              <p className="text-xs text-slate-400">
                {renderOptions.aspectRatio === '9:16' ? '720×1280 Dọc (Shorts/TikTok)' : '1280×720 Ngang (YouTube HD)'} • MP4 (H.264/AAC) • 30 FPS • Kèm giọng AI & SFX
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              if (exporting) handleCancel();
              onClose();
            }}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          <div className="grid grid-cols-2 gap-2">
            <button
              disabled={exporting}
              onClick={() => onChangeAspectRatio('16:9')}
              className={`flex items-center justify-center gap-2 rounded-xl border p-2.5 text-xs font-bold transition ${
                renderOptions.aspectRatio === '16:9'
                  ? 'border-blue-500 bg-blue-500/15 text-white'
                  : 'border-slate-800 bg-slate-900/60 text-slate-400 hover:border-slate-700'
              }`}
            >
              <Monitor className="h-4 w-4 text-blue-400" /> 16:9 Ngang (1280×720)
            </button>
            <button
              disabled={exporting}
              onClick={() => onChangeAspectRatio('9:16')}
              className={`flex items-center justify-center gap-2 rounded-xl border p-2.5 text-xs font-bold transition ${
                renderOptions.aspectRatio === '9:16'
                  ? 'border-blue-500 bg-blue-500/15 text-white'
                  : 'border-slate-800 bg-slate-900/60 text-slate-400 hover:border-slate-700'
              }`}
            >
              <Smartphone className="h-4 w-4 text-emerald-400" /> 9:16 Dọc (720×1280)
            </button>
          </div>

          <div className="grid grid-cols-3 gap-3 rounded-xl border border-slate-800 bg-slate-900/60 p-3 text-center">
            <div>
              <div className="text-[11px] uppercase tracking-wider text-slate-400">Số phân cảnh</div>
              <div className="mt-0.5 font-mono text-lg font-bold text-white">
                {project.scenes.length}
              </div>
            </div>
            <div>
              <div className="text-[11px] uppercase tracking-wider text-slate-400">Tổng thời lượng</div>
              <div className="mt-0.5 font-mono text-lg font-bold text-amber-400">
                {totalSec.toFixed(1)}s
              </div>
            </div>
            <div>
              <div className="text-[11px] uppercase tracking-wider text-slate-400">Định dạng</div>
              <div className="mt-0.5 font-mono text-lg font-bold text-emerald-400">
                MP4 • {renderOptions.aspectRatio}
              </div>
            </div>
          </div>

          <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3 text-xs text-emerald-100">
            <input
              type="checkbox"
              disabled={exporting || voiceSettings.mode !== 'ai33'}
              checked={includeAiVoice && voiceSettings.mode === 'ai33'}
              onChange={(e) => setIncludeAiVoice(e.target.checked)}
              className="mt-0.5 accent-emerald-500"
            />
            <div>
              <div className="flex items-center gap-1.5 font-bold text-emerald-300">
                <Mic className="h-3.5 w-3.5" /> Lồng giọng đọc AI33.pro trực tiếp vào Video xuất ra
              </div>
              <div className="mt-0.5 text-[11px] text-emerald-200/80">
                {project.scenes.filter((s) => s.voiceAudioUrl).length}/{project.scenes.length} cảnh đã có sẵn voice AI33; các cảnh chưa có sẽ được tự động tạo & căn thời lượng trước khi ghi hình kèm toàn bộ hiệu ứng SFX.
              </div>
            </div>
          </label>

          {exporting && progress && (
            <div className="space-y-2 rounded-xl border border-slate-700 bg-slate-900 p-4">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-2 font-medium text-slate-200">
                  <Loader2 className="h-4 w-4 animate-spin text-blue-400" />
                  {progress.statusText}
                </span>
                <span className="font-mono font-bold text-blue-400">{progress.percent}%</span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-blue-500 to-red-500 transition-all duration-150"
                  style={{ width: `${progress.percent}%` }}
                />
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-red-500/40 bg-red-500/15 px-3.5 py-2.5 text-xs text-red-200">
              {error}
            </div>
          )}

          {resultUrl && (
            <div className="space-y-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3.5">
              <div className="text-xs font-semibold text-emerald-300">
                Xuất video thành công! Xem trước hoặc tải xuống ngay:
              </div>
              <video
                src={resultUrl}
                controls
                className={`mx-auto rounded-lg border border-slate-700 bg-black ${
                  renderOptions.aspectRatio === '9:16'
                    ? 'max-h-[300px] aspect-[9/16]'
                    : 'aspect-video w-full'
                }`}
              />
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <a
                  href={resultUrl}
                  download={resultFilename}
                  className="flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-500"
                >
                  <Download className="h-4 w-4" /> Tải xuống ({resultFilename})
                </a>
                <button
                  onClick={() => {
                    if (resultUrl) {
                      URL.revokeObjectURL(resultUrl);
                      setResultUrl(null);
                    }
                    onResetProject();
                  }}
                  className="flex items-center justify-center gap-2 rounded-lg border border-amber-500/60 bg-amber-500/15 px-4 py-2.5 text-xs font-bold text-amber-200 hover:bg-amber-500/25"
                >
                  <RotateCcw className="h-4 w-4" /> Reset & Tạo kịch bản mới
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-slate-800 px-5 py-3.5">
          <button
            onClick={handleDownloadJson}
            className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            <FileJson className="h-4 w-4 text-amber-400" /> Xuất Storyboard JSON
          </button>

          <div className="flex items-center gap-2">
            {exporting ? (
              <button
                onClick={handleCancel}
                className="rounded-lg bg-red-600/20 px-4 py-2 text-sm font-semibold text-red-300 hover:bg-red-600/30"
              >
                Hủy xuất
              </button>
            ) : (
              <button
                onClick={handleStartExport}
                className="flex items-center gap-2 rounded-lg bg-red-600 px-5 py-2 text-sm font-bold text-white shadow-lg shadow-red-600/25 hover:bg-red-500"
              >
                <Film className="h-4 w-4" /> {resultUrl ? 'Xuất lại MP4' : 'Bắt đầu Xuất MP4'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
