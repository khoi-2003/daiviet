interface Props {
  onNewGame: () => void;
  onLoadGame: () => void;
  hasSaves: boolean;
}

export default function MainMenu({ onNewGame, onLoadGame, hasSaves }: Props) {
  return (
    <main className="dv-screen relative isolate overflow-hidden">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-[.16]" style={{ backgroundImage: 'linear-gradient(rgba(95,72,42,.12) 1px, transparent 1px), linear-gradient(90deg, rgba(95,72,42,.08) 1px, transparent 1px)', backgroundSize: '34px 34px', maskImage: 'linear-gradient(to bottom, black, transparent 82%)' }} />
      <div aria-hidden="true" className="pointer-events-none absolute -left-28 top-24 h-80 w-80 rounded-full border border-[#9c875f]/30" />
      <div aria-hidden="true" className="pointer-events-none absolute -left-16 top-36 h-56 w-56 rounded-full border border-[#9c875f]/25" />
      <div className="relative mx-auto flex min-h-screen w-full max-w-5xl flex-col items-center justify-center px-6 py-16 text-center">
        <div className="mb-7 flex items-center gap-3">
          <span className="h-px w-12 bg-[#a78a58]" />
          <p className="dv-eyebrow">Quốc sử · Chiến lược · Triều chính</p>
          <span className="h-px w-12 bg-[#a78a58]" />
        </div>
        <div className="mb-6 flex h-24 w-24 items-center justify-center rounded-full border border-[#a78a58] bg-[#f6f0e2]/70 shadow-[0_8px_28px_rgba(54,42,25,.12)]">
          <div className="flex h-[76px] w-[76px] items-center justify-center rounded-full border border-[#b9a681] text-4xl text-[#963f32]" aria-hidden="true">大</div>
        </div>
        <p className="dv-eyebrow">Đại Việt · Khởi đầu năm 1428</p>
        <h1 className="mt-3 font-serif text-6xl font-bold tracking-wide text-[#332b20] sm:text-7xl">ĐẠI VIỆT</h1>
        <p className="mt-2 text-lg font-semibold tracking-[.32em] text-[#8a785d]">1428</p>
        <div className="my-7 h-px w-40 bg-gradient-to-r from-transparent via-[#a78a58] to-transparent" />
        <p className="max-w-2xl text-base leading-8 text-[#685943] sm:text-lg">
          Sau thắng lợi Lam Sơn, một triều đại mới bắt đầu. Hãy dựng lại cơ nghiệp, an định bờ cõi,
          điều hành triều chính và viết tiếp vận mệnh Đại Việt thời Lê sơ.
        </p>
        <div className="mt-10 flex w-full max-w-sm flex-col gap-3">
          <button onClick={onNewGame} className="dv-btn dv-btn-primary min-h-[52px] w-full text-sm tracking-wide">Bắt đầu chiến dịch</button>
          <button onClick={onLoadGame} disabled={!hasSaves} className="dv-btn dv-btn-secondary min-h-[48px] w-full">Tải chiến dịch đã lưu</button>
        </div>
        <div className="mt-12 flex flex-wrap items-center justify-center gap-x-3 gap-y-2 text-xs text-[#8a785d]">
          <span>Đại Việt</span><span>◆</span><span>Nhà Minh</span><span>◆</span><span>Lan Xang</span><span>◆</span><span>Khmer</span><span>◆</span><span>Champa</span>
        </div>
        <p className="mt-8 text-[10px] tracking-[.18em] text-[#9b8a6d]">MÔ PHỎNG LỊCH SỬ · THẾ KỶ XV</p>
      </div>
    </main>
  );
}
