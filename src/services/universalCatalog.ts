import type {
  CharacterAppearance,
  CharacterProfile,
  HeldProp,
  SceneActor,
  SceneOverlayProp,
  SceneVehicle,
  StickmanPose,
  SupportedLanguage,
} from '../types/storyboard';

export interface UniversalArchetype {
  id: string;
  pattern: RegExp;
  names: Record<SupportedLanguage, string>;
  accentColor: string;
  appearance: CharacterAppearance;
  defaultProp: HeldProp;
  defaultPose: StickmanPose;
}

export const UNIVERSAL_ARCHETYPES: UniversalArchetype[] = [
  {
    id: 'u_doctor',
    pattern: /(bác sĩ|y tá|nhân viên y tế|cấp cứu|doctor|medic|nurse|surgeon|paramedic|医師|看護師|의사|간호사|arzt|ärztin|krankenschwester|sanitäter)/i,
    names: { vi: 'Bác sĩ / Y tế', en: 'Doctor / Medic', ja: '医師・救命士', ko: '의사 / 의료진', de: 'Arzt / Sanitäter' },
    accentColor: '#38bdf8',
    appearance: { hat: 'doctor_headband', outfit: 'lab_coat', outfitColor: '#f8fafc', badgeText: 'MD' },
    defaultProp: 'medical_kit',
    defaultPose: 'treat_patient',
  },
  {
    id: 'u_judge',
    pattern: /(thẩm phán|chánh án|chủ tọa|tòa án|phiên tòa|judge|magistrate|courtroom|gerichtssaal|vor gericht|gericht in|裁判官|法廷|판사|법정|richter)/i,
    names: { vi: 'Thẩm phán', en: 'Judge', ja: '裁判官', ko: '판사', de: 'Richter' },
    accentColor: '#f59e0b',
    appearance: { hat: 'none', outfit: 'robe', outfitColor: '#18181b' },
    defaultProp: 'gavel',
    defaultPose: 'podium_speak',
  },
  {
    id: 'u_lawyer',
    pattern: /(luật sư|công tố viên|kiểm sát|bào chữa|lawyer|attorney|prosecutor|defense|弁護士|検事|변호사|검사|anwalt|verteidigung|staatsanwalt)/i,
    names: { vi: 'Luật sư / Công tố', en: 'Lawyer', ja: '弁護士', ko: '변호사', de: 'Anwalt' },
    accentColor: '#6366f1',
    appearance: { hat: 'none', outfit: 'suit', outfitColor: '#1e293b' },
    defaultProp: 'briefcase',
    defaultPose: 'talk',
  },
  {
    id: 'u_firefighter',
    pattern: /(lính cứu hỏa|cứu hỏa|phòng cháy|pccc|firefighter|fireman|消防士|소방관|feuerwehr)/i,
    names: { vi: 'Lính cứu hỏa', en: 'Firefighter', ja: '消防士', ko: '소방관', de: 'Feuerwehrmann' },
    accentColor: '#ef4444',
    appearance: { hat: 'rescue_helmet', outfit: 'firefighter', outfitColor: '#b91c1c' },
    defaultProp: 'fire_hose',
    defaultPose: 'aim_gun',
  },
  {
    id: 'u_chef',
    pattern: /(đầu bếp|bếp trưởng|phục vụ|chủ quán ăn|chef|cook|waiter|barista|シェフ|料理人|요리사|셰프|koch|kellner)/i,
    names: { vi: 'Đầu bếp / Phục vụ', en: 'Chef / Staff', ja: 'シェフ', ko: '요리사', de: 'Koch' },
    accentColor: '#f8fafc',
    appearance: { hat: 'chef_hat', outfit: 'apron', outfitColor: '#f8fafc' },
    defaultProp: 'none',
    defaultPose: 'talk',
  },
  {
    id: 'u_teacher',
    pattern: /(giáo viên|thầy giáo|cô giáo|giáo sư|hiệu trưởng|teacher|professor|principal|教師|先生|선생님|교수|lehrer|lehrerin)/i,
    names: { vi: 'Giáo viên', en: 'Teacher', ja: '先生', ko: '선생님', de: 'Lehrer' },
    accentColor: '#14b8a6',
    appearance: { hat: 'none', outfit: 'suit', outfitColor: '#334155' },
    defaultProp: 'clipboard',
    defaultPose: 'talk',
  },
  {
    id: 'u_student',
    pattern: /(học sinh|sinh viên|cậu bé|cô bé|trẻ em|đứa trẻ|em bé|student|child|kid|boy|girl|teen|生徒|学生|子供|학생|아이|소년|schüler|kind|junge|mädchen)/i,
    names: { vi: 'Học sinh / Trẻ em', en: 'Student / Kid', ja: '生徒・子供', ko: '학생 / 아이', de: 'Schüler / Kind' },
    accentColor: '#22c55e',
    appearance: { hat: 'cap', outfit: 'casual', outfitColor: '#22c55e', scale: 0.78 },
    defaultProp: 'none',
    defaultPose: 'walk',
  },
  {
    id: 'u_hacker',
    pattern: /(hacker|tin tặc|lập trình viên|chuyên gia mạng|an ninh mạng|coder|programmer|cyber|ハッカー|해커|hacker)/i,
    names: { vi: 'Hacker / Chuyên gia IT', en: 'Hacker / Tech', ja: 'ハッカー', ko: '해커', de: 'Hacker' },
    accentColor: '#22c55e',
    appearance: { hat: 'beanie', outfit: 'hoodie', outfitColor: '#18181b' },
    defaultProp: 'laptop',
    defaultPose: 'type_computer',
  },
  {
    id: 'u_worker',
    pattern: /(công nhân|thợ xây|thợ máy|kỹ sư|bảo trì|construction worker|mechanic|engineer|作業員|工事|근로자|정비사|bauarbeiter|mechaniker)/i,
    names: { vi: 'Công nhân / Kỹ sư', en: 'Worker', ja: '作業員', ko: '작업자', de: 'Bauarbeiter' },
    accentColor: '#eab308',
    appearance: { hat: 'hardhat', outfit: 'vest', outfitColor: '#ca8a04' },
    defaultProp: 'crowbar',
    defaultPose: 'inspect',
  },
  {
    id: 'u_pilot',
    pattern: /(phi công|cơ trưởng|tiếp viên|thuyền trưởng|pilot|captain|flight attendant|パイロット|機長|조종사|기장|pilot|kapitän)/i,
    names: { vi: 'Cơ trưởng / Phi công', en: 'Pilot / Captain', ja: '機長', ko: '기장', de: 'Kapitän' },
    accentColor: '#3b82f6',
    appearance: { hat: 'police_cap', outfit: 'suit', outfitColor: '#0f172a' },
    defaultProp: 'radio' as any,
    defaultPose: 'talk',
  },
  {
    id: 'u_guard',
    pattern: /(bảo vệ|vệ sĩ|nhân viên an ninh|security guard|bodyguard|bouncer|警備員|경비원|wachmann|sicherheitsdienst)/i,
    names: { vi: 'Nhân viên Bảo vệ', en: 'Security Guard', ja: '警備員', ko: '경비원', de: 'Sicherheitsdienst' },
    accentColor: '#0ea5e9',
    appearance: { hat: 'police_cap', outfit: 'vest', outfitColor: '#1e3a8a' },
    defaultProp: 'baton',
    defaultPose: 'aim_flashlight',
  },
  {
    id: 'u_boss',
    pattern: /(giám đốc|chủ tịch|sếp|tỷ phú|ông chủ|doanh nhân|boss|ceo|manager|executive|billionaire|社長|会長|사장|대표|geschäftsführer|boss)/i,
    names: { vi: 'Giám đốc / Chủ tịch', en: 'Boss / CEO', ja: '社長', ko: '사장', de: 'Chef / Manager' },
    accentColor: '#f59e0b',
    appearance: { hat: 'crown', outfit: 'suit', outfitColor: '#1e293b' },
    defaultProp: 'briefcase',
    defaultPose: 'talk',
  },
  {
    id: 'u_prisoner',
    pattern: /(tù nhân|phạm nhân|tử tù|prisoner|inmate|convict|囚人|수감자|häftling)/i,
    names: { vi: 'Tù nhân', en: 'Inmate', ja: '囚人', ko: '수감자', de: 'Häftling' },
    accentColor: '#f97316',
    appearance: { hat: 'none', outfit: 'casual', outfitColor: '#ea580c' },
    defaultProp: 'none',
    defaultPose: 'cuffed',
  },
  {
    id: 'u_courier',
    pattern: /(shipper|giao hàng|bưu tá|tài xế taxi|tài xế công nghệ|courier|delivery driver|delivery|mailman|postman|taxi driver|paketbote|paketboten|paketfahrer|lieferfahrer|lieferant|taxifahrer|配達員|運転手|배달원|택배기사)/i,
    names: { vi: 'Nhân viên Giao hàng', en: 'Delivery Driver', ja: '配達員', ko: '택배기사', de: 'Paketbote' },
    accentColor: '#d97706',
    appearance: { hat: 'cap', outfit: 'vest', outfitColor: '#92400e' },
    defaultProp: 'package_box',
    defaultPose: 'walk',
  },
  {
    id: 'u_homeowner',
    pattern: /(hausbesitzer|eigentümer|homeowner|landlord|chủ nhà|家主|집주인)/i,
    names: { vi: 'Chủ nhà', en: 'Homeowner', ja: '家主', ko: '집주인', de: 'Hausbesitzer' },
    accentColor: '#ef4444',
    appearance: { hat: 'none', outfit: 'casual', outfitColor: '#dc2626' },
    defaultProp: 'none',
    defaultPose: 'argue',
  },
];

