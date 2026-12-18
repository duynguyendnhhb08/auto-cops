import {
  generateAi33Voice,
  makeVoiceCacheKey,
} from '../services/ai33VoiceService';
import type {
  CrimeCaseProject,
  RenderOptions,
  StoryScene,
  VoiceSettings,
} from '../types/storyboard';
import { audioEngine, stopNarration } from './audioEngine';
import { preloadSceneImage } from './backgrounds';
import { getCanvasDimensions, renderFrame } from './sceneRenderer';

export interface ExportProgress {
  percent: number;
  sceneIndex: number;
  totalScenes: number;
  statusText: string;
}

function toCorsSafeBgUrl(url: string): string {
  if (!url || url.startsWith('data:') || url.startsWith('blob:') || url.startsWith('/')) {
    return url;
  }
  if (
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') &&
    /^https?:\/\//i.test(url)
  ) {
    return `/api/proxy-image?url=${encodeURIComponent(url)}`;
  }
  return url;
}

const MIME_CANDIDATES = [
  // H.264 Level 4.0 / 3.1 + AAC (proper level for 1280x720 and 720x1280!)
  'video/mp4;codecs=avc1.640028,mp4a.40.2',
  'video/mp4;codecs=avc1.4D0028,mp4a.40.2',
  'video/mp4;codecs=avc1.42E01F,mp4a.40.2',
  'video/mp4;codecs=avc1,mp4a.40.2',
  // Software / hybrid MP4 codecs (never fail on missing Windows MediaFoundation AAC/H.264)
  'video/mp4;codecs=avc1,opus',
  'video/mp4;codecs=vp9,opus',
  'video/mp4',
  // Ultra-reliable software WebM fallbacks
  'video/webm;codecs=vp9,opus',
  'video/webm;codecs=vp8,opus',
  'video/webm',
  '',
];

/**
 * Probes a MediaRecorder mimeType with a real 120ms test capture at the exact target resolution
 * so we NEVER select a codec that claims `isTypeSupported=true` but crashes at runtime!
 */
async function probeMimeType(
  width: number,
  height: number,
  audioTracks: MediaStreamTrack[],
  mimeType: string,
): Promise<boolean> {
  if (typeof MediaRecorder === 'undefined') return false;
  if (mimeType && !MediaRecorder.isTypeSupported(mimeType)) return false;

  const testCanvas = document.createElement('canvas');
  testCanvas.width = width;
  testCanvas.height = height;
  const tctx = testCanvas.getContext('2d');
  if (!tctx) return false;
  tctx.fillStyle = '#0f172a';
  tctx.fillRect(0, 0, width, height);

  const vs = testCanvas.captureStream(30);
  const stream = new MediaStream([...vs.getVideoTracks(), ...audioTracks]);

  try {
    const opts: MediaRecorderOptions = mimeType
      ? { mimeType, videoBitsPerSecond: 4_000_000, audioBitsPerSecond: 128_000 }
      : {};
    const mr = new MediaRecorder(stream, opts);

    const ok = await new Promise<boolean>((resolve) => {
      let settled = false;
      let bytes = 0;
      const done = (val: boolean) => {
        if (settled) return;
        settled = true;
        resolve(val);
      };
      mr.ondataavailable = (ev) => {
        bytes += ev.data?.size || 0;
      };
      mr.onerror = () => done(false);
      mr.onstop = () => done(bytes > 0);
      try {
        mr.start(100);
      } catch {
        done(false);
        return;
      }
      setTimeout(() => {
        tctx.fillStyle = '#1e293b';
        tctx.fillRect(0, 0, width, height);
      }, 40);
      setTimeout(() => {
        try {
          if (mr.state !== 'inactive') mr.stop();
          else done(bytes > 0);
        } catch {
          done(false);
        }
      }, 160);
      setTimeout(() => done(false), 1500);
    });
    return ok;
  } catch {
    return false;
  } finally {
    vs.getTracks().forEach((t) => {
      try {
        t.stop();
      } catch {
        // ignore
      }
    });
  }
}

