import { Film, Globe, Mic, Monitor, RefreshCw, ShieldAlert, Sliders, Smartphone, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import { AISettingsModal } from './components/AISettingsModal';
import {
  AutoUpdateModal,
  checkGithubReleaseFallback,
  type DesktopUpdatePayload,
  FALLBACK_APP_VERSION,
} from './components/AutoUpdateModal';
import { CanvasStage } from './components/CanvasStage';
import { ExportModal } from './components/ExportModal';
import { SceneInspector } from './components/SceneInspector';
import { ScriptAndCastPanel } from './components/ScriptAndCastPanel';
import { VoiceSettingsModal } from './components/VoiceSettingsModal';
import { audioEngine } from './engine/audioEngine';
import { preloadSceneImage } from './engine/backgrounds';
import {
  generateSceneImageUniversal,
  getSceneLocationKey,
} from './services/ai33ImageService';
import {
  DEFAULT_VOICE_SETTINGS,
  generateAi33Voice,
  makeVoiceCacheKey,
} from './services/ai33VoiceService';
import { analyzeScript } from './services/scriptAnalyzer';
import type {
  AISettings,
  CharacterProfile,
  CrimeCaseProject,
  RenderOptions,
  StoryScene,
  SupportedLanguage,
  VisualRenderMode,
  VoiceSettings,
} from './types/storyboard';

const STORAGE_AI_KEY = 'stickman_crime_ai_settings_v1';
const STORAGE_VOICE_KEY = 'stickman_crime_voice_settings_v1';

function loadVoiceSettings(): VoiceSettings {
  try {
    const raw = localStorage.getItem(STORAGE_VOICE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        ...DEFAULT_VOICE_SETTINGS,
        ...parsed,
        ai33ApiKey: parsed.ai33ApiKey || DEFAULT_VOICE_SETTINGS.ai33ApiKey,
      };
    }
  } catch {
    // ignore
  }
  return { ...DEFAULT_VOICE_SETTINGS };
}

function loadAiSettings(): AISettings {
  const defaults: AISettings = {
    provider: 'local',
    geminiApiKey: '',
    geminiModel: 'gemini-2.5-flash',
    imageProvider: 'muse',
    geminiImageModel: 'gemini-2.5-flash-image',
    museAccountEmail: '',
    museApiKey: '',
    museBaseUrl: 'https://muse-ai.pro',
    museModel: 'muse-image-2',
    openaiApiKey: '',
    openaiBaseUrl: 'https://api.openai.com/v1',
    openaiModel: 'gpt-4o-mini',
  };
  try {
    const raw = localStorage.getItem(STORAGE_AI_KEY);
    if (raw) return { ...defaults, ...JSON.parse(raw) };
  } catch {
    // ignore
  }
  return defaults;
}

function createEmptyProject(): CrimeCaseProject {
  return {
    id: 'project-new',
    caseNumber: `CASE #2026-${Math.floor(1000 + Math.random() * 8999)}`,
    caseTitle: 'Dự án mới — Dán kịch bản để bắt đầu',
    summary: '',
    language: 'vi',
    rawScript: '',
    characters: [],
    scenes: [],
  };
}