export function extractUniversalCast(
  fullScript: string,
  lang: SupportedLanguage,
  existing: CharacterProfile[],
): CharacterProfile[] {
  const result = [...existing];
  for (const arch of UNIVERSAL_ARCHETYPES) {
    if (arch.pattern.test(fullScript) && !result.some((c) => c.id === arch.id)) {
      result.push({
        id: arch.id,
        name: arch.names[lang],
        role: 'civilian',
        accentColor: arch.accentColor,
        appearance: arch.appearance,
      });
    }
  }
  return result;
}

export function detectUniversalSceneEnhancements(
  text: string,
  header: string,
  resolvedSetting?: string,
): {
  overlayProps: SceneOverlayProp[];
  vehicles: SceneVehicle[];
  signText?: string;
  isFight: boolean;
  isMedical: boolean;
  isFire: boolean;
  isCourt: boolean;
  isHacker: boolean;
} {
  const t = text.toLowerCase();
  const h = header.toLowerCase();
  const overlayProps: SceneOverlayProp[] = [];
  const vehicles: SceneVehicle[] = [];

  const isOutdoorHeader =
    resolvedSetting === 'suburb_neighborhood' ||
    resolvedSetting === 'street_night' ||
    resolvedSetting === 'village' ||
    resolvedSetting === 'forest_road' ||
    resolvedSetting === 'dense_forest' ||
    resolvedSetting === 'park_plaza' ||
    resolvedSetting === 'river_bridge' ||
    resolvedSetting === 'gas_station' ||
    resolvedSetting === 'construction_factory' ||
    resolvedSetting === 'rooftop';

  const isMedical =
    resolvedSetting === 'hospital' ||
    /(bệnh viện|phòng cấp cứu|phòng mổ|bác sĩ|xe cứu thương|bất tỉnh|ngất xỉu|hospital|emergency room|ambulance|clinic|doctor|病院|救急|병원|응급실|krankenhaus|notaufnahme|krankenwagen)/i.test(t);
  const isCourt =
    resolvedSetting === 'courtroom' ||
    /(tòa án|phiên tòa|courtroom|gerichtssaal|vor gericht|gericht in|法廷|법정)/i.test(h) ||
    (!isOutdoorHeader && /(tòa án|phiên tòa|xét xử|thẩm phán|bồi thẩm|courtroom|trial|judge|verdict|法廷|裁判|법정|재판|gerichtssaal|verhandlung)/i.test(t));
  const isSchool =
    resolvedSetting === 'school' ||
    /(trường học|lớp học|sân trường|đại học|school|classroom|university|学校|教室|학교|교실|schule|klassenzimmer)/i.test(t);
  const isPrison =
    resolvedSetting === 'prison' ||
    /(nhà tù|phòng giam|trại giam|song sắt|prison|jail|cell|inmate|刑務所|留置場|교도소|감옥|gefängnis|zelle)/i.test(t);
  const isCafe =
    resolvedSetting === 'restaurant_bar' ||
    /(nhà hàng|quán ăn|quán cà phê|quán bar|restaurant|cafe|coffee|diner|bar|レストラン|カフェ|식당|카페|restaurant|café)/i.test(t);
  const isHacker = /(hacker|máy chủ|phòng máy|mã độc|tấn công mạng|lập trình|server room|cyber|hack|ハッカー|サーバー|해커|서버|hacker|rechenzentrum)/i.test(t);
  const isFire = /(đám cháy|hỏa hoạn|cháy lớn|bốc cháy|ngọn lửa|cứu hỏa|fire|flames|burning|arson|explosion|火災|火事|炎|화재|불길|brand|feuer|flammen|explosion)/i.test(t);
  const isWater =
    resolvedSetting === 'river_bridge' ||
    /(dòng sông|bờ biển|trên cầu|biển cả|con tàu|thuyền|river|bridge|ocean|beach|harbor|boat|ship|川|海|橋|船|강|바다|다리|배|fluss|brücke|meer|hafen|boot|schiff)/i.test(t);
  const isPlane =
    resolvedSetting === 'airport_station' ||
    /(máy bay|khoang hành khách|sân bay|chuyến bay|tàu hỏa|tàu điện|airplane|flight|airport|cabin|train|subway|飛行機|空港|電車|비행기|공항|지하철|flugzeug|flughafen|zug)/i.test(t);
  const isGas =
    resolvedSetting === 'gas_station' ||
    /(trạm xăng|cây xăng|gas station|petrol|fuel|ガソリンスタンド|주유소|tankstelle)/i.test(t);
  const isMurderScene = /(thi thể|án mạng|xác chết|hiện trường vụ án|murder|corpse|dead body|crime scene|遺体|殺人現場|시신|살인 현장|leiche|tatort)/i.test(t);
  const isFight = /(đánh nhau|ẩu đả|xô xát|đấm|tấn công nhau|fight|brawl|punch|assault|殴り合い|乱闘|싸움|난투|폭행|schlägerei|prügeln)/i.test(t);

  // Only attach overlay props when the dedicated full-screen architectural setting isn't already drawing them!
  if (isMedical && resolvedSetting !== 'hospital' && !isOutdoorHeader) overlayProps.push('hospital_bed');
  if (isCourt && resolvedSetting !== 'courtroom' && !isOutdoorHeader) overlayProps.push('judge_bench');
  if (isSchool && resolvedSetting !== 'school' && !isOutdoorHeader) overlayProps.push('school_board');
  if (isPrison && resolvedSetting !== 'prison' && !isOutdoorHeader) overlayProps.push('jail_bars');
  if (isCafe && resolvedSetting !== 'restaurant_bar' && !isOutdoorHeader) overlayProps.push('cafe_table');
  if (isHacker && !isOutdoorHeader) overlayProps.push('hacker_desk');
  if (isFire) overlayProps.push('fire_flames');
  if (isWater && resolvedSetting !== 'river_bridge') overlayProps.push('water_bridge');
  if (isPlane && resolvedSetting !== 'airport_station' && !isOutdoorHeader) overlayProps.push('airplane_cabin');
  if (isGas && resolvedSetting !== 'gas_station') overlayProps.push('gas_pump');
  if (isMurderScene) overlayProps.push('chalk_outline');

  if (/(lieferwagen|aus seinem fahrzeug|delivery van|xe giao hàng|xe tải giao)/i.test(t)) {
    vehicles.push({
      id: `veh-del-${Math.random().toString(36).slice(2, 6)}`,
      type: 'delivery_van',
      startX: -0.18,
      endX: 0.16,
      facing: 'right',
      sirenOn: false,
      headlightsOn: false,
    });
  }

  if (/(xe cứu thương|ambulance|救急車|구급차|krankenwagen|rettungswagen)/i.test(t)) {
    vehicles.push({
      id: `veh-amb-${Math.random().toString(36).slice(2, 6)}`,
      type: 'ambulance',
      startX: -0.22,
      endX: 0.2,
      facing: 'right',
      sirenOn: true,
      headlightsOn: true,
    });
  }
  if (/(xe cứu hỏa|lính cứu hỏa|fire truck|fire engine|消防車|소방차|feuerwehrwagen)/i.test(t)) {
    vehicles.push({
      id: `veh-fire-${Math.random().toString(36).slice(2, 6)}`,
      type: 'fire_truck',
      startX: -0.24,
      endX: 0.18,
      facing: 'right',
      sirenOn: true,
      headlightsOn: true,
    });
  }
  if (/(trực thăng|helicopter|chopper|ヘリコプター|헬기|hubschrauber)/i.test(t)) {
    vehicles.push({
      id: `veh-heli-${Math.random().toString(36).slice(2, 6)}`,
      type: 'helicopter',
      startX: 0.12,
      endX: 0.85,
      facing: 'right',
      sirenOn: true,
      headlightsOn: true,
    });
  }
  if (/(xe taxi|taxi|タクシー|택시)/i.test(t)) {
    vehicles.push({
      id: `veh-taxi-${Math.random().toString(36).slice(2, 6)}`,
      type: 'taxi',
      startX: -0.15,
      endX: 0.3,
      facing: 'right',
      sirenOn: false,
      headlightsOn: true,
    });
  }
  if (/(con tàu|chiếc thuyền|ca nô|boat|ship|yacht|船|ボート|배|보트|boot|schiff)/i.test(t)) {
    vehicles.push({
      id: `veh-boat-${Math.random().toString(36).slice(2, 6)}`,
      type: 'boat',
      startX: 0.18,
      endX: 0.72,
      facing: 'right',
      sirenOn: false,
      headlightsOn: true,
    });
  }

  // Generate clean in-world building signboard when header specifies a named place/venue
  const cleanedHeader = header.replace(/^\d{1,2}:\d{2}(?::\d{2})?\s*[-–—]\s*/, '').trim();
  const isNamedVenue =
    isMedical ||
    isCourt ||
    isSchool ||
    isPrison ||
    isCafe ||
    isPlane ||
    isGas ||
    isHacker ||
    resolvedSetting === 'police_station' ||
    resolvedSetting === 'bank_lobby' ||
    resolvedSetting === 'convenience_store' ||
    resolvedSetting === 'office' ||
    resolvedSetting === 'construction_factory';
  const signText =
    cleanedHeader && cleanedHeader.length >= 3 && isNamedVenue
      ? cleanedHeader.slice(0, 30)
      : undefined;

  return {
    overlayProps,
    vehicles,
    signText,
    isFight,
    isMedical,
    isFire,
    isCourt,
    isHacker,
  };
}

