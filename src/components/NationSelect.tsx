import { useState } from 'react';
import { NATIONS } from '@/game/data/nations';
import { hexColor } from '@/game/selectors';
import type { NationId } from '@/game/types';

interface Props {
  onStart: (nation: NationId) => void;
  onBack: () => void;
  hasSaves: boolean;
  onLoadGame: () => void;
}

export default function NationSelect({ onStart, onBack, hasSaves, onLoadGame }: Props) {
  const [picked, setPicked] = useState<NationId>('daiviet');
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
        <h1 className="mt-4 text-4xl font-bold tracking-wide">Chọn quốc gia</h1>
        <p className="mt-2 text-[#6b543c]">Năm 1428 — bảng phương vị Đông Nam Á sau khi quân Minh rút.</p>

        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-4">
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
            onClick={() => onStart(picked)}
            className="px-8 py-3 rounded bg-[#7d9b5e] text-white font-semibold tracking-wide hover:bg-[#6a8550] transition-colors shadow"
          >
            Bắt đầu chiến dịch năm 1428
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
