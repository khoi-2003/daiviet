import { NATION_LABEL } from '@/game/theme';

interface Props {
  onNewGame: () => void;
  onLoadGame: () => void;
  hasSaves: boolean;
}

export default function MainMenu({ onNewGame, onLoadGame, hasSaves }: Props) {
  return (
    <div className="min-h-screen bg-[#e6d8b5] text-[#3b2d1c] font-serif relative overflow-hidden">
      <div
        className="absolute inset-0 pointer-events-none opacity-40"
        style={{
          background:
            'radial-gradient(circle at 20% 20%, rgba(139,90,43,0.15) 0%, transparent 40%), radial-gradient(circle at 80% 70%, rgba(125,155,94,0.18) 0%, transparent 45%)',
        }}
      />
      <div className="relative max-w-3xl mx-auto px-6 py-24 text-center">
        <p className="text-sm tracking-[0.3em] text-[#8a7355] uppercase">Chiến thuật lịch sử · Thế giới mở</p>
        <h1 className="mt-4 text-6xl font-bold tracking-wide">Đại Việt 1428</h1>
        <p className="mt-6 text-lg text-[#6b543c] leading-relaxed max-w-xl mx-auto">
          Năm Mậu Thân 1428, Lê Lợi lên ngôi sau thắng lợi Lam Sơn. Bạn có thể viết tiếp lịch sử hoặc tự tạo
          một dòng thời gian hoàn toàn mới cho Đại Việt và các vương quốc lân cận.
        </p>
        <div className="mt-12 flex flex-col items-center gap-4">
          <button
            onClick={onNewGame}
            className="w-72 px-8 py-4 rounded bg-[#7d9b5e] text-white text-lg font-semibold tracking-wide hover:bg-[#6a8550] hover:shadow-lg transition-all"
          >
            Chiến dịch mới
          </button>
          <button
            onClick={onLoadGame}
            disabled={!hasSaves}
            className="w-72 px-8 py-4 rounded border-2 border-[#8b5a2b] text-[#6b543c] text-lg font-semibold tracking-wide hover:bg-[#eee3c8] transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Tải ván đã lưu
          </button>
        </div>
        <p className="mt-12 text-xs text-[#8a7355]">
          {NATION_LABEL.daiviet} · Nhà Minh · Lan Xang · Khmer · Champa
        </p>
      </div>
    </div>
  );
}
