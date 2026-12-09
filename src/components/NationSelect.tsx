import { useState } from 'react';
import { NATIONS } from '@/game/data/nations';
import { hexColor } from '@/game/selectors';
import type { CampaignEra, GameDifficulty, GameMode, NationId } from '@/game/types';

interface Props {
  onStart: (nation: NationId, mode: GameMode, era: CampaignEra, difficulty: GameDifficulty) => void;
  onBack: () => void;
  hasSaves: boolean;
  onLoadGame: () => void;
}

export default function NationSelect({ onStart, onBack, hasSaves, onLoadGame }: Props) {
  const [picked, setPicked] = useState<NationId>('daiviet');
  const [mode, setMode] = useState<GameMode>('historical');
  const [era, setEra] = useState<CampaignEra>(1428);
  const [difficulty, setDifficulty] = useState<GameDifficulty>('normal');
  const playableNations = NATIONS.filter((nation) => nation.id !== 'minh');
  const selected = playableNations.find((nation) => nation.id === picked) ?? playableNations[0];

  return (
    <main className="dv-screen">
      <div className="dv-shell">
        <button onClick={onBack} className="dv-back">← Về menu chính</button>
        <header className="mt-7 border-b border-[#b9a681] pb-5">
          <p className="dv-eyebrow">Thiết lập quốc gia và thời cuộc</p>
          <h1 className="dv-heading mt-2">Thiết lập chiến dịch</h1>
          <p className="dv-subtitle mt-2">Chọn niên đại, thể thức và quốc gia trước khi bước vào triều chính. Nhà Minh vẫn hiện diện trên bản đồ với vai trò thế lực NPC, không thể chọn làm quốc gia khởi đầu.</p>
        </header>

        <section className="mt-6">
          <h2 className="dv-panel-title">01 · Thời điểm khởi đầu</h2>
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            <button aria-pressed={era === 1428} onClick={() => setEra(1428)} className="dv-option">
              <span className="dv-card-label">Khởi nghiệp vương triều</span>
              <span className="mt-2 block font-serif text-2xl font-bold">1428 · Lê Thái Tổ</span>
              <span className="mt-2 block text-sm leading-6 text-[#685943]">Đất nước vừa giành độc lập. Triều đình cần khôi phục sản xuất, ổn định dân cư và xây dựng lại bộ máy cai trị.</span>
            </button>
            <button aria-pressed={era === 1460} onClick={() => setEra(1460)} className="dv-option">
              <span className="dv-card-label">Mở đầu thời kỳ cải cách</span>
              <span className="mt-2 block font-serif text-2xl font-bold">1460 · Lê Thánh Tông</span>
              <span className="mt-2 block text-sm leading-6 text-[#685943]">Bắt đầu từ khi Lê Thánh Tông lên ngôi; cải cách quan chế và hành chính sẽ tiến triển theo thời gian.</span>
            </button>
          </div>
        </section>

        <section className="mt-8">
          <h2 className="dv-panel-title">02 · Thể thức chiến dịch</h2>
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            <button aria-pressed={mode === 'historical'} onClick={() => setMode('historical')} className="dv-option">
              <span className="text-2xl" aria-hidden="true">📜</span>
              <span className="mt-2 block text-lg font-bold">Theo dòng lịch sử</span>
              <span className="mt-1 block text-sm leading-6 text-[#685943]">Các mốc lịch sử xuất hiện theo niên đại. Quyết sách của bạn có thể tạo ra những nhánh diễn biến khác.</span>
            </button>
            <button aria-pressed={mode === 'sandbox'} onClick={() => setMode('sandbox')} className="dv-option">
              <span className="text-2xl" aria-hidden="true">🌏</span>
              <span className="mt-2 block text-lg font-bold">Tự do kiến quốc</span>
              <span className="mt-1 block text-sm leading-6 text-[#685943]">Không ép buộc sự kiện lịch sử. Các quốc gia tự phát triển, kết giao và tranh chấp.</span>
            </button>
          </div>
        </section>

        <section className="mt-8">
          <h2 className="dv-panel-title">03 · Mức độ thử thách</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {([['easy','Dễ · Kinh tế dễ thở'],['normal','Thường · Cân bằng'],['hard','Khó · AI quyết liệt']] as [GameDifficulty,string][]).map(([value,label]) => (
              <button key={value} aria-pressed={difficulty === value} onClick={() => setDifficulty(value)} className={`dv-btn ${difficulty === value ? 'dv-btn-primary' : 'dv-btn-secondary'}`}>{label}</button>
            ))}
          </div>
        </section>

        <div className="dv-divider my-8" />
        <section>
          <h2 className="dv-panel-title">04 · Chọn quốc gia có thể điều khiển</h2>
          <p className="dv-subtitle mt-1">Mỗi nước có vị thế, nguồn lực và thử thách riêng.</p>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {playableNations.map((n) => {
              const active = n.id === picked;
              return (
                <button key={n.id} aria-pressed={active} onClick={() => setPicked(n.id)} className="dv-option">
                  <div className="flex items-center gap-3">
                    <span className="h-4 w-4 rounded-sm border border-[#4a3826] shadow-inner" style={{ backgroundColor: hexColor(n.id) }} />
                    <span className="font-serif text-xl font-bold">{n.name}</span>
                    {n.id === 'daiviet' && <span className="ml-auto rounded bg-[#526d45] px-2 py-1 text-[10px] font-bold tracking-wider text-white">ĐỀ XUẤT</span>}
                    {active && <span className="ml-auto text-xs font-bold text-[#526d45]">{n.id === 'daiviet' ? '' : 'ĐÃ CHỌN'}</span>}
                  </div>
                  <p className="mt-2 text-sm leading-6 text-[#685943]">{n.description}</p>
                  <div className="mt-3 grid grid-cols-3 gap-2 border-t border-[#d6c6a3] pt-3 text-xs text-[#685943]">
                    <span><strong className="block text-[#332b20]">Quân lực</strong>{n.base.army}</span>
                    <span><strong className="block text-[#332b20]">Thủy quân</strong>{n.base.navy}</span>
                    <span><strong className="block text-[#332b20]">Ổn định</strong>{n.base.stability}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        <footer className="dv-panel mt-8 flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="dv-card-label">Lựa chọn hiện tại</p>
            <p className="mt-1 font-serif text-lg font-bold">{selected.name} · {era} · {mode === 'historical' ? 'Theo lịch sử' : 'Tự do'}</p>
            <p className="text-xs text-[#685943]">Độ khó: {difficulty === 'easy' ? 'Dễ' : difficulty === 'normal' ? 'Thường' : 'Khó'}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {hasSaves && <button onClick={onLoadGame} className="dv-btn dv-btn-secondary">Tải ván đã lưu</button>}
            <button onClick={() => onStart(picked, mode, era, difficulty)} className="dv-btn dv-btn-primary">Bắt đầu năm {era}</button>
          </div>
        </footer>
      </div>
    </main>
  );
}
