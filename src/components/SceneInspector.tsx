import {
  Car,
  Clapperboard,
  ImagePlus,
  Loader2,
  Mic,
  PawPrint,
  Plus,
  Radio,
  Sparkles,
  Trash2,
  UserCheck,
  Volume2,
} from 'lucide-react';
import { useState } from 'react';
import { audioEngine, speakNarration } from '../engine/audioEngine';
import { preloadSceneImage } from '../engine/backgrounds';
import { generateSceneImageUniversal, getReadyMuseAccounts } from '../services/ai33ImageService';
import { generateAi33Voice } from '../services/ai33VoiceService';
import type {
  AISettings,
  AspectRatio,
  CameraMode,
  CharacterProfile,
  CreatureBehavior,
  CreatureType,
  HeldProp,
  ImageProvider,
  SceneActor,
  SceneCreature,
  SceneDrone,
  SceneOverlayProp,
  SceneSetting,
  SceneVehicle,
  SfxType,
  StickmanPose,
  StoryScene,
  SupportedLanguage,
  TimeOfDay,
  VehicleType,
  VisualRenderMode,
  VoiceSettings,
  WeatherType,
} from '../types/storyboard';

interface Props {
  scene: StoryScene | undefined;
  characters: CharacterProfile[];
  language: SupportedLanguage;
  aspectRatio: AspectRatio;
  aiSettings: AISettings;
  voiceSettings: VoiceSettings;
  onChangeImageProvider: (provider: ImageProvider) => void;
  onOpenAiSettings: () => void;
  onUpdateScene: (updated: StoryScene) => void;
}

const SETTING_OPTIONS: { value: SceneSetting; label: string }[] = [
  { value: 'suburb_neighborhood', label: 'Khu dân cư ngoại ô / Trước nhà' },
  { value: 'courtroom', label: 'Phòng xử án (Tòa án)' },
  { value: 'hospital', label: 'Bệnh viện / Phòng cấp cứu (ER)' },
  { value: 'prison', label: 'Nhà tù / Phòng giam' },
  { value: 'school', label: 'Trường học / Lớp học' },
  { value: 'restaurant_bar', label: 'Nhà hàng / Quán ăn / Quán Bar' },
  { value: 'airport_station', label: 'Sân bay / Nhà ga / Tàu điện' },
  { value: 'gas_station', label: 'Trạm xăng / Cây xăng 24H' },
  { value: 'river_bridge', label: 'Cầu / Bờ sông / Bờ biển' },
  { value: 'park_plaza', label: 'Công viên / Quảng trường' },
  { value: 'construction_factory', label: 'Công trường / Nhà máy' },
  { value: 'rooftop', label: 'Sân thượng / Tầng cao thành phố' },
  { value: 'office', label: 'Văn phòng làm việc / Nghị sĩ' },
  { value: 'press_media', label: 'Họp báo / Phỏng vấn truyền thông' },
  { value: 'police_station', label: 'Đồn cảnh sát / Tiếp dân trình báo' },
  { value: 'news_studio', label: 'Trường quay Bản tin / Tài liệu' },
  { value: 'village', label: 'Ngôi làng / Miền núi' },
  { value: 'forest_road', label: 'Con đường ven rừng' },
  { value: 'dense_forest', label: 'Khu rừng rậm' },
  { value: 'warehouse', label: 'Nhà kho bỏ hoang' },
  { value: 'street_night', label: 'Đường phố đêm' },
  { value: 'convenience_store', label: 'Cửa hàng tiện lợi / Siêu thị' },
  { value: 'alleyway', label: 'Con hẻm tối / Ngõ cụt' },
  { value: 'highway_chase', label: 'Đại lộ / Cao tốc (Truy đuổi)' },
  { value: 'parking_lot', label: 'Bãi đỗ xe ngầm' },
  { value: 'house_interior', label: 'Căn hộ / Phòng khách / Trong nhà' },
  { value: 'bank_lobby', label: 'Sảnh ngân hàng' },
  { value: 'interrogation_room', label: 'Phòng thẩm vấn' },
];

const POSE_OPTIONS: { value: StickmanPose; label: string }[] = [
  { value: 'idle', label: 'Đứng yên (Idle)' },
  { value: 'walk', label: 'Đi bộ (Walk)' },
  { value: 'run', label: 'Chạy nhanh (Run)' },
  { value: 'flee', label: 'Tháo chạy hoảng loạn (Flee)' },
  { value: 'argue', label: 'Cãi vã / Quát tháo (Argue)' },
  { value: 'fight', label: 'Đánh nhau / Ẩu đả (Fight)' },
  { value: 'throw_item', label: 'Ném vật / Ném kiện hàng' },
  { value: 'film_phone', label: 'Giơ điện thoại quay clip' },
  { value: 'podium_speak', label: 'Phát biểu trước micro / Bục' },
  { value: 'sit_desk', label: 'Ngồi bàn làm việc / Đồn' },
  { value: 'type_computer', label: 'Gõ máy tính / Hacker' },
  { value: 'treat_patient', label: 'Cấp cứu / Khám bệnh' },
  { value: 'wave', label: 'Vẫy tay / Gọi' },
  { value: 'point', label: 'Chỉ tay phát hiện (Point)' },
  { value: 'phone', label: 'Gọi điện cầu cứu (Phone)' },
  { value: 'crouch', label: 'Nép / Co ro sợ hãi' },
  { value: 'aim_gun', label: 'Chĩa súng (Aim)' },
  { value: 'shoot', label: 'Nổ súng (Shoot)' },
  { value: 'taser', label: 'Bắn Taser (Súng điện)' },
  { value: 'aim_flashlight', label: 'Soi đèn pin' },
  { value: 'hands_up', label: 'Giơ tay đầu hàng' },
  { value: 'kneel', label: 'Quỳ gối' },
  { value: 'cuffed', label: 'Bị còng tay' },
  { value: 'fallen', label: 'Ngã gục xuống sàn' },
  { value: 'radio', label: 'Gọi bộ đàm' },
  { value: 'talk', label: 'Nói chuyện / Ra lệnh' },
  { value: 'steal', label: 'Lục lọi / Cướp' },
  { value: 'inspect', label: 'Khám nghiệm / Kiểm tra' },
];