async function pickWorkingMimeTypes(
  width: number,
  height: number,
  audioTracks: MediaStreamTrack[],
): Promise<string[]> {
  const working: string[] = [];
  for (const m of MIME_CANDIDATES) {
    const ok = await probeMimeType(width, height, audioTracks, m);
    if (ok) {
      working.push(m);
      // Once we have a primary working codec AND a software fallback, stop probing to keep startup instant!
      if (working.length >= 2) break;
      if (m.includes('vp9') || m === 'video/webm' || m === '') break;
    }
  }
  return working;
}

async function recordWithMimeType(params: {
  workingProject: CrimeCaseProject;
  workingScenes: StoryScene[];
  options: RenderOptions;
  width: number;
  height: number;
  mimeType: string;
  includeAudio: boolean;
  onProgress: (p: ExportProgress) => void;
  signal?: AbortSignal;
}): Promise<{ blob: Blob; actualMimeType: string }> {
  const {
    workingProject,
    workingScenes,
    options,
    width,
    height,
    mimeType,
    includeAudio,
    onProgress,
    signal,
  } = params;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Không thể khởi tạo 2D Canvas để xuất video.');

  // Render Frame 0 BEFORE starting captureStream & MediaRecorder so the encoder gets valid pixels immediately!
  renderFrame(ctx, workingProject, workingScenes[0], 0, 0, options);

  const exportAudio = includeAudio ? await audioEngine.createExportAudioStream() : null;
  const videoStream = canvas.captureStream(30);
  const tracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];
  if (exportAudio) {
    tracks.push(...exportAudio.stream.getAudioTracks().filter((t) => t.readyState === 'live'));
  }
  const combinedStream = new MediaStream(tracks);

  const recorderOpts: MediaRecorderOptions = {};
  if (mimeType) recorderOpts.mimeType = mimeType;
  if (mimeType && !mimeType.includes('vp8')) {
    recorderOpts.videoBitsPerSecond = 4_000_000;
    if (includeAudio) recorderOpts.audioBitsPerSecond = 128_000;
  }

  const recorder = new MediaRecorder(combinedStream, recorderOpts);
  const actualMimeType = recorder.mimeType || mimeType || 'video/mp4';

  const chunks: BlobPart[] = [];
  let recorderError: Error | null = null;

  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  const stopped = new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => {
      if (recorderError) {
        reject(recorderError);
        return;
      }
      if (chunks.length === 0) {
        reject(new Error(`Bộ ghi hình không tạo ra dữ liệu video (${actualMimeType}).`));
        return;
      }
      resolve(new Blob(chunks, { type: actualMimeType }));
    };
    recorder.onerror = (ev: any) => {
      const detail =
        ev?.error?.message || ev?.error?.name || ev?.message || 'EncodingError';
      recorderError = new Error(`MediaRecorder lỗi (${actualMimeType}): ${detail}`);
      reject(recorderError);
    };
  });

  const totalDuration = workingScenes.reduce((acc, s) => acc + s.duration, 0);
  const fps = 30;
  const frameIntervalMs = 1000 / fps;

  audioEngine.startAmbientDrone();
  recorder.start(250);

  let elapsedTotal = 0;

  try {
    for (let sIdx = 0; sIdx < workingScenes.length; sIdx++) {
      if (recorderError) throw recorderError;
      const scene = workingScenes[sIdx];
      const triggeredSfx = new Set<number>();
      let voiceStarted = false;
      const sceneStartWall = performance.now();

      while (true) {
        if (signal?.aborted) {
          throw new Error('Xuất video đã bị hủy.');
        }
        if (recorderError) {
          throw recorderError;
        }
        const now = performance.now();
        const sceneTime = (now - sceneStartWall) / 1000;
        if (sceneTime >= scene.duration) break;

        // Play AI33 Voiceover cleanly right after scene starts (at 0.2s)
        if (!voiceStarted && sceneTime >= 0.2 && scene.voiceAudioUrl) {
          voiceStarted = true;
          audioEngine.playVoiceUrl(scene.voiceAudioUrl).catch(() => {});
        }

        // Trigger SFX at cue timestamps
        scene.sfx.forEach((cue, cIdx) => {
          if (!triggeredSfx.has(cIdx) && sceneTime >= cue.time) {
            triggeredSfx.add(cIdx);
            audioEngine.playSfx(cue.type, cue.duration ?? 2.0);
          }
        });

        renderFrame(ctx, workingProject, scene, sIdx, sceneTime, options);

        const currentTotal = elapsedTotal + sceneTime;
        const recordPct = 25 + Math.round((currentTotal / Math.max(0.1, totalDuration)) * 74);
        onProgress({
          percent: Math.min(99, recordPct),
          sceneIndex: sIdx,
          totalScenes: workingScenes.length,
          statusText: `Đang ghi video + âm thanh cảnh ${sIdx + 1}/${workingScenes.length}: ${scene.title}`,
        });

        await new Promise((r) => setTimeout(r, frameIntervalMs));
      }

      audioEngine.stopVoice();
      elapsedTotal += scene.duration;
    }
  } finally {
    audioEngine.stopVoice();
    audioEngine.stopAmbientDrone();
    try {
      if (recorder.state !== 'inactive') {
        recorder.stop();
      }
    } catch {
      // ignore
    }
    videoStream.getTracks().forEach((t) => {
      try {
        t.stop();
      } catch {
        // ignore
      }
    });
    exportAudio?.cleanup();
  }

  const blob = await stopped;
  return { blob, actualMimeType };
}

