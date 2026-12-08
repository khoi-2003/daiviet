import { useEffect, useState } from 'react';
import { listSaves, loadGame, deleteSave } from '@/game/systems/save';
import type { SaveSlot } from '@/game/systems/save';
import { NATION_LABEL } from '@/game/theme';
import type { GameState, NationId } from '@/game/types';

interface Props {
  onLoad: (state: GameState) => void;
  onBack: () => void;
}

export default function LoadGameScreen({ onLoad, onBack }: Props) {
  const [saves, setSaves] = useState<SaveSlot[]>([]);

  useEffect(() => {
    setSaves(listSaves());
  }, []);

  return (
    <div className="min-h-screen bg-[#e6d8b5] text-[#3b2d1c] font-serif">
      <div className="max-w-3xl mx-auto px-6 py-10">
        <button
          onClick={onBack}
          className="text-sm underline text-[#6b543c] hover:text-[#3b2d1c] transition-colors"
        >
          ← Về menu chính
        </button>
        <h1 className="mt-4 text-3xl font-bold">Tải ván đã lưu</h1>

        {saves.length === 0 ? (
          <p className="mt-6 text-[#6b543c]">Chưa có ván nào được lưu trên máy này.</p>
        ) : (
          <ul className="mt-6 space-y-3">
            {saves.map((slot) => (
              <li
                key={slot.id}
                className="flex items-center gap-4 rounded border border-[#c4ab7a] bg-[#f0e6cf] px-4 py-3"
              >
                <div className="flex-1">
                  <p className="font-semibold">{slot.name}</p>
                  <p className="text-sm text-[#6b543c]">
                    {NATION_LABEL[slot.playerNation as NationId]} — năm {slot.year} —{' '}
                    {new Date(slot.savedAt).toLocaleString('vi-VN')}
                  </p>
                </div>
                <button
                  onClick={() => {
                    const state = loadGame(slot.id);
                    if (state) onLoad(state);
                  }}
                  className="px-4 py-2 rounded bg-[#7d9b5e] text-white hover:bg-[#6a8550] transition-colors"
                >
                  Tải
                </button>
                <button
                  onClick={() => {
                    deleteSave(slot.id);
                    setSaves(listSaves());
                  }}
                  className="px-4 py-2 rounded border border-[#b0492f] text-[#b0492f] hover:bg-[#f3d9d0] transition-colors"
                >
                  Xoá
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