export function buildUniversalSceneActors(
  sceneText: string,
  characters: CharacterProfile[],
  dialogues: string[],
  flags: { isFight: boolean; isMedical: boolean; isFire: boolean; isCourt: boolean; isHacker: boolean },
): SceneActor[] {
  const matched: { char: CharacterProfile; arch: UniversalArchetype }[] = [];
  for (const arch of UNIVERSAL_ARCHETYPES) {
    if (arch.pattern.test(sceneText)) {
      const char = characters.find((c) => c.id === arch.id);
      if (char) matched.push({ char, arch });
    }
  }

  if (matched.length === 0) return [];

  const actors: SceneActor[] = [];
  matched.slice(0, 3).forEach(({ char, arch }, i) => {
    const isLeft = i === 0;
    let startPose: StickmanPose = arch.defaultPose;
    let endPose: StickmanPose = arch.defaultPose;
    let prop: HeldProp = arch.defaultProp === ('radio' as any) ? 'none' : arch.defaultProp;

    if (flags.isFight) {
      startPose = 'run';
      endPose = 'fight';
    } else if (flags.isFire && arch.id === 'u_firefighter') {
      startPose = 'aim_gun';
      endPose = 'aim_gun';
      prop = 'fire_hose';
    } else if (flags.isCourt && arch.id === 'u_judge') {
      startPose = 'podium_speak';
      endPose = 'podium_speak';
      prop = 'gavel';
    } else if (flags.isHacker && arch.id === 'u_hacker') {
      startPose = 'type_computer';
      endPose = 'type_computer';
      prop = 'laptop';
    }

    actors.push({
      id: `uact-${i}-${Math.random().toString(36).slice(2, 6)}`,
      characterId: char.id,
      startX: isLeft ? 0.22 : i === 1 ? 0.68 : 0.48,
      endX: isLeft ? 0.38 : i === 1 ? 0.6 : 0.5,
      facing: isLeft ? 'right' : 'left',
      startPose,
      endPose,
      prop,
      dialogue: dialogues[i],
      dialogueStart: 1.0 + i * 2.4,
      dialogueDuration: 3.6,
      alertIcon: flags.isFight || flags.isFire ? '!' : 'none',
    });
  });

  // If medical scene with doctor and no patient yet, add a patient lying down!
  if (flags.isMedical && actors.length === 1) {
    const patient = characters.find((c) => c.id !== actors[0].characterId);
    if (patient) {
      actors.push({
        id: `upat-${Math.random().toString(36).slice(2, 6)}`,
        characterId: patient.id,
        startX: 0.66,
        endX: 0.66,
        facing: 'left',
        startPose: 'fallen',
        endPose: 'fallen',
        prop: 'none',
        alertIcon: '!',
      });
    }
  }

  return actors;
}