export async function exportProjectToVideo(
  project: CrimeCaseProject,
  options: RenderOptions,
  onProgress: (p: ExportProgress) => void,
  signal?: AbortSignal,
  voiceConfig?: {
    voiceSettings: VoiceSettings;
    includeAiVoice: boolean;
    onScenesUpdated?: (scenes: StoryScene[]) => void;
  },
): Promise<{ blob: Blob; filename: string; mimeType: string }> {
  stopNarration();
  audioEngine.stopVoice();
  await audioEngine.resumeContext();

  // Work on a local copy of scenes so we can hydrate AI33 voices & CORS-safe image URLs
  const workingScenes: StoryScene[] = project.scenes.map((s) => ({
    ...s,
    customBgDataUrl: s.customBgDataUrl ? toCorsSafeBgUrl(s.customBgDataUrl) : undefined,
  }));

  if (
    voiceConfig?.includeAiVoice &&
    voiceConfig.voiceSettings.mode === 'ai33' &&
    voiceConfig.voiceSettings.ai33ApiKey.trim()
  ) {
    for (let i = 0; i < workingScenes.length; i++) {
      if (signal?.aborted) throw new Error('Xuất video đã bị hủy.');
      const sc = workingScenes[i];
      if (!sc.narration.trim()) continue;

      const expectedKey = makeVoiceCacheKey(
        sc.narration,
        voiceConfig.voiceSettings,
        project.language,
      );

      if (!sc.voiceAudioUrl || sc.voiceTextKey !== expectedKey) {
        onProgress({
          percent: Math.round((i / workingScenes.length) * 20),
          sceneIndex: i,
          totalScenes: workingScenes.length,
          statusText: `Đang tạo giọng AI33 cho cảnh ${i + 1}/${workingScenes.length}...`,
        });

        const res = await generateAi33Voice(
          sc.narration,
          voiceConfig.voiceSettings,
          project.language,
          signal,
        );
        sc.voiceAudioUrl = res.audioUrl;
        sc.voiceTextKey = res.voiceKey;
      }

      // Preload buffer into Web Audio so playback during recording has 0ms lag
      onProgress({
        percent: Math.round(((i + 0.5) / workingScenes.length) * 24),
        sceneIndex: i,
        totalScenes: workingScenes.length,
        statusText: `Đang nạp âm thanh AI33 cảnh ${i + 1}/${workingScenes.length}...`,
      });
      const buf = await audioEngine.loadVoiceBuffer(sc.voiceAudioUrl);
      sc.voiceDuration = buf.duration;
      const minDur = Math.ceil((buf.duration + 0.7) * 2) / 2;
      if (sc.duration < minDur) {
        sc.duration = Math.min(45, minDur);
      }
    }

    voiceConfig.onScenesUpdated?.(workingScenes);
  } else {
    for (const sc of workingScenes) {
      if (sc.voiceAudioUrl) {
        try {
          await audioEngine.loadVoiceBuffer(sc.voiceAudioUrl);
        } catch {
          // ignore if unavailable
        }
      }
    }
  }

  // Preload all scene backgrounds cleanly before recording
  for (const sc of workingScenes) {
    if (sc.customBgDataUrl) {
      await preloadSceneImage(sc.customBgDataUrl);
    }
  }

  const workingProject: CrimeCaseProject = {
    ...project,
    scenes: workingScenes,
  };

  const { width, height } = getCanvasDimensions(options.aspectRatio);

  onProgress({
    percent: 24,
    sceneIndex: 0,
    totalScenes: workingScenes.length,
    statusText: 'Đang kiểm tra bộ mã hóa MP4 tương thích tốt nhất trên máy bạn...',
  });

  // Probe codecs using a temporary fresh audio stream
  const probeAudio = await audioEngine.createExportAudioStream();
  let workingMimes: string[] = [];
  try {
    workingMimes = await pickWorkingMimeTypes(
      width,
      height,
      probeAudio.stream.getAudioTracks(),
    );
  } finally {
    probeAudio.cleanup();
  }

  if (workingMimes.length === 0) {
    workingMimes = ['video/mp4;codecs=vp9,opus', 'video/webm;codecs=vp9,opus', 'video/webm', ''];
  }

  // Attempt recording with primary working codec, with automatic fallback to software codec on error!
  let lastError: Error | null = null;
  let finalResult: { blob: Blob; actualMimeType: string } | null = null;

  for (let attempt = 0; attempt < workingMimes.length; attempt++) {
    if (signal?.aborted) throw new Error('Xuất video đã bị hủy.');
    const candidateMime = workingMimes[attempt];
    try {
      finalResult = await recordWithMimeType({
        workingProject,
        workingScenes,
        options,
        width,
        height,
        mimeType: candidateMime,
        includeAudio: true,
        onProgress,
        signal,
      });
      break;
    } catch (err: any) {
      if (signal?.aborted || String(err?.message || '').includes('đã bị hủy')) {
        throw err;
      }
      lastError = err instanceof Error ? err : new Error(String(err));
      if (attempt < workingMimes.length - 1) {
        onProgress({
          percent: 25,
          sceneIndex: 0,
          totalScenes: workingScenes.length,
          statusText: 'Bộ mã hóa phần cứng gặp lỗi, đang tự động chuyển sang bộ mã hóa ổn định hơn...',
        });
      }
    }
  }

  if (!finalResult) {
    throw lastError || new Error('Không thể xuất video trên thiết bị này.');
  }

  const { blob, actualMimeType } = finalResult;
  const isMp4 = actualMimeType.toLowerCase().includes('mp4');
  const ext = isMp4 ? 'mp4' : 'webm';
  const safeName =
    project.caseTitle
      .toLowerCase()
      .replace(/[^a-z0-9]+/gi, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 40) || 'stickman-case';

  onProgress({
    percent: 100,
    sceneIndex: workingScenes.length - 1,
    totalScenes: workingScenes.length,
    statusText: isMp4
      ? 'Hoàn tất xuất video MP4 kèm giọng AI & SFX!'
      : 'Hoàn tất xuất video (WebM tương thích mọi máy)!',
  });

  const ratioTag = options.aspectRatio === '9:16' ? '9x16' : '16x9';
  return {
    blob,
    filename: `${safeName}-${ratioTag}.${ext}`,
    mimeType: actualMimeType,
  };
}
