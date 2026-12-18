import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Eye,
  Loader2,
  MessageSquare,
  Mic,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SkipBack,
  SkipForward,
  Sparkles,
  Subtitles,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useEffect, useRef } from 'react';
import { audioEngine, speakNarration, stopNarration } from '../engine/audioEngine';
import { getCanvasDimensions, renderFrame } from '../engine/sceneRenderer';
import type {
  CrimeCaseProject,
  ImageProvider,
  RenderOptions,
  StoryScene,
  VisualRenderMode,
} from '../types/storyboard';

interface Props {
  project: CrimeCaseProject;
  selectedSceneIndex: number;
  isPlaying: boolean;
  sceneTime: number;
  renderOptions: RenderOptions;
  ttsEnabled: boolean;
  sfxMuted: boolean;
  generatingVoices: boolean;
  voiceGenStatus: string | null;
  generatingImages: boolean;
  imageGenStatus: string | null;
  imageProvider: ImageProvider;
  onSelectScene: (idx: number) => void;
  onSetPlaying: (playing: boolean) => void;
  onSetSceneTime: (t: number) => void;
  onChangeRenderOptions: (opts: RenderOptions) => void;
  onToggleTts: () => void;
  onToggleSfxMute: () => void;
  onGenerateAllVoices: () => void;
  onGenerateAllAiImages: (mode: VisualRenderMode) => void;
  onAddScene: () => void;
  onDuplicateScene: (idx: number) => void;
  onDeleteScene: (idx: number) => void;
  onMoveScene: (idx: number, dir: -1 | 1) => void;
}

