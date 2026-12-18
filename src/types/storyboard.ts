export type CharacterRole =
  | 'police'
  | 'swat'
  | 'detective'
  | 'ranger'
  | 'rescue'
  | 'villager'
  | 'official'
  | 'reporter'
  | 'civilian'
  | 'suspect'
  | 'victim'
  | 'witness';

export type CharacterHat =
  | 'none'
  | 'police_cap'
  | 'tactical_helmet'
  | 'hardhat'
  | 'chef_hat'
  | 'doctor_headband'
  | 'fedora'
  | 'ranger_hat'
  | 'rescue_helmet'
  | 'cap'
  | 'beanie'
  | 'mask'
  | 'hair_long'
  | 'hair_short'
  | 'hijab'
  | 'crown';

export type CharacterOutfit =
  | 'casual'
  | 'suit'
  | 'police_uniform'
  | 'swat_armor'
  | 'lab_coat'
  | 'apron'
  | 'vest'
  | 'hoodie'
  | 'robe'
  | 'trench_coat'
  | 'firefighter';

export interface CharacterAppearance {
  hat?: CharacterHat;
  outfit?: CharacterOutfit;
  outfitColor?: string;
  scale?: number; // 0.72 child to 1.15 tall
  badgeText?: string;
}

export type StickmanPose =
  | 'idle'
  | 'walk'
  | 'run'
  | 'flee'
  | 'argue'
  | 'fight'
  | 'throw_item'
  | 'film_phone'
  | 'podium_speak'
  | 'sit_desk'
  | 'type_computer'
  | 'treat_patient'
  | 'wave'
  | 'hands_up'
  | 'aim_gun'
  | 'aim_flashlight'
  | 'cuffed'
  | 'kneel'
  | 'fallen'
  | 'talk'
  | 'radio'
  | 'phone'
  | 'point'
  | 'crouch'
  | 'steal'
  | 'inspect'
  | 'shoot'
  | 'taser';

export type HeldProp =
  | 'none'
  | 'pistol'
  | 'rifle'
  | 'taser'
  | 'flashlight'
  | 'baton'
  | 'handcuffs'
  | 'knife'
  | 'crowbar'
  | 'loot_bag'
  | 'clipboard'
  | 'megaphone'
  | 'phone'
  | 'microphone'
  | 'briefcase'
  | 'medical_kit'
  | 'gavel'
  | 'fire_hose'
  | 'laptop'
  | 'package_box';

export type SceneSetting =
  | 'street_night'
  | 'convenience_store'
  | 'alleyway'
  | 'house_interior'
  | 'highway_chase'
  | 'interrogation_room'
  | 'bank_lobby'
  | 'parking_lot'
  | 'village'
  | 'forest_road'
  | 'dense_forest'
  | 'warehouse'
  | 'suburb_neighborhood'
  | 'office'
  | 'press_media'
  | 'police_station'
  | 'news_studio'
  | 'courtroom'
  | 'hospital'
  | 'prison'
  | 'school'
  | 'restaurant_bar'
  | 'airport_station'
  | 'gas_station'
  | 'river_bridge'
  | 'park_plaza'
  | 'construction_factory'
  | 'rooftop';

export type SceneOverlayProp =
  | 'for_sale_sign'
  | 'viral_social'
  | 'email_alerts'
  | 'press_flashes'
  | 'hospital_bed'
  | 'judge_bench'
  | 'school_board'
  | 'jail_bars'
  | 'cafe_table'
  | 'hacker_desk'
  | 'fire_flames'
  | 'water_bridge'
  | 'airplane_cabin'
  | 'gas_pump'
  | 'chalk_outline';

export type VisualRenderMode = 'stickman_2d' | 'ai_backdrop_hybrid' | 'ai_stickman_art';

export type TimeOfDay = 'night' | 'dusk' | 'day' | 'interior';
export type WeatherType = 'clear' | 'rain' | 'fog';

export type CameraMode =
  | 'wide'
  | 'medium'
  | 'closeup'
  | 'pan_right'
  | 'pan_left'
  | 'zoom_in'
  | 'shake';

export type SfxType =
  | 'siren'
  | 'radio'
  | 'footsteps_walk'
  | 'footsteps_run'
  | 'gunshot'
  | 'taser'
  | 'handcuffs'
  | 'car_screech'
  | 'alarm'
  | 'suspense_hit'
  | 'door_slam'
  | 'roar'
  | 'dog_bark'
  | 'drone_hum';

export type VehicleType =
  | 'police_car'
  | 'suspect_car'
  | 'swat_van'
  | 'motorcycle'
  | 'rescue_truck'
  | 'ambulance'
  | 'fire_truck'
  | 'helicopter'
  | 'taxi'
  | 'boat'
  | 'delivery_van';

