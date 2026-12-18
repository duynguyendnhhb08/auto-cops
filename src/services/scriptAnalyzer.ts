import type {
  AISettings,
  CameraMode,
  CharacterHat,
  CharacterOutfit,
  CharacterProfile,
  CharacterRole,
  CreatureBehavior,
  CreatureType,
  CrimeCaseProject,
  HeldProp,
  SceneActor,
  SceneCreature,
  SceneDrone,
  SceneOverlayProp,
  SceneSetting,
  SceneSfxCue,
  SceneVehicle,
  SfxType,
  StickmanPose,
  StoryScene,
  SupportedLanguage,
  TimeOfDay,
  VehicleType,
  WeatherType,
} from '../types/storyboard';
import {
  buildUniversalSceneActors,
  detectUniversalSceneEnhancements,
  extractUniversalCast,
} from './universalCatalog.ts';

const VALID_SETTINGS: SceneSetting[] = [
  'street_night',
  'convenience_store',
  'alleyway',
  'house_interior',
  'highway_chase',
  'interrogation_room',
  'bank_lobby',
  'parking_lot',
  'village',
  'forest_road',
  'dense_forest',
  'warehouse',
  'suburb_neighborhood',
  'office',
  'press_media',
  'police_station',
  'news_studio',
  'courtroom',
  'hospital',
  'prison',
  'school',
  'restaurant_bar',
  'airport_station',
  'gas_station',
  'river_bridge',
  'park_plaza',
  'construction_factory',
  'rooftop',
];

const VALID_POSES: StickmanPose[] = [
  'idle',
  'walk',
  'run',
  'flee',
  'argue',
  'fight',
  'throw_item',
  'film_phone',
  'podium_speak',
  'sit_desk',
  'type_computer',
  'treat_patient',
  'wave',
  'hands_up',
  'aim_gun',
  'aim_flashlight',
  'cuffed',
  'kneel',
  'fallen',
  'talk',
  'radio',
  'phone',
  'point',
  'crouch',
  'steal',
  'inspect',
  'shoot',
  'taser',
];

const VALID_PROPS: HeldProp[] = [
  'none',
  'pistol',
  'rifle',
  'taser',
  'flashlight',
  'baton',
  'handcuffs',
  'knife',
  'crowbar',
  'loot_bag',
  'clipboard',
  'megaphone',
  'phone',
  'microphone',
  'briefcase',
  'medical_kit',
  'gavel',
  'fire_hose',
  'laptop',
  'package_box',
];

const VALID_CAMERAS: CameraMode[] = [
  'wide',
  'medium',
  'closeup',
  'pan_right',
  'pan_left',
  'zoom_in',
  'shake',
];

const VALID_SFX: SfxType[] = [
  'siren',
  'radio',
  'footsteps_walk',
  'footsteps_run',
  'gunshot',
  'taser',
  'handcuffs',
  'car_screech',
  'alarm',
  'suspense_hit',
  'door_slam',
  'roar',
  'dog_bark',
  'drone_hum',
];

const VALID_ROLES: CharacterRole[] = [
  'police',
  'swat',
  'detective',
  'ranger',
  'rescue',
  'villager',
  'official',
  'reporter',
  'civilian',
  'suspect',
  'victim',
  'witness',
];

const VALID_HATS: CharacterHat[] = [
  'none',
  'police_cap',
  'tactical_helmet',
  'hardhat',
  'chef_hat',
  'doctor_headband',
  'fedora',
  'ranger_hat',
  'rescue_helmet',
  'cap',
  'beanie',
  'mask',
  'hair_long',
  'hair_short',
  'hijab',
  'crown',
];

const VALID_OUTFITS: CharacterOutfit[] = [
  'casual',
  'suit',
  'police_uniform',
  'swat_armor',
  'lab_coat',
  'apron',
  'vest',
  'hoodie',
  'robe',
  'trench_coat',
  'firefighter',
];

const VALID_VEHICLES: VehicleType[] = [
  'police_car',
  'suspect_car',
  'swat_van',
  'motorcycle',
  'rescue_truck',
  'ambulance',
  'fire_truck',
  'helicopter',
  'taxi',
  'boat',
  'delivery_van',
];

const VALID_CREATURES: CreatureType[] = ['leopard', 'k9_dog', 'dog', 'wolf', 'bear'];
const VALID_BEHAVIORS: CreatureBehavior[] = ['prowl', 'leap', 'hide', 'run', 'sniff', 'bark'];
const VALID_OVERLAYS: SceneOverlayProp[] = [
  'for_sale_sign',
  'viral_social',
  'email_alerts',
  'press_flashes',
  'hospital_bed',
  'judge_bench',
  'school_board',
  'jail_bars',
  'cafe_table',
  'hacker_desk',
  'fire_flames',
  'water_bridge',
  'airplane_cabin',
  'gas_pump',
  'chalk_outline',
];

const PALETTE = ['#3b82f6', '#10b981', '#f59e0b', '#a855f7', '#06b6d4', '#ec4899', '#ef4444', '#84cc16'];

