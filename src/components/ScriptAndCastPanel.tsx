import {
  FileText,
  Loader2,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
  Wand2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { estimateSceneCount } from '../services/scriptAnalyzer';
import type {
  AISettings,
  CharacterHat,
  CharacterOutfit,
  CharacterProfile,
  CharacterRole,
  CrimeCaseProject,
} from '../types/storyboard';

interface Props {
  project: CrimeCaseProject;
  aiSettings: AISettings;
  analyzing: boolean;
  onRawScriptChange: (script: string) => void;
  onAnalyzeScript: () => void;
  onResetProject: () => void;
  onOpenAiSettings: () => void;
  onUpdateCharacters: (chars: CharacterProfile[]) => void;
}

const ROLE_LABELS: Record<CharacterRole, string> = {
  police: 'Cảnh sát (Police)',
  swat: 'Đặc nhiệm SWAT',
  detective: 'Thám tử / Điều tra',
  ranger: 'Kiểm lâm (Ranger)',
  rescue: 'Đội Cứu hộ (Rescue)',
  official: 'Nghị sĩ / Đại diện (Official)',
  reporter: 'Phóng viên / Báo chí',
  civilian: 'Dân thường / Gia đình',
  villager: 'Dân làng',
  suspect: 'Nghi phạm (Suspect)',
  victim: 'Nạn nhân / Người đàn ông',
  witness: 'Nhân chứng',
};

const ROLE_COLORS: Record<CharacterRole, string> = {
  police: '#3b82f6',
  swat: '#2563eb',
  detective: '#f59e0b',
  ranger: '#84cc16',
  rescue: '#f97316',
  official: '#2563eb',
  reporter: '#06b6d4',
  civilian: '#10b981',
  villager: '#eab308',
  suspect: '#ef4444',
  victim: '#10b981',
  witness: '#14b8a6',
};

export function ScriptAndCastPanel({
  project,
  aiSettings,
  analyzing,
  onRawScriptChange,
  onAnalyzeScript,
  onResetProject,
  onOpenAiSettings,
  onUpdateCharacters,
}: Props) {
  const [tab, setTab] = useState<'script' | 'cast'>('script');
  const estScenes = useMemo(() => estimateSceneCount(project.rawScript), [project.rawScript]);

  const handleAddChar = () => {
    const newChar: CharacterProfile = {
      id: `char_${Math.random().toString(36).slice(2, 7)}`,
      name: `Nhân vật #${project.characters.length + 1}`,
      role: 'civilian',
      accentColor: '#3b82f6',
      hasMask: false,
    };
    onUpdateCharacters([...project.characters, newChar]);
  };

  const handleCharChange = (id: string, patch: Partial<CharacterProfile>) => {
    onUpdateCharacters(
      project.characters.map((c) => {
        if (c.id !== id) return c;
        const next = { ...c, ...patch };
        if (patch.role && !patch.accentColor) {
          next.accentColor = ROLE_COLORS[patch.role];
        }
        return next;
      }),
    );
  };

  const handleDeleteChar = (id: string) => {
    if (project.characters.length <= 1) return;
    onUpdateCharacters(project.characters.filter((c) => c.id !== id));
  };

  return (
    <aside className="flex h-full w-full flex-col border-r border-slate-800/90 bg-[#0c1220] lg:w-[350px] lg:shrink-0">
      {/* Tabs */}
      <div className="grid grid-cols-2 border-b border-slate-800 bg-[#090e1a] p-1.5">
        <button
          onClick={() => setTab('script')}
          className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition ${
            tab === 'script'
              ? 'bg-slate-800 text-white shadow'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <FileText className="h-3.5 w-3.5 text-blue-400" /> Nhập Kịch bản
        </button>
        <button
          onClick={() => setTab('cast')}
          className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition ${
            tab === 'cast'
              ? 'bg-slate-800 text-white shadow'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Users className="h-3.5 w-3.5 text-amber-400" /> Nhân vật ({project.characters.length})
        </button>
      </div>

      {tab === 'script' ? (
        <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-3.5">
          {/* Script textarea */}
          <div className="flex flex-1 flex-col">
            <div className="mb-1.5 flex items-center justify-between gap-1">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Kịch bản (VI / EN / 日本語 / 한국어 / DE)
              </label>
              <button
                onClick={onOpenAiSettings}
                className="flex items-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-2 py-0.5 text-[10px] font-semibold text-blue-300 hover:border-blue-500"
              >
                <Sparkles className="h-3 w-3" />
                {aiSettings.provider === 'local'
                  ? 'Offline (0 token)'
                  : aiSettings.provider === 'gemini'
                    ? 'Gemini Siêu nén'
                    : 'OpenAI/Ollama'}
              </button>
            </div>
            <textarea
              value={project.rawScript}
              onChange={(e) => onRawScriptChange(e.target.value)}
              placeholder={`Dán toàn bộ kịch bản bất kỳ vào đây (không giới hạn số cảnh)...\n\nHỗ trợ mọi định dạng:\n• [00:00 - Địa điểm] + đoạn mô tả\n• Cảnh 1: ... / Scene 1: ...\n• Hội thoại dạng Tên: "Lời nói"\n• Đoạn văn kể chuyện tự do (tự tách thành từng phân cảnh)`}
              className="min-h-[340px] flex-1 resize-none rounded-xl border border-slate-700/80 bg-[#070b14] p-3 text-xs leading-relaxed text-slate-100 placeholder-slate-500 focus:border-blue-500 focus:outline-none"
            />
            <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400">
              <span>
                {estScenes > 0 ? (
                  <>
                    Phát hiện: <strong className="text-blue-300">{estScenes} phân cảnh</strong> (tạo đủ 100%)
                  </>
                ) : (
                  'Chưa có nội dung kịch bản'
                )}
              </span>
              {(project.rawScript.trim() || project.scenes.length > 0) && (
                <button
                  onClick={onResetProject}
                  className="flex items-center gap-1 rounded-md border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[11px] font-semibold text-amber-300 hover:bg-amber-500/20"
                  title="Xóa kịch bản & toàn bộ cảnh cũ để làm kịch bản mới"
                >
                  <RotateCcw className="h-3 w-3" /> Reset kịch bản mới
                </button>
              )}
            </div>
          </div>

          <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-[11px] leading-snug text-emerald-200/90">
            {aiSettings.provider === 'local' ? (
              <>
                <strong>Siêu tiết kiệm (0 token):</strong> Engine cục bộ tự dựng đủ toàn bộ kịch bản. Khi cần AI hiểu sâu hơn hoặc vẽ cảnh hiếm, bấm nút <strong>AI</strong> trên góc phải.
              </>
            ) : (
              <>
                <strong>Chế độ AI nén (-75% token):</strong> Chỉ gửi kịch bản đánh số và nhận JSON mã ngắn, không lặp lại lời dẫn, tự chia lô cho kịch bản dài.
              </>
            )}
          </div>

          {/* Analyze button */}
          <button
            onClick={onAnalyzeScript}
            disabled={analyzing || !project.rawScript.trim()}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-3 text-sm font-bold text-white shadow-lg shadow-blue-600/20 transition hover:from-blue-500 hover:to-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {analyzing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Đang đọc hiểu & dựng đủ cảnh...
              </>
            ) : (
              <>
                <Wand2 className="h-4 w-4" /> Phân tích & Tạo Video Stickman
              </>
            )}
          </button>
        </div>
      ) : (
        <div className="flex flex-1 flex-col gap-2.5 overflow-y-auto p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Danh sách nhân vật
            </span>
            <button
              onClick={handleAddChar}
              className="flex items-center gap-1 rounded-lg bg-blue-600/20 px-2.5 py-1 text-xs font-semibold text-blue-300 hover:bg-blue-600/30"
            >
              <UserPlus className="h-3.5 w-3.5" /> Thêm
            </button>
          </div>

          {project.characters.length === 0 && (
            <div className="rounded-xl border border-dashed border-slate-800 p-4 text-center text-xs text-slate-500">
              Dán kịch bản ở tab bên cạnh rồi bấm Phân tích để tự tạo nhân vật, hoặc bấm Thêm để tự tạo thủ công.
            </div>
          )}

          {project.characters.map((ch) => (
            <div
              key={ch.id}
              className="space-y-2 rounded-xl border border-slate-800 bg-slate-900/60 p-3"
            >
              <div className="flex items-center gap-2">
                <span
                  className="h-3 w-3 shrink-0 rounded-full"
                  style={{ backgroundColor: ch.accentColor }}
                />
                <input
                  type="text"
                  value={ch.name}
                  onChange={(e) => handleCharChange(ch.id, { name: e.target.value })}
                  className="flex-1 rounded-md border border-slate-700/80 bg-slate-950 px-2 py-1 text-xs font-semibold text-white focus:border-blue-500 focus:outline-none"
                />
                <button
                  onClick={() => handleDeleteChar(ch.id)}
                  className="rounded p-1 text-slate-500 hover:bg-slate-800 hover:text-red-400"
                  title="Xóa nhân vật"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={ch.role}
                  onChange={(e) =>
                    handleCharChange(ch.id, { role: e.target.value as CharacterRole })
                  }
                  className="flex-1 rounded-md border border-slate-700/80 bg-slate-950 px-2 py-1 text-xs text-slate-200 focus:border-blue-500 focus:outline-none"
                >
                  {Object.entries(ROLE_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
                {ch.role === 'suspect' && (
                  <label className="flex cursor-pointer items-center gap-1 text-[11px] text-slate-300">
                    <input
                      type="checkbox"
                      checked={Boolean(ch.hasMask)}
                      onChange={(e) => handleCharChange(ch.id, { hasMask: e.target.checked })}
                      className="rounded border-slate-600 accent-red-500"
                    />
                    Mặt nạ
                  </label>
                )}
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <select
                  value={ch.appearance?.hat || 'none'}
                  onChange={(e) =>
                    handleCharChange(ch.id, {
                      appearance: { ...ch.appearance, hat: e.target.value as CharacterHat },
                    })
                  }
                  className="rounded-md border border-slate-700/80 bg-slate-950 px-1.5 py-1 text-[11px] text-slate-300"
                  title="Mũ / Tóc / Phụ kiện đầu"
                >
                  <option value="none">Mũ: Theo vai trò</option>
                  <option value="doctor_headband">Băng trán Bác sĩ</option>
                  <option value="chef_hat">Mũ Đầu bếp</option>
                  <option value="hardhat">Mũ Bảo hộ công trường</option>
                  <option value="rescue_helmet">Mũ Cứu hỏa / Cứu hộ</option>
                  <option value="police_cap">Mũ Cảnh sát / Phi công</option>
                  <option value="tactical_helmet">Mũ Chiến thuật SWAT</option>
                  <option value="cap">Mũ lưỡi trai</option>
                  <option value="beanie">Mũ len (Hacker/Trộm)</option>
                  <option value="mask">Mặt nạ trùm đầu</option>
                  <option value="fedora">Mũ Thám tử</option>
                  <option value="hair_long">Tóc dài (Nữ)</option>
                  <option value="hijab">Khăn trùm đầu</option>
                  <option value="crown">Vương miện / Sếp</option>
                </select>
                <select
                  value={ch.appearance?.outfit || 'casual'}
                  onChange={(e) =>
                    handleCharChange(ch.id, {
                      appearance: { ...ch.appearance, outfit: e.target.value as CharacterOutfit },
                    })
                  }
                  className="rounded-md border border-slate-700/80 bg-slate-950 px-1.5 py-1 text-[11px] text-slate-300"
                  title="Trang phục"
                >
                  <option value="casual">Đồ: Mặc định</option>
                  <option value="suit">Vest công sở / Luật sư</option>
                  <option value="lab_coat">Áo Blouse Bác sĩ</option>
                  <option value="robe">Áo choàng Thẩm phán</option>
                  <option value="firefighter">Đồ Lính cứu hỏa</option>
                  <option value="apron">Tạp dề Đầu bếp</option>
                  <option value="vest">Áo phản quang / Bảo vệ</option>
                  <option value="hoodie">Áo Hoodie</option>
                </select>
              </div>
            </div>
          ))}

          <button
            onClick={handleAddChar}
            className="mt-1 flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-700 py-2.5 text-xs font-semibold text-slate-400 hover:border-blue-500/60 hover:text-blue-300"
          >
            <Plus className="h-4 w-4" /> Thêm nhân vật mới
          </button>
        </div>
      )}
    </aside>
  );
}
