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
    <main className="dv-screen">
      <div className="dv-shell max-w-4xl">
        <button onClick={onBack} className="dv-back">← Về menu chính</button>
        <header className="mt-7 border-b border-[#b9a681] pb-5">
          <p className="dv-eyebrow">Kho lưu trữ triều đình</p>
          <h1 className="dv-heading mt-2">Tải chiến dịch</h1>
          <p className="dv-subtitle mt-2">Tiếp tục một ván chơi đã được lưu trên thiết bị này.</p>
        </header>
        {saves.length === 0 ? (
          <section className="dv-panel mt-7 px-6 py-12 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-[#b9a681] text-2xl text-[#8a785d]">卷</div>
            <h2 className="dv-panel-title mt-4">Chưa có chiến dịch được lưu</h2>
            <p className="dv-subtitle mt-2">Khi lưu trò chơi, hồ sơ chiến dịch sẽ xuất hiện tại đây.</p>
            <button onClick={onBack} className="dv-btn dv-btn-primary mt-6">Trở về menu</button>
          </section>
        ) : (
          <ul className="mt-6 space-y-3">
            {saves.map((slot) => (
              <li key={slot.id} className="dv-panel flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md border border-[#b9a681] bg-[#e9dfc7] text-xl text-[#963f32]">冊</div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-serif text-xl font-bold text-[#332b20]">{slot.name}</p>
                  <p className="mt-1 text-xs text-[#685943]">
                    {NATION_LABEL[slot.playerNation as NationId] ?? slot.playerNation} <span className="mx-1 text-[#b18a4e]">·</span>
                    Năm {slot.year} <span className="mx-1 text-[#b18a4e]">·</span>
                    {new Date(slot.savedAt).toLocaleString('vi-VN')}
                  </p>
                </div>
                <div className="flex shrink-0 gap-2">
                  <button onClick={() => { const state = loadGame(slot.id); if (state) onLoad(state); }} className="dv-btn dv-btn-primary">Tải ván</button>
                  <button onClick={() => { if (window.confirm('Bạn có chắc muốn xóa bản lưu này?')) { deleteSave(slot.id); setSaves(listSaves()); } }} className="dv-btn dv-btn-danger">Xóa</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  );
}