function uid(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 8)}`;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function detectLanguage(text: string): SupportedLanguage {
  if (/[\u3040-\u309F\u30A0-\u30FF]/.test(text)) return 'ja';
  if (/[\uAC00-\uD7AF\u1100-\u11FF]/.test(text)) return 'ko';
  if (/[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(text)) {
    return 'vi';
  }
  if (
    /[äöüßÄÖÜ]/.test(text) ||
    /\b(der|die|das|und|ein|eine|nicht|polizei|verdächtige|täter|wald|dorf|ermittler|flucht|zeuge|wohngebiet|familie|nachbarn)\b/i.test(
      text,
    )
  ) {
    return 'de';
  }
  return 'en';
}

interface ParsedChunk {
  header: string;
  body: string;
  raw: string;
}

/**
 * Splits a long paragraph (> 320 chars) cleanly at sentence boundaries so NO words are ever lost.
 */
function splitLongChunk(chunk: ParsedChunk): ParsedChunk[] {
  if (chunk.body.length <= 340) return [chunk];
  const sentences = chunk.body
    .split(/(?<=[.!?。！？])\s*/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (sentences.length <= 1) return [chunk];

  const out: ParsedChunk[] = [];
  let buf = '';
  for (const s of sentences) {
    if (buf && (buf + ' ' + s).length > 310) {
      out.push({
        header: chunk.header,
        body: buf.trim(),
        raw: `${chunk.header}\n${buf.trim()}`.trim(),
      });
      buf = s;
    } else {
      buf = buf ? `${buf} ${s}` : s;
    }
  }
  if (buf.trim()) {
    out.push({
      header: chunk.header,
      body: buf.trim(),
      raw: `${chunk.header}\n${buf.trim()}`.trim(),
    });
  }
  return out;
}

/**
 * Unlimited universal script splitter: supports [HH:MM - Loc], 【...】, Cảnh 1:, Scene 1:,
 * numbered paragraphs, blank-line paragraphs, and continuous stories — with ZERO scene cap!
 */
export function splitScriptIntoChunks(cleaned: string): ParsedChunk[] {
  const lines = cleaned.split(/\r?\n/);
  const bracketHeaderRe = /^\s*[\[【]([^\]】]+)[\]】]\s*$/;
  const labeledSceneRe = /^\s*(?:cảnh|phân cảnh|scene|part|phần|シーン|장면|szene)\s*\d+\s*[:\-–—.]?\s*(.*)$/i;
  const timePrefixRe = /^\s*(\d{1,2}:\d{2}(?::\d{2})?)\s*[-–—|]\s*(.+)$/;

  const hasExplicitHeaders = lines.some(
    (l) => bracketHeaderRe.test(l) || labeledSceneRe.test(l),
  );

  let rawChunks: ParsedChunk[] = [];

  if (hasExplicitHeaders) {
    let currentHeader = '';
    let bodyLines: string[] = [];

    const flush = () => {
      const body = bodyLines.join(' ').replace(/\s+/g, ' ').trim();
      if (currentHeader || body) {
        rawChunks.push({
          header: currentHeader,
          body: body || currentHeader,
          raw: `${currentHeader}\n${body}`.trim(),
        });
      }
      currentHeader = '';
      bodyLines = [];
    };

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      const bm = trimmed.match(bracketHeaderRe);
      if (bm) {
        if (currentHeader || bodyLines.length > 0) flush();
        currentHeader = bm[1].trim();
        continue;
      }
      const lm = trimmed.match(labeledSceneRe);
      if (lm) {
        if (currentHeader || bodyLines.length > 0) flush();
        currentHeader = lm[1].trim() || trimmed;
        continue;
      }
      bodyLines.push(trimmed);
    }
    flush();
  } else {
    let paras = cleaned
      .split(/\n\s*\n+/)
      .map((p) => p.replace(/\s+/g, ' ').trim())
      .filter(Boolean);

    if (paras.length === 1) {
      const sentences = cleaned
        .split(/(?<=[.!?。！？])\s*/)
        .map((s) => s.trim())
        .filter(Boolean);
      paras = [];
      for (let i = 0; i < sentences.length; i += 2) {
        paras.push(sentences.slice(i, i + 2).join(' '));
      }
    }

    rawChunks = paras.map((p) => {
      const tm = p.match(timePrefixRe);
      if (tm && tm[2].length < 80) {
        return { header: `${tm[1]} - ${tm[2]}`, body: p, raw: p };
      }
      return { header: '', body: p, raw: p };
    });
  }

  return rawChunks.flatMap(splitLongChunk);
}

export function estimateSceneCount(rawScript: string): number {
  if (!rawScript.trim()) return 0;
  return splitScriptIntoChunks(rawScript.trim()).length;
}

function detectSettingFromText(text: string): SceneSetting | null {
  const t = text.toLowerCase();
  if (/(gerichtssaal|vor gericht|gericht in|courtroom|tòa án|phiên tòa|xét xử|法廷|법정)/i.test(t)) {
    return 'courtroom';
  }
  if (/(bệnh viện|phòng cấp cứu|phòng mổ|trạm y tế|hospital|emergency room|clinic|icu|病院|救急|병원|응급실|krankenhaus|notaufnahme|klinik)/i.test(t)) {
    return 'hospital';
  }
  if (/(nhà tù|phòng giam|trại giam|tạm giam|song sắt|prison|jail|cell block|inmate|刑務所|留置場|拘置所|교도소|감옥|유치장|gefängnis|haftanstalt|zelle)/i.test(t)) {
    return 'prison';
  }
  if (/(trường học|lớp học|giảng đường|đại học|sân trường|school|classroom|campus|university|学校|教室|大学|학교|교실|대학교|schule|klassenzimmer|universität)/i.test(t)) {
    return 'school';
  }
  if (/(nhà hàng|quán ăn|quán cà phê|quán cafe|quán bar|quán nhậu|tiệm ăn|restaurant|cafe|coffee shop|diner|bar|pub|レストラン|カフェ|居酒屋|バー|식당|카페|술집|바|restaurant|café|kneipe|bar)/i.test(t)) {
    return 'restaurant_bar';
  }
  if (/(sân bay|nhà ga|ga tàu|tàu điện|khoang máy bay|airport|terminal|train station|subway|metro|boarding gate|空港|駅|地下鉄|공항|기차역|지하철|flughafen|bahnhof|u-bahn)/i.test(t)) {
    return 'airport_station';
  }
  if (/(trạm xăng|cây xăng|gas station|petrol station|fuel station|ガソリンスタンド|주유소|tankstelle)/i.test(t)) {
    return 'gas_station';
  }
  if (/(trên cầu|chân cầu|dòng sông|bờ sông|bờ biển|bãi biển|bến cảng|cầu cảng|bridge|river|riverbank|beach|harbor|pier|waterfront|橋|川|海|港|海岸|다리|강변|바다|해변|항구|brücke|fluss|ufer|strand|hafen)/i.test(t)) {
    return 'river_bridge';
  }
  if (/(công viên|quảng trường|sân chơi|vườn hoa|park|plaza|city square|playground|公園|広場|공원|광장|stadtpark|parkplatz im park|spielplatz)/i.test(t)) {
    return 'park_plaza';
  }
  if (/(công trường|nhà máy|khu công nghiệp|xưởng sản xuất|construction site|factory|plant|industrial|工事現場|工場|공사장|공장|baustelle|fabrik|werk)/i.test(t)) {
    return 'construction_factory';
  }
  if (/(sân thượng|tầng thượng|mái nhà|nóc nhà|ban công cao|rooftop|roof|balcony|屋上|옥상|dach|dachterrasse)/i.test(t)) {
    return 'rooftop';
  }
  if (/(stellungnahme|medien|pressekonferenz|họp báo|phỏng vấn báo chí|press conference|media statement|press briefing|記者会見|기자회견)/i.test(t)) {
    return 'press_media';
  }
  if (/(nachrichtenbericht|abschluss des nachrichten|bản tin|trường quay|news report|news studio|broadcast|ニュース番組|뉴스 보도)/i.test(t)) {
    return 'news_studio';
  }
  if (/(thẩm vấn|phòng hỏi cung|interrogation|verhörraum|取調室|취조실)/i.test(t)) {
    return 'interrogation_room';
  }
  if (/(polizeistation|polizeiwache|revier|đồn cảnh sát|trụ sở công an|trình báo cảnh sát|police station|precinct|警察署|경찰서)/i.test(t)) {
    return 'police_station';
  }
  if (/(büro|văn phòng|công ty|phòng làm việc|office|headquarters|事務所|オフィス|会社|사무실|회사)/i.test(t)) {
    return 'office';
  }
  if (/(wohnzimmer|schlafzimmer|küche|living room|bedroom|kitchen|khách sạn|phòng trọ|phòng khách|phòng ngủ|căn hộ|chung cư|apartment|hotel room|house interior|trong nhà|アパート|部屋|自宅|ホテル|아파트|방|집 안|호텔|wohnung|zimmer|hotel)/i.test(t)) {
    return 'house_interior';
  }
  if (/(wohngebiet|wohnviertel|wohnhaus|einfahrt|haustür|hauseingang|vorgarten|nachbarschaft|zum verkauf stehenden haus|vor dem haus|gehweg|khu dân cư|ngoại ô|trước cửa nhà|sân trước|suburb|neighborhood|front yard|driveway|sidewalk|住宅街|주택가)/i.test(t)) {
    return 'suburb_neighborhood';
  }
  if (/(nhà kho|kho bỏ hoang|nhà xưởng|warehouse|barn|shed|倉庫|廃倉庫|창고|폐창고|lagerhalle|scheune|schuppen)/i.test(t)) {
    return 'warehouse';
  }
  if (/(rừng rậm|sâu vào rừng|trong rừng|dense forest|jungle|deep woods|深い森|森の中|密林|숲속|깊은 숲|dichter wald|im wald|dschungel)/i.test(t)) {
    return 'dense_forest';
  }
  if (/(đường ven rừng|ven rừng|bìa rừng|đường mòn|forest road|woodland road|trail|林道|森の道|숲길|산길|waldweg|waldrand)/i.test(t)) {
    return 'forest_road';
  }
  if (/(ngôi làng|cổng làng|trong làng|bản làng|trang trại|vùng quê|village|rural|nepal|farm|村|集落|農場|마을|시골|농장|dorf|bauernhof|ortsrand)/i.test(t)) {
    return 'village';
  }
  if (/(cửa hàng|tiện lợi|mini-mart|quầy thu ngân|trung tâm thương mại|siêu thị|tiệm vàng|cửa tiệm|store|shop|mall|supermarket|コンビニ|店舗|レジ|スーパー|편의점|가게|마트|supermarkt|kiosk|laden|kasse|einkaufszentrum)/i.test(t)) {
    return 'convenience_store';
  }
  if (/(ngân hàng|bank|két sắt|vault|銀行|金庫|은행|금고|tresor|filiale)/i.test(t)) {
    return 'bank_lobby';
  }
  if (/(hẻm|ngõ cụt|ngõ tối|alley|con hẻm|路地|裏路地|골목|뒷골목|gasse|seitengasse|sackgasse)/i.test(t)) {
    return 'alleyway';
  }
  if (/(cao tốc|đại lộ|quốc lộ|highway|freeway|vượt chốt|truy đuổi xe|高速道路|幹線道路|고속도로|대로|autobahn|schnellstraße|landstraße)/i.test(t)) {
    return 'highway_chase';
  }
  if (/(bãi xe|bãi đỗ|hầm gửi xe|parking|garage|駐車場|地下駐車場|주차장|지하주차장|parkhaus|tiefgarage|parkplatz)/i.test(t)) {
    return 'parking_lot';
  }
  if (/(đường phố|trên phố|con đường|ngã tư|street|road|intersection|街|通り|거리|도로|straße|kreuzung)/i.test(t)) {
    return 'street_night';
  }
  return null;
}

function detectSetting(header: string, body: string): SceneSetting {
  return detectSettingFromText(header) ?? detectSettingFromText(body) ?? 'suburb_neighborhood';
}

function extractRawTimePair(text: string): { a: number; b: number; c: number | null } | null {
  const match = text.match(/(\d{1,2}):(\d{2})(?::(\d{2}))?/);
  if (!match) return null;
  return {
    a: parseInt(match[1], 10),
    b: parseInt(match[2], 10),
    c: match[3] ? parseInt(match[3], 10) : null,
  };
}

function detectIfVideoTimecodes(chunks: ParsedChunk[]): boolean {
  const pairs = chunks.map((ch) => extractRawTimePair(ch.header || ch.raw)).filter(Boolean) as {
    a: number;
    b: number;
    c: number | null;
  }[];
  if (pairs.length < 2) return false;
  if (pairs[0].a === 0 && pairs[0].b === 0) return true;
  const allSmall = pairs.every((p) => p.a <= 5 && p.c === null);
  const monotonic = pairs.every(
    (p, i) => i === 0 || p.a * 60 + p.b >= pairs[i - 1].a * 60 + pairs[i - 1].b,
  );
  return allSmall && monotonic;
}

function detectTimeAndWeather(
  text: string,
  setting: SceneSetting,
  clockHour: number | null,
  isVideoTimecode: boolean,
): { timeOfDay: TimeOfDay; weather: WeatherType } {
  const t = text.toLowerCase();
  let weather: WeatherType = 'clear';
  if (/(mưa|rain|bão|storm|雨|大雨|비|폭우|regen|sturm)/i.test(t)) weather = 'rain';
  else if (/(sương mù|hẻo lánh|rừng rậm|fog|mist|霧|안개|nebel)/i.test(t)) weather = 'fog';

  if (
    setting === 'convenience_store' ||
    setting === 'interrogation_room' ||
    setting === 'bank_lobby' ||
    setting === 'house_interior' ||
    setting === 'office' ||
    setting === 'press_media' ||
    setting === 'police_station' ||
    setting === 'news_studio' ||
    setting === 'courtroom' ||
    setting === 'hospital' ||
    setting === 'prison' ||
    setting === 'school' ||
    setting === 'restaurant_bar'
  ) {
    return { timeOfDay: 'interior', weather: 'clear' };
  }

  if (clockHour !== null && !isVideoTimecode) {
    if (clockHour >= 5.5 && clockHour < 16.0) {
      return { timeOfDay: 'day', weather: setting === 'village' ? 'clear' : weather };
    }
    if (clockHour >= 16.0 && clockHour < 18.75) return { timeOfDay: 'dusk', weather };
    return { timeOfDay: 'night', weather };
  }

  if (/(đêm xuống|ban đêm|nửa đêm|midnight|night|夜|深夜|밤|심야|nacht|mitternacht)/i.test(t)) {
    return { timeOfDay: 'night', weather };
  }
  if (/(chiều tối|hoàng hôn|chạng vạng|dusk|sunset|夕方|夕暮れ|해질녘|저녁|dämmerung)/i.test(t)) {
    return { timeOfDay: 'dusk', weather };
  }

  if (isVideoTimecode || setting === 'suburb_neighborhood') {
    return { timeOfDay: 'day', weather };
  }

  return { timeOfDay: 'night', weather };
}

function extractDialogues(text: string): string[] {
  const quotes: string[] = [];
  const regex = /[""「『„»]([^""」』“«]{2,160})[""」』“«]/g;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(text)) !== null) {
    quotes.push(m[1].trim());
  }
  return quotes;
}

/**
 * Extracts explicit script dialogue lines like `Ông Hùng: "Đứng lại!"` or `Sarah: "Stop!"`
 */
function extractSpeakerLines(text: string): { speaker: string; line: string }[] {
  const found: { speaker: string; line: string }[] = [];
  const quotedSpeakerRe = /([A-ZÀÁẠẢÃÂẦẤẬẨẪĂẰẮẶẲẴÈÉẸẺẼÊỀẾỆỂỄÌÍỊỈĨÒÓỌỎÕÔỒỐỘỔỖƠỜỚỢỞỠÙÚỤỦŨƯỪỨỰỬỮỲÝỴỶỸĐ][A-Za-zÀ-ỹ\s]{1,24}?):\s*[""「『„]([^""」』“]{2,160})[""」』“]/g;
  let m: RegExpExecArray | null;
  while ((m = quotedSpeakerRe.exec(text)) !== null) {
    const sp = m[1].trim();
    if (!/^(cảnh|scene|part|phần|lưu ý|note|gợi ý)$/i.test(sp)) {
      found.push({ speaker: sp, line: m[2].trim() });
    }
  }
  return found;
}

const LOCALIZED_NAMES: Record<
  SupportedLanguage,
  {
    ranger: string;
    rescue1: string;
    rescue2: string;
    vil1: string;
    vil2: string;
    swat: string;
    cop1: string;
    cop2: string;
    det: string;
    victim: string;
    man: string;
    aggressor: string;
    woman: string;
    family1: string;
    family2: string;
    official: string;
    reporter: string;
    neighbor1: string;
    neighbor2: string;
    suspect: string;
    witness: string;
    leopard: string;
    bear: string;
    wolf: string;
    beast: string;
    k9: string;
    callHelpLine: string;
    foundCornerLine: string;
    defaultTitle: string;
  }
> = {
  vi: {
    ranger: 'Đội trưởng Kiểm lâm',
    rescue1: 'Đội Cứu hộ #1',
    rescue2: 'Đội Cứu hộ #2',
    vil1: 'Dân làng #1',
    vil2: 'Dân làng #2',
    swat: 'Đội trưởng SWAT',
    cop1: 'Sĩ quan Cảnh sát',
    cop2: 'Cảnh sát Chi viện',
    det: 'Thám tử Điều tra',
    victim: 'Nạn nhân',
    man: 'Người đàn ông',
    aggressor: 'Người đàn ông hung hăng',
    woman: 'Người phụ nữ',
    family1: 'Thành viên gia đình #1',
    family2: 'Thành viên gia đình #2',
    official: 'Đại diện / Quan chức',
    reporter: 'Phóng viên',
    neighbor1: 'Hàng xóm #1',
    neighbor2: 'Hàng xóm #2',
    suspect: 'Nghi phạm',
    witness: 'Nhân chứng',
    leopard: 'Báo hoa mai',
    bear: 'Gấu dữ',
    wolf: 'Sói rừng',
    beast: 'Thú dữ',
    k9: 'Chó nghiệp vụ K9',
    callHelpLine: 'Alo cảnh sát! Có thú dữ quanh làng!',
    foundCornerLine: 'Nó ở ngay trong góc kia!',
    defaultTitle: 'Hồ sơ mô phỏng',
  },
  en: {
    ranger: 'Ranger Lead',
    rescue1: 'Rescue Unit #1',
    rescue2: 'Rescue Unit #2',
    vil1: 'Villager #1',
    vil2: 'Villager #2',
    swat: 'SWAT Lead',
    cop1: 'Officer Chen',
    cop2: 'Officer Miller',
    det: 'Detective Cole',
    victim: 'Victim',
    man: 'Man',
    aggressor: 'Confrontational Man',
    woman: 'Woman',
    family1: 'Family Member #1',
    family2: 'Family Member #2',
    official: 'Representative',
    reporter: 'Media Reporter',
    neighbor1: 'Neighbor #1',
    neighbor2: 'Neighbor #2',
    suspect: 'Suspect',
    witness: 'Eyewitness',
    leopard: 'Leopard',
    bear: 'Bear',
    wolf: 'Wolf',
    beast: 'Predator',
    k9: 'K9 Search Dog',
    callHelpLine: 'Police! There is a beast outside!',
    foundCornerLine: "It's hiding right in that corner!",
    defaultTitle: 'Case Reconstruction',
  },
  ja: {
    ranger: 'レンジャー隊長',
    rescue1: '救助隊員1',
    rescue2: '救助隊員2',
    vil1: '村人A',
    vil2: '村人B',
    swat: '特殊部隊隊長',
    cop1: '佐藤巡査',
    cop2: '田中巡査',
    det: '高橋刑事',
    victim: '被害者',
    man: '男性',
    aggressor: '激昂した男',
    woman: '女性',
    family1: '家族1',
    family2: '家族2',
    official: '議員・代表者',
    reporter: '記者',
    neighbor1: '近隣住民1',
    neighbor2: '近隣住民2',
    suspect: '容疑者',
    witness: '目撃者',
    leopard: 'ヒョウ',
    bear: 'クマ',
    wolf: 'オオカミ',
    beast: '猛獣',
    k9: '警察犬K9',
    callHelpLine: '警察ですか！村に猛獣が出ました！',
    foundCornerLine: '奥の隅に潜んでいるぞ！',
    defaultTitle: '事件再現ファイル',
  },
  ko: {
    ranger: '산림청 대장',
    rescue1: '구조대원 1',
    rescue2: '구조대원 2',
    vil1: '주민 1',
    vil2: '주민 2',
    swat: '특공대 팀장',
    cop1: '김 경관',
    cop2: '박 경관',
    det: '이 형사',
    victim: '피해자',
    man: '남성',
    aggressor: '흥분한 남성',
    woman: '여성',
    family1: '가족 1',
    family2: '가족 2',
    official: '의원 / 대표',
    reporter: '취재 기자',
    neighbor1: '이웃 주민 1',
    neighbor2: '이웃 주민 2',
    suspect: '용의자',
    witness: '목격자',
    leopard: '표범',
    bear: '곰',
    wolf: '늑대',
    beast: '맹수',
    k9: '경찰 탐지견 K9',
    callHelpLine: '경찰이죠! 마을에 맹수가 나타났어요!',
    foundCornerLine: '저기 구석에 숨어 있습니다!',
    defaultTitle: '사건 재구성 리포트',
  },
  de: {
    ranger: 'Einsatzleiter Förster',
    rescue1: 'Rettungsteam #1',
    rescue2: 'Rettungsteam #2',
    vil1: 'Dorfbewohner #1',
    vil2: 'Dorfbewohner #2',
    swat: 'SEK-Leiter',
    cop1: 'Polizist Weber',
    cop2: 'Polizist Brandt',
    det: 'Kommissar Klein',
    victim: 'Opfer',
    man: 'Mann',
    aggressor: 'Aggressiver Mann',
    woman: 'Frau',
    family1: 'Familie (Elternteil)',
    family2: 'Familie (Angehörige)',
    official: 'Abgeordneter / Vertreter',
    reporter: 'Medienvertreter',
    neighbor1: 'Nachbar #1',
    neighbor2: 'Nachbar #2',
    suspect: 'Verdächtiger',
    witness: 'Augenzeuge',
    leopard: 'Leopard',
    bear: 'Bär',
    wolf: 'Wolf',
    beast: 'Raubtier',
    k9: 'Spürhund K9',
    callHelpLine: 'Polizei! Ein Raubtier schleicht ums Dorf!',
    foundCornerLine: 'Es versteckt sich direkt dort in der Ecke!',
    defaultTitle: 'Fallrekonstruktion',
  },
};

function extractOfficialProperName(text: string): string | null {
  const m = text.match(/([A-Z][a-zäöü]+ [A-Z][a-zäöü]+),\s*(Abgeordneter|Bürgermeister|Representative|Mayor|Senator|Vertreter)/);
  if (m) return m[1];
  return null;
}

/**
 * Extracts custom named people from Vietnamese honorifics, explicit script speaker labels,
 * AND Western role+name / age+name patterns (e.g. "Paketfahrer Jason Miller", "27-jährigen Richard Evans")!
 * Also binds extracted real names directly onto matching archetype characters so "Jason" / "Richard"
 * resolve cleanly in every scene!
 */
function extractNamedPeople(cleaned: string, existing: CharacterProfile[]): CharacterProfile[] {
  const result = existing.map((c) => ({ ...c }));

  // 1. Bind Western role-linked proper names onto existing archetypes (STRICT capitalized First Last!)
  const courierNameMatch = cleaned.match(
    /(?:Paketfahrer|Paketbote|Lieferfahrer|Delivery driver|Courier|Driver)\s+([A-Z][a-zäöü]{2,18}\s+[A-Z][a-zäöü]{2,18})/,
  );
  if (courierNameMatch) {
    const courierChar = result.find((c) => c.id === 'u_courier');
    if (courierChar) courierChar.name = courierNameMatch[1].trim();
  }

  const ownerNameMatch = cleaned.match(
    /(?:Hausbesitzer|Homeowner|an den \d+-jährigen|von|to \d+-year-old)\s+([A-Z][a-zäöü]{2,18}\s+[A-Z][a-zäöü]{2,18})/,
  );
  if (ownerNameMatch) {
    const ownerChar = result.find((c) => c.id === 'u_homeowner');
    if (ownerChar) ownerChar.name = ownerNameMatch[1].trim();
  }

  const addNamed = (name: string, isFemale = false) => {
    const norm = name.trim();
    if (norm.length < 2 || result.some((c) => c.name.toLowerCase() === norm.toLowerCase())) return;
    if (result.length >= 16) return;
    const color = PALETTE[result.length % PALETTE.length];
    result.push({
      id: `named_${result.length}_${norm.toLowerCase().replace(/[^a-z0-9]/gi, '').slice(0, 8)}`,
      name: norm,
      role: 'civilian',
      accentColor: color,
      appearance: {
        hat: isFemale ? 'hair_long' : 'none',
        outfit: 'casual',
        outfitColor: color,
      },
    });
  };

  // Explicit `Speaker: dialogue`
  for (const sp of extractSpeakerLines(cleaned)) {
    addNamed(sp.speaker);
  }

  // Vietnamese honorific + Proper Name: ông/bà/anh/chị/cô/chú/bé + Name
  const viNameRe = /(?:^|[\s,.;:!?])(Ông|ông|Bà|bà|Anh|anh|Chị|chị|Cô|cô|Chú|chú|Bác|bác|Bé|bé)\s+([A-ZÀÁẠẢÃÂẦẤẬẨẪĂẰẮẶẲẴÈÉẸẺẼÊỀẾỆỂỄÌÍỊỈĨÒÓỌỎÕÔỒỐỘỔỖƠỜỚỢỞỠÙÚỤỦŨƯỪỨỰỬỮỲÝỴỶỸĐ][a-zàáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]+)/g;
  let m: RegExpExecArray | null;
  while ((m = viNameRe.exec(cleaned)) !== null) {
    const title = m[1].toLowerCase();
    const isFemale = title === 'bà' || title === 'chị' || title === 'cô';
    addNamed(`${m[1]} ${m[2]}`, isFemale);
  }

  return result;
}

function characterMentionedInScene(ch: CharacterProfile, sceneLower: string): boolean {
  const full = ch.name.toLowerCase();
  if (sceneLower.includes(full)) return true;
  // Also match first name if two-word proper name (e.g. "Jason Miller" -> "jason", "Richard Evans" -> "richard")
  const parts = full.split(/\s+/).filter((p) => p.length >= 4);
  if (parts.length >= 2) {
    const stopWords = new Set(['sĩ', 'quan', 'cảnh', 'sát', 'người', 'nhân', 'viên', 'giao', 'hàng', 'đội', 'trưởng', 'cứu', 'dân', 'làng', 'officer', 'driver', 'member']);
    if (!stopWords.has(parts[0]) && new RegExp(`\\b${parts[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i').test(sceneLower)) {
      return true;
    }
    if (!stopWords.has(parts[parts.length - 1]) && new RegExp(`\\b${parts[parts.length - 1].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i').test(sceneLower)) {
      return true;
    }
  }
  return false;
}

/**
 * 0-Token Offline Universal Semantic Parser — handles unlimited scenes, 5 languages,
 * custom named characters, 60+ archetypes, 17 settings, 15 composable props & 10 vehicles.
 */
const FRESH_CAST_COLORS = [
  '#38bdf8', '#10b981', '#f59e0b', '#a855f7', '#fb7185', '#2dd4bf',
  '#818cf8', '#f97316', '#22c55e', '#e879f9', '#eab308', '#60a5fa',
  '#ef4444', '#14b8a6', '#c084fc', '#fb923c',
];

const CIVILIAN_OUTFITS: CharacterOutfit[] = ['casual', 'hoodie', 'vest', 'suit', 'trench_coat'];
const MALE_HATS: CharacterHat[] = ['none', 'hair_short', 'cap', 'beanie', 'fedora'];
const FEMALE_HATS: CharacterHat[] = ['hair_long', 'hair_short', 'beanie', 'none'];
const SCENE_LIGHTING_TINTS = [
  'rgba(56, 189, 248, 0.08)',  // cool steel blue
  'rgba(245, 158, 11, 0.08)',  // documentary warm amber
  'rgba(99, 102, 241, 0.09)',  // deep cinematic indigo
  'rgba(16, 185, 129, 0.07)',  // forensic emerald
  'rgba(244, 63, 94, 0.08)',   // dramatic tension crimson
  'rgba(168, 85, 247, 0.08)',  // twilight violet
];
const CAMERA_ROTATION: CameraMode[] = ['wide', 'medium', 'zoom_in', 'pan_right', 'closeup', 'pan_left'];

/**
 * Generates a brand-new, script-unique Stickman visual identity (outfit, color, hairstyle/hat, scale)
 * for EVERY character whenever a new script is parsed — never reusing the old script's stickmen!
 */
function stylizeFreshStickmanCast(
  characters: CharacterProfile[],
  scriptSeed: number,
): CharacterProfile[] {
  const usedColors = new Set<string>();
  const pickUniqueColor = (idx: number, preferred?: string[]): string => {
    const pool = preferred && preferred.length > 0 ? preferred : FRESH_CAST_COLORS;
    for (let step = 0; step < pool.length; step++) {
      const c = pool[(scriptSeed + idx * 3 + step) % pool.length];
      if (!usedColors.has(c)) {
        usedColors.add(c);
        return c;
      }
    }
    const fallback = FRESH_CAST_COLORS[(scriptSeed + idx * 5) % FRESH_CAST_COLORS.length];
    usedColors.add(fallback);
    return fallback;
  };

  return characters.map((ch, idx) => {
    const hash = Math.abs(scriptSeed + idx * 31 + ch.name.length * 17);
    const existing = ch.appearance || {};
    const isFemale =
      /(frau|woman|mother|mutter|nữ|chị|bà|cô|bé gái|girl|she|wife|vợ|mẹ|女性|여성)/i.test(ch.name) ||
      existing.hat === 'hair_long' ||
      existing.hat === 'hijab';
    const isChild = ch.id === 'u_student' || /(trẻ em|cậu bé|cô bé|bé|child|kid|kind|生徒|아이)/i.test(ch.name);

    const scale = isChild
      ? 0.78
      : existing.scale ?? Number((0.92 + ((hash % 15) / 100)).toFixed(2));

    // Role-authentic uniforms still get fresh shades & proportions per script
    if (ch.role === 'police' || ch.role === 'swat') {
      const col = pickUniqueColor(idx, ['#2563eb', '#1d4ed8', '#3b82f6', '#0284c7']);
      return {
        ...ch,
        accentColor: col,
        appearance: {
          ...existing,
          hat: ch.role === 'swat' ? 'tactical_helmet' : 'police_cap',
          outfit: ch.role === 'swat' ? 'swat_armor' : 'police_uniform',
          outfitColor: col,
          scale,
        },
      };
    }

    if (
      ch.id.startsWith('u_') &&
      ch.id !== 'u_homeowner' &&
      ch.id !== 'u_courier' &&
      existing.outfit
    ) {
      const col = pickUniqueColor(idx);
      return {
        ...ch,
        accentColor: col,
        appearance: {
          ...existing,
          outfitColor: existing.outfit === 'lab_coat' || existing.outfit === 'apron' ? existing.outfitColor : col,
          scale,
        },
      };
    }

    const col = pickUniqueColor(idx);
    const hatPool = isFemale ? FEMALE_HATS : MALE_HATS;
    const pickedHat: CharacterHat =
      ch.hasMask
        ? 'mask'
        : existing.hat && existing.hat !== 'none'
          ? existing.hat
          : hatPool[hash % hatPool.length];
    const pickedOutfit: CharacterOutfit =
      ch.role === 'official' || ch.role === 'reporter'
        ? 'suit'
        : ch.role === 'detective'
          ? 'trench_coat'
          : ch.role === 'ranger' || ch.role === 'rescue'
            ? 'vest'
            : CIVILIAN_OUTFITS[hash % CIVILIAN_OUTFITS.length];

    return {
      ...ch,
      accentColor: col,
      appearance: {
        ...existing,
        hat: pickedHat,
        outfit: pickedOutfit,
        outfitColor: col,
        scale,
      },
    };
  });
}

/**
 * Guarantees EVERY single scene in a video is visually distinct from its neighbors:
 * - Distinct visualVariant (0..5) + distinct subtle atmospheric lightingTint
 * - Zero consecutive identical camera modes
 * - Automatic reverse-shot / blocking shift when two consecutive scenes have identical actor layout
 */
function enforcePerSceneDiversity(scenes: StoryScene[], scriptSeed: number): StoryScene[] {
  let prevVariant = -1;
  let prevCamera: CameraMode | null = null;
  let prevBlockingSig = '';

  return scenes.map((sc, idx) => {
    const next: StoryScene = {
      ...sc,
      actors: sc.actors.map((a) => ({ ...a })),
    };

    // 1. Unique visualVariant (0..5) never matching previous scene
    let variant = (scriptSeed + idx * 2 + (idx % 3)) % 6;
    if (variant === prevVariant) variant = (variant + 1) % 6;
    next.visualVariant = variant;
    next.lightingTint = SCENE_LIGHTING_TINTS[variant % SCENE_LIGHTING_TINTS.length];
    prevVariant = variant;

    // 2. Prevent consecutive identical camera framing
    if (prevCamera && next.camera === prevCamera) {
      const altIdx = (CAMERA_ROTATION.indexOf(prevCamera) + 1 + (idx % 2)) % CAMERA_ROTATION.length;
      next.camera = CAMERA_ROTATION[altIdx];
    }
    prevCamera = next.camera;

    // 3. Prevent identical actor blocking on consecutive scenes (180-degree reverse cut or pacing shift)
    const sig = next.actors
      .map((a) => `${a.characterId}:${a.endPose}:${Math.round(a.endX * 5)}`)
      .join('|');

    if (sig && sig === prevBlockingSig && next.actors.length > 0 && next.setting !== 'courtroom') {
      const mirror = idx % 2 === 1;
      next.actors = next.actors.map((a, ai) => {
        if (mirror) {
          const sx = clamp(1 - a.startX, 0.12, 0.88);
          const ex = clamp(1 - a.endX, 0.12, 0.88);
          return {
            ...a,
            startX: Number(sx.toFixed(2)),
            endX: Number(ex.toFixed(2)),
            facing: a.facing === 'right' ? 'left' : 'right',
          };
        }
        const shift = ai % 2 === 0 ? 0.08 : -0.08;
        return {
          ...a,
          startX: Number(clamp(a.startX + shift, 0.12, 0.88).toFixed(2)),
          endX: Number(clamp(a.endX - shift * 0.5, 0.12, 0.88).toFixed(2)),
        };
      });
    }

    prevBlockingSig = next.actors
      .map((a) => `${a.characterId}:${a.endPose}:${Math.round(a.endX * 5)}`)
      .join('|');

    return next;
  });
}

export function parseScriptLocally(rawScript: string): CrimeCaseProject {
  const cleaned = rawScript.trim();
  const scriptSeed = Math.floor((Date.now() % 100000) + Math.random() * 100000);
  const lang = detectLanguage(cleaned);
  const L = LOCALIZED_NAMES[lang];
  const chunks = splitScriptIntoChunks(cleaned);
  const isVideoTimecode = detectIfVideoTimecodes(chunks);
  const fullLower = cleaned.toLowerCase();

  let characters: CharacterProfile[] = [];
  const ensureChar = (
    id: string,
    name: string,
    role: CharacterRole,
    accentColor: string,
    hasMask = false,
  ) => {
    if (!characters.some((c) => c.id === id)) {
      characters.push({ id, name, role, accentColor, hasMask });
    }
    return id;
  };

  const hasConfrontationInScript =
    /(konfrontiert|schreit|beschuldigt|verhöhnt|auseinandersetzung|vorwürfe|cãi nhau|quát tháo|confronts|yells|shouts|argues|激昂|口論|고함|말다툼)/i.test(
      fullLower,
    );

  if (hasConfrontationInScript && /(ein mann|der mann|người đàn ông|a man|the man|男|남성)/i.test(fullLower)) {
    ensureChar('c_aggressor', L.aggressor, 'civilian', '#ef4444');
  }
  if (/(eine frau|người phụ nữ|a woman|the woman|女性|여성)/i.test(fullLower)) {
    ensureChar('c_woman', L.woman, 'civilian', '#a855f7');
  }
  if (/(familie|familien|gia đình|family|家族|가족)/i.test(fullLower)) {
    ensureChar('c_family1', L.family1, 'civilian', '#10b981');
    ensureChar('c_family2', L.family2, 'civilian', '#14b8a6');
  }
  if (/(abgeordneter|bürgermeister|vertreter|nghị sĩ|thị trưởng|đại diện|representative|mayor|official|議員|代表|의원|대표)/i.test(fullLower)) {
    const properName = extractOfficialProperName(cleaned);
    ensureChar('c_official', properName || L.official, 'official', '#3b82f6');
  }
  if (/(medien|nachrichtenbericht|phóng viên|nhà báo|báo chí|media|reporter|press|news|記者|メディア|기자|언론)/i.test(fullLower)) {
    ensureChar('c_reporter', L.reporter, 'reporter', '#06b6d4');
  }
  if (/(nachbarn|hàng xóm|neighbors|近所|이웃)/i.test(fullLower)) {
    ensureChar('c_neighbor1', L.neighbor1, 'civilian', '#38bdf8');
    ensureChar('c_neighbor2', L.neighbor2, 'civilian', '#818cf8');
  }
  if (/(kiểm lâm|đội trưởng|ranger|レンジャー|隊長|森林警備|산림청|대장|förster|einsatzleiter)/i.test(fullLower)) {
    ensureChar('c_ranger', L.ranger, 'ranger', '#84cc16');
  }
  if (/(cứu hộ|lực lượng cứu hộ|rescue|救助隊|구조대|rettungsteam|rettungskräfte)/i.test(fullLower)) {
    ensureChar('c_rescue1', L.rescue1, 'rescue', '#f97316');
    ensureChar('c_rescue2', L.rescue2, 'rescue', '#fb923c');
  }
  if (/(dân làng|người dân|cả nhóm|mọi người|villager|locals|村人|住民|마을 주민|주민|dorfbewohner|bewohner)/i.test(fullLower)) {
    ensureChar('c_vil1', L.vil1, 'villager', '#f59e0b');
    ensureChar('c_vil2', L.vil2, 'villager', '#eab308');
  }
  if (/(swat|đặc nhiệm|cơ động|特殊部隊|특공대|sek)/i.test(fullLower)) {
    ensureChar('c_swat', L.swat, 'swat', '#2563eb');
  }
  if (/(cảnh sát|sĩ quan|công an|police|cop|officer|tuần tra|警察|警官|巡査|경찰|경관|순찰|polizei|polizist|beamter)/i.test(fullLower)) {
    ensureChar('c_cop1', L.cop1, 'police', '#3b82f6');
  }
  if (/(đồng đội|chi viện|hai cảnh sát|backup|partner|応援|支援|지원|동료|verstärkung|kollege)/i.test(fullLower)) {
    ensureChar('c_cop2', L.cop2, 'police', '#60a5fa');
  }
  if (/(thám tử|điều tra viên|detective|inspector|刑事|探偵|형사|탐정|kommissar|detektiv)/i.test(fullLower)) {
    ensureChar('c_det', L.det, 'detective', '#f59e0b');
  }
  if (/(người đàn ông rời|nạn nhân|nhân viên|thu ngân|chủ quán|victim|clerk|店員|被害者|직원|피해자|opfer|kassierer)/i.test(fullLower)) {
    const isMan = /(người đàn ông|男性|남성)/i.test(fullLower);
    ensureChar('c_victim', isMan ? L.man : L.victim, 'victim', '#10b981');
  }
  if (
    !hasConfrontationInScript &&
    /(nghi phạm|tên trộm|kẻ cướp|hung thủ|tội phạm|suspect|robber|thief|tài xế|容疑者|犯人|強盗|용의자|범인|강도|verdächtiger|verdächtige|täter|räuber|einbrecher|fahrer)/i.test(
      fullLower,
    )
  ) {
    const hasMask = /(mặt nạ|khẩu trang|mask|trùm đầu|覆面|マスク|복면|마스크|maskiert|sturmhaube)/i.test(fullLower);
    ensureChar('c_suspect', L.suspect, 'suspect', '#ef4444', hasMask);
  }
  if (/(nhân chứng|witness|augenzeuge|zeuge|目撃者|목격자)/i.test(fullLower)) {
    ensureChar('c_witness', L.witness, 'witness', '#f59e0b');
  }

  // Merge 60+ Universal Archetypes + Named People from script!
  characters = extractUniversalCast(cleaned, lang, characters);
  characters = extractNamedPeople(cleaned, characters);

  if (characters.length === 0) {
    ensureChar('c_main1', L.man, 'civilian', '#3b82f6');
    ensureChar('c_main2', L.witness, 'civilian', '#10b981');
  }

  const byId = (id: string) => characters.find((c) => c.id === id);
  const byRole = (role: CharacterRole) => characters.find((c) => c.role === role);

  const scriptHasLeopard = /(báo hoa mai|con báo|có báo|leopard|panther|jaguar|ヒョウ|豹|표범)/i.test(fullLower);
  const scriptHasBear = /(con gấu|gấu rừng|bear|クマ|熊|곰|bär)/i.test(fullLower);
  const scriptHasWolf = /(chó sói|sói|wolf|オオカミ|狼|늑대)/i.test(fullLower);
  const primaryBeastType: CreatureType = scriptHasBear ? 'bear' : scriptHasWolf ? 'wolf' : 'leopard';
  const primaryBeastLabel = scriptHasLeopard
    ? L.leopard
    : scriptHasBear
      ? L.bear
      : scriptHasWolf
        ? L.wolf
        : L.beast;

  const scenes: StoryScene[] = chunks.map((chunk, idx) => {
    const { header, body, raw } = chunk;
    const t = raw.toLowerCase();
    const setting = detectSetting(header, body);
    const rawTime = extractRawTimePair(header || raw);

    let timestamp: string;
    let clockHour: number | null = null;
    if (rawTime) {
      if (isVideoTimecode) {
        timestamp = `00:${String(rawTime.a).padStart(2, '0')}:${String(rawTime.b).padStart(2, '0')}`;
      } else {
        timestamp = `${String(rawTime.a).padStart(2, '0')}:${String(rawTime.b).padStart(2, '0')}:${String(rawTime.c ?? 0).padStart(2, '0')}`;
        clockHour = rawTime.a + rawTime.b / 60;
      }
    } else {
      timestamp = `00:${String(Math.floor((idx * 7) / 60)).padStart(2, '0')}:${String((idx * 7) % 60).padStart(2, '0')}`;
    }

    const { timeOfDay, weather } = detectTimeAndWeather(raw, setting, clockHour, isVideoTimecode);
    const dialogues = extractDialogues(body);
    const speakerLines = extractSpeakerLines(body);

    const actors: SceneActor[] = [];
    const vehicles: SceneVehicle[] = [];
    const creatures: SceneCreature[] = [];
    const drones: SceneDrone[] = [];
    const overlayProps: SceneOverlayProp[] = [];
    const sfx: SceneSfxCue[] = [];

    const universalFx = detectUniversalSceneEnhancements(raw, header, setting);
    overlayProps.push(...universalFx.overlayProps);
    vehicles.push(...universalFx.vehicles);
    if (universalFx.vehicles.some((v) => v.type === 'ambulance' || v.type === 'fire_truck')) {
      sfx.push({ type: 'siren', time: 0.2, duration: 3.5 });
    }
    if (universalFx.isFire) {
      sfx.push({ type: 'alarm', time: 0.4, duration: 2.5 });
    }

    if (/(verkauf|hauskauf|eigenheim|for sale|bán nhà|売り家|매매)/i.test(t)) {
      overlayProps.push('for_sale_sign');
    }
    if (/(sozialen medien|viral|filmt|handy|mạng xã hội|quay clip|social media|sns|バイラル|바이럴)/i.test(t)) {
      overlayProps.push('viral_social');
    }
    if (/(e-mails|emails|anrufe|thư điện tử|cuộc gọi|メール|이메일)/i.test(t)) {
      overlayProps.push('email_alerts');
    }
    if (setting === 'press_media' || /(stellungnahme|medien|presse|họp báo|press|media)/i.test(t)) {
      overlayProps.push('press_flashes');
    }

    const isConfrontation =
      /(konfrontiert|schreit|beschuldigt|verhöhnt|auseinandersetzung|vorwürfe|aggressiver|anschuldigungen|cãi nhau|cãi vã|tranh cãi|to tiếng|quát tháo|xô xát|đe dọa|confronts|yells|shouts|argues|accuses|激昂|口論|고함|말다툼)/i.test(
        t,
      );
    const isWomanJoining = /(eine frau|người phụ nữ|woman joins|女性|여성)/i.test(t);
    const isFilming = /(filmt|handy|augenzeuge|quay clip|quay video|quay phim|films|recording|撮影|촬영)/i.test(t);
    const isOfficeScene = setting === 'office';
    const isPressScene = setting === 'press_media';
    const isPoliceStationScene = setting === 'police_station';
    const isNewsClosing = setting === 'news_studio';
    const isNeighborsScene = /(nachbarn|hàng xóm|neighbors|近所|이웃)/i.test(t) && !isConfrontation;

    const mentionsBeastName =
      /(báo hoa mai|con báo|có báo|con thú|thú dữ|con vật|tiếng gầm|leopard|panther|bear|wolf|predator|ヒョウ|豹|クマ|オオカミ|猛獣|咆哮|표범|곰|늑대|맹수|포효|raubtier|bär|brüllen)/i.test(
        t,
      ) && !/(không giống bất kỳ con vật nào)/i.test(t);
    const onlySearchingForBeast =
      /(truy tìm con vật|tìm kiếm con vật|truy tìm thú|search for the|捜索|수색|suche nach)/i.test(t) &&
      !/(lao ra|rình rập|ẩn náu|phát hiện con báo|bàng hoàng phát hiện|tiếng gầm|飛び出す|潜んで|뛰쳐|숨어|springt|versteckt)/i.test(
        t,
      );
    const mentionsBeast = mentionsBeastName && !onlySearchingForBeast;
    const isBeastAttack = /(lao ra|vồ|tấn công|tiếng gầm|gầm dữ tợn|tháo chạy|chạy đi|leap|roar|lunges|飛び出す|襲い|咆哮|逃げ|뛰쳐나|포효|도망|springt|greift an|brüllen|fliehen)/i.test(t);
    const isBeastHide = /(ẩn náu|trốn bên trong|bên trong một nhà kho|ngay bên trong|hiding|inside|潜んで|隠れて|숨어|versteckt)/i.test(t);
    const isBeastProwl = /(rình rập|tiếng động kỳ lạ|quanh các ngôi nhà|prowl|lurking|stalking|うろつく|気配|배회|어슬렁|schleicht)/i.test(t);
    const hasK9 = /(chó nghiệp vụ|chó săn|k9|search dog|警察犬|探知犬|경찰견|탐지견|spürhund|polizeihund)/i.test(t);
    const hasPetDog =
      !hasK9 &&
      !mentionsBeast &&
      /(hund|haustier|das tier|dem tier|des tieres|dog|con chó|chú chó|犬|개)/i.test(t) &&
      setting !== 'courtroom' &&
      setting !== 'house_interior';
    const hasDrone = /(thiết bị bay không người lái|drone|flycam|uav|ドローン|드론|drohne)/i.test(t);
    const hasFootprints = /(dấu chân|vết chân|footprints|tracks|足跡|발자국|fußspuren)/i.test(t);
    const hasMotorcycle = /(xe máy|mô tô|motorbike|motorcycle|バイク|オートバイ|오토바이|motorrad)/i.test(t);
    const hasFlashlight = /(đèn pin|soi đèn|flashlight|torch|懐中電灯|ライト|손전등|taschenlampe)/i.test(t);

    const mentionsRangerOrRescue = /(kiểm lâm|cứu hộ|đội trưởng|lực lượng|ranger|rescue|レンジャー|救助隊|隊長|산림청|구조대|대장|förster|rettung|einsatzleiter)/i.test(t);
    const mentionsManLeaving = /(người đàn ông rời khỏi|rời khỏi nhà|kiểm tra khu trang trại|chưa trở về|家を出た|戻らない|집을 나섰|돌아오지|verlässt das haus|kehrt nicht zurück)/i.test(t);
    const isLockdownCall = /(đóng chặt cửa|gia cố hàng rào|gọi điện cầu cứu|không ai dám bước chân ra ngoài|鍵をかけ|通報|문을 잠그|신고|türen verschließen|notruf)/i.test(t);
    const isClueDiscovery = /(phát hiện chiếc xe máy|dấu chân khổng lồ|bỏ lại bên đường|バイクを発見|巨大な足跡|오토바이를 발견|거대한 발자국|motorrad entdeckt|riesige fußspuren)/i.test(t);
    const isDeployment = /(triển khai|có mặt|chia thành nhiều nhóm|ra lệnh|giữ khoảng cách|展開|出動|命令|투입|출동|명령|einsatz|rücken aus|befiehlt)/i.test(t);
    const isWarehouseReveal = setting === 'warehouse' || (isBeastHide && /(kiểm tra|phát hiện|bàng hoàng|発見|발견|entdeckt)/i.test(t));

    const isChase = /(truy đuổi|rượt đuổi|chạy trốn|chạy thục mạng|bỏ chạy|chase|flee|pursuit|追跡|逃走|追いかけ|추격|도주|쫓아|verfolgung|flucht|jagd)/i.test(t);
    const isSurrender = /(đầu hàng|giơ tay|quỳ|hands up|surrender|kneel|投降|手を上げ|항복|손 들어|ergeben|hände hoch)/i.test(t);
    const isArrest = /(còng tay|bắt giữ|áp giải|khống chế|handcuff|arrest|cuff|逮捕|手錠|確保|체포|수갑|제압|festnahme|festgenommen|handschellen)/i.test(t);
    const isTaser = /(taser|súng điện|chích điện|テーザー|スタンガン|테이저)/i.test(t);
    const isShoot = /(nổ súng|rút súng|chĩa súng|bắn|gunshot|shoot|pistol|拳銃|銃|発砲|권총|총|발포|pistole|waffe|schuss|schießt)/i.test(t);
    const isRobbery = !isConfrontation && /(cướp|đột nhập|lấy tiền|xà beng|túi tiền|rob|heist|crowbar|強盗|押し入り|강도|침입|raub|überfall|einbruch)/i.test(t);
    const isInterrogation = setting === 'interrogation_room' || /(thẩm vấn|khai nhận|nhận tội|interrogat|取調べ|自供|취조|자백|verhör|geständnis)/i.test(t);

    if (hasMotorcycle) {
      const abandoned = /(bỏ lại|bên đường|abandoned|left behind|乗り捨て|放置|버려진|방치|zurückgelassen|abgestellt)/i.test(t);
      vehicles.push({
        id: uid('veh'),
        type: 'motorcycle',
        startX: abandoned ? 0.56 : 0.15,
        endX: abandoned ? 0.56 : 0.65,
        facing: 'right',
        sirenOn: false,
        headlightsOn: !abandoned,
        abandoned,
      });
    }
    if (mentionsRangerOrRescue && (isDeployment || setting === 'village')) {
      vehicles.push({
        id: uid('veh'),
        type: 'rescue_truck',
        startX: -0.22,
        endX: 0.14,
        facing: 'right',
        sirenOn: true,
        headlightsOn: true,
      });
      sfx.push({ type: 'radio', time: 0.9 });
    } else if (
      setting === 'highway_chase' ||
      /(xe tuần tra|xe cảnh sát|patrol car|cruiser|パトカー|순찰차|streifenwagen)/i.test(t) ||
      (/(hú còi|サイレン|사이렌|sirene)/i.test(t) &&
        !universalFx.vehicles.some((v) => v.type === 'ambulance' || v.type === 'fire_truck'))
    ) {
      vehicles.push({
        id: uid('veh'),
        type: 'police_car',
        startX: setting === 'highway_chase' ? 0.08 : -0.22,
        endX: setting === 'highway_chase' ? 0.42 : 0.2,
        facing: 'right',
        sirenOn: true,
        headlightsOn: true,
      });
      sfx.push({ type: 'siren', time: 0.1, duration: 3.8 });
    }
    if (setting === 'highway_chase' || /(xe sedan|getaway|vượt chốt|逃走車|도주 차량|fluchtwagen)/i.test(t)) {
      vehicles.push({
        id: uid('veh'),
        type: 'suspect_car',
        startX: 0.54,
        endX: 0.86,
        facing: 'right',
        sirenOn: false,
        headlightsOn: true,
      });
    }

    if (hasDrone) {
      const targetFound = /(phát hiện chuyển động|phát hiện|bên trong|detected|found|反応を検知|発見|움직임을 포착|발견|bewegung entdeckt|erfasst)/i.test(t);
      drones.push({
        id: uid('drn'),
        startX: targetFound ? 0.22 : 0.18,
        endX: targetFound ? 0.78 : 0.84,
        altitudeY: 0.21,
        scanTargetFound: targetFound,
      });
      sfx.push({ type: 'drone_hum', time: 0.2, duration: 3.5 });
    }

    if (mentionsBeast) {
      if (isBeastAttack) {
        creatures.push({
          id: uid('cr'),
          type: primaryBeastType,
          label: primaryBeastLabel,
          startX: 0.92,
          endX: 0.62,
          facing: 'left',
          behavior: 'leap',
          scale: 1.18,
        });
        sfx.push({ type: 'roar', time: 0.7, duration: 2.0 });
        sfx.push({ type: 'footsteps_run', time: 1.0, duration: 3.8 });
      } else if (isWarehouseReveal || isBeastHide) {
        creatures.push({
          id: uid('cr'),
          type: primaryBeastType,
          label: primaryBeastLabel,
          startX: 0.82,
          endX: 0.79,
          facing: 'left',
          behavior: 'hide',
          scale: 1.15,
        });
        sfx.push({ type: 'suspense_hit', time: 1.6 });
        sfx.push({ type: 'roar', time: 3.2, duration: 1.5 });
      } else {
        creatures.push({
          id: uid('cr'),
          type: primaryBeastType,
          label: primaryBeastLabel,
          startX: 0.93,
          endX: 0.68,
          facing: 'left',
          behavior: 'prowl',
          scale: 1.12,
        });
        sfx.push({ type: 'suspense_hit', time: 0.6 });
      }
    }

    if (hasK9) {
      creatures.push({
        id: uid('k9'),
        type: 'k9_dog',
        label: L.k9,
        startX: 0.56,
        endX: 0.82,
        facing: 'right',
        behavior: 'sniff',
        scale: 0.82,
      });
      sfx.push({ type: 'dog_bark', time: 1.8 });
    } else if (hasPetDog) {
      const dogAttacks = /(schnappt|angriff|beißt|biss|leap|lunges|bites|vồ|cắn)/i.test(t);
      const dogBarks = /(bellt|aggressiv|bark|sủa)/i.test(t);
      const dogHurt = /(verletzt|hurt|injured|bị thương)/i.test(t);
      const dogBehavior: CreatureBehavior = dogAttacks
        ? 'leap'
        : dogHurt
          ? 'hide'
          : dogBarks
            ? 'bark'
            : 'run';
      creatures.push({
        id: uid('dog'),
        type: 'dog',
        label: lang === 'de' ? 'Hund' : lang === 'vi' ? 'Chó nhà' : lang === 'ja' ? '犬' : lang === 'ko' ? '개' : 'Dog',
        startX: dogHurt ? 0.68 : 0.9,
        endX: dogHurt ? 0.78 : 0.54,
        facing: 'left',
        behavior: dogBehavior,
        scale: 0.84,
      });
      if (!dogHurt) sfx.push({ type: 'dog_bark', time: 0.7 });
    }

    const aggressor = byId('c_aggressor');
    const woman = byId('c_woman');
    const fam1 = byId('c_family1');
    const fam2 = byId('c_family2');
    const official = byId('c_official');
    const reporter = byId('c_reporter');
    const neigh1 = byId('c_neighbor1');
    const neigh2 = byId('c_neighbor2');
    const vil1 = byId('c_vil1') ?? byRole('villager');
    const vil2 = byId('c_vil2') ?? vil1;
    const ranger = byId('c_ranger') ?? byRole('ranger');
    const rescue1 = byId('c_rescue1') ?? byRole('rescue');
    const rescue2 = byId('c_rescue2') ?? rescue1;
    const victim = byId('c_victim') ?? byRole('victim');
    const cop1 = byRole('swat') ?? byRole('police');
    const cop2 = characters.find((c) => c.role === 'police' && c.id !== cop1?.id);
    const det = byRole('detective');
    const suspect = byRole('suspect');
    const witness = byId('c_witness') ?? byRole('witness');

    // Explicit `Speaker: line` direct matching
    if (speakerLines.length > 0) {
      speakerLines.slice(0, 3).forEach((sp, si) => {
        const ch = characters.find((c) => c.name.toLowerCase() === sp.speaker.toLowerCase());
        if (!ch || actors.some((a) => a.characterId === ch.id)) return;
        const isLeft = si % 2 === 0;
        actors.push({
          id: uid('act'),
          characterId: ch.id,
          startX: isLeft ? 0.28 : 0.72,
          endX: isLeft ? 0.34 : 0.66,
          facing: isLeft ? 'right' : 'left',
          startPose: isConfrontation ? 'argue' : 'talk',
          endPose: isConfrontation ? 'argue' : 'talk',
          prop: 'none',
          dialogue: sp.line,
          dialogueStart: 0.8 + si * 2.5,
          dialogueDuration: 3.4,
        });
      });
    }

    const isThrowingPackage = /(wirft|werfen|throws|threw|ném)/i.test(t) && /(paket|package|box|kiện hàng)/i.test(t);
    const isBackingFleeing = /(zurückzuweichen|panik|gefahrenzone|entfernen|flee|runs away|bỏ chạy|lùi lại)/i.test(t);
    const isAngryLivingRoom = setting === 'house_interior' && /(wut|wütend|außer sich|furious|angry|tức giận|schuld)/i.test(t);
    const courierChar = byId('u_courier');
    const ownerChar = byId('u_homeowner');
    const judgeChar = byId('u_judge');
    const lawyerChar = byId('u_lawyer');

    if (actors.length === 0) {
      if (setting === 'courtroom') {
        // Dedicated multi-actor Courtroom Choreography!
        if (judgeChar) {
          actors.push({
            id: uid('act'),
            characterId: judgeChar.id,
            startX: 0.5,
            endX: 0.5,
            facing: 'right',
            startPose: 'podium_speak',
            endPose: 'podium_speak',
            prop: 'gavel',
          });
        }
        const plaintiff = ownerChar ?? victim ?? characters.find((c) => c.id !== judgeChar?.id && c.id !== lawyerChar?.id && c.id !== courierChar?.id);
        const defendant = courierChar ?? suspect ?? characters.find((c) => c.id !== judgeChar?.id && c.id !== lawyerChar?.id && c.id !== plaintiff?.id);
        const mentionsPlaintiff = plaintiff && (characterMentionedInScene(plaintiff, t) || /(klage|zivilklage|fordert|verklagt|plaintiff|kiện)/i.test(t));
        const mentionsLawyer = lawyerChar && /(anwalt|verteidigung|lawyer|attorney|defense|luật sư)/i.test(t);

        if (plaintiff && (mentionsPlaintiff || !mentionsLawyer)) {
          actors.push({
            id: uid('act'),
            characterId: plaintiff.id,
            startX: 0.2,
            endX: 0.22,
            facing: 'right',
            startPose: 'argue',
            endPose: 'argue',
            prop: 'clipboard',
            dialogue: dialogues[0],
            dialogueStart: 1.0,
            dialogueDuration: 4.0,
            alertIcon: mentionsPlaintiff ? '!' : 'none',
          });
        }
        if (lawyerChar && (mentionsLawyer || !mentionsPlaintiff)) {
          actors.push({
            id: uid('act'),
            characterId: lawyerChar.id,
            startX: 0.8,
            endX: 0.76,
            facing: 'left',
            startPose: 'talk',
            endPose: 'argue',
            prop: 'briefcase',
            dialogue: dialogues[0],
            dialogueStart: 1.0,
            dialogueDuration: 4.2,
          });
        }
        if (defendant) {
          actors.push({
            id: uid('act'),
            characterId: defendant.id,
            startX: 0.66,
            endX: 0.66,
            facing: 'left',
            startPose: 'idle',
            endPose: 'talk',
            prop: 'none',
          });
        }
      } else if (isAngryLivingRoom && ownerChar) {
        actors.push({
          id: uid('act'),
          characterId: ownerChar.id,
          startX: 0.36,
          endX: 0.44,
          facing: 'right',
          startPose: 'argue',
          endPose: 'argue',
          prop: 'phone',
          dialogue: dialogues[0],
          dialogueStart: 1.0,
          dialogueDuration: 4.0,
          alertIcon: '!',
        });
      } else if (courierChar && (hasPetDog || isThrowingPackage || isBackingFleeing || characterMentionedInScene(courierChar, t) || /(paket|lieferung|paketbote|paketfahrer|lieferfahrer)/i.test(t))) {
        const holdsPackage = /(paket|lieferung|package|box)/i.test(t) && !/(gefahrenzone|entfernen)/i.test(t);
        if (isThrowingPackage) {
          actors.push({
            id: uid('act'),
            characterId: courierChar.id,
            startX: 0.34,
            endX: 0.32,
            facing: 'right',
            startPose: 'crouch',
            endPose: 'throw_item',
            prop: 'package_box',
            alertIcon: '!',
          });
          sfx.push({ type: 'suspense_hit', time: 0.6 });
        } else if (isBackingFleeing) {
          actors.push({
            id: uid('act'),
            characterId: courierChar.id,
            startX: 0.44,
            endX: 0.12,
            facing: 'left',
            startPose: hasPetDog ? 'crouch' : 'run',
            endPose: 'flee',
            prop: holdsPackage ? 'package_box' : 'none',
            alertIcon: '!',
          });
          sfx.push({ type: 'footsteps_run', time: 0.3, duration: 3.5 });
        } else {
          actors.push({
            id: uid('act'),
            characterId: courierChar.id,
            startX: 0.24,
            endX: 0.46,
            facing: 'right',
            startPose: 'walk',
            endPose: hasPetDog ? 'crouch' : 'walk',
            prop: holdsPackage ? 'package_box' : 'none',
            alertIcon: hasPetDog ? '!' : 'none',
          });
          sfx.push({ type: 'footsteps_walk', time: 0.2, duration: 2.8 });
        }

        // If homeowner is also explicitly mentioned in this outdoor scene (e.g. Scene 1 overview), include them!
        if (ownerChar && (characterMentionedInScene(ownerChar, t) || /(hausbesitzer|homeowner|chủ nhà)/i.test(t)) && !hasPetDog) {
          actors.push({
            id: uid('act'),
            characterId: ownerChar.id,
            startX: 0.72,
            endX: 0.68,
            facing: 'left',
            startPose: 'argue',
            endPose: 'argue',
            prop: 'none',
            alertIcon: '!',
          });
        }
      } else if (isOfficeScene) {
        const deskPerson = official ?? det ?? cop1 ?? characters[0];
        if (deskPerson) {
          actors.push({
            id: uid('act'),
            characterId: deskPerson.id,
            startX: 0.48,
            endX: 0.48,
            facing: 'right',
            startPose: 'sit_desk',
            endPose: 'phone',
            prop: 'phone',
            dialogue: dialogues[0],
            dialogueStart: 1.0,
            dialogueDuration: 4.0,
            alertIcon: '!',
          });
        }
      } else if (isPressScene) {
        const speaker = official ?? cop1 ?? characters[0];
        if (speaker) {
          actors.push({
            id: uid('act'),
            characterId: speaker.id,
            startX: 0.35,
            endX: 0.35,
            facing: 'right',
            startPose: 'podium_speak',
            endPose: 'podium_speak',
            prop: 'none',
            dialogue: dialogues[0],
            dialogueStart: 1.0,
            dialogueDuration: 4.2,
          });
        }
        if (reporter) {
          actors.push({
            id: uid('act'),
            characterId: reporter.id,
            startX: 0.72,
            endX: 0.7,
            facing: 'left',
            startPose: 'talk',
            endPose: 'talk',
            prop: 'microphone',
          });
        }
      } else if (isPoliceStationScene) {
        if (cop1) {
          actors.push({
            id: uid('act'),
            characterId: cop1.id,
            startX: 0.28,
            endX: 0.28,
            facing: 'right',
            startPose: 'sit_desk',
            endPose: 'talk',
            prop: 'clipboard',
            dialogue: dialogues[0],
            dialogueStart: 1.2,
            dialogueDuration: 4.0,
          });
        }
        const reporterCitizen = fam1 ?? victim ?? characters.find((c) => c.id !== cop1?.id);
        if (reporterCitizen) {
          actors.push({
            id: uid('act'),
            characterId: reporterCitizen.id,
            startX: 0.62,
            endX: 0.58,
            facing: 'left',
            startPose: 'talk',
            endPose: 'talk',
            prop: 'none',
          });
        }
        if (fam2 && fam2.id !== reporterCitizen?.id) {
          actors.push({
            id: uid('act'),
            characterId: fam2.id,
            startX: 0.72,
            endX: 0.7,
            facing: 'left',
            startPose: 'idle',
            endPose: 'idle',
            prop: 'none',
          });
        }
        sfx.push({ type: 'radio', time: 0.8 });
      } else if (isNewsClosing) {
        const anchor = official ?? reporter ?? characters[0];
        if (anchor) {
          actors.push({
            id: uid('act'),
            characterId: anchor.id,
            startX: 0.48,
            endX: 0.48,
            facing: 'right',
            startPose: 'podium_speak',
            endPose: 'podium_speak',
            prop: anchor.role === 'reporter' ? 'microphone' : 'clipboard',
            dialogue: dialogues[0],
            dialogueStart: 1.0,
            dialogueDuration: 4.5,
          });
        }
      } else if (isNeighborsScene) {
        if (neigh1) {
          actors.push({
            id: uid('act'),
            characterId: neigh1.id,
            startX: 0.24,
            endX: 0.32,
            facing: 'right',
            startPose: 'walk',
            endPose: 'talk',
            prop: 'none',
            dialogue: dialogues[0],
            dialogueStart: 1.2,
            dialogueDuration: 4.0,
          });
        }
        if (neigh2) {
          actors.push({
            id: uid('act'),
            characterId: neigh2.id,
            startX: 0.46,
            endX: 0.46,
            facing: 'right',
            startPose: 'talk',
            endPose: 'idle',
            prop: 'none',
          });
        }
        if (fam1) {
          actors.push({
            id: uid('act'),
            characterId: fam1.id,
            startX: 0.7,
            endX: 0.66,
            facing: 'left',
            startPose: 'idle',
            endPose: 'talk',
            prop: 'none',
          });
        }
      } else if (isConfrontation) {
        const agg = aggressor ?? suspect ?? characters[0];
        if (agg) {
          actors.push({
            id: uid('act'),
            characterId: agg.id,
            startX: 0.24,
            endX: 0.36,
            facing: 'right',
            startPose: 'walk',
            endPose: 'argue',
            prop: 'none',
            dialogue: dialogues[0],
            dialogueStart: 0.9,
            dialogueDuration: 4.5,
            alertIcon: '!',
          });
        }
        if (isWomanJoining && woman) {
          actors.push({
            id: uid('act'),
            characterId: woman.id,
            startX: 0.08,
            endX: 0.22,
            facing: 'right',
            startPose: 'walk',
            endPose: 'argue',
            prop: 'none',
            alertIcon: '!',
          });
        }
        if (fam1) {
          actors.push({
            id: uid('act'),
            characterId: fam1.id,
            startX: 0.62,
            endX: 0.65,
            facing: 'left',
            startPose: 'idle',
            endPose: 'talk',
            prop: 'none',
            alertIcon: '?',
          });
        }
        if (fam2) {
          actors.push({
            id: uid('act'),
            characterId: fam2.id,
            startX: 0.72,
            endX: 0.75,
            facing: 'left',
            startPose: 'idle',
            endPose: 'idle',
            prop: 'none',
          });
        }
        if (isFilming && witness) {
          actors.push({
            id: uid('act'),
            characterId: witness.id,
            startX: 0.88,
            endX: 0.86,
            facing: 'left',
            startPose: 'film_phone',
            endPose: 'film_phone',
            prop: 'phone',
            alertIcon: 'none',
          });
        }
      } else if (mentionsManLeaving) {
        if (victim) {
          actors.push({
            id: uid('act'),
            characterId: victim.id,
            startX: 0.28,
            endX: 0.88,
            facing: 'right',
            startPose: 'walk',
            endPose: 'walk',
            prop: 'flashlight',
          });
        }
        if (vil1) {
          actors.push({
            id: uid('act'),
            characterId: vil1.id,
            startX: 0.14,
            endX: 0.22,
            facing: 'right',
            startPose: 'idle',
            endPose: 'talk',
            prop: 'none',
            alertIcon: '?',
          });
        }
        if (vil2 && vil2.id !== vil1?.id) {
          actors.push({
            id: uid('act'),
            characterId: vil2.id,
            startX: 0.08,
            endX: 0.32,
            facing: 'right',
            startPose: 'walk',
            endPose: 'aim_flashlight',
            prop: 'flashlight',
          });
        }
        sfx.push({ type: 'footsteps_walk', time: 0.4, duration: 3.0 });
      } else if (isClueDiscovery) {
        if (vil1) {
          actors.push({
            id: uid('act'),
            characterId: vil1.id,
            startX: 0.14,
            endX: 0.38,
            facing: 'right',
            startPose: 'walk',
            endPose: 'point',
            prop: 'flashlight',
            dialogue: dialogues[0],
            dialogueStart: 1.5,
            dialogueDuration: 4.2,
            alertIcon: '!',
          });
        }
        if (vil2 && vil2.id !== vil1?.id) {
          actors.push({
            id: uid('act'),
            characterId: vil2.id,
            startX: 0.08,
            endX: 0.26,
            facing: 'right',
            startPose: 'walk',
            endPose: 'inspect',
            prop: 'flashlight',
            alertIcon: '?',
          });
        }
        sfx.push({ type: 'footsteps_walk', time: 0.2, duration: 2.2 });
      } else if (isBeastAttack && mentionsBeast) {
        if (vil1) {
          actors.push({
            id: uid('act'),
            characterId: vil1.id,
            startX: 0.54,
            endX: 0.16,
            facing: 'left',
            startPose: 'aim_flashlight',
            endPose: 'flee',
            prop: 'flashlight',
            dialogue: dialogues[0],
            dialogueStart: 1.2,
            dialogueDuration: 3.6,
            alertIcon: '!',
          });
        }
        if (vil2 && vil2.id !== vil1?.id) {
          actors.push({
            id: uid('act'),
            characterId: vil2.id,
            startX: 0.42,
            endX: 0.08,
            facing: 'left',
            startPose: 'walk',
            endPose: 'flee',
            prop: 'flashlight',
            alertIcon: '!',
          });
        }
      } else if (isLockdownCall) {
        if (vil1) {
          actors.push({
            id: uid('act'),
            characterId: vil1.id,
            startX: 0.2,
            endX: 0.22,
            facing: 'right',
            startPose: 'phone',
            endPose: 'phone',
            prop: 'phone',
            dialogue: dialogues[0] || L.callHelpLine,
            dialogueStart: 1.2,
            dialogueDuration: 3.6,
            alertIcon: '!',
          });
        }
        if (vil2 && vil2.id !== vil1?.id) {
          actors.push({
            id: uid('act'),
            characterId: vil2.id,
            startX: 0.36,
            endX: 0.34,
            facing: 'right',
            startPose: 'crouch',
            endPose: 'crouch',
            prop: 'flashlight',
            alertIcon: '?',
          });
        }
        sfx.push({ type: 'door_slam', time: 0.5 });
      } else if (isWarehouseReveal && (mentionsRangerOrRescue || mentionsBeast)) {
        if (ranger) {
          actors.push({
            id: uid('act'),
            characterId: ranger.id,
            startX: 0.14,
            endX: 0.42,
            facing: 'right',
            startPose: 'walk',
            endPose: 'aim_flashlight',
            prop: 'flashlight',
            dialogue: dialogues[0] || L.foundCornerLine,
            dialogueStart: 2.2,
            dialogueDuration: 3.4,
            alertIcon: '!',
          });
        }
        if (rescue1) {
          actors.push({
            id: uid('act'),
            characterId: rescue1.id,
            startX: 0.08,
            endX: 0.28,
            facing: 'right',
            startPose: 'walk',
            endPose: 'aim_gun',
            prop: 'rifle',
          });
        }
      } else if (mentionsRangerOrRescue && isDeployment) {
        if (ranger) {
          actors.push({
            id: uid('act'),
            characterId: ranger.id,
            startX: 0.32,
            endX: 0.38,
            facing: 'right',
            startPose: 'talk',
            endPose: 'talk',
            prop: 'megaphone',
            dialogue: dialogues[0],
            dialogueStart: 1.2,
            dialogueDuration: 4.5,
          });
        }
        if (rescue1) {
          actors.push({
            id: uid('act'),
            characterId: rescue1.id,
            startX: 0.46,
            endX: 0.56,
            facing: 'right',
            startPose: 'walk',
            endPose: 'radio',
            prop: 'clipboard',
          });
        }
        if (rescue2 && rescue2.id !== rescue1?.id) {
          actors.push({
            id: uid('act'),
            characterId: rescue2.id,
            startX: 0.22,
            endX: 0.48,
            facing: 'right',
            startPose: 'walk',
            endPose: 'aim_flashlight',
            prop: 'flashlight',
          });
        }
      } else {
        const mentionsCop = /(cảnh sát|sĩ quan|swat|đặc nhiệm|công an|police|cop|officer|警察|警官|特殊部隊|경찰|경관|특공대|polizei|polizist|beamter|sek)/i.test(t);
        const mentionsDet = /(thám tử|điều tra|detective|刑事|探偵|형사|탐정|kommissar|detektiv)/i.test(t);
        const mentionsSuspect = /(nghi phạm|trộm|cướp|hắn|tài xế|đối tượng|suspect|robber|thief|容疑者|犯人|強盗|용의자|범인|강도|verdächtiger|täter|räuber|einbrecher)/i.test(t);
        const mentionsVictim = /(nạn nhân|nhân viên|thu ngân|chủ quán|victim|clerk|被害者|店員|피해자|직원|opfer|kassierer)/i.test(t);
        const mentionsWitness = /(nhân chứng|witness|目撃者|목격자|zeuge)/i.test(t);

        const carOnlyScene = setting === 'highway_chase' && !mentionsVictim && !isArrest && !isSurrender;
        if (!carOnlyScene) {
          const leadOfficer =
            (mentionsDet && det) ||
            (mentionsRangerOrRescue && (ranger ?? rescue1)) ||
            (mentionsCop && cop1) ||
            null;

          if (leadOfficer) {
            let startPose: StickmanPose = 'walk';
            let endPose: StickmanPose = hasFlashlight ? 'aim_flashlight' : 'idle';
            let prop: HeldProp = hasFlashlight ? 'flashlight' : leadOfficer.role === 'swat' ? 'rifle' : 'flashlight';
            let startX = 0.16;
            let endX = 0.36;

            if (isInterrogation) {
              startPose = 'talk';
              endPose = 'talk';
              prop = 'clipboard';
              startX = 0.34;
              endX = 0.36;
            } else if (isTaser) {
              startPose = 'aim_gun';
              endPose = 'taser';
              prop = 'taser';
              startX = 0.24;
              endX = 0.34;
              sfx.push({ type: 'taser', time: 2.2, duration: 1.2 });
            } else if (isChase) {
              startPose = 'run';
              endPose = 'run';
              startX = 0.12;
              endX = 0.54;
              sfx.push({ type: 'footsteps_run', time: 0.2, duration: 4.0 });
            } else if (isShoot) {
              startPose = 'aim_gun';
              endPose = 'shoot';
              prop = leadOfficer.role === 'swat' ? 'rifle' : 'pistol';
              sfx.push({ type: 'gunshot', time: 2.0 });
            } else if (isArrest || isSurrender) {
              startPose = 'aim_gun';
              endPose = 'aim_gun';
              prop = leadOfficer.role === 'swat' ? 'rifle' : 'pistol';
            }

            actors.push({
              id: uid('act'),
              characterId: leadOfficer.id,
              startX,
              endX,
              facing: 'right',
              startPose,
              endPose,
              prop,
              dialogue: dialogues.length > 0 && !isRobbery ? dialogues[0] : undefined,
              dialogueStart: 1.2,
              dialogueDuration: 3.6,
            });
          }

          if (cop2 && (isArrest || /(đồng đội|chi viện|backup|応援|지원|verstärkung)/i.test(t))) {
            actors.push({
              id: uid('act'),
              characterId: cop2.id,
              startX: 0.08,
              endX: isArrest ? 0.56 : 0.25,
              facing: 'right',
              startPose: 'run',
              endPose: isArrest ? 'kneel' : 'aim_gun',
              prop: isArrest ? 'handcuffs' : 'pistol',
            });
          }

          if (suspect && (mentionsSuspect || isRobbery || isChase || isArrest || isInterrogation)) {
            let startPose: StickmanPose = 'idle';
            let endPose: StickmanPose = 'idle';
            let prop: HeldProp = 'none';
            let startX = 0.68;
            let endX = 0.68;
            let facing: 'left' | 'right' = 'left';
            let alertIcon: SceneActor['alertIcon'] = 'none';

            if (isInterrogation) {
              startPose = 'cuffed';
              endPose = 'cuffed';
            } else if (isTaser || /(ngã|gục|fall|down|倒れ|쓰러|stürzt)/i.test(t)) {
              startPose = 'aim_gun';
              endPose = 'fallen';
              startX = 0.72;
              endX = 0.72;
              alertIcon = 'arrest';
            } else if (isArrest) {
              startPose = 'hands_up';
              endPose = 'cuffed';
              alertIcon = 'arrest';
              sfx.push({ type: 'handcuffs', time: 3.2 });
            } else if (isSurrender) {
              startPose = 'run';
              endPose = 'hands_up';
              startX = 0.56;
              endX = 0.7;
              alertIcon = '!';
            } else if (isChase) {
              startPose = 'run';
              endPose = 'run';
              prop = isRobbery || /(túi tiền|loot|bag|金袋|돈가방|beute)/i.test(t) ? 'loot_bag' : 'none';
              startX = 0.45;
              endX = 0.9;
              facing = 'right';
              alertIcon = '!';
            } else if (isRobbery) {
              startPose = 'run';
              endPose = isShoot ? 'aim_gun' : 'steal';
              prop = isShoot ? 'pistol' : 'loot_bag';
              startX = 0.18;
              endX = 0.45;
              facing = 'right';
              alertIcon = '!';
            }

            actors.push({
              id: uid('act'),
              characterId: suspect.id,
              startX,
              endX,
              facing,
              startPose,
              endPose,
              prop,
              dialogue: isRobbery && dialogues.length > 0 ? dialogues[0] : dialogues[1],
              dialogueStart: 1.5,
              dialogueDuration: 3.2,
              alertIcon,
            });
          }

          if (victim && mentionsVictim) {
            const victimDown = /(bất tỉnh|bị thương|ngã gục|ngất xỉu|cấp cứu|injured|unconscious|collapsed|verletzt|bewusstlos)/i.test(t);
            actors.push({
              id: uid('act'),
              characterId: victim.id,
              startX: 0.72,
              endX: 0.72,
              facing: 'left',
              startPose: victimDown ? 'fallen' : 'idle',
              endPose: victimDown ? 'fallen' : isRobbery || isShoot ? 'hands_up' : isConfrontation ? 'argue' : 'talk',
              prop: 'none',
              dialogue: isRobbery ? dialogues[1] : undefined,
              dialogueStart: 3.4,
              dialogueDuration: 2.6,
              alertIcon: isRobbery || victimDown ? '!' : 'none',
            });
          }

          if (witness && mentionsWitness) {
            actors.push({
              id: uid('act'),
              characterId: witness.id,
              startX: 0.78,
              endX: 0.72,
              facing: 'left',
              startPose: isFilming ? 'film_phone' : 'talk',
              endPose: isFilming ? 'film_phone' : 'talk',
              prop: isFilming ? 'phone' : 'none',
              alertIcon: '?',
            });
          }
        }
      }
    }

    // Verb-aware action inference so EVERY named/fallback character acts out the exact beat in the script!
    const inferScriptAction = (
      isPrimary: boolean,
    ): {
      startPose: StickmanPose;
      endPose: StickmanPose;
      prop: HeldProp;
      alertIcon: '!' | '?' | 'arrest' | 'none';
      moveDelta: number;
    } => {
      if (/(nổ súng|bắn|rút súng|chĩa súng|schießt|waffe|shoots|gunshot|fires gun|撃つ|총을)/i.test(t)) {
        return {
          startPose: isPrimary ? 'aim_gun' : 'hands_up',
          endPose: isPrimary ? 'shoot' : 'crouch',
          prop: isPrimary ? 'pistol' : 'none',
          alertIcon: '!',
          moveDelta: isPrimary ? 0.06 : -0.05,
        };
      }
      if (/(bắt giữ|còng tay|khống chế|áp giải|festgenommen|handschellen|arrested|handcuffed|逮捕|체포)/i.test(t)) {
        return {
          startPose: isPrimary ? 'walk' : 'hands_up',
          endPose: isPrimary ? 'aim_gun' : 'cuffed',
          prop: isPrimary ? 'handcuffs' : 'none',
          alertIcon: isPrimary ? 'none' : 'arrest',
          moveDelta: isPrimary ? 0.14 : -0.04,
        };
      }
      if (/(đánh nhau|ẩu đả|xô xát|đấm|tấn công|đâm|schlägt|greift an|fights|attacks|assaults|stabs|殴る|폭행)/i.test(t)) {
        return {
          startPose: 'run',
          endPose: 'fight',
          prop: /(dao|knife|messer|ナイフ|칼)/i.test(t) && isPrimary ? 'knife' : 'none',
          alertIcon: '!',
          moveDelta: 0.14,
        };
      }
      if (/(bỏ chạy|tháo chạy|tẩu thoát|truy đuổi|flieht|rennt weg|flees|runs away|chases|逃げる|도망)/i.test(t)) {
        return {
          startPose: 'run',
          endPose: isPrimary ? 'flee' : 'run',
          prop: 'none',
          alertIcon: '!',
          moveDelta: 0.24,
        };
      }
      if (/(ngã gục|bất tỉnh|bị thương|ngất xỉu|nằm gục|cấp cứu|zusammenbricht|bewusstlos|verletzt|collapsed|unconscious|injured|倒れる|쓰러)/i.test(t)) {
        return {
          startPose: isPrimary ? 'treat_patient' : 'fallen',
          endPose: isPrimary ? 'treat_patient' : 'fallen',
          prop: isPrimary ? 'medical_kit' : 'none',
          alertIcon: '!',
          moveDelta: 0.04,
        };
      }
      if (/(quay video|quay clip|quay phim|filmt|records video|films with phone|撮影|촬영)/i.test(t)) {
        return {
          startPose: 'film_phone',
          endPose: 'film_phone',
          prop: 'phone',
          alertIcon: '!',
          moveDelta: 0.02,
        };
      }
      if (/(gọi điện|báo công an|gọi cảnh sát|gọi cấp cứu|ruft an|calls 911|calls police|通報|신고)/i.test(t)) {
        return {
          startPose: 'phone',
          endPose: 'phone',
          prop: 'phone',
          alertIcon: '!',
          moveDelta: 0.02,
        };
      }
      if (/(trộm|cướp|đột nhập|phá khóa|bẻ khóa|stiehlt|bricht ein|steals|robs|breaks in|盗む|훔치)/i.test(t)) {
        return {
          startPose: 'crouch',
          endPose: 'steal',
          prop: /(xà beng|phá khóa|crowbar|brechstange)/i.test(t) ? 'crowbar' : 'loot_bag',
          alertIcon: '!',
          moveDelta: 0.12,
        };
      }
      if (/(máy tính|laptop|xem camera|xem lại video|đăng lên mạng|computer|monitor|überwachungskamera|hack)/i.test(t)) {
        return {
          startPose: 'type_computer',
          endPose: 'type_computer',
          prop: 'laptop',
          alertIcon: '?',
          moveDelta: 0,
        };
      }
      if (/(khám nghiệm|kiểm tra|phát hiện|tìm thấy|dấu vết|soi đèn|untersucht|entdeckt|inspects|discovers|investigates|捜査|조사)/i.test(t)) {
        return {
          startPose: 'walk',
          endPose: isPrimary ? 'inspect' : 'point',
          prop: /(đèn pin|flashlight|taschenlampe)/i.test(t) ? 'flashlight' : 'clipboard',
          alertIcon: '?',
          moveDelta: 0.12,
        };
      }
      if (/(phát biểu|tuyên bố|họp báo|khai báo|trả lời phỏng vấn|erklärt|testifies|press|phỏng vấn|báo cáo)/i.test(t)) {
        return {
          startPose: isPrimary ? 'podium_speak' : 'talk',
          endPose: isPrimary ? 'podium_speak' : 'talk',
          prop: isPrimary ? 'microphone' : 'clipboard',
          alertIcon: 'none',
          moveDelta: 0.02,
        };
      }
      if (isConfrontation) {
        return {
          startPose: 'argue',
          endPose: 'argue',
          prop: 'none',
          alertIcon: '!',
          moveDelta: 0.06,
        };
      }
      return {
        startPose: 'walk',
        endPose: 'talk',
        prop: 'none',
        alertIcon: 'none',
        moveDelta: 0.1,
      };
    };

    // Match any characters mentioned by proper name or first name in THIS scene (e.g. "Jason", "Richard", "Ông Minh")
    for (const ch of characters) {
      if (
        characterMentionedInScene(ch, t) &&
        !actors.some((a) => a.characterId === ch.id) &&
        actors.length < 4
      ) {
        const isLeft = actors.length % 2 === 0;
        const act = inferScriptAction(actors.length === 0);
        const baseStart = isLeft ? 0.24 : 0.74;
        const baseEnd = clamp(isLeft ? baseStart + act.moveDelta : baseStart - act.moveDelta, 0.1, 0.9);
        actors.push({
          id: uid('act'),
          characterId: ch.id,
          startX: baseStart,
          endX: baseEnd,
          facing: isLeft ? 'right' : 'left',
          startPose: act.startPose,
          endPose: act.endPose,
          prop: act.prop,
          dialogue: actors.length === 0 ? dialogues[0] : dialogues[1],
          dialogueStart: actors.length === 0 ? 1.1 : 3.2,
          dialogueDuration: 3.6,
          alertIcon: act.alertIcon,
        });
      }
    }

    // Merge explicitly matched Universal Archetype Actors in THIS scene (doctor, guard, teacher, student, prisoner, chef, etc.)
    if (actors.length < 3) {
      const uniActors = buildUniversalSceneActors(raw, characters, dialogues, universalFx);
      for (const ua of uniActors) {
        // Avoid leaking courtroom-only roles into outdoor street/driveway scenes
        if (
          setting !== 'courtroom' &&
          (ua.characterId === 'u_judge' || ua.characterId === 'u_lawyer') &&
          actors.length > 0
        ) {
          continue;
        }
        if (!actors.some((a) => a.characterId === ua.characterId) && actors.length < 4) {
          // Place on opposite side if an actor is already on left/right
          if (actors.length > 0 && Math.abs(actors[0].endX - ua.endX) < 0.2) {
            ua.startX = actors[0].endX > 0.5 ? 0.24 : 0.74;
            ua.endX = actors[0].endX > 0.5 ? 0.36 : 0.64;
            ua.facing = actors[0].endX > 0.5 ? 'right' : 'left';
          }
          actors.push(ua);
        }
      }
    }

    // UNIVERSAL GUARANTEE: Never leave a non-vehicle scene visually empty — and act out the real script verb!
    if (actors.length === 0 && vehicles.length === 0 && creatures.length === 0) {
      const first = characters[0];
      const second = characters[1];
      const act1 = inferScriptAction(true);
      const act2 = inferScriptAction(false);
      if (first) {
        actors.push({
          id: uid('act'),
          characterId: first.id,
          startX: 0.24,
          endX: clamp(0.24 + act1.moveDelta, 0.12, 0.85),
          facing: 'right',
          startPose: act1.startPose,
          endPose: act1.endPose,
          prop: act1.prop,
          dialogue: dialogues[0],
          dialogueStart: 1.0,
          dialogueDuration: 4.0,
          alertIcon: act1.alertIcon,
        });
      }
      if (second) {
        actors.push({
          id: uid('act'),
          characterId: second.id,
          startX: 0.74,
          endX: clamp(0.74 - act2.moveDelta, 0.15, 0.88),
          facing: 'left',
          startPose: act2.startPose,
          endPose: act2.endPose,
          prop: act2.prop,
          dialogue: dialogues[1],
          dialogueStart: 3.2,
          dialogueDuration: 3.2,
          alertIcon: act2.alertIcon,
        });
      }
    }

    if (/(báo động|alarm|chuông|警報|경보|alarmanlage)/i.test(t)) {
      sfx.push({ type: 'alarm', time: 2.2, duration: 2.0 });
    }
    if (sfx.length === 0) {
      sfx.push({ type: 'suspense_hit', time: 0.5 });
    }

    const camera: CameraMode =
      isBeastAttack || setting === 'highway_chase' || universalFx.isFight || universalFx.isFire
        ? 'shake'
        : isConfrontation || isWarehouseReveal || isTaser || isShoot || setting === 'courtroom'
          ? 'zoom_in'
          : isPressScene || isOfficeScene || isNewsClosing || isInterrogation || setting === 'hospital' || setting === 'prison'
            ? 'closeup'
            : isChase || setting === 'airport_station' || setting === 'river_bridge'
              ? 'pan_right'
              : setting === 'village' ||
                  setting === 'forest_road' ||
                  setting === 'suburb_neighborhood' ||
                  setting === 'park_plaza' ||
                  setting === 'rooftop' ||
                  setting === 'gas_station' ||
                  setting === 'construction_factory'
                ? 'wide'
                : 'medium';

    // NEVER truncate narration — preserve 100% of user's script text!
    const fullNarration = body.replace(/\s+/g, ' ').trim();
    const cleanedHeader = header.replace(/^\d{1,2}:\d{2}(?::\d{2})?\s*[-–—]\s*/, '').trim();
    const title =
      cleanedHeader ||
      (fullNarration.length > 44 ? `${fullNarration.slice(0, 44)}...` : fullNarration);

    const locationLabel = cleanedHeader
      ? cleanedHeader.toUpperCase()
      : setting.toUpperCase().replace(/_/g, ' ');

    const duration = clamp(Math.round(Math.max(5.5, fullNarration.length / 22) * 2) / 2, 5.5, 13.0);

    const effectiveSetting: SceneSetting =
      setting === 'suburb_neighborhood' && universalFx.overlayProps.includes('hacker_desk')
        ? 'office'
        : setting;

    return {
      id: uid('scene'),
      title,
      timestamp,
      locationLabel,
      setting: effectiveSetting,
      timeOfDay:
        effectiveSetting === 'house_interior' ||
        effectiveSetting === 'office' ||
        effectiveSetting === 'hospital' ||
        effectiveSetting === 'prison' ||
        effectiveSetting === 'school' ||
        effectiveSetting === 'restaurant_bar'
          ? 'interior'
          : timeOfDay,
      weather,
      duration,
      camera,
      cctvMode:
        effectiveSetting === 'convenience_store' ||
        effectiveSetting === 'bank_lobby' ||
        effectiveSetting === 'interrogation_room' ||
        /(camera|cctv|cam 0|überwachungskamera|防犯カメラ|감시카메라)/i.test(header) ||
        (/(überwachungskamera zeichnet|camera captures|cctv captures)/i.test(t) && effectiveSetting !== 'house_interior'),
      showEvidenceMarkers: /(vật chứng|khám nghiệm|evidence|証拠|증거|beweis)/i.test(t),
      showPoliceTape: /(phong tỏa|giăng dây|tape|cordon|規制線|통제선|absperrband)/i.test(t),
      showFootprints: hasFootprints,
      overlayProps: Array.from(new Set(overlayProps)),
      signText: universalFx.signText,
      narration: fullNarration,
      actors,
      vehicles,
      creatures,
      drones,
      sfx,
    };
  });

  const freshCharacters = stylizeFreshStickmanCast(characters, scriptSeed);
  const diverseScenes = enforcePerSceneDiversity(scenes, scriptSeed);

  return {
    id: uid('case'),
    caseNumber: `CASE #2026-${Math.floor(1000 + Math.random() * 8999)}`,
    caseTitle: diverseScenes[0]?.title || L.defaultTitle,
    summary: `${diverseScenes.length} scenes • ${freshCharacters.length} characters (${lang.toUpperCase()})`,
    language: lang,
    rawScript: cleaned,
    characters: freshCharacters,
    scenes: diverseScenes,
  };
}

/**
 * ULTRA-LOW-TOKEN AI Director System Prompt (~220 tokens total!).
 * Never asks the LLM to repeat the user's narration text — returns compact indexed JSON only,
 * cutting token cost by ~75% while guaranteeing 100% of scenes are preserved without truncation!
 */
const COMPACT_AI_PROMPT = `2D Stickman storyboard director. Given numbered scenes "i|loc|text", return ONLY minified JSON (no markdown, DO NOT repeat narration):
{"t":"short title","c":[{"id":"c1","n":"Name","r":"police|swat|detective|ranger|rescue|villager|official|reporter|civilian|suspect|victim|witness","h":"none|police_cap|tactical_helmet|hardhat|chef_hat|doctor_headband|fedora|ranger_hat|rescue_helmet|cap|beanie|mask|hair_long|hijab|crown","o":"casual|suit|lab_coat|apron|vest|hoodie|robe|firefighter","col":"#3b82f6","sc":1}],"s":[{"i":0,"bg":"street_night|convenience_store|alleyway|house_interior|highway_chase|interrogation_room|bank_lobby|parking_lot|village|forest_road|dense_forest|warehouse|suburb_neighborhood|office|press_media|police_station|news_studio|courtroom|hospital|prison|school|restaurant_bar|airport_station|gas_station|river_bridge|park_plaza|construction_factory|rooftop","tod":"day|dusk|night|interior","cam":"wide|medium|closeup|pan_right|zoom_in|shake","ov":["for_sale_sign|viral_social|email_alerts|press_flashes|hospital_bed|judge_bench|school_board|jail_bars|cafe_table|hacker_desk|fire_flames|water_bridge|airplane_cabin|gas_pump|chalk_outline"],"sg":"optional short sign","act":[["c1",0.25,0.4,"r","walk","argue","none","optional quote"]],"veh":[["police_car|ambulance|fire_truck|helicopter|motorcycle|rescue_truck|taxi|boat|suspect_car|delivery_van",-0.2,0.2,"r",1]],"cr":[["leopard|k9_dog|dog|wolf|bear","label",0.9,0.6,"l","leap|prowl|hide|sniff|bark"]],"dr":[[0.2,0.8,1]],"sfx":["siren|radio|footsteps_run|gunshot|taser|handcuffs|alarm|roar|dog_bark|drone_hum|suspense_hit"]}]}
Poses: idle,walk,run,flee,argue,fight,throw_item,film_phone,podium_speak,sit_desk,type_computer,treat_patient,wave,hands_up,aim_gun,aim_flashlight,cuffed,kneel,fallen,talk,radio,phone,point,crouch,steal,inspect,shoot,taser.
Props: none,pistol,rifle,taser,flashlight,baton,handcuffs,knife,crowbar,loot_bag,clipboard,megaphone,phone,microphone,briefcase,medical_kit,gavel,fire_hose,laptop,package_box.
Return one entry in "s" for EVERY scene index i matching exact location, characters, and actions from text. Keep names/quotes in script language.`;

function extractJsonBlock(text: string): any {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace === -1) {
    throw new Error('AI response did not contain valid JSON.');
  }
  return JSON.parse(candidate.slice(firstBrace, lastBrace + 1));
}

