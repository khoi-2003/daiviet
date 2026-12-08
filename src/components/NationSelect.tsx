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
  const selected = NATIONS.find((n) => n.id === picked)!;

  return (
    <div className="min-h-screen bg-[#e6d8b5] text-[#3b2d1c] font-serif">
      <div className="max-w-5xl mx-auto px-6 py-10">
        <button
          onClick={onBack}
          className="text-sm underline text-[#6b543c] hover:text-[#3b2d1c] transition-colors"
        >
          ← Về menu chính
        </button>
        <h1 className="mt-4 text-4xl font-bold tracking-wide">Thiết lập chiến dịch</h1>
        <p className="mt-2 text-[#6b543c]">Chọn thời điểm lịch sử, luật chơi và độ khó trước khi bước vào chiến dịch.</p>

        <section className="mt-6 rounded-lg border-2 border-[#c4ab7a] bg-[#eee3c8] p-4">
          <h2 className="text-lg font-bold">Chọn thời đại khởi đầu</h2>
          <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-3">
            <button onClick={() => setEra(1428)} className={`rounded-lg border-2 p-4 text-left ${era === 1428 ? 'border-[#8b5a2b] bg-[#f7efd9] shadow' : 'border-[#c4ab7a] bg-[#e6d8b5]'}`}>
              <span className="font-bold text-lg">1428 · Lê Thái Tổ</span><p className="mt-1 text-sm text-[#6b543c]">Đất nước vừa giành độc lập, triều đình đang gây dựng lại bộ máy và ổn định xã tắc.</p>
            </button>
            <button onClick={() => setEra(1460)} className={`rounded-lg border-2 p-4 text-left ${era === 1460 ? 'border-[#8b5a2b] bg-[#f7efd9] shadow' : 'border-[#c4ab7a] bg-[#e6d8b5]'}`}>
              <span className="font-bold text-lg">1460 · Lê Thánh Tông</span><p className="mt-1 text-sm text-[#6b543c]">Bắt đầu khi Lê Thánh Tông lên ngôi; cải cách Lục bộ và bản đồ Hồng Đức sẽ đến theo tiến trình sau đó.</p>
            </button>
          </div>
        </section>

        <section className="mt-6 rounded-lg border-2 border-[#c4ab7a] bg-[#eee3c8] p-4">
          <h2 className="text-lg font-bold">Chọn chế độ chơi</h2>
          <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-3">
            <button onClick={() => setMode('historical')} className={`rounded-lg border-2 p-4 text-left transition-all ${mode === 'historical' ? 'border-[#8b5a2b] bg-[#f7efd9] shadow' : 'border-[#c4ab7a] bg-[#e6d8b5]'}`}>
              <span className="font-bold text-lg">📜 Theo lịch sử</span>
              <p className="mt-1 text-sm text-[#6b543c]">Các mốc lớn diễn ra theo niên đại. Bạn vẫn được chọn quyết sách để tạo nhánh lịch sử khác.</p>
            </button>
            <button onClick={() => setMode('sandbox')} className={`rounded-lg border-2 p-4 text-left transition-all ${mode === 'sandbox' ? 'border-[#8b5a2b] bg-[#f7efd9] shadow' : 'border-[#c4ab7a] bg-[#e6d8b5]'}`}>
              <span className="font-bold text-lg">🌏 Tự do</span>
              <p className="mt-1 text-sm text-[#6b543c]">Không ép buộc sự kiện lịch sử. Các quốc gia tự phát triển, kết giao, tranh chấp và thay đổi cục diện.</p>
            </button>
          </div>
        </section>
        <section className="mt-5 rounded-lg border-2 border-[#c4ab7a] bg-[#eee3c8] p-4">
          <h2 className="text-lg font-bold">Độ khó chiến dịch</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {([['easy','Dễ · Kinh tế dễ thở'],['normal','Thường · Cân bằng'],['hard','Khó · AI quyết liệt']] as [GameDifficulty,string][]).map(([value,label]) => <button key={value} onClick={() => setDifficulty(value)} className={`rounded border px-4 py-2 text-sm ${difficulty === value ? 'border-[#8b5a2b] bg-[#7d9b5e] text-white' : 'border-[#c4ab7a] bg-[#f7efd9]'}`}>{label}</button>)}
          </div>
        </section>
        <h2 className="mt-8 text-2xl font-bold">Chọn quốc gia</h2>
        <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
          {NATIONS.map((n) => {
            const active = n.id === picked;
            return (
              <button
                key={n.id}
                onClick={() => setPicked(n.id)}
                className={`text-left rounded-lg border-2 p-4 transition-all duration-200 ${
                  active
                    ? 'border-[#8b5a2b] shadow-lg bg-[#f0e6cf]'
                    : 'border-[#c4ab7a] bg-[#eee3c8] hover:border-[#8b5a2b] hover:shadow'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span
                    className="inline-block w-4 h-4 rounded-sm border border-[#4a3826]"
                    style={{ backgroundColor: hexColor(n.id) }}
                  />
                  <span className="text-lg font-semibold">{n.name}</span>
                  {n.id === 'daiviet' && (
                    <span className="ml-auto text-xs px-2 py-0.5 rounded bg-[#7d9b5e] text-white">
                      Đề xuất
                    </span>
                  )}
                </div>
                <p className="mt-2 text-sm text-[#6b543c] leading-relaxed">{n.description}</p>
                <div className="mt-3 grid grid-cols-3 gap-2 text-xs text-[#6b543c]">
                  <span>Quân: {n.base.army}</span>
                  <span>Thuyền: {n.base.navy}</span>
                  <span>Ổn định: {n.base.stability}</span>
                </div>
              </button>
            );
          })}
        </div>

        <div className="mt-8 flex items-center gap-4">
          <button
            onClick={() => onStart(picked, mode, era, difficulty)}
            className="px-8 py-3 rounded bg-[#7d9b5e] text-white font-semibold tracking-wide hover:bg-[#6a8550] transition-colors shadow"
          >
            Bắt đầu chiến dịch năm {era} ({mode === 'historical' ? 'Theo lịch sử' : 'Tự do'})
          </button>
          {hasSaves && (
            <button
              onClick={onLoadGame}
              className="px-6 py-3 rounded border border-[#8b5a2b] text-[#6b543c] hover:bg-[#eee3c8] transition-colors"
            >
              Tải ván đã lưu
            </button>
          )}
        </div>

        <p className="mt-4 text-xs text-[#8a7355]">
          Đã chọn: <strong>{selected.name}</strong> — {selected.description}
        </p>
      </div>
    </div>
  );
}