const PROP_OPTIONS: { value: HeldProp; label: string }[] = [
  { value: 'none', label: 'Không cầm vật phẩm' },
  { value: 'phone', label: 'Điện thoại (Gọi / Quay clip)' },
  { value: 'microphone', label: 'Micro phóng viên' },
  { value: 'flashlight', label: 'Đèn pin (có tia sáng)' },
  { value: 'pistol', label: 'Súng ngắn' },
  { value: 'rifle', label: 'Súng trường / Gây mê' },
  { value: 'taser', label: 'Súng điện Taser' },
  { value: 'handcuffs', label: 'Còng số 8' },
  { value: 'baton', label: 'Dùi cui' },
  { value: 'megaphone', label: 'Loa phóng thanh' },
  { value: 'clipboard', label: 'Hồ sơ vụ án' },
  { value: 'briefcase', label: 'Cặp táp (Luật sư / Sếp)' },
  { value: 'medical_kit', label: 'Hộp cứu thương (Y tế)' },
  { value: 'gavel', label: 'Búa thẩm phán (Tòa án)' },
  { value: 'fire_hose', label: 'Vòi rồng cứu hỏa' },
  { value: 'laptop', label: 'Laptop / Máy tính' },
  { value: 'package_box', label: 'Hộp bưu kiện (Package)' },
  { value: 'loot_bag', label: 'Túi tiền tang vật' },
  { value: 'crowbar', label: 'Xà beng' },
  { value: 'knife', label: 'Dao' },
];

const OVERLAY_OPTIONS: { id: SceneOverlayProp; label: string }[] = [
  { id: 'for_sale_sign', label: 'Biển FOR SALE' },
  { id: 'viral_social', label: 'Clip Viral MXH' },
  { id: 'email_alerts', label: 'Email / Cuộc gọi' },
  { id: 'press_flashes', label: 'Flash báo chí' },
  { id: 'hospital_bed', label: 'Giường Bệnh viện' },
  { id: 'judge_bench', label: 'Bục Tòa án' },
  { id: 'school_board', label: 'Bảng Lớp học' },
  { id: 'jail_bars', label: 'Song sắt Nhà tù' },
  { id: 'cafe_table', label: 'Bàn Quán ăn/Cafe' },
  { id: 'hacker_desk', label: 'Dàn máy Hacker' },
  { id: 'fire_flames', label: 'Đám cháy lớn' },
  { id: 'water_bridge', label: 'Sông / Biển / Cầu' },
  { id: 'airplane_cabin', label: 'Khoang Máy bay' },
  { id: 'gas_pump', label: 'Trạm xăng' },
  { id: 'chalk_outline', label: 'Vạch phấn hiện trường' },
];

const CAMERA_OPTIONS: { value: CameraMode; label: string }[] = [
  { value: 'wide', label: 'Toàn cảnh (Wide)' },
  { value: 'medium', label: 'Trung cảnh (Medium)' },
  { value: 'closeup', label: 'Cận cảnh (Close-up)' },
  { value: 'pan_right', label: 'Lia phải (Pan Right)' },
  { value: 'pan_left', label: 'Lia trái (Pan Left)' },
  { value: 'zoom_in', label: 'Zoom kịch tính' },
  { value: 'shake', label: 'Rung camera (Truy đuổi)' },
];

const ALL_SFX: { type: SfxType; label: string }[] = [
  { type: 'siren', label: 'Còi cảnh sát' },
  { type: 'radio', label: 'Bộ đàm' },
  { type: 'footsteps_run', label: 'Chạy bộ' },
  { type: 'roar', label: 'Tiếng gầm thú dữ' },
  { type: 'dog_bark', label: 'Chó K9 sủa' },
  { type: 'drone_hum', label: 'Tiếng Drone' },
  { type: 'gunshot', label: 'Tiếng súng' },
  { type: 'taser', label: 'Súng điện' },
  { type: 'handcuffs', label: 'Còng tay' },
  { type: 'car_screech', label: 'Phanh cháy lốp' },
  { type: 'alarm', label: 'Báo động' },
  { type: 'door_slam', label: 'Đập cửa' },
  { type: 'suspense_hit', label: 'Bass kịch tính' },
];