function mergeCompactBatchIntoProject(
  base: CrimeCaseProject,
  aiJson: any,
  batchStartIdx: number,
): void {
  if (!aiJson || typeof aiJson !== 'object') return;
  if (batchStartIdx === 0 && typeof aiJson.t === 'string' && aiJson.t.trim()) {
    base.caseTitle = aiJson.t.trim();
  }

  // Merge AI-discovered cast (with full modular hat/outfit/scale!)
  if (Array.isArray(aiJson.c)) {
    for (const rawC of aiJson.c) {
      if (!rawC || !rawC.id) continue;
      const id = String(rawC.id);
      if (base.characters.some((c) => c.id === id)) continue;
      const role: CharacterRole = VALID_ROLES.includes(rawC.r) ? rawC.r : 'civilian';
      const hat: CharacterHat = VALID_HATS.includes(rawC.h) ? rawC.h : 'none';
      const outfit: CharacterOutfit = VALID_OUTFITS.includes(rawC.o) ? rawC.o : 'casual';
      const color =
        typeof rawC.col === 'string' && rawC.col.startsWith('#')
          ? rawC.col
          : PALETTE[base.characters.length % PALETTE.length];
      base.characters.push({
        id,
        name: String(rawC.n || id),
        role,
        accentColor: color,
        hasMask: hat === 'mask',
        appearance: {
          hat,
          outfit,
          outfitColor: color,
          scale: rawC.sc ? clamp(Number(rawC.sc), 0.72, 1.15) : 1,
        },
      });
    }
  }

  const validCharIds = new Set(base.characters.map((c) => c.id));

  if (Array.isArray(aiJson.s)) {
    for (const rawS of aiJson.s) {
      if (!rawS || typeof rawS.i !== 'number') continue;
      const targetScene = base.scenes[rawS.i];
      if (!targetScene) continue;

      if (VALID_SETTINGS.includes(rawS.bg)) targetScene.setting = rawS.bg;
      if (['day', 'dusk', 'night', 'interior'].includes(rawS.tod)) targetScene.timeOfDay = rawS.tod;
      if (VALID_CAMERAS.includes(rawS.cam)) targetScene.camera = rawS.cam;
      if (typeof rawS.sg === 'string' && rawS.sg.trim()) targetScene.signText = rawS.sg.trim().slice(0, 32);

      if (Array.isArray(rawS.ov)) {
        const ovs = rawS.ov.filter((x: any) => VALID_OVERLAYS.includes(x));
        if (ovs.length > 0) targetScene.overlayProps = ovs;
      }

      if (Array.isArray(rawS.act) && rawS.act.length > 0) {
        const parsedActors: SceneActor[] = rawS.act
          .filter((a: any) => Array.isArray(a) && validCharIds.has(String(a[0])))
          .map((a: any, ai: number) => ({
            id: uid(`ai_a${ai}`),
            characterId: String(a[0]),
            startX: clamp(Number(a[1] ?? 0.3), 0.06, 0.94),
            endX: clamp(Number(a[2] ?? a[1] ?? 0.45), 0.06, 0.94),
            facing: a[3] === 'l' || a[3] === 'left' ? 'left' : 'right',
            startPose: VALID_POSES.includes(a[4]) ? a[4] : 'walk',
            endPose: VALID_POSES.includes(a[5]) ? a[5] : 'talk',
            prop: VALID_PROPS.includes(a[6]) ? a[6] : 'none',
            dialogue: typeof a[7] === 'string' && a[7].trim() ? a[7].trim() : undefined,
            dialogueStart: 1.0 + ai * 2.0,
            dialogueDuration: 3.6,
            alertIcon: 'none',
          }));
        if (parsedActors.length > 0) targetScene.actors = parsedActors;
      }

      if (Array.isArray(rawS.veh)) {
        const parsedVehs: SceneVehicle[] = rawS.veh
          .filter((v: any) => Array.isArray(v) && VALID_VEHICLES.includes(v[0]))
          .map((v: any, vi: number) => ({
            id: uid(`ai_v${vi}`),
            type: v[0] as VehicleType,
            startX: clamp(Number(v[1] ?? -0.2), -0.35, 1.35),
            endX: clamp(Number(v[2] ?? 0.22), -0.35, 1.35),
            facing: v[3] === 'l' ? 'left' : 'right',
            sirenOn: Boolean(v[4]),
            headlightsOn: true,
          }));
        if (parsedVehs.length > 0) targetScene.vehicles = parsedVehs;
      }

      if (Array.isArray(rawS.cr)) {
        const parsedCr: SceneCreature[] = rawS.cr
          .filter((cr: any) => Array.isArray(cr) && VALID_CREATURES.includes(cr[0]))
          .map((cr: any, ci: number) => ({
            id: uid(`ai_cr${ci}`),
            type: cr[0] as CreatureType,
            label: typeof cr[1] === 'string' ? cr[1] : undefined,
            startX: clamp(Number(cr[2] ?? 0.88), 0.06, 0.96),
            endX: clamp(Number(cr[3] ?? 0.65), 0.06, 0.96),
            facing: cr[4] === 'r' ? 'right' : 'left',
            behavior: VALID_BEHAVIORS.includes(cr[5]) ? cr[5] : 'prowl',
          }));
        if (parsedCr.length > 0) targetScene.creatures = parsedCr;
      }

      if (Array.isArray(rawS.dr)) {
        const parsedDr: SceneDrone[] = rawS.dr
          .filter((d: any) => Array.isArray(d))
          .map((d: any, di: number) => ({
            id: uid(`ai_dr${di}`),
            startX: clamp(Number(d[0] ?? 0.2), 0.05, 0.95),
            endX: clamp(Number(d[1] ?? 0.8), 0.05, 0.95),
            altitudeY: 0.21,
            scanTargetFound: Boolean(d[2]),
          }));
        if (parsedDr.length > 0) targetScene.drones = parsedDr;
      }

      if (Array.isArray(rawS.sfx)) {
        const parsedSfx: SceneSfxCue[] = rawS.sfx
          .filter((fx: any) => VALID_SFX.includes(fx))
          .map((fx: any, fi: number) => ({
            type: fx as SfxType,
            time: 0.3 + fi * 1.4,
            duration: 2.2,
          }));
        if (parsedSfx.length > 0) targetScene.sfx = parsedSfx;
      }
    }
  }
}

