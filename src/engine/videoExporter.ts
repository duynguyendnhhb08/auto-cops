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
  audioEngine.ensureContext();

  // Work on a local copy of scenes so we can hydrate AI33 voices if requested
  const workingScenes: StoryScene[] = project.scenes.map((s) => ({ ...s }));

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
      // Ensure scene lasts long enough for the AI voice to finish cleanly (up to 45s)
      const minDur = Math.ceil((buf.duration + 0.7) * 2) / 2;
      if (sc.duration < minDur) {
        sc.duration = Math.min(45, minDur);
      }
    }

    voiceConfig.onScenesUpdated?.(workingScenes);
  } else {
    // Still preload any already-generated voice clips so they are included!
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

  // Preload any custom or AI33 generated scene backgrounds so frame 1 renders crisply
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
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not initialize 2D canvas context for export.');

  const audioStream = audioEngine.getAudioStream();
  const videoStream = canvas.captureStream(30);

  const combinedStream = new MediaStream([
    ...videoStream.getVideoTracks(),
    ...audioStream.getAudioTracks(),
  ]);

  // Prioritize native MP4 (H.264 + AAC) first so exported videos download as .mp4!
  const mimeCandidates = [
    'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
    'video/mp4;codecs=avc1.640028,mp4a.40.2',
    'video/mp4;codecs=avc1,mp4a.40.2',
    'video/mp4;codecs=h264,aac',
    'video/mp4',
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ];
  const mimeType =
    mimeCandidates.find((m) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m)) ||
    'video/mp4';

  const recorder = new MediaRecorder(combinedStream, {
    mimeType,
    videoBitsPerSecond: 5_000_000,
    audioBitsPerSecond: 128_000,
  });

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  const stopped = new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => {
      resolve(new Blob(chunks, { type: mimeType }));
    };
    recorder.onerror = () => reject(new Error('MediaRecorder error while exporting video.'));
  });

  const totalDuration = workingScenes.reduce((acc, s) => acc + s.duration, 0);
  const fps = 30;
  const frameIntervalMs = 1000 / fps;

  audioEngine.startAmbientDrone();
  recorder.start(250);

  let elapsedTotal = 0;

  try {
    for (let sIdx = 0; sIdx < workingScenes.length; sIdx++) {
      const scene = workingScenes[sIdx];
      const triggeredSfx = new Set<number>();
      let voiceStarted = false;
      const sceneStartWall = performance.now();

      while (true) {
        if (signal?.aborted) {
          throw new Error('Xuất video đã bị hủy.');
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
          statusText: `Đang ghi video + giọng AI33 cảnh ${sIdx + 1}/${workingScenes.length}: ${scene.title}`,
        });

        await new Promise((r) => setTimeout(r, frameIntervalMs));
      }

      audioEngine.stopVoice();
      elapsedTotal += scene.duration;
    }
  } finally {
    audioEngine.stopVoice();
    audioEngine.stopAmbientDrone();
    if (recorder.state !== 'inactive') {
      recorder.stop();
    }
    combinedStream.getTracks().forEach((t) => t.stop());
  }

  const blob = await stopped;
  const isMp4 = mimeType.toLowerCase().includes('mp4');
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
      ? 'Hoàn tất xuất video MP4 (H.264/AAC) kèm giọng AI!'
      : 'Hoàn tất xuất video (trình duyệt này chưa hỗ trợ MP4 gốc nên xuất WebM)!',
  });

  const ratioTag = options.aspectRatio === '9:16' ? '9x16' : '16x9';
  return {
    blob,
    filename: `${safeName}-${ratioTag}.${ext}`,
    mimeType,
  };
}