export type CreatureType = 'leopard' | 'k9_dog' | 'dog' | 'wolf' | 'bear';
export type CreatureBehavior = 'prowl' | 'leap' | 'hide' | 'run' | 'sniff' | 'bark';

export interface CharacterProfile {
  id: string;
  name: string;
  role: CharacterRole;
  accentColor: string;
  hasMask?: boolean;
  appearance?: CharacterAppearance;
}

export interface SceneActor {
  id: string;
  characterId: string;
  startX: number; // 0.05 to 0.95 normalized horizontal position
  endX: number;
  facing: 'left' | 'right';
  startPose: StickmanPose;
  endPose: StickmanPose;
  prop: HeldProp;
  dialogue?: string;
  dialogueStart?: number; // seconds from scene start
  dialogueDuration?: number;
  alertIcon?: '!' | '?' | 'arrest' | 'none';
}

export interface SceneVehicle {
  id: string;
  type: VehicleType;
  startX: number; // can be -0.25 to 1.25 to drive in/out
  endX: number;
  facing: 'left' | 'right';
  sirenOn: boolean;
  headlightsOn: boolean;
  abandoned?: boolean; // e.g., fallen/parked motorcycle on roadside
}

export interface SceneCreature {
  id: string;
  type: CreatureType;
  label?: string;
  startX: number;
  endX: number;
  facing: 'left' | 'right';
  behavior: CreatureBehavior;
  scale?: number;
}

export interface SceneDrone {
  id: string;
  startX: number;
  endX: number;
  altitudeY: number; // 0.14 to 0.4 normalized vertical height
  scanTargetFound?: boolean;
}

export interface SceneSfxCue {
  type: SfxType;
  time: number; // seconds from scene start
  duration?: number;
}

export interface StoryScene {
  id: string;
  title: string;
  timestamp: string; // e.g. "23:14:08"
  locationLabel: string;
  setting: SceneSetting;
  timeOfDay: TimeOfDay;
  weather: WeatherType;
  duration: number; // seconds (3 to 15)
  camera: CameraMode;
  cctvMode: boolean;
  showEvidenceMarkers: boolean;
  showPoliceTape: boolean;
  showFootprints?: boolean;
  overlayProps?: SceneOverlayProp[];
  signText?: string;
  customBgDataUrl?: string;
  aiVisualMode?: VisualRenderMode;
  aiImagePrompt?: string;
  visualVariant?: number; // 0..5 unique framing/lighting variation so no two scenes look identical
  lightingTint?: string; // subtle per-scene atmospheric color grade
  narration: string;
  voiceAudioUrl?: string;
  voiceTextKey?: string;
  voiceDuration?: number;
  actors: SceneActor[];
  vehicles: SceneVehicle[];
  creatures?: SceneCreature[];
  drones?: SceneDrone[];
  sfx: SceneSfxCue[];
}

export type SupportedLanguage = 'vi' | 'en' | 'ja' | 'ko' | 'de';
export type AspectRatio = '16:9' | '9:16';

export interface CrimeCaseProject {
  id: string;
  caseNumber: string;
  caseTitle: string;
  summary: string;
  language: SupportedLanguage;
  rawScript: string;
  characters: CharacterProfile[];
  scenes: StoryScene[];
}

export type AIProvider = 'local' | 'gemini' | 'openai';
export type ImageProvider = 'gemini' | 'muse' | 'ai33';
export type MuseAuthMode = 'browser_session' | 'api_key';

export interface MuseAccount {
  id: string;
  label: string;
  enabled: boolean;
  authMode: MuseAuthMode;
  loginUrl: string;
  sessionLoggedIn?: boolean;
  cookieCount?: number;
  apiKey?: string;
  baseUrl?: string;
  model?: string;
}

export interface AISettings {
  provider: AIProvider;
  geminiApiKey: string;
  geminiModel: string;
  imageProvider: ImageProvider;
  geminiImageModel: string;
  museAccounts: MuseAccount[];
  museConcurrency: number;
  museShowWorkerWindows: boolean;
  // Legacy single-account fields kept for backward compatibility
  museAccountEmail: string;
  museApiKey: string;
  museBaseUrl: string;
  museModel: string;
  openaiApiKey: string;
  openaiBaseUrl: string;
  openaiModel: string;
}

export type VoiceEngineMode = 'ai33' | 'browser';
export type Ai33Provider = 'vbee' | 'elevenlabs' | 'minimax' | 'edge';

export interface VoiceSettings {
  mode: VoiceEngineMode;
  ai33ApiKey: string;
  ai33BaseUrl?: string;
  ai33Provider: Ai33Provider;
  ai33VoiceId: string;
  ai33VoiceName: string;
  ai33ModelId: string;
  autoSwitchMultilingual: boolean;
}

export interface RenderOptions {
  aspectRatio: AspectRatio;
  showHud: boolean;
  showSubtitles: boolean;
  showNameplates: boolean;
  showSceneTitleCard: boolean;
}