export function CanvasStage({
  project,
  selectedSceneIndex,
  isPlaying,
  sceneTime,
  renderOptions,
  ttsEnabled,
  sfxMuted,
  generatingVoices,
  voiceGenStatus,
  generatingImages,
  imageGenStatus,
  imageProvider,
  onSelectScene,
  onSetPlaying,
  onSetSceneTime,
  onChangeRenderOptions,
  onToggleTts,
  onToggleSfxMute,
  onGenerateAllVoices,
  onGenerateAllAiImages,
  onAddScene,
  onDuplicateScene,
  onDeleteScene,
  onMoveScene,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const triggeredSfxRef = useRef<Set<number>>(new Set());
  const spokenSceneRef = useRef<string | null>(null);
  const sceneTimeRef = useRef(sceneTime);
  sceneTimeRef.current = sceneTime;

  const scene: StoryScene | undefined = project.scenes[selectedSceneIndex];

  // Reset SFX trigger tracker when scene changes or restarted
  useEffect(() => {
    triggeredSfxRef.current.clear();
    if (!isPlaying) {
      spokenSceneRef.current = null;
    }
  }, [selectedSceneIndex, project.id, isPlaying]);

  // Draw frame whenever static props change
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !scene) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    renderFrame(ctx, project, scene, selectedSceneIndex, sceneTime, renderOptions);
  }, [project, scene, selectedSceneIndex, sceneTime, renderOptions]);

  // Sync mute state
  useEffect(() => {
    audioEngine.setMuted(sfxMuted);
  }, [sfxMuted]);

  // Playback animation loop
  useEffect(() => {
    if (!isPlaying || !scene) {
      audioEngine.stopAmbientDrone();
      audioEngine.stopVoice();
      stopNarration();
      return;
    }

    audioEngine.ensureContext();
    audioEngine.startAmbientDrone();

    // Play real AI33 voice MP3 if available, otherwise fall back to Browser Web Speech TTS
    if (ttsEnabled && spokenSceneRef.current !== scene.id && scene.narration.trim()) {
      spokenSceneRef.current = scene.id;
      if (scene.voiceAudioUrl) {
        stopNarration();
        audioEngine.playVoiceUrl(scene.voiceAudioUrl, Math.min(sceneTimeRef.current, 0.2)).catch(() => {
          speakNarration(scene.narration, project.language);
        });
      } else {
        audioEngine.stopVoice();
        speakNarration(scene.narration, project.language);
      }
    }

    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - lastTs) / 1000);
      lastTs = now;

      const nextTime = sceneTimeRef.current + dt;

      // Trigger SFX cues
      scene.sfx.forEach((cue, idx) => {
        if (!triggeredSfxRef.current.has(idx) && nextTime >= cue.time) {
          triggeredSfxRef.current.add(idx);
          audioEngine.playSfx(cue.type, cue.duration ?? 2.0);
        }
      });

      if (nextTime >= scene.duration) {
        // Advance to next scene or finish
        if (selectedSceneIndex < project.scenes.length - 1) {
          triggeredSfxRef.current.clear();
          spokenSceneRef.current = null;
          onSelectScene(selectedSceneIndex + 1);
          onSetSceneTime(0);
        } else {
          onSetPlaying(false);
          onSetSceneTime(scene.duration);
        }
        return;
      }

      sceneTimeRef.current = nextTime;
      onSetSceneTime(nextTime);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
    };
  }, [isPlaying, scene, selectedSceneIndex, project.scenes.length, project.language, ttsEnabled]);

  const totalDuration = project.scenes.reduce((acc, s) => acc + s.duration, 0);
  const elapsedBeforeScene = project.scenes
    .slice(0, selectedSceneIndex)
    .reduce((acc, s) => acc + s.duration, 0);
  const globalCurrentTime = elapsedBeforeScene + sceneTime;

  const handleGlobalScrub = (val: number) => {
    let acc = 0;
    for (let i = 0; i < project.scenes.length; i++) {
      const dur = project.scenes[i].duration;
      if (val <= acc + dur || i === project.scenes.length - 1) {
        onSelectScene(i);
        onSetSceneTime(Math.max(0, Math.min(dur, val - acc)));
        triggeredSfxRef.current.clear();
        break;
      }
      acc += dur;
    }
  };

  const dims = getCanvasDimensions(renderOptions.aspectRatio);
  const isVertical = renderOptions.aspectRatio === '9:16';
  const hasScenes = project.scenes.length > 0;

  return (
    <main className="flex flex-1 flex-col overflow-hidden bg-[#070b13]">
      {/* Canvas viewport */}
      <div className="flex flex-1 flex-col items-center justify-center p-3 lg:p-4">
        <div
          className={`relative overflow-hidden rounded-2xl border border-slate-800 bg-[#050811] shadow-2xl shadow-black/70 ${
            isVertical
              ? 'h-[54vh] max-h-[560px] aspect-[9/16]'
              : 'w-full max-w-[920px] aspect-video'
          }`}
        >
          {hasScenes ? (
            <>
              <canvas
                ref={canvasRef}
                width={dims.width}
                height={dims.height}
                onClick={() => {
                  if (scene && sceneTime >= scene.duration - 0.05) {
                    onSelectScene(0);
                    onSetSceneTime(0);
                  }
                  onSetPlaying(!isPlaying);
                }}
                className="h-full w-full cursor-pointer block"
              />
              {!isPlaying && (
                <button
                  onClick={() => {
                    if (
                      scene &&
                      selectedSceneIndex === project.scenes.length - 1 &&
                      sceneTime >= scene.duration - 0.1
                    ) {
                      onSelectScene(0);
                      onSetSceneTime(0);
                    }
                    onSetPlaying(true);
                  }}
                  className="group absolute inset-0 flex items-center justify-center bg-black/10 transition hover:bg-black/25"
                  title="Phát mô phỏng"
                >
                  <div className="flex h-16 w-16 items-center justify-center rounded-full border border-white/25 bg-blue-600/90 text-white shadow-xl backdrop-blur-sm transition group-hover:scale-110 group-hover:bg-blue-500">
                    <Play className="ml-1 h-7 w-7 fill-current" />
                  </div>
                </button>
              )}
            </>
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-3 p-8 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-blue-500/30 bg-blue-500/10 text-blue-400">
                <Sparkles className="h-7 w-7" />
              </div>
              <h3 className="text-base font-bold text-white">Sẵn sàng dựng Video từ Kịch bản của bạn</h3>
              <p className="max-w-md text-xs leading-relaxed text-slate-400">
                Dán bất kỳ kịch bản nào (Tiếng Việt, Anh, Nhật, Hàn, Đức — không giới hạn số cảnh) vào ô bên trái rồi bấm{' '}
                <strong className="text-blue-300">Phân tích & Tạo Video Stickman</strong>.
              </p>
              <div className="mt-1 flex flex-wrap justify-center gap-2 text-[10px] font-semibold text-slate-400">
                <span className="rounded-full border border-slate-800 bg-slate-900 px-2.5 py-1">0 Token ở chế độ Offline</span>
                <span className="rounded-full border border-slate-800 bg-slate-900 px-2.5 py-1">AI Nén -75% Token</span>
                <span className="rounded-full border border-slate-800 bg-slate-900 px-2.5 py-1">Hỗ trợ 16:9 & 9:16</span>
                <span className="rounded-full border border-slate-800 bg-slate-900 px-2.5 py-1">Giọng AI33 + Hình AI Gemini/AI33</span>
              </div>
            </div>
          )}
        </div>

        {/* Transport Controls Bar */}
        <div className="mt-3 w-full max-w-[920px] space-y-2 rounded-xl border border-slate-800/90 bg-[#0d1424] px-4 py-2.5">
          {/* Scrubber */}
          <div className="flex items-center gap-3">
            <span className="w-11 font-mono text-[11px] font-semibold text-blue-400">
              {globalCurrentTime.toFixed(1)}s
            </span>
            <input
              type="range"
              min={0}
              max={Math.max(0.1, totalDuration)}
              step={0.05}
              value={globalCurrentTime}
              onChange={(e) => handleGlobalScrub(parseFloat(e.target.value))}
              className="h-1.5 flex-1 cursor-pointer appearance-none rounded-lg bg-slate-800 accent-blue-500"
            />
            <span className="w-11 text-right font-mono text-[11px] text-slate-400">
              {totalDuration.toFixed(1)}s
            </span>
          </div>

          {/* Buttons row */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => {
                  onSetPlaying(false);
                  onSelectScene(0);
                  onSetSceneTime(0);
                }}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                title="Quay lại từ đầu"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              <button
                onClick={() => {
                  onSelectScene(Math.max(0, selectedSceneIndex - 1));
                  onSetSceneTime(0);
                }}
                disabled={selectedSceneIndex === 0}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-30"
                title="Cảnh trước"
              >
                <SkipBack className="h-4 w-4" />
              </button>
              <button
                onClick={() => {
                  if (!hasScenes) return;
                  if (!isPlaying && scene && selectedSceneIndex === project.scenes.length - 1 && sceneTime >= scene.duration - 0.1) {
                    onSelectScene(0);
                    onSetSceneTime(0);
                  }
                  onSetPlaying(!isPlaying);
                }}
                disabled={!hasScenes}
                className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-blue-500 disabled:opacity-40"
              >
                {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {isPlaying ? 'Tạm dừng' : 'Phát toàn bộ'}
              </button>
              <button
                onClick={() => {
                  onSelectScene(Math.min(project.scenes.length - 1, selectedSceneIndex + 1));
                  onSetSceneTime(0);
                }}
                disabled={selectedSceneIndex >= project.scenes.length - 1}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-30"
                title="Cảnh tiếp"
              >
                <SkipForward className="h-4 w-4" />
              </button>
            </div>

            {/* Quick view & audio toggles */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                onClick={() => onGenerateAllAiImages('ai_backdrop_hybrid')}
                disabled={generatingImages || !hasScenes}
                className="flex items-center gap-1 rounded-lg border border-purple-500/60 bg-purple-600/20 px-2.5 py-1 text-[11px] font-bold text-purple-200 transition hover:bg-purple-600/35 disabled:opacity-50"
                title="Siêu tiết kiệm token: Gom các cảnh cùng địa điểm để vẽ chung phông nền AI (Gemini/AI33) + Stickman 2D động diễn xuất phía trên!"
              >
                {generatingImages ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                {generatingImages
                  ? imageGenStatus || 'Đang vẽ AI...'
                  : `Vẽ Nền ${imageProvider === 'muse' ? 'Muse AI' : imageProvider === 'gemini' ? 'Gemini' : 'AI33'} (Tiết kiệm)`}
              </button>
              <button
                onClick={onGenerateAllVoices}
                disabled={generatingVoices || !hasScenes}
                className="flex items-center gap-1 rounded-lg border border-emerald-500/60 bg-emerald-600/20 px-2.5 py-1 text-[11px] font-bold text-emerald-200 transition hover:bg-emerald-600/35 disabled:opacity-60"
                title="Tạo giọng đọc AI chất lượng cao bằng ai33.pro cho tất cả các cảnh"
              >
                {generatingVoices ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Mic className="h-3.5 w-3.5" />
                )}
                {generatingVoices ? voiceGenStatus || 'Đang tạo Voice...' : 'Tạo Voice AI33 (Tất cả)'}
              </button>
              <button
                onClick={onToggleTts}
                className={`flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                  ttsEnabled
                    ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                    : 'border-slate-700 bg-slate-900 text-slate-400'
                }`}
                title="Bật/tắt giọng thuyết minh"
              >
                <MessageSquare className="h-3.5 w-3.5" /> Giọng đọc
              </button>
              <button
                onClick={onToggleSfxMute}
                className={`flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                  !sfxMuted
                    ? 'border-blue-500/50 bg-blue-500/15 text-blue-300'
                    : 'border-slate-700 bg-slate-900 text-slate-400'
                }`}
                title="Bật/tắt hiệu ứng âm thanh SFX"
              >
                {sfxMuted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                SFX
              </button>
              <button
                onClick={() =>
                  onChangeRenderOptions({ ...renderOptions, showSubtitles: !renderOptions.showSubtitles })
                }
                className={`flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold transition ${
                  renderOptions.showSubtitles
                    ? 'border-amber-500/50 bg-amber-500/15 text-amber-300'
                    : 'border-slate-700 bg-slate-900 text-slate-400'
                }`}
                title="Hiện/ẩn phụ đề"
              >
                <Subtitles className="h-3.5 w-3.5" /> Phụ đề
              </button>
              <button
                onClick={() =>
                  onChangeRenderOptions({ ...renderOptions, showHud: !renderOptions.showHud })
                }
                className={`flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold transition ${
                  renderOptions.showHud
                    ? 'border-indigo-500/50 bg-indigo-500/15 text-indigo-300'
                    : 'border-slate-700 bg-slate-900 text-slate-400'
                }`}
                title="Hiện/ẩn HUD hồ sơ vụ án"
              >
                <Eye className="h-3.5 w-3.5" /> HUD
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Storyboard Timeline Strip */}
      <div className="border-t border-slate-800/90 bg-[#0a101d] px-4 py-3">
        <div className="mb-2 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Timeline Phân cảnh ({project.scenes.length} cảnh)
            </span>
          </div>
          <button
            onClick={onAddScene}
            className="flex items-center gap-1 rounded-lg bg-blue-600/20 px-2.5 py-1 text-xs font-semibold text-blue-300 hover:bg-blue-600/30"
          >
            <Plus className="h-3.5 w-3.5" /> Thêm cảnh mới
          </button>
        </div>

        <div className="flex gap-2.5 overflow-x-auto pb-1">
          {project.scenes.map((sc, idx) => {
            const active = idx === selectedSceneIndex;
            return (
              <div
                key={sc.id}
                onClick={() => {
                  onSelectScene(idx);
                  onSetSceneTime(Math.min(1.5, sc.duration * 0.45));
                }}
                className={`group relative flex w-48 shrink-0 cursor-pointer flex-col justify-between rounded-xl border p-2.5 transition ${
                  active
                    ? 'border-blue-500 bg-blue-500/15 shadow-md shadow-blue-950/50'
                    : 'border-slate-800 bg-slate-900/70 hover:border-slate-700'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] font-bold text-amber-400">
                      #{idx + 1} • {sc.timestamp}
                    </span>
                    <div className="flex items-center gap-1">
                      {sc.customBgDataUrl && (
                        <span
                          className="rounded bg-purple-500/25 px-1 py-0.5 font-mono text-[9px] font-bold text-purple-200"
                          title="Đã có hình ảnh AI / Ảnh nền riêng"
                        >
                          IMG
                        </span>
                      )}
                      {sc.voiceAudioUrl && (
                        <span
                          className="rounded bg-emerald-500/20 px-1 py-0.5 font-mono text-[9px] font-bold text-emerald-300"
                          title="Đã có giọng AI33"
                        >
                          AI33
                        </span>
                      )}
                      <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
                        {sc.duration}s
                      </span>
                    </div>
                  </div>
                  <div className="mt-1 line-clamp-2 text-xs font-semibold text-slate-100">
                    {sc.title}
                  </div>
                </div>

                <div className="mt-2 flex items-center justify-between border-t border-slate-800/80 pt-1.5">
                  <span className="truncate font-mono text-[10px] text-slate-400">
                    {sc.setting.replace('_', ' ')}
                  </span>
                  <div
                    className="flex items-center gap-0.5 opacity-70 group-hover:opacity-100"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      onClick={() => onMoveScene(idx, -1)}
                      disabled={idx === 0}
                      className="rounded p-0.5 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-25"
                      title="Đưa lên trước"
                    >
                      <ChevronLeft className="h-3 w-3" />
                    </button>
                    <button
                      onClick={() => onMoveScene(idx, 1)}
                      disabled={idx === project.scenes.length - 1}
                      className="rounded p-0.5 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-25"
                      title="Đưa ra sau"
                    >
                      <ChevronRight className="h-3 w-3" />
                    </button>
                    <button
                      onClick={() => onDuplicateScene(idx)}
                      className="rounded p-0.5 text-slate-400 hover:bg-slate-800 hover:text-blue-300"
                      title="Nhân bản cảnh"
                    >
                      <Copy className="h-3 w-3" />
                    </button>
                    <button
                      onClick={() => onDeleteScene(idx)}
                      disabled={project.scenes.length <= 1}
                      className="rounded p-0.5 text-slate-400 hover:bg-slate-800 hover:text-red-400 disabled:opacity-25"
                      title="Xóa cảnh"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </main>
  );
}