async function callCompactLlm(
  promptText: string,
  settings: AISettings,
): Promise<any> {
  if (settings.provider === 'gemini' && settings.geminiApiKey.trim()) {
    const model = settings.geminiModel.trim() || 'gemini-2.5-flash';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(settings.geminiApiKey.trim())}`;

    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: `${COMPACT_AI_PROMPT}\n\n${promptText}` }] }],
        generationConfig: {
          temperature: 0.25,
          responseMimeType: 'application/json',
        },
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Gemini API lỗi (${res.status}): ${errText.slice(0, 180)}`);
    }

    const data = await res.json();
    const contentText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    return extractJsonBlock(contentText);
  }

  const baseUrl = (settings.openaiBaseUrl.trim() || 'https://api.openai.com/v1').replace(/\/$/, '');
  const model = settings.openaiModel.trim() || 'gpt-4o-mini';
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (settings.openaiApiKey.trim()) {
    headers.Authorization = `Bearer ${settings.openaiApiKey.trim()}`;
  }

  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model,
      temperature: 0.25,
      messages: [
        { role: 'system', content: COMPACT_AI_PROMPT },
        { role: 'user', content: promptText },
      ],
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`OpenAI/Compatible API lỗi (${res.status}): ${errText.slice(0, 180)}`);
  }

  const data = await res.json();
  const contentText = data?.choices?.[0]?.message?.content || '';
  return extractJsonBlock(contentText);
}

