import { Film, Globe, Mic, Monitor, RefreshCw, RotateCcw, ShieldAlert, Sliders, Smartphone, Sparkles } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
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
import { audioEngine, stopNarration } from './engine/audioEngine';
import { preloadSceneImage } from './engine/backgrounds';
import {
  generateSceneImageUniversal,
  getReadyMuseAccounts,
  getSceneLocationKey,
  type ParallelMuseTaskItem,
  runMuseParallelBatch,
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
const STORAGE_RENDER_KEY = 'stickman_crime_render_options_v1';

const DEFAULT_MUSE_ACCOUNT = {
  id: 'muse_acc_1',
  label: 'Muse #1',
  enabled: true,
  authMode: 'browser_session' as const,
  loginUrl: 'https://www.meta.ai',
  sessionLoggedIn: false,
  cookieCount: 0,
  apiKey: '',
  baseUrl: 'https://muse-ai.pro',
  model: 'muse-image-2',
};

const DEFAULT_AI_SETTINGS: AISettings = {
  provider: 'local',
  geminiApiKey: '',
  geminiModel: 'gemini-2.5-flash',
  imageProvider: 'muse',
  geminiImageModel: 'gemini-2.5-flash-image',
  museAccounts: [DEFAULT_MUSE_ACCOUNT],
  museConcurrency: 3,
  museShowWorkerWindows: false,
  museAccountEmail: '',
  museApiKey: '',
  museBaseUrl: 'https://muse-ai.pro',
  museModel: 'muse-image-2',
  openaiApiKey: '',
  openaiBaseUrl: 'https://api.openai.com/v1',
  openaiModel: 'gpt-4o-mini',
};

const DEFAULT_RENDER_OPTIONS: RenderOptions = {
  aspectRatio: '16:9',
  showHud: true,
  showSubtitles: true,
  showNameplates: true,
  showSceneTitleCard: true,
};

function normalizeVoiceSettings(parsed?: Partial<VoiceSettings> | null): VoiceSettings {
  if (!parsed) return { ...DEFAULT_VOICE_SETTINGS };
  return {
    ...DEFAULT_VOICE_SETTINGS,
    ...parsed,
    ai33ApiKey: parsed.ai33ApiKey || DEFAULT_VOICE_SETTINGS.ai33ApiKey,
  };
}

function normalizeAiSettings(
  parsed?: Partial<AISettings> | null,
  recoveredPartitionIds?: string[],
): AISettings {
  const merged: AISettings = { ...DEFAULT_AI_SETTINGS, ...(parsed || {}) };
  if (!Array.isArray(merged.museAccounts) || merged.museAccounts.length === 0) {
    if (merged.museApiKey?.trim()) {
      merged.museAccounts = [
        {
          ...DEFAULT_MUSE_ACCOUNT,
          label: merged.museAccountEmail?.trim() || 'Muse #1 (API Key)',
          authMode: 'api_key',
          apiKey: merged.museApiKey,
          baseUrl: merged.museBaseUrl || 'https://muse-ai.pro',
          model: merged.museModel || 'muse-image-2',
        },
      ];
    } else {
      merged.museAccounts = [{ ...DEFAULT_MUSE_ACCOUNT }];
    }
  }

  // Recover any previously logged-in Electron Muse partitions found on disk
  if (Array.isArray(recoveredPartitionIds) && recoveredPartitionIds.length > 0) {
    const existingIds = new Set(merged.museAccounts.map((a) => a.id));
    for (const partId of recoveredPartitionIds) {
      if (!existingIds.has(partId)) {
        merged.museAccounts.push({
          ...DEFAULT_MUSE_ACCOUNT,
          id: partId,
          label: `Muse #${merged.museAccounts.length + 1} (Đã lưu)`,
          enabled: true,
          authMode: 'browser_session',
        });
        existingIds.add(partId);
      }
    }
  }

  return merged;
}

function loadVoiceSettings(): VoiceSettings {
  try {
    const raw = localStorage.getItem(STORAGE_VOICE_KEY);
    if (raw) return normalizeVoiceSettings(JSON.parse(raw));
  } catch {
    // ignore
  }
  return { ...DEFAULT_VOICE_SETTINGS };
}

function loadAiSettings(): AISettings {
  try {
    const raw = localStorage.getItem(STORAGE_AI_KEY);
    if (raw) return normalizeAiSettings(JSON.parse(raw));
  } catch {
    // ignore
  }
  return normalizeAiSettings(null);
}

function loadRenderOptions(): RenderOptions {
  try {
    const raw = localStorage.getItem(STORAGE_RENDER_KEY);
    if (raw) return { ...DEFAULT_RENDER_OPTIONS, ...JSON.parse(raw) };
  } catch {
    // ignore
  }
  return { ...DEFAULT_RENDER_OPTIONS };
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
  const [renderOptions, setRenderOptions] = useState<RenderOptions>(loadRenderOptions);
  const settingsHydratedRef = useRef(!Boolean(typeof window !== 'undefined' && window.desktopApp?.loadSettings));

  // Persist AI settings, Voice API key & Render options to BOTH localStorage AND permanent Electron AppData JSON
  useEffect(() => {
    if (!settingsHydratedRef.current) return;
    try {
      localStorage.setItem(STORAGE_AI_KEY, JSON.stringify(aiSettings));
      localStorage.setItem(STORAGE_VOICE_KEY, JSON.stringify(voiceSettings));
      localStorage.setItem(STORAGE_RENDER_KEY, JSON.stringify(renderOptions));
    } catch {
      // ignore
    }
    if (window.desktopApp?.saveSettings) {
      window.desktopApp
        .saveSettings({ aiSettings, voiceSettings, renderOptions })
        .catch(() => {});
    }
  }, [aiSettings, voiceSettings, renderOptions]);

  // Hydrate permanent disk settings (%APPDATA%/Stickman Crime Studio/user-settings.json),
  // auto-updater events & multi-account Muse login status on launch
  useEffect(() => {
    let cleanupUpdate: (() => void) | undefined;
    let cleanupMuse: (() => void) | undefined;

    const verifyMuseSessions = (accountsToCheck: AISettings['museAccounts']) => {
      if (!window.desktopApp?.museCheckSession) return;
      (accountsToCheck || [])
        .filter((a) => a.authMode === 'browser_session')
        .forEach((acc) => {
          window.desktopApp
            ?.museCheckSession?.({
              accountId: acc.id,
              loginUrl: acc.loginUrl || 'https://www.meta.ai',
            })
            .then((res) => {
              if (!res) return;
              setAiSettings((prev) => ({
                ...prev,
                museAccounts: (prev.museAccounts || []).map((a) =>
                  a.id === res.accountId
                    ? { ...a, sessionLoggedIn: res.loggedIn, cookieCount: res.cookieCount }
                    : a,
                ),
              }));
            })
            .catch(() => {});
        });
    };

    if (window.desktopApp?.isElectron) {
      window.desktopApp.getVersion().then((v) => v && setAppVersion(v)).catch(() => {});
      cleanupUpdate = window.desktopApp.onUpdateStatus((payload) => {
        setUpdateStatus(payload);
        if (payload.state === 'available' || payload.state === 'downloaded') {
          showToast(payload.message || 'Đã có bản cập nhật mới!');
        }
      });
      if (window.desktopApp.onMuseAccountStatus) {
        cleanupMuse = window.desktopApp.onMuseAccountStatus((st) => {
          setAiSettings((prev) => ({
            ...prev,
            museAccounts: (prev.museAccounts || []).map((a) =>
              a.id === st.accountId
                ? { ...a, sessionLoggedIn: st.loggedIn, cookieCount: st.cookieCount }
                : a,
            ),
          }));
        });
      }

      if (window.desktopApp.loadSettings) {
        window.desktopApp
          .loadSettings()
          .then((disk) => {
            const hydratedAi = disk?.aiSettings
              ? normalizeAiSettings(disk.aiSettings, disk.recoveredPartitionIds)
              : normalizeAiSettings(aiSettings, disk?.recoveredPartitionIds);
            const hydratedVoice = disk?.voiceSettings
              ? normalizeVoiceSettings(disk.voiceSettings)
              : voiceSettings;
            const hydratedRender = disk?.renderOptions
              ? { ...DEFAULT_RENDER_OPTIONS, ...disk.renderOptions }
              : renderOptions;

            setAiSettings(hydratedAi);
            setVoiceSettings(hydratedVoice);
            setRenderOptions(hydratedRender);
            settingsHydratedRef.current = true;

            // Ensure initial migrated settings are saved to disk immediately
            window.desktopApp
              ?.saveSettings?.({
                aiSettings: hydratedAi,
                voiceSettings: hydratedVoice,
                renderOptions: hydratedRender,
              })
              .catch(() => {});

            verifyMuseSessions(hydratedAi.museAccounts);
          })
          .catch(() => {
            settingsHydratedRef.current = true;
            verifyMuseSessions(aiSettings.museAccounts);
          });
      } else {
        settingsHydratedRef.current = true;
        verifyMuseSessions(aiSettings.museAccounts);
      }
    } else {
      settingsHydratedRef.current = true;
      checkGithubReleaseFallback(FALLBACK_APP_VERSION)
        .then((res) => {
          if (res.state === 'available') setUpdateStatus(res);
        })
        .catch(() => {});
    }
    return () => {
      cleanupUpdate?.();
      cleanupMuse?.();
    };
  }, []);

  const handleGenerateAllVoices = async (targetProject?: CrimeCaseProject) => {
    const activeProj = targetProject || project;
    if (voiceSettings.mode !== 'ai33' || !voiceSettings.ai33ApiKey.trim()) {
      setVoiceModalOpen(true);
      showToast('Hãy nhập API Key ai33.pro / 33ai.pro trong mục Voice AI33.', 'error');
      return;
    }

    setIsPlaying(false);
    setGeneratingVoices(true);
    setVoiceGenStatus(`⚡ 0/${activeProj.scenes.length}`);

    try {
      const updatedScenes: StoryScene[] = activeProj.scenes.map((s) => ({ ...s }));
      let completed = 0;
      let cursor = 0;
      const concurrency = Math.min(3, Math.max(1, updatedScenes.length));
      const voiceErrors: string[] = [];

      const worker = async () => {
        while (true) {
          const i = cursor++;
          if (i >= updatedScenes.length) return;
          const sc = updatedScenes[i];
          if (!sc.narration.trim()) {
            completed++;
            setVoiceGenStatus(`⚡ ${completed}/${updatedScenes.length}`);
            continue;
          }
          try {
            const expectedKey = makeVoiceCacheKey(sc.narration, voiceSettings, activeProj.language);
            if (!sc.voiceAudioUrl || sc.voiceTextKey !== expectedKey) {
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
          } catch (err: any) {
            voiceErrors.push(`Cảnh ${i + 1}: ${err?.message || 'Lỗi tạo giọng'}`);
          }
          completed++;
          setVoiceGenStatus(`⚡ ${completed}/${updatedScenes.length}`);
          setProject((prev) =>
            prev.id === activeProj.id ? { ...prev, scenes: [...updatedScenes] } : prev,
          );
        }
      };

      await Promise.all(Array.from({ length: concurrency }, () => worker()));

      if (voiceErrors.length > 0) {
        showToast(`Hoàn tất với ${voiceErrors.length} cảnh lỗi: ${voiceErrors[0]}`, 'error');
      } else {
        showToast(
          `Đã tạo giọng AI33.pro (${concurrency} luồng song song) hoàn chỉnh cho ${updatedScenes.length} cảnh!`,
        );
        setSelectedSceneIndex(0);
        setSceneTime(0);
        setTimeout(() => setIsPlaying(true), 200);
      }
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
    if (prov === 'ai33' && !voiceSettings.ai33ApiKey.trim()) {
      setVoiceModalOpen(true);
      showToast('Hãy kiểm tra API Key ai33.pro trước khi vẽ ảnh AI33.', 'error');
      return;
    }

    const readyMuseAccounts = prov === 'muse' ? getReadyMuseAccounts(aiSettings) : [];
    if (prov === 'muse' && readyMuseAccounts.length === 0) {
      setAiModalOpen(true);
      showToast(
        'Hãy thêm & mở tab đăng nhập ít nhất 1 tài khoản Muse AI (hoặc nhập API Key) để vẽ Stickman đa luồng.',
        'error',
      );
      return;
    }

    setIsPlaying(false);
    setGeneratingImages(true);
    setImageGenStatus(`0/${project.scenes.length}`);

    try {
      const updatedScenes: StoryScene[] = project.scenes.map((s) => ({ ...s }));
      const label = prov === 'gemini' ? 'Gemini' : prov === 'muse' ? 'Muse AI' : 'AI33';

      // Multi-threaded parallel pool for Muse AI across all enabled accounts!
      if (prov === 'muse') {
        const tasks: ParallelMuseTaskItem[] = [];
        const locGroupMap = new Map<string, number[]>();
        let reusedCount = 0;

        updatedScenes.forEach((sc, idx) => {
          if (sc.customBgDataUrl && sc.aiVisualMode === mode) {
            reusedCount++;
            return;
          }
          if (mode === 'ai_backdrop_hybrid') {
            const locKey = getSceneLocationKey(sc);
            if (!locGroupMap.has(locKey)) {
              locGroupMap.set(locKey, [idx]);
            } else {
              locGroupMap.get(locKey)!.push(idx);
              reusedCount++;
            }
          } else {
            tasks.push({
              taskKey: `scene_${idx}`,
              scene: sc,
              sceneNumbers: [idx + 1],
              customPrompt: sc.aiImagePrompt,
            });
          }
        });

        if (mode === 'ai_backdrop_hybrid') {
          for (const [locKey, idxs] of locGroupMap.entries()) {
            tasks.push({
              taskKey: `loc_${locKey}`,
              scene: updatedScenes[idxs[0]],
              sceneNumbers: idxs.map((i) => i + 1),
              customPrompt: updatedScenes[idxs[0]].aiImagePrompt,
            });
          }
        }

        const threadCount = Math.min(
          aiSettings.museConcurrency || readyMuseAccounts.length,
          Math.max(1, tasks.length),
          8,
        );

        const batchRes = await runMuseParallelBatch({
          tasks,
          accounts: readyMuseAccounts,
          maxConcurrency: threadCount,
          aspectRatio: renderOptions.aspectRatio,
          mode,
          showWorkerWindows: aiSettings.museShowWorkerWindows,
          onProgress: (prog) => {
            const activeSummary = prog.activeThreads
              .slice(0, 2)
              .map((t) => `${t.accountLabel}:${t.sceneLabel}`)
              .join(' | ');
            setImageGenStatus(
              `⚡ ${readyMuseAccounts.length} TK • ${prog.completed}/${prog.total}${activeSummary ? ` (${activeSummary})` : ''}`,
            );

            if (prog.lastDone) {
              const done = prog.lastDone;
              preloadSceneImage(done.imageUrl).catch(() => {});
              if (done.taskKey.startsWith('scene_')) {
                const idx = Number(done.taskKey.replace('scene_', ''));
                if (!Number.isNaN(idx) && updatedScenes[idx]) {
                  updatedScenes[idx].customBgDataUrl = done.imageUrl;
                  updatedScenes[idx].aiVisualMode = mode;
                  updatedScenes[idx].aiImagePrompt = done.prompt;
                }
              } else if (done.taskKey.startsWith('loc_')) {
                const locKey = done.taskKey.replace('loc_', '');
                const idxs = locGroupMap.get(locKey) || [];
                for (const idx of idxs) {
                  updatedScenes[idx].customBgDataUrl = done.imageUrl;
                  updatedScenes[idx].aiVisualMode = mode;
                  updatedScenes[idx].aiImagePrompt = done.prompt;
                }
              }
              setProject((prev) =>
                prev.id === project.id ? { ...prev, scenes: [...updatedScenes] } : prev,
              );
            }
          },
        });

        if (batchRes.errors.length > 0) {
          showToast(
            `Muse AI xong ${batchRes.results.size}/${tasks.length} nhóm (${batchRes.errors.length} lỗi: ${batchRes.errors[0]})`,
            'error',
          );
        } else {
          showToast(
            `Hoàn tất vẽ ${updatedScenes.length} cảnh bằng Muse AI (${readyMuseAccounts.length} tài khoản song song • ${batchRes.apiCalls} lượt vẽ, tiết kiệm ${reusedCount + batchRes.cacheHits} lượt)!`,
          );
        }
        setSelectedSceneIndex(0);
        setSceneTime(0);
        return;
      }

      // Gemini / AI33 Image generation with smart location deduplication
      const locationImageMap = new Map<string, { imageUrl: string; prompt: string }>();
      let apiCalls = 0;
      let reusedCount = 0;

      for (let i = 0; i < updatedScenes.length; i++) {
        const sc = updatedScenes[i];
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

  const handleResetProject = () => {
    setIsPlaying(false);
    stopNarration();
    audioEngine.stopVoice();
    audioEngine.stopAmbientDrone();
    setExportModalOpen(false);
    setProject(createEmptyProject());
    setSelectedSceneIndex(0);
    setSceneTime(0);
    showToast('Đã Reset sạch dự án! Bạn có thể dán kịch bản mới ngay (API & tài khoản AI vẫn được giữ nguyên).');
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
            className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
              voiceSettings.mode === 'ai33' && !voiceSettings.ai33ApiKey.trim()
                ? 'border-amber-500/70 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                : 'border-emerald-500/50 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20'
            }`}
            title="Cấu hình API Key ai33.pro / 33ai.pro để tạo giọng đọc studio"
          >
            <Mic className="h-3.5 w-3.5 text-emerald-400" />
            <span>
              {voiceSettings.mode === 'ai33'
                ? voiceSettings.ai33ApiKey.trim()
                  ? 'Voice: AI33.pro ✓'
                  : 'Voice: Nhập API 33ai.pro'
                : 'Voice: Browser'}
            </span>
          </button>

          <button
            onClick={() => setAiModalOpen(true)}
            className="flex items-center gap-1.5 rounded-lg border border-pink-500/50 bg-pink-500/10 px-3 py-1.5 text-xs font-semibold text-pink-100 hover:border-pink-400 hover:bg-pink-500/20"
            title="Quản lý nhiều tài khoản Muse AI (Mở tab đăng nhập đa luồng), Gemini API"
          >
            <Sliders className="h-3.5 w-3.5 text-pink-400" />
            <span>
              {aiSettings.imageProvider === 'muse'
                ? `Muse AI (${(aiSettings.museAccounts || []).filter((a) => a.enabled).length} TK)`
                : aiSettings.imageProvider === 'gemini'
                  ? 'Vẽ: Gemini'
                  : 'Vẽ: AI33'}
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
            onClick={handleResetProject}
            disabled={analyzing || generatingVoices || generatingImages || (!project.rawScript.trim() && project.scenes.length === 0)}
            className="flex items-center gap-1.5 rounded-lg border border-amber-500/50 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-200 hover:border-amber-400 hover:bg-amber-500/20 disabled:opacity-35"
            title="Reset sạch kịch bản & phân cảnh hiện tại để làm video mới (vẫn giữ nguyên toàn bộ API Key & tài khoản AI)"
          >
            <RotateCcw className="h-3.5 w-3.5 text-amber-400" />
            <span>Reset / Kịch bản mới</span>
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
          onResetProject={handleResetProject}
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
        ai33VoiceHasKey={Boolean(voiceSettings.ai33ApiKey.trim())}
        onOpenVoiceSettings={() => setVoiceModalOpen(true)}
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
        onResetProject={handleResetProject}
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