export default function App() {
  const [project, setProject] = useState<CrimeCaseProject>(createEmptyProject);
  const [selectedSceneIndex, setSelectedSceneIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [sceneTime, setSceneTime] = useState(0);
  const [analyzing, setAnalyzing] = useState(false);
  const [toast, setToast] = useState<{ type: 'info' | 'error'; text: string } | null>(null);

  const [aiSettings, setAiSettings] = useState<AISettings>(loadAiSettings);
  const [voiceSettings, setVoiceSettings] = useState<VoiceSettings>(loadVoiceSettings);
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [voiceModalOpen, setVoiceModalOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [updateModalOpen, setUpdateModalOpen] = useState(false);
  const [appVersion, setAppVersion] = useState(FALLBACK_APP_VERSION);
  const [updateStatus, setUpdateStatus] = useState<DesktopUpdatePayload>({ state: 'idle' });
  const [generatingVoices, setGeneratingVoices] = useState(false);
  const [voiceGenStatus, setVoiceGenStatus] = useState<string | null>(null);
  const [generatingImages, setGeneratingImages] = useState(false);
  const [imageGenStatus, setImageGenStatus] = useState<string | null>(null);

  const [ttsEnabled, setTtsEnabled] = useState(true);
  const [sfxMuted, setSfxMuted] = useState(false);
  const [renderOptions, setRenderOptions] = useState<RenderOptions>({
    aspectRatio: '16:9',
    showHud: true,
    showSubtitles: true,
    showNameplates: true,
    showSceneTitleCard: true,
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_AI_KEY, JSON.stringify(aiSettings));
    } catch {
      // ignore
    }
  }, [aiSettings]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_VOICE_KEY, JSON.stringify(voiceSettings));
    } catch {
      // ignore
    }
  }, [voiceSettings]);

  // Listen to Electron auto-updater events & check GitHub version on launch
  useEffect(() => {
    let cleanup: (() => void) | undefined;
    if (window.desktopApp?.isElectron) {
      window.desktopApp.getVersion().then((v) => v && setAppVersion(v)).catch(() => {});
      cleanup = window.desktopApp.onUpdateStatus((payload) => {
        setUpdateStatus(payload);
        if (payload.state === 'available' || payload.state === 'downloaded') {
          showToast(payload.message || 'Đã có bản cập nhật mới!');
        }
      });
    } else {
      checkGithubReleaseFallback(FALLBACK_APP_VERSION)
        .then((res) => {
          if (res.state === 'available') setUpdateStatus(res);
        })
        .catch(() => {});
    }
    return () => cleanup?.();
  }, []);

  const handleGenerateAllVoices = async (targetProject?: CrimeCaseProject) => {
    const activeProj = targetProject || project;
    if (voiceSettings.mode !== 'ai33' || !voiceSettings.ai33ApiKey.trim()) {
      setVoiceModalOpen(true);
      showToast('Hãy bật AI33.pro và kiểm tra API Key trong mục Voice AI33.', 'error');
      return;
    }

    setIsPlaying(false);
    setGeneratingVoices(true);
    setVoiceGenStatus(`0/${activeProj.scenes.length}`);

    try {
      const updatedScenes: StoryScene[] = activeProj.scenes.map((s) => ({ ...s }));
      let completed = 0;

      for (let i = 0; i < updatedScenes.length; i++) {
        const sc = updatedScenes[i];
        if (!sc.narration.trim()) {
          completed++;
          continue;
        }
        const expectedKey = makeVoiceCacheKey(sc.narration, voiceSettings, activeProj.language);
        if (!sc.voiceAudioUrl || sc.voiceTextKey !== expectedKey) {
          setVoiceGenStatus(`Cảnh ${i + 1}/${updatedScenes.length}...`);
          const res = await generateAi33Voice(sc.narration, voiceSettings, activeProj.language);
          sc.voiceAudioUrl = res.audioUrl;
          sc.voiceTextKey = res.voiceKey;
        }
        try {
          const buf = await audioEngine.loadVoiceBuffer(sc.voiceAudioUrl);
          sc.voiceDuration = buf.duration;
          const minDur = Math.min(45, Math.ceil((buf.duration + 0.7) * 2) / 2);
          if (sc.duration < minDur) sc.duration = minDur;
        } catch {
          // ignore decode error
        }
        completed++;
        setVoiceGenStatus(`${completed}/${updatedScenes.length}`);
        setProject((prev) =>
          prev.id === activeProj.id ? { ...prev, scenes: [...updatedScenes] } : prev,
        );
      }

      showToast(`Đã tạo giọng AI33 hoàn chỉnh cho ${updatedScenes.length} cảnh! Đang phát thử...`);
      setSelectedSceneIndex(0);
      setSceneTime(0);
      setTimeout(() => setIsPlaying(true), 200);
    } catch (err: any) {
      showToast(err?.message || 'Lỗi tạo giọng AI33.', 'error');
    } finally {
      setGeneratingVoices(false);
      setVoiceGenStatus(null);
    }
  };

  const handleGenerateAllAiImages = async (mode: VisualRenderMode) => {
    const prov = aiSettings.imageProvider;
    if (prov === 'gemini' && !aiSettings.geminiApiKey.trim()) {
      setAiModalOpen(true);
      showToast('Hãy dán Gemini API Key vào mục Cài đặt AI để vẽ hình bằng Gemini.', 'error');
      return;
    }
    if (prov === 'muse' && !aiSettings.museApiKey.trim()) {
      setAiModalOpen(true);
      showToast('Hãy thêm tài khoản / API Key Muse AI trong mục Cài đặt AI để vẽ Stickman bằng Muse AI.', 'error');
      return;
    }
    if (prov === 'ai33' && !voiceSettings.ai33ApiKey.trim()) {
      setVoiceModalOpen(true);
      showToast('Hãy kiểm tra API Key ai33.pro trước khi vẽ ảnh AI33.', 'error');
      return;
    }

    setIsPlaying(false);
    setGeneratingImages(true);
    setImageGenStatus(`0/${project.scenes.length}`);

    try {
      const updatedScenes: StoryScene[] = project.scenes.map((s) => ({ ...s }));
      const label = prov === 'gemini' ? 'Gemini' : prov === 'muse' ? 'Muse AI' : 'AI33';
      // Smart location deduplication: in hybrid backdrop mode, reuse 1 generated backdrop across all scenes sharing the same location!
      const locationImageMap = new Map<string, { imageUrl: string; prompt: string }>();
      let apiCalls = 0;
      let reusedCount = 0;

      for (let i = 0; i < updatedScenes.length; i++) {
        const sc = updatedScenes[i];
        // Skip if scene already has a generated image in this mode
        if (sc.customBgDataUrl && sc.aiVisualMode === mode) {
          reusedCount++;
          continue;
        }

        const locKey = getSceneLocationKey(sc);
        if (mode === 'ai_backdrop_hybrid' && locationImageMap.has(locKey)) {
          const shared = locationImageMap.get(locKey)!;
          sc.customBgDataUrl = shared.imageUrl;
          sc.aiVisualMode = mode;
          sc.aiImagePrompt = shared.prompt;
          reusedCount++;
          setProject((prev) =>
            prev.id === project.id ? { ...prev, scenes: [...updatedScenes] } : prev,
          );
          continue;
        }

        setImageGenStatus(`${label} ${i + 1}/${updatedScenes.length}...`);
        const res = await generateSceneImageUniversal({
          scene: sc,
          provider: prov,
          geminiApiKey: aiSettings.geminiApiKey,
          geminiImageModel: aiSettings.geminiImageModel,
          museApiKey: aiSettings.museApiKey,
          museBaseUrl: aiSettings.museBaseUrl,
          museModel: aiSettings.museModel,
          ai33ApiKey: voiceSettings.ai33ApiKey,
          aspectRatio: renderOptions.aspectRatio,
          mode,
          customPrompt: sc.aiImagePrompt,
        });
        await preloadSceneImage(res.imageUrl);
        sc.customBgDataUrl = res.imageUrl;
        sc.aiVisualMode = mode;
        sc.aiImagePrompt = res.prompt;
        if (!res.fromCache) apiCalls++;
        else reusedCount++;

        if (mode === 'ai_backdrop_hybrid') {
          locationImageMap.set(locKey, { imageUrl: res.imageUrl, prompt: res.prompt });
        }

        setProject((prev) =>
          prev.id === project.id ? { ...prev, scenes: [...updatedScenes] } : prev,
        );
      }

      showToast(
        `Hoàn tất vẽ ${updatedScenes.length} cảnh bằng ${label} (chỉ gọi API ${apiCalls} lần, tiết kiệm ${reusedCount} lượt trùng bối cảnh)!`,
      );
      setSelectedSceneIndex(0);
      setSceneTime(0);
    } catch (err: any) {
      showToast(err?.message || 'Lỗi tạo hình ảnh AI.', 'error');
    } finally {
      setGeneratingImages(false);
      setImageGenStatus(null);
    }
  };

  const showToast = (text: string, type: 'info' | 'error' = 'info') => {
    setToast({ text, type });
    setTimeout(() => {
      setToast((curr) => (curr?.text === text ? null : curr));
    }, 4500);
  };

  const handleAnalyzeScript = async () => {
    setIsPlaying(false);
    setAnalyzing(true);
    try {
      const { project: generated, note } = await analyzeScript(project.rawScript, aiSettings);
      setProject(generated);
      setSelectedSceneIndex(0);
      setSceneTime(0);
      showToast(note || `Đã tạo ${generated.scenes.length} phân cảnh mô phỏng!`);
      if (voiceSettings.mode === 'ai33' && voiceSettings.ai33ApiKey.trim()) {
        setAnalyzing(false);
        await handleGenerateAllVoices(generated);
      } else {
        setTimeout(() => setIsPlaying(true), 200);
      }
    } catch (err: any) {
      showToast(err?.message || 'Không thể phân tích kịch bản.', 'error');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleUpdateScene = (updated: StoryScene) => {
    setProject((prev) => ({
      ...prev,
      scenes: prev.scenes.map((sc, idx) => (idx === selectedSceneIndex ? updated : sc)),
    }));
  };

  const handleUpdateCharacters = (characters: CharacterProfile[]) => {
    setProject((prev) => ({ ...prev, characters }));
  };

  const handleAddScene = () => {
    const newScene: StoryScene = {
      id: `sc_${Math.random().toString(36).slice(2, 7)}`,
      title: `Phân cảnh mới #${project.scenes.length + 1}`,
      timestamp: `23:${String((20 + project.scenes.length * 2) % 60).padStart(2, '0')}:00`,
      locationLabel: 'HIỆN TRƯỜNG MỚI',
      setting: 'street_night',
      timeOfDay: 'night',
      weather: 'clear',
      duration: 6,
      camera: 'medium',
      cctvMode: false,
      showEvidenceMarkers: false,
      showPoliceTape: false,
      narration: 'Nhập lời thuyết minh cho phân cảnh này...',
      actors: project.characters[0]
        ? [
            {
              id: `act_${Math.random().toString(36).slice(2, 6)}`,
              characterId: project.characters[0].id,
              startX: 0.25,
              endX: 0.45,
              facing: 'right',
              startPose: 'walk',
              endPose: 'aim_flashlight',
              prop: 'flashlight',
              alertIcon: 'none',
            },
          ]
        : [],
      vehicles: [],
      sfx: [{ type: 'suspense_hit', time: 0.3 }],
    };
    setProject((prev) => ({ ...prev, scenes: [...prev.scenes, newScene] }));
    setSelectedSceneIndex(project.scenes.length);
    setSceneTime(1.5);
  };

  const handleDuplicateScene = (idx: number) => {
    const copy = structuredClone(project.scenes[idx]);
    copy.id = `sc_${Math.random().toString(36).slice(2, 7)}`;
    copy.title = `${copy.title} (Copy)`;
    const nextScenes = [...project.scenes];
    nextScenes.splice(idx + 1, 0, copy);
    setProject((prev) => ({ ...prev, scenes: nextScenes }));
    setSelectedSceneIndex(idx + 1);
  };

  const handleDeleteScene = (idx: number) => {
    if (project.scenes.length <= 1) return;
    const nextScenes = project.scenes.filter((_, i) => i !== idx);
    setProject((prev) => ({ ...prev, scenes: nextScenes }));
    setSelectedSceneIndex(Math.max(0, Math.min(idx, nextScenes.length - 1)));
    setSceneTime(0);
  };

  const handleMoveScene = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= project.scenes.length) return;
    const next = [...project.scenes];
    [next[idx], next[target]] = [next[target], next[idx]];
    setProject((prev) => ({ ...prev, scenes: next }));
    setSelectedSceneIndex(target);
  };

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#090d16] text-slate-100">
      {/* Top Studio Header */}
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-slate-800 bg-[#0b101d] px-4">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-red-600 shadow-lg shadow-blue-950/60">
            <ShieldAlert className="h-5 w-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-extrabold tracking-tight text-white">
                STICKMAN CRIME STUDIO
              </h1>
              <span className="rounded bg-red-500/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-red-400">
                COPS 2D ENGINE
              </span>
            </div>
            <div className="max-w-[340px] truncate text-[11px] text-slate-400">
              {project.caseNumber} — {project.caseTitle}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* 16:9 / 9:16 Aspect Ratio Switcher */}
          <div className="flex items-center rounded-lg border border-slate-700/90 bg-slate-900 p-0.5">
            <button
              onClick={() => setRenderOptions((o) => ({ ...o, aspectRatio: '16:9' }))}
              className={`flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-bold transition ${
                renderOptions.aspectRatio === '16:9'
                  ? 'bg-blue-600 text-white shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
              title="Tỷ lệ ngang 16:9 (YouTube 1280×720)"
            >
              <Monitor className="h-3.5 w-3.5" /> 16:9
            </button>
            <button
              onClick={() => setRenderOptions((o) => ({ ...o, aspectRatio: '9:16' }))}
              className={`flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-bold transition ${
                renderOptions.aspectRatio === '9:16'
                  ? 'bg-blue-600 text-white shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
              title="Tỷ lệ dọc 9:16 (TikTok / Shorts / Reels 720×1280)"
            >
              <Smartphone className="h-3.5 w-3.5" /> 9:16
            </button>
          </div>

          {/* Language Selector (VI / EN / JA / KO / DE) */}
          <div className="flex items-center gap-1 rounded-lg border border-slate-700/90 bg-slate-900 px-2 py-1">
            <Globe className="h-3.5 w-3.5 text-emerald-400" />
            <select
              value={project.language}
              onChange={(e) =>
                setProject((p) => ({ ...p, language: e.target.value as SupportedLanguage }))
              }
              className="bg-transparent text-xs font-semibold text-slate-200 focus:outline-none"
              title="Ngôn ngữ thuyết minh TTS & hồ sơ"
            >
              <option value="vi" className="bg-slate-900">Tiếng Việt</option>
              <option value="en" className="bg-slate-900">English</option>
              <option value="ja" className="bg-slate-900">日本語 (Nhật)</option>
              <option value="ko" className="bg-slate-900">한국어 (Hàn)</option>
              <option value="de" className="bg-slate-900">Deutsch (Đức)</option>
            </select>
          </div>

          <button
            onClick={() => setVoiceModalOpen(true)}
            className="flex items-center gap-1.5 rounded-lg border border-emerald-500/50 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/20"
            title="Cấu hình giọng đọc AI33.pro"
          >
            <Mic className="h-3.5 w-3.5 text-emerald-400" />
            <span>Voice: {voiceSettings.mode === 'ai33' ? 'AI33.pro' : 'Browser'}</span>
          </button>

          <button
            onClick={() => setAiModalOpen(true)}
            className="flex items-center gap-1.5 rounded-lg border border-slate-700/90 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-blue-500 hover:text-white"
            title="Cài đặt AI phân tích kịch bản, Gemini API & Tài khoản Muse AI"
          >
            <Sliders className="h-3.5 w-3.5 text-pink-400" />
            <span>
              Vẽ: {aiSettings.imageProvider === 'muse' ? 'Muse AI' : aiSettings.imageProvider === 'gemini' ? 'Gemini' : 'AI33'}
            </span>
          </button>

          <button
            onClick={() => setUpdateModalOpen(true)}
            className={`flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
              updateStatus.state === 'available' || updateStatus.state === 'downloaded'
                ? 'border-emerald-500 bg-emerald-500/20 text-emerald-200 animate-pulse'
                : 'border-slate-700/90 bg-slate-900 text-slate-300 hover:border-slate-600 hover:text-white'
            }`}
            title="Kiểm tra & tự động cập nhật phiên bản mới từ GitHub"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${updateStatus.state === 'checking' ? 'animate-spin' : ''}`} />
            <span className="font-mono text-[11px]">
              {updateStatus.state === 'available' || updateStatus.state === 'downloaded'
                ? `Mới v${updateStatus.version}`
                : `v${appVersion}`}
            </span>
          </button>

          <button
            onClick={() => {
              setIsPlaying(false);
              setExportModalOpen(true);
            }}
            disabled={project.scenes.length === 0}
            className="flex items-center gap-1.5 rounded-lg bg-red-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-md shadow-red-900/40 hover:bg-red-500 disabled:opacity-40"
          >
            <Film className="h-3.5 w-3.5" /> Xuất MP4 ({renderOptions.aspectRatio})
          </button>
        </div>
      </header>

      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold shadow-2xl backdrop-blur-md ${
            toast.type === 'error'
              ? 'border-red-500/50 bg-red-950/90 text-red-200'
              : 'border-blue-500/50 bg-slate-900/95 text-blue-100'
          }`}
        >
          <Sparkles className="h-4 w-4 text-blue-400" />
          {toast.text}
        </div>
      )}

      {/* Main 3-Column Studio Workspace */}
      <div className="flex flex-1 flex-col overflow-y-auto lg:flex-row lg:overflow-hidden">
        <ScriptAndCastPanel
          project={project}
          aiSettings={aiSettings}
          analyzing={analyzing}
          onRawScriptChange={(rawScript) => setProject((p) => ({ ...p, rawScript }))}
          onAnalyzeScript={handleAnalyzeScript}
          onOpenAiSettings={() => setAiModalOpen(true)}
          onUpdateCharacters={handleUpdateCharacters}
        />

        <CanvasStage
          project={project}
          selectedSceneIndex={selectedSceneIndex}
          isPlaying={isPlaying}
          sceneTime={sceneTime}
          renderOptions={renderOptions}
          ttsEnabled={ttsEnabled}
          sfxMuted={sfxMuted}
          generatingVoices={generatingVoices}
          voiceGenStatus={voiceGenStatus}
          generatingImages={generatingImages}
          imageGenStatus={imageGenStatus}
          imageProvider={aiSettings.imageProvider}
          onSelectScene={(idx) => setSelectedSceneIndex(idx)}
          onSetPlaying={setIsPlaying}
          onSetSceneTime={setSceneTime}
          onChangeRenderOptions={setRenderOptions}
          onToggleTts={() => setTtsEnabled((v) => !v)}
          onToggleSfxMute={() => setSfxMuted((v) => !v)}
          onGenerateAllVoices={() => handleGenerateAllVoices()}
          onGenerateAllAiImages={handleGenerateAllAiImages}
          onAddScene={handleAddScene}
          onDuplicateScene={handleDuplicateScene}
          onDeleteScene={handleDeleteScene}
          onMoveScene={handleMoveScene}
        />

        <SceneInspector
          scene={project.scenes[selectedSceneIndex]}
          characters={project.characters}
          language={project.language}
          aspectRatio={renderOptions.aspectRatio}
          aiSettings={aiSettings}
          voiceSettings={voiceSettings}
          onChangeImageProvider={(imageProvider) =>
            setAiSettings((prev) => ({ ...prev, imageProvider }))
          }
          onOpenAiSettings={() => setAiModalOpen(true)}
          onUpdateScene={handleUpdateScene}
        />
      </div>

      {/* Modals */}
      <AISettingsModal
        open={aiModalOpen}
        settings={aiSettings}
        onChange={setAiSettings}
        onClose={() => setAiModalOpen(false)}
      />

      <VoiceSettingsModal
        open={voiceModalOpen}
        settings={voiceSettings}
        language={project.language}
        onChange={setVoiceSettings}
        onClose={() => setVoiceModalOpen(false)}
      />

      <ExportModal
        open={exportModalOpen}
        project={project}
        renderOptions={renderOptions}
        voiceSettings={voiceSettings}
        onChangeAspectRatio={(aspectRatio) =>
          setRenderOptions((o) => ({ ...o, aspectRatio }))
        }
        onScenesUpdated={(scenes) => setProject((p) => ({ ...p, scenes }))}
        onClose={() => setExportModalOpen(false)}
      />

      <AutoUpdateModal
        open={updateModalOpen}
        appVersion={appVersion}
        status={updateStatus}
        onStatusChange={setUpdateStatus}
        onClose={() => setUpdateModalOpen(false)}
      />
    </div>
  );
}