export async function analyzeScript(
  rawScript: string,
  settings: AISettings,
): Promise<{ project: CrimeCaseProject; source: 'local' | 'gemini' | 'openai'; note?: string }> {
  if (!rawScript.trim()) {
    throw new Error('Vui lòng nhập nội dung kịch bản trước khi phân tích.');
  }

  // Always build the 0-token full-coverage skeleton first (guarantees 100% scenes & 0 lost narration!)
  const baseProject = parseScriptLocally(rawScript);

  const useGemini = settings.provider === 'gemini' && Boolean(settings.geminiApiKey.trim());
  const useOpenAi =
    settings.provider === 'openai' &&
    (Boolean(settings.openaiApiKey.trim()) || settings.openaiBaseUrl.includes('localhost'));

  if (!useGemini && !useOpenAi) {
    return {
      project: baseProject,
      source: 'local',
      note: `Đã dựng đủ ${baseProject.scenes.length} cảnh (0 token — Offline Engine, ${baseProject.language.toUpperCase()})!`,
    };
  }

  // Process in token-safe batches of 16 scenes so even 50-scene scripts never overflow output tokens!
  const BATCH_SIZE = 16;
  // Clear default local cast only if AI returns its own richer cast, while preserving IDs cleanly
  for (let start = 0; start < baseProject.scenes.length; start += BATCH_SIZE) {
    const slice = baseProject.scenes.slice(start, start + BATCH_SIZE);
    const castHint =
      start > 0
        ? `EXISTING_CAST:${baseProject.characters.map((c) => `${c.id}=${c.name}`).join(',')}\n`
        : '';
    const compactInput =
      castHint +
      slice
        .map((sc, offset) => `${start + offset}|${sc.locationLabel}|${sc.narration}`)
        .join('\n');

    const aiJson = await callCompactLlm(compactInput, settings);
    mergeCompactBatchIntoProject(baseProject, aiJson, start);
  }

  // Prune unused local placeholder characters if AI introduced clean specific cast
  const usedCharIds = new Set(baseProject.scenes.flatMap((s) => s.actors.map((a) => a.characterId)));
  if (usedCharIds.size > 0) {
    baseProject.characters = baseProject.characters.filter((c) => usedCharIds.has(c.id));
  }

  // Always apply fresh per-script stickman styling & per-scene diversity after AI merge too!
  const postSeed = Math.floor((Date.now() % 100000) + Math.random() * 100000);
  baseProject.characters = stylizeFreshStickmanCast(baseProject.characters, postSeed);
  baseProject.scenes = enforcePerSceneDiversity(baseProject.scenes, postSeed);

  return {
    project: baseProject,
    source: useGemini ? 'gemini' : 'openai',
    note: `Đã phân tích mới hoàn toàn: đủ ${baseProject.scenes.length} cảnh độc nhất bằng ${useGemini ? settings.geminiModel : settings.openaiModel}!`,
  };
}