export function SceneInspector({
  scene,
  characters,
  language,
  aspectRatio,
  aiSettings,
  voiceSettings,
  onChangeImageProvider,
  onOpenAiSettings,
  onUpdateScene,
}: Props) {
  const [genVoiceLoading, setGenVoiceLoading] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [genImgLoading, setGenImgLoading] = useState(false);
  const [imgError, setImgError] = useState<string | null>(null);

  if (!scene) {
    return (
      <aside className="flex w-full items-center justify-center border-l border-slate-800 bg-[#0c1220] p-6 text-xs text-slate-500 lg:w-[360px]">
        Chọn một phân cảnh để chỉnh sửa
      </aside>
    );
  }

  const patch = (p: Partial<StoryScene>) => onUpdateScene({ ...scene, ...p });

  const handleGenerateAiImage = async (mode: VisualRenderMode) => {
    if (aiSettings.imageProvider === 'gemini' && !aiSettings.geminiApiKey.trim()) {
      onOpenAiSettings();
      setImgError('Vui lòng nhập Gemini API Key trong Cài đặt AI.');
      return;
    }
    const readyMuse = aiSettings.imageProvider === 'muse' ? getReadyMuseAccounts(aiSettings) : [];
    if (aiSettings.imageProvider === 'muse' && readyMuse.length === 0) {
      onOpenAiSettings();
      setImgError('Vui lòng mở tab đăng nhập ít nhất 1 tài khoản Muse AI trong mục Muse AI.');
      return;
    }
    setGenImgLoading(true);
    setImgError(null);
    try {
      const res = await generateSceneImageUniversal({
        scene,
        provider: aiSettings.imageProvider,
        geminiApiKey: aiSettings.geminiApiKey,
        geminiImageModel: aiSettings.geminiImageModel,
        museAccount: readyMuse[0],
        museShowWorkerWindows: aiSettings.museShowWorkerWindows,
        museApiKey: aiSettings.museApiKey,
        museBaseUrl: aiSettings.museBaseUrl,
        museModel: aiSettings.museModel,
        ai33ApiKey: voiceSettings.ai33ApiKey,
        aspectRatio,
        mode,
        customPrompt: scene.aiImagePrompt,
      });
      await preloadSceneImage(res.imageUrl);
      patch({
        customBgDataUrl: res.imageUrl,
        aiVisualMode: mode,
        aiImagePrompt: res.prompt,
      });
    } catch (err: any) {
      setImgError(err?.message || 'Lỗi tạo ảnh AI.');
    } finally {
      setGenImgLoading(false);
    }
  };

  const handleGenerateSingleVoice = async () => {
    if (!scene.narration.trim()) return;
    setGenVoiceLoading(true);
    setVoiceError(null);
    try {
      const res = await generateAi33Voice(scene.narration, voiceSettings, language);
      const dur = await audioEngine.playVoiceUrl(res.audioUrl);
      const minDur = Math.min(20, Math.ceil((dur + 0.7) * 2) / 2);
      patch({
        voiceAudioUrl: res.audioUrl,
        voiceTextKey: res.voiceKey,
        voiceDuration: dur,
        duration: Math.max(scene.duration, minDur),
      });
    } catch (err: any) {
      setVoiceError(err?.message || 'Lỗi tạo giọng AI33.');
    } finally {
      setGenVoiceLoading(false);
    }
  };

  const toggleSfx = (type: SfxType) => {
    const exists = scene.sfx.some((s) => s.type === type);
    if (exists) {
      patch({ sfx: scene.sfx.filter((s) => s.type !== type) });
    } else {
      audioEngine.playSfx(type, 1.5);
      patch({ sfx: [...scene.sfx, { type, time: 0.4, duration: 2.2 }] });
    }
  };

  const addActor = () => {
    if (characters.length === 0) return;
    const newActor: SceneActor = {
      id: `act_${Math.random().toString(36).slice(2, 7)}`,
      characterId: characters[0].id,
      startX: 0.25,
      endX: 0.45,
      facing: 'right',
      startPose: 'walk',
      endPose: 'idle',
      prop: 'flashlight',
      alertIcon: 'none',
    };
    patch({ actors: [...scene.actors, newActor] });
  };

  const updateActor = (id: string, p: Partial<SceneActor>) => {
    patch({
      actors: scene.actors.map((a) => (a.id === id ? { ...a, ...p } : a)),
    });
  };

  const deleteActor = (id: string) => {
    patch({ actors: scene.actors.filter((a) => a.id !== id) });
  };

  const addVehicle = (type: VehicleType) => {
    const newVeh: SceneVehicle = {
      id: `veh_${Math.random().toString(36).slice(2, 7)}`,
      type,
      startX: -0.2,
      endX: 0.24,
      facing: 'right',
      sirenOn: type !== 'suspect_car',
      headlightsOn: true,
    };
    patch({ vehicles: [...scene.vehicles, newVeh] });
  };

  const updateVehicle = (id: string, p: Partial<SceneVehicle>) => {
    patch({
      vehicles: scene.vehicles.map((v) => (v.id === id ? { ...v, ...p } : v)),
    });
  };

  const deleteVehicle = (id: string) => {
    patch({ vehicles: scene.vehicles.filter((v) => v.id !== id) });
  };

  const addCreature = (type: CreatureType) => {
    const newCr: SceneCreature = {
      id: `cr_${Math.random().toString(36).slice(2, 7)}`,
      type,
      label: type === 'leopard' ? 'Báo hoa mai' : type === 'k9_dog' ? 'Chó K9' : 'Thú dữ',
      startX: type === 'k9_dog' ? 0.55 : 0.9,
      endX: type === 'k9_dog' ? 0.8 : 0.65,
      facing: type === 'k9_dog' ? 'right' : 'left',
      behavior: type === 'k9_dog' ? 'sniff' : 'leap',
    };
    patch({ creatures: [...(scene.creatures || []), newCr] });
  };

  const updateCreature = (id: string, p: Partial<SceneCreature>) => {
    patch({
      creatures: (scene.creatures || []).map((c) => (c.id === id ? { ...c, ...p } : c)),
    });
  };

  const deleteCreature = (id: string) => {
    patch({ creatures: (scene.creatures || []).filter((c) => c.id !== id) });
  };

  const addDrone = () => {
    const newDr: SceneDrone = {
      id: `dr_${Math.random().toString(36).slice(2, 7)}`,
      startX: 0.2,
      endX: 0.82,
      altitudeY: 0.2,
      scanTargetFound: true,
    };
    patch({ drones: [...(scene.drones || []), newDr] });
  };

  const updateDrone = (id: string, p: Partial<SceneDrone>) => {
    patch({
      drones: (scene.drones || []).map((d) => (d.id === id ? { ...d, ...p } : d)),
    });
  };

  const deleteDrone = (id: string) => {
    patch({ drones: (scene.drones || []).filter((d) => d.id !== id) });
  };

  const toggleOverlay = (id: SceneOverlayProp) => {
    const curr = scene.overlayProps || [];
    patch({
      overlayProps: curr.includes(id) ? curr.filter((x) => x !== id) : [...curr, id],
    });
  };

  const handleUploadCustomBg = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        patch({ customBgDataUrl: reader.result });
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <aside className="flex h-full w-full flex-col border-l border-slate-800/90 bg-[#0c1220] lg:w-[370px] lg:shrink-0">
      <div className="flex items-center gap-2 border-b border-slate-800 bg-[#090e1a] px-4 py-3">
        <Clapperboard className="h-4 w-4 text-amber-400" />
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-200">
          Chỉnh sửa Phân cảnh
        </h2>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-3.5 text-xs">
        {/* Scene Metadata */}
        <section className="space-y-2.5 rounded-xl border border-slate-800 bg-slate-900/50 p-3">
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-400">
              Tiêu đề cảnh
            </label>
            <input
              type="text"
              value={scene.title}
              onChange={(e) => patch({ title: e.target.value })}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-400">
                Mốc giờ (HUD)
              </label>
              <input
                type="text"
                value={scene.timestamp}
                onChange={(e) => patch({ timestamp: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-amber-300 focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-400">
                Thời lượng: {scene.duration}s
              </label>
              <input
                type="range"
                min={3.5}
                max={14}
                step={0.5}
                value={scene.duration}
                onChange={(e) => patch({ duration: parseFloat(e.target.value) })}
                className="mt-1.5 w-full accent-blue-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-400">
                Bối cảnh hiện trường
              </label>
              <select
                value={scene.setting}
                onChange={(e) => patch({ setting: e.target.value as SceneSetting })}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-slate-100 focus:border-blue-500 focus:outline-none"
              >
                {SETTING_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-400">
                Góc quay Camera
              </label>
              <select
                value={scene.camera}
                onChange={(e) => patch({ camera: e.target.value as CameraMode })}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-slate-100 focus:border-blue-500 focus:outline-none"
              >
                {CAMERA_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-400">Ánh sáng</label>
              <select
                value={scene.timeOfDay}
                onChange={(e) => patch({ timeOfDay: e.target.value as TimeOfDay })}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-slate-100"
              >
                <option value="night">Ban đêm</option>
                <option value="dusk">Hoàng hôn</option>
                <option value="day">Ban ngày</option>
                <option value="interior">Trong nhà</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-400">Thời tiết</label>
              <select
                value={scene.weather}
                onChange={(e) => patch({ weather: e.target.value as WeatherType })}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-slate-100"
              >
                <option value="clear">Quang đãng</option>
                <option value="rain">Mưa đêm</option>
                <option value="fog">Sương mù</option>
              </select>
            </div>
          </div>

          {/* Toggles */}
          <div className="flex flex-wrap gap-3 pt-1">
            <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-slate-300">
              <input
                type="checkbox"
                checked={scene.cctvMode}
                onChange={(e) => patch({ cctvMode: e.target.checked })}
                className="accent-emerald-500"
              />
              Chế độ Camera CCTV
            </label>
            <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-slate-300">
              <input
                type="checkbox"
                checked={scene.showPoliceTape}
                onChange={(e) => patch({ showPoliceTape: e.target.checked })}
                className="accent-amber-500"
              />
              Dây phong tỏa
            </label>
            <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-slate-300">
              <input
                type="checkbox"
                checked={scene.showEvidenceMarkers}
                onChange={(e) => patch({ showEvidenceMarkers: e.target.checked })}
                className="accent-amber-500"
              />
              Biển vật chứng
            </label>
            <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-slate-300">
              <input
                type="checkbox"
                checked={Boolean(scene.showFootprints)}
                onChange={(e) => patch({ showFootprints: e.target.checked })}
                className="accent-amber-500"
              />
              Dấu chân khổng lồ
            </label>
          </div>

          {/* Dynamic Story Overlays & Custom Background Image */}
          <div className="space-y-1.5 border-t border-slate-800/80 pt-2">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Đạo cụ bối cảnh & Ảnh nền riêng
            </div>
            <div className="flex flex-wrap gap-1">
              {OVERLAY_OPTIONS.map((op) => {
                const active = (scene.overlayProps || []).includes(op.id);
                return (
                  <button
                    key={op.id}
                    onClick={() => toggleOverlay(op.id)}
                    className={`rounded border px-2 py-0.5 text-[10px] font-semibold transition ${
                      active
                        ? 'border-amber-500 bg-amber-500/20 text-amber-200'
                        : 'border-slate-700 bg-slate-950 text-slate-400 hover:border-slate-600'
                    }`}
                  >
                    {op.label}
                  </button>
                );
              })}
            </div>
            <div className="space-y-2 rounded-lg border border-purple-500/35 bg-purple-950/20 p-2.5 pt-2">
              <div className="flex items-center justify-between gap-1">
                <span className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-purple-300">
                  <Sparkles className="h-3 w-3" /> Vẽ Hình AI
                </span>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => onChangeImageProvider('muse')}
                    className={`rounded px-1.5 py-0.5 text-[10px] font-bold transition ${
                      aiSettings.imageProvider === 'muse'
                        ? 'bg-pink-600 text-white'
                        : 'bg-slate-900 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Muse AI
                  </button>
                  <button
                    onClick={() => onChangeImageProvider('gemini')}
                    className={`rounded px-1.5 py-0.5 text-[10px] font-bold transition ${
                      aiSettings.imageProvider === 'gemini'
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-900 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Gemini
                  </button>
                  <button
                    onClick={() => onChangeImageProvider('ai33')}
                    className={`rounded px-1.5 py-0.5 text-[10px] font-bold transition ${
                      aiSettings.imageProvider === 'ai33'
                        ? 'bg-purple-600 text-white'
                        : 'bg-slate-900 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    AI33
                  </button>
                  {scene.customBgDataUrl && (
                    <button
                      onClick={() => patch({ customBgDataUrl: undefined, aiVisualMode: 'stickman_2d' })}
                      className="ml-1 text-[10px] text-red-400 hover:underline"
                    >
                      Xóa
                    </button>
                  )}
                </div>
              </div>
              <textarea
                rows={2}
                value={scene.aiImagePrompt || ''}
                onChange={(e) => patch({ aiImagePrompt: e.target.value })}
                placeholder="Để trống để tự động tạo prompt từ kịch bản, hoặc tự mô tả thêm chi tiết..."
                className="w-full resize-none rounded border border-slate-700/80 bg-slate-950/90 p-1.5 text-[10px] text-slate-200 placeholder-slate-500 focus:border-purple-500 focus:outline-none"
              />
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  onClick={() => handleGenerateAiImage('ai_stickman_art')}
                  disabled={genImgLoading}
                  className="flex items-center justify-center gap-1 rounded-lg bg-purple-600 px-2 py-1.5 text-[10px] font-bold text-white hover:bg-purple-500 disabled:opacity-50"
                >
                  {genImgLoading ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />}
                  Full Stickman ({aiSettings.imageProvider === 'muse' ? 'Muse' : aiSettings.imageProvider === 'gemini' ? 'Gemini' : 'AI33'})
                </button>
                <button
                  onClick={() => handleGenerateAiImage('ai_backdrop_hybrid')}
                  disabled={genImgLoading}
                  className="flex items-center justify-center gap-1 rounded-lg border border-purple-500/50 bg-purple-500/15 px-2 py-1.5 text-[10px] font-bold text-purple-200 hover:bg-purple-500/25 disabled:opacity-50"
                >
                  Vẽ Nền + Stickman động
                </button>
              </div>
              {imgError && <div className="text-[10px] text-red-300">{imgError}</div>}
              <div className="flex items-center justify-between pt-0.5">
                <label className="flex cursor-pointer items-center gap-1 text-[10px] font-semibold text-blue-300 hover:text-blue-200">
                  <ImagePlus className="h-3 w-3" />
                  Hoặc tải ảnh nền từ máy tính
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleUploadCustomBg}
                    className="hidden"
                  />
                </label>
                {((aiSettings.imageProvider === 'gemini' && !aiSettings.geminiApiKey.trim()) ||
                  (aiSettings.imageProvider === 'muse' &&
                    getReadyMuseAccounts(aiSettings).length === 0)) && (
                  <button
                    onClick={onOpenAiSettings}
                    className="text-[10px] font-semibold text-amber-300 hover:underline"
                  >
                    + Đăng nhập {aiSettings.imageProvider === 'muse' ? 'Muse AI' : 'Gemini'}
                  </button>
                )}
              </div>
            </div>
            <div>
              <label className="mb-0.5 block text-[10px] text-slate-400">Biển hiệu trong cảnh (tùy chọn)</label>
              <input
                type="text"
                value={scene.signText || ''}
                onChange={(e) => patch({ signText: e.target.value })}
                placeholder="VD: BỆNH VIỆN, TÒA ÁN, SÂN BAY..."
                className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-[11px] text-amber-200 placeholder-slate-600"
              />
            </div>
          </div>
        </section>

        {/* Narration */}
        <section className="space-y-2 rounded-xl border border-slate-800 bg-slate-900/50 p-3">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Lời dẫn / Voice AI33
            </label>
            <div className="flex items-center gap-1">
              <button
                onClick={handleGenerateSingleVoice}
                disabled={genVoiceLoading || !scene.narration.trim()}
                className="flex items-center gap-1 rounded bg-emerald-600/25 px-2 py-0.5 text-[10px] font-bold text-emerald-300 hover:bg-emerald-600/40 disabled:opacity-50"
                title="Tạo & nghe giọng AI33.pro cho cảnh này"
              >
                {genVoiceLoading ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <Mic className="h-3 w-3" />
                )}
                {genVoiceLoading ? 'Đang tạo...' : 'Tạo Voice AI33'}
              </button>
              <button
                onClick={() => {
                  if (scene.voiceAudioUrl) {
                    audioEngine.playVoiceUrl(scene.voiceAudioUrl).catch(() =>
                      speakNarration(scene.narration, language),
                    );
                  } else {
                    speakNarration(scene.narration, language);
                  }
                }}
                className="flex items-center gap-1 rounded bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-blue-300 hover:bg-slate-700"
              >
                <Volume2 className="h-3 w-3" /> Nghe
              </button>
            </div>
          </div>
          <textarea
            rows={3}
            value={scene.narration}
            onChange={(e) => patch({ narration: e.target.value })}
            className="w-full resize-none rounded-lg border border-slate-700 bg-slate-950 p-2 text-xs text-slate-100 focus:border-blue-500 focus:outline-none"
          />
          {scene.voiceAudioUrl && (
            <div className="flex items-center justify-between rounded-md bg-emerald-500/10 px-2 py-1 text-[10px] text-emerald-300">
              <span>Đã có giọng AI33 ({scene.voiceDuration ? `${scene.voiceDuration.toFixed(1)}s` : 'sẵn sàng'})</span>
              <button
                onClick={() => patch({ voiceAudioUrl: undefined, voiceTextKey: undefined, voiceDuration: undefined })}
                className="text-slate-400 hover:text-red-300"
              >
                Xóa voice
              </button>
            </div>
          )}
          {voiceError && <div className="text-[11px] text-red-300">{voiceError}</div>}
        </section>

        {/* SFX Chips */}
        <section className="space-y-2 rounded-xl border border-slate-800 bg-slate-900/50 p-3">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Hiệu ứng âm thanh (SFX) — Bấm để bật & nghe thử
          </div>
          <div className="flex flex-wrap gap-1.5">
            {ALL_SFX.map((fx) => {
              const active = scene.sfx.some((s) => s.type === fx.type);
              return (
                <button
                  key={fx.type}
                  onClick={() => toggleSfx(fx.type)}
                  className={`rounded-lg border px-2 py-1 text-[11px] font-medium transition ${
                    active
                      ? 'border-blue-500 bg-blue-500/20 text-blue-200'
                      : 'border-slate-700/80 bg-slate-950 text-slate-400 hover:border-slate-600'
                  }`}
                >
                  {fx.label}
                </button>
              );
            })}
          </div>
        </section>

        {/* Vehicles */}
        <section className="space-y-2 rounded-xl border border-slate-800 bg-slate-900/50 p-3">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              <Car className="h-3.5 w-3.5 text-blue-400" /> Phương tiện ({scene.vehicles.length})
            </span>
            <div className="flex flex-wrap gap-1">
              <button
                onClick={() => addVehicle('police_car')}
                className="rounded bg-blue-600/20 px-2 py-0.5 text-[10px] font-semibold text-blue-300 hover:bg-blue-600/30"
              >
                + Cảnh sát
              </button>
              <button
                onClick={() => addVehicle('rescue_truck')}
                className="rounded bg-amber-600/20 px-2 py-0.5 text-[10px] font-semibold text-amber-300 hover:bg-amber-600/30"
              >
                + Cứu hộ
              </button>
              <button
                onClick={() => addVehicle('motorcycle')}
                className="rounded bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-slate-300 hover:bg-slate-700"
              >
                + Xe máy
              </button>
            </div>
          </div>
          {scene.vehicles.map((v) => (
            <div
              key={v.id}
              className="space-y-2 rounded-lg border border-slate-800 bg-slate-950/70 p-2.5"
            >
              <div className="flex items-center justify-between">
                <select
                  value={v.type}
                  onChange={(e) => updateVehicle(v.id, { type: e.target.value as VehicleType })}
                  className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-white"
                >
                  <option value="police_car">Xe tuần tra Cảnh sát</option>
                  <option value="delivery_van">Xe Giao hàng (Delivery Van)</option>
                  <option value="ambulance">Xe Cứu thương (Ambulance)</option>
                  <option value="fire_truck">Xe Cứu hỏa (Fire Truck)</option>
                  <option value="helicopter">Trực thăng đèn pha</option>
                  <option value="rescue_truck">Xe Kiểm lâm / Cứu hộ</option>
                  <option value="swat_van">Xe đặc nhiệm SWAT</option>
                  <option value="motorcycle">Xe máy</option>
                  <option value="taxi">Xe Taxi</option>
                  <option value="boat">Tàu / Thuyền</option>
                  <option value="suspect_car">Xe Sedan nghi phạm</option>
                </select>
                <div className="flex items-center gap-2">
                  <label className="flex items-center gap-1 text-[11px] text-slate-300">
                    <input
                      type="checkbox"
                      checked={v.sirenOn}
                      onChange={(e) => updateVehicle(v.id, { sirenOn: e.target.checked })}
                      className="accent-red-500"
                    />
                    Đèn hú
                  </label>
                  <button
                    onClick={() => deleteVehicle(v.id)}
                    className="text-slate-500 hover:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[10px] text-slate-400">
                <label>
                  Vị trí đầu: {Math.round(v.startX * 100)}%
                  <input
                    type="range"
                    min={-0.3}
                    max={1.2}
                    step={0.05}
                    value={v.startX}
                    onChange={(e) => updateVehicle(v.id, { startX: parseFloat(e.target.value) })}
                    className="w-full accent-blue-500"
                  />
                </label>
                <label>
                  Vị trí cuối: {Math.round(v.endX * 100)}%
                  <input
                    type="range"
                    min={-0.3}
                    max={1.2}
                    step={0.05}
                    value={v.endX}
                    onChange={(e) => updateVehicle(v.id, { endX: parseFloat(e.target.value) })}
                    className="w-full accent-blue-500"
                  />
                </label>
              </div>
            </div>
          ))}
        </section>

        {/* Creatures & Drones */}
        <section className="space-y-2 rounded-xl border border-slate-800 bg-slate-900/50 p-3">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              <PawPrint className="h-3.5 w-3.5 text-amber-400" /> Thú dữ / Chó K9 & Drone
            </span>
            <div className="flex gap-1">
              <button
                onClick={() => addCreature('leopard')}
                className="rounded bg-red-600/20 px-2 py-0.5 text-[10px] font-semibold text-red-300 hover:bg-red-600/30"
              >
                + Báo/Thú
              </button>
              <button
                onClick={() => addCreature('k9_dog')}
                className="rounded bg-sky-600/20 px-2 py-0.5 text-[10px] font-semibold text-sky-300 hover:bg-sky-600/30"
              >
                + Chó K9
              </button>
              <button
                onClick={addDrone}
                className="rounded bg-emerald-600/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-300 hover:bg-emerald-600/30"
              >
                + Drone
              </button>
            </div>
          </div>

          {(scene.creatures || []).map((cr) => (
            <div
              key={cr.id}
              className="space-y-2 rounded-lg border border-slate-800 bg-slate-950/70 p-2.5"
            >
              <div className="flex items-center gap-1.5">
                <select
                  value={cr.type}
                  onChange={(e) => updateCreature(cr.id, { type: e.target.value as CreatureType })}
                  className="flex-1 rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-white"
                >
                  <option value="leopard">Báo hoa mai</option>
                  <option value="dog">Chó nhà / Chó giữ nhà</option>
                  <option value="k9_dog">Chó nghiệp vụ K9</option>
                  <option value="bear">Gấu rừng</option>
                  <option value="wolf">Sói rừng</option>
                </select>
                <select
                  value={cr.behavior}
                  onChange={(e) =>
                    updateCreature(cr.id, { behavior: e.target.value as CreatureBehavior })
                  }
                  className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-amber-200"
                >
                  <option value="leap">Lao ra vồ / Gầm</option>
                  <option value="prowl">Rình rập</option>
                  <option value="hide">Ẩn náu trong bóng tối</option>
                  <option value="run">Chạy nhanh</option>
                  <option value="sniff">Đánh hơi (K9)</option>
                  <option value="bark">Sủa cảnh báo</option>
                </select>
                <button
                  onClick={() => deleteCreature(cr.id)}
                  className="text-slate-500 hover:text-red-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[10px] text-slate-400">
                <label>
                  X đầu: {Math.round(cr.startX * 100)}%
                  <input
                    type="range"
                    min={0.05}
                    max={0.96}
                    step={0.02}
                    value={cr.startX}
                    onChange={(e) => updateCreature(cr.id, { startX: parseFloat(e.target.value) })}
                    className="w-full accent-red-500"
                  />
                </label>
                <label>
                  X cuối: {Math.round(cr.endX * 100)}%
                  <input
                    type="range"
                    min={0.05}
                    max={0.96}
                    step={0.02}
                    value={cr.endX}
                    onChange={(e) => updateCreature(cr.id, { endX: parseFloat(e.target.value) })}
                    className="w-full accent-red-500"
                  />
                </label>
              </div>
            </div>
          ))}

          {(scene.drones || []).map((dr) => (
            <div
              key={dr.id}
              className="flex items-center justify-between rounded-lg border border-emerald-800/60 bg-emerald-950/30 p-2"
            >
              <span className="flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                <Radio className="h-3.5 w-3.5" /> Drone quét nhiệt
              </span>
              <div className="flex items-center gap-2">
                <label className="flex items-center gap-1 text-[11px] text-slate-300">
                  <input
                    type="checkbox"
                    checked={Boolean(dr.scanTargetFound)}
                    onChange={(e) => updateDrone(dr.id, { scanTargetFound: e.target.checked })}
                    className="accent-red-500"
                  />
                  Khóa mục tiêu đỏ
                </label>
                <button
                  onClick={() => deleteDrone(dr.id)}
                  className="text-slate-500 hover:text-red-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </section>

        {/* Actors in Scene */}
        <section className="space-y-2.5 rounded-xl border border-slate-800 bg-slate-900/50 p-3">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              <UserCheck className="h-3.5 w-3.5 text-emerald-400" /> Diễn xuất Stickman (
              {scene.actors.length})
            </span>
            <button
              onClick={addActor}
              className="flex items-center gap-1 rounded bg-emerald-600/20 px-2 py-0.5 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-600/30"
            >
              <Plus className="h-3 w-3" /> Thêm nhân vật
            </button>
          </div>

          {scene.actors.map((actor) => (
            <div
              key={actor.id}
              className="space-y-2 rounded-lg border border-slate-800 bg-slate-950/80 p-2.5"
            >
              <div className="flex items-center gap-2">
                <select
                  value={actor.characterId}
                  onChange={(e) => updateActor(actor.id, { characterId: e.target.value })}
                  className="flex-1 rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs font-semibold text-white"
                >
                  {characters.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.role})
                    </option>
                  ))}
                </select>
                <select
                  value={actor.facing}
                  onChange={(e) =>
                    updateActor(actor.id, { facing: e.target.value as 'left' | 'right' })
                  }
                  className="rounded border border-slate-700 bg-slate-900 px-1.5 py-1 text-[11px] text-slate-200"
                >
                  <option value="right">Quay phải →</option>
                  <option value="left">← Quay trái</option>
                </select>
                <button
                  onClick={() => deleteActor(actor.id)}
                  className="rounded p-1 text-slate-500 hover:text-red-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <div>
                  <label className="text-[10px] text-slate-400">Hành động đầu</label>
                  <select
                    value={actor.startPose}
                    onChange={(e) =>
                      updateActor(actor.id, { startPose: e.target.value as StickmanPose })
                    }
                    className="w-full rounded border border-slate-700 bg-slate-900 px-1.5 py-1 text-[11px] text-slate-100"
                  >
                    {POSE_OPTIONS.map((p) => (
                      <option key={p.value} value={p.value}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[10px] text-slate-400">Hành động cuối</label>
                  <select
                    value={actor.endPose}
                    onChange={(e) =>
                      updateActor(actor.id, { endPose: e.target.value as StickmanPose })
                    }
                    className="w-full rounded border border-slate-700 bg-slate-900 px-1.5 py-1 text-[11px] text-slate-100"
                  >
                    {POSE_OPTIONS.map((p) => (
                      <option key={p.value} value={p.value}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <div>
                  <label className="text-[10px] text-slate-400">Vật phẩm cầm tay</label>
                  <select
                    value={actor.prop}
                    onChange={(e) => updateActor(actor.id, { prop: e.target.value as HeldProp })}
                    className="w-full rounded border border-slate-700 bg-slate-900 px-1.5 py-1 text-[11px] text-slate-100"
                  >
                    {PROP_OPTIONS.map((p) => (
                      <option key={p.value} value={p.value}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[10px] text-slate-400">Biểu tượng trên đầu</label>
                  <select
                    value={actor.alertIcon || 'none'}
                    onChange={(e) =>
                      updateActor(actor.id, {
                        alertIcon: e.target.value as SceneActor['alertIcon'],
                      })
                    }
                    className="w-full rounded border border-slate-700 bg-slate-900 px-1.5 py-1 text-[11px] text-slate-100"
                  >
                    <option value="none">Không có</option>
                    <option value="!">Cảnh báo (!)</option>
                    <option value="?">Nghi vấn (?)</option>
                    <option value="arrest">DETAINED (Bị bắt)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-[10px] text-slate-400">
                <label>
                  X đầu: {Math.round(actor.startX * 100)}%
                  <input
                    type="range"
                    min={0.06}
                    max={0.94}
                    step={0.02}
                    value={actor.startX}
                    onChange={(e) => updateActor(actor.id, { startX: parseFloat(e.target.value) })}
                    className="w-full accent-blue-500"
                  />
                </label>
                <label>
                  X cuối: {Math.round(actor.endX * 100)}%
                  <input
                    type="range"
                    min={0.06}
                    max={0.94}
                    step={0.02}
                    value={actor.endX}
                    onChange={(e) => updateActor(actor.id, { endX: parseFloat(e.target.value) })}
                    className="w-full accent-blue-500"
                  />
                </label>
              </div>

              <div>
                <input
                  type="text"
                  value={actor.dialogue || ''}
                  onChange={(e) => updateActor(actor.id, { dialogue: e.target.value })}
                  placeholder="Lời thoại bong bóng (tùy chọn)..."
                  className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>
          ))}
        </section>
      </div>
    </aside>
  );
}
