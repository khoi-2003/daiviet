import { useEffect, useRef, useState } from 'react';

type Side = 'player' | 'enemy';
type UnitKind = 'infantry' | 'archer' | 'cavalry' | 'elephant' | 'navy';
type Terrain = 'plain' | 'forest' | 'hill' | 'mountain' | 'river' | 'marsh' | 'wall' | 'gate';
interface Tile { terrain: Terrain; }
interface Unit {
  id: string; side: Side; kind: UnitKind; x: number; y: number;
  hp: number; maxHp: number; moved: boolean; attacked: boolean; morale: number;
}
interface BattleResult { outcome: 'victory' | 'defeat' | 'retreat'; attackerLosses: number; defenderLosses: number; }
interface Props {
  provinceName: string; provinceTerrain: 'plains' | 'hills' | 'mountains' | 'coast' | 'river_delta'; playerName: string; enemyName: string;
  playerForce: number; enemyForce: number; fortLevel: number; playerIsAttacker: boolean;
  playerGeneral: string; playerSkill: number; enemyGeneral: string; enemySkill: number; playerTemperament?: string; enemyTemperament?: string;
  onFinish: (result: BattleResult) => void;
}
const W = 10, H = 8;
const INFO: Record<UnitKind, { label: string; icon: string; move: number; range: number; power: number }> = {
  infantry: { label: 'Bộ binh', icon: '🛡️', move: 1, range: 1, power: 2 },
  archer: { label: 'Cung binh', icon: '🏹', move: 1, range: 2, power: 2 },
  cavalry: { label: 'Kỵ binh', icon: '🐎', move: 2, range: 1, power: 3 },
  elephant: { label: 'Tượng binh', icon: '🐘', move: 1, range: 1, power: 4 },
  navy: { label: 'Thủy binh', icon: '🚣', move: 2, range: 1, power: 2 },
};
const TERRAIN: Record<Terrain, { label: string; icon: string; cost: number; defence: number }> = {
  plain: { label: 'Đồng bằng', icon: '🌾', cost: 1, defence: 0 },
  forest: { label: 'Rừng', icon: '🌲', cost: 2, defence: 1 },
  hill: { label: 'Đồi', icon: '⛰️', cost: 2, defence: 1 },
  mountain: { label: 'Núi', icon: '🗻', cost: 99, defence: 2 },
  river: { label: 'Sông', icon: '🌊', cost: 99, defence: 0 },
  marsh: { label: 'Đầm lầy', icon: '🪷', cost: 2, defence: 0 },
  wall: { label: 'Tường thành', icon: '🧱', cost: 99, defence: 3 },
  gate: { label: 'Cổng thành', icon: '🚪', cost: 1, defence: 2 },
};
const distance = (a: Unit, x: number, y: number) => Math.abs(a.x - x) + Math.abs(a.y - y);
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
function makeBoard(fort: number, provinceTerrain: Props['provinceTerrain']): Tile[][] {
  const hasWater = provinceTerrain === 'coast' || provinceTerrain === 'river_delta';
  return Array.from({ length: H }, (_, y) => Array.from({ length: W }, (_, x) => {
    let terrain: Terrain = 'plain';
    if ((x * 7 + y * 11) % 17 === 0) terrain = 'forest';
    if ((x * 5 + y * 3) % (provinceTerrain === 'hills' || provinceTerrain === 'mountains' ? 13 : 23) === 0) terrain = 'hill';
    if (provinceTerrain === 'mountains' && ((x === 2 && y >= 2 && y <= 4) || (x === 7 && y >= 3 && y <= 5))) terrain = 'mountain';
    if (hasWater && x === 4 && y >= 3 && y <= 5) terrain = 'river';
    if ((x === 1 && y === 3) || (x === 8 && y === 4)) terrain = 'marsh';
    if (fort > 0 && y === 2 && x >= 2 && x <= 7) terrain = x === 4 || x === 5 ? 'gate' : 'wall';
    return { terrain };
  }));
}
function makeArmy(side: Side, force: number, isDefender: boolean, hasWater: boolean): Unit[] {
  const base = force <= 0 ? (isDefender ? 1 : 0) : Math.max(3, Math.min(6, Math.ceil(force / 4)));
  const kinds: UnitKind[] = ['infantry', 'archer', 'cavalry', ...(force >= 12 ? ['elephant' as const] : []), ...(force >= 16 && hasWater ? ['navy' as const] : [])];
  return Array.from({ length: base }, (_, i) => {
    const kind = kinds[i % kinds.length];
    const hp = clamp(Math.round(force / base / 2), 2, 5);
    const x = kind === 'navy' ? 4 : 1 + i;
    const y = kind === 'navy' ? (isDefender ? 4 : 5) : isDefender ? 1 : 6;
    return { id: side + '-' + i, side, kind, x, y, hp, maxHp: hp, moved: false, attacked: false, morale: 70 };
  });
}
export default function BattleScreen(props: Props) {
  const hasWater = props.provinceTerrain === 'coast' || props.provinceTerrain === 'river_delta';
  const [board] = useState(() => makeBoard(props.fortLevel, props.provinceTerrain));
  const [units, setUnits] = useState<Unit[]>(() => [...makeArmy('player', props.playerForce, !props.playerIsAttacker, hasWater), ...makeArmy('enemy', props.enemyForce, props.playerIsAttacker, hasWater)]);
  const [selected, setSelected] = useState<string | null>(null);
  const [round, setRound] = useState(1);
  const [weather, setWeather] = useState(() => ['Trời quang', 'Mưa lớn', 'Sương mù', 'Nắng gắt'][Math.floor(Math.random() * 4)]);
  const [event, setEvent] = useState('Quân sĩ dàn trận, chờ lệnh chủ soái.');
  const [tactic, setTactic] = useState<'assault' | 'defence' | 'ambush'>(props.playerIsAttacker ? 'assault' : 'defence');
  const [skillUsed, setSkillUsed] = useState(false);
  const [moraleBuff, setMoraleBuff] = useState(false);
  const finished = useRef(false);
  const initialUnits = useRef(units);
  const active = units.find(u => u.id === selected);
  const playerAlive = units.filter(u => u.side === 'player');
  const enemyAlive = units.filter(u => u.side === 'enemy');
  const playerHp = playerAlive.reduce((n, u) => n + u.hp, 0);
  const enemyHp = enemyAlive.reduce((n, u) => n + u.hp, 0);
  const weatherHint = weather === 'Mưa lớn' ? 'Cung binh giảm tầm bắn; đường lầy khó cơ động.' : weather === 'Sương mù' ? 'Cung binh giảm tầm bắn, khó phát hiện quân mai phục.' : weather === 'Nắng gắt' ? 'Sĩ khí giảm nhẹ nếu kéo dài trận đánh.' : 'Không có bất lợi thời tiết đáng kể.';
  useEffect(() => {
    if (enemyAlive.length === 0) finish('victory');
    else if (playerAlive.length === 0) finish('defeat');
  }, [enemyAlive.length, playerAlive.length]);
  const finish = (outcome: BattleResult['outcome'], nextUnits = units) => {
    if (finished.current) return;
    finished.current = true;
    const lost = (side: Side) => {
      const original = side === 'player' ? Math.max(1, props.playerForce) : Math.max(1, props.enemyForce);
      const remaining = nextUnits.filter(u => u.side === side).reduce((n, u) => n + u.hp, 0);
      return clamp(Math.round(original * (1 - remaining / Math.max(1, initialUnits.current.filter(u => u.side === side).reduce((n, u) => n + u.maxHp, 0)))), 0, original);
    };
    props.onFinish({ outcome, attackerLosses: props.playerIsAttacker ? lost('player') : lost('enemy'), defenderLosses: props.playerIsAttacker ? lost('enemy') : lost('player') });
  };
  const occupied = (x: number, y: number, except?: string) => units.some(u => u.id !== except && u.x === x && u.y === y);
  const canMove = (u: Unit, x: number, y: number) => {
    if (u.moved || occupied(x, y, u.id) || x < 0 || x >= W || y < 0 || y >= H) return false;
    const steps = distance(u, x, y);
    const max = INFO[u.kind].move;
    if (steps < 1 || steps > max) return false;
    const dx = Math.sign(x - u.x);
    const dy = Math.sign(y - u.y);
    if (dx !== 0 && dy !== 0) return false;
    let movementCost = 0;
    for (let step = 1; step <= steps; step++) {
      const tile = board[u.y + dy * step][u.x + dx * step].terrain;
      if (tile === 'wall' || tile === 'mountain') return false;
      if (u.kind === 'navy' ? tile !== 'river' : tile === 'river') return false;
      movementCost += TERRAIN[tile].cost;
    }
    return movementCost <= max;
  };
  const moveSelected = (x: number, y: number) => {
    if (!active || !canMove(active, x, y)) return;
    setUnits(old => old.map(u => u.id === active.id ? { ...u, x, y, moved: true } : u));
    setSelected(null);
  };
  const attack = (attacker: Unit, target: Unit) => {
    const range = INFO[attacker.kind].range - ((weather === 'Mưa lớn' || weather === 'Sương mù') && attacker.kind === 'archer' ? 1 : 0);
    if (attacker.attacked || distance(attacker, target.x, target.y) > Math.max(1, range)) return;
    const fortBonus = props.fortLevel > 0 && props.playerIsAttacker && target.y === 1 ? 1 : 0;
    const terrainDef = TERRAIN[board[target.y][target.x].terrain].defence + fortBonus;
    const moraleBonus = attacker.morale >= 80 ? 1 : attacker.morale < 30 ? -1 : 0;
    const power = INFO[attacker.kind].power + moraleBonus + (moraleBuff ? 1 : 0) + (tactic === 'assault' ? 1 : 0) + (tactic === 'ambush' && board[attacker.y][attacker.x].terrain === 'forest' ? 2 : 0);
    const damage = Math.max(1, power + Math.floor((props.playerSkill - 50) / 35) - terrainDef);
    const next = units.map(u => u.id === attacker.id ? { ...u, attacked: true } : u.id === target.id ? { ...u, hp: u.hp - damage, morale: u.morale - 18 } : u).filter(u => u.hp > 0);
    setUnits(next);
    setSelected(null);
    setEvent(attacker.kind === 'cavalry' ? 'Kỵ binh xung phong đánh thốc vào đội hình địch!' : attacker.kind === 'elephant' ? 'Tượng binh phá vỡ hàng ngũ đối phương!' : 'Quân ta đã khai hỏa.');
    if (!next.some(u => u.side === 'enemy')) finish('victory', next);
  };
  const useSkill = (skill: 'inspire' | 'ambush' | 'charge' | 'defence') => {
    if (skillUsed) return;
    setSkillUsed(true);
    if (skill === 'inspire') {
      setMoraleBuff(true);
      setUnits(old => old.map(u => u.side === 'player' ? { ...u, morale: clamp(u.morale + 20, 0, 100) } : u));
      setEvent(props.playerGeneral + ' khích lệ ba quân, sĩ khí tăng mạnh.');
    } else if (skill === 'ambush') {
      setTactic('ambush');
      setEvent('Chủ soái ra lệnh phục kích: quân ẩn trong rừng được tăng sức đánh.');
    } else if (skill === 'defence') {
      setTactic('defence');
      setEvent('Chủ soái hạ lệnh giữ trận tuyến, củng cố thế phòng ngự.');
    } else {
      setTactic('assault');
      setEvent('Chủ soái phát lệnh tổng tiến công.');
    }
  };
  const endTurn = () => {
    let next = units.map(u => ({ ...u, moved: false, attacked: false }));
    let commanderWarning = '';
    const disobeyChance = props.playerTemperament === 'hot_blooded' ? 0.2 : props.playerTemperament === 'ambitious' ? 0.1 : 0;
    if (disobeyChance > 0 && Math.random() < disobeyChance) {
      const eagerCavalry = next.find(u => u.side === 'player' && u.kind === 'cavalry');
      const nearestEnemy = next.filter(u => u.side === 'enemy').sort((a, b) => distance(eagerCavalry ?? a, a.x, a.y) - distance(eagerCavalry ?? b, b.x, b.y))[0];
      if (eagerCavalry && nearestEnemy) {
        const candidates = [[eagerCavalry.x + Math.sign(nearestEnemy.x - eagerCavalry.x), eagerCavalry.y], [eagerCavalry.x, eagerCavalry.y + Math.sign(nearestEnemy.y - eagerCavalry.y)]];
        const spot = candidates.find(([x, y]) => x >= 0 && x < W && y >= 0 && y < H && (x !== eagerCavalry.x || y !== eagerCavalry.y) && !next.some(u => u.id !== eagerCavalry.id && u.x === x && u.y === y) && !['river', 'wall', 'mountain'].includes(board[y][x].terrain));
        if (spot) {
          next = next.map(u => u.id === eagerCavalry.id ? { ...u, x: spot[0], y: spot[1], moved: true } : u);
          commanderWarning = 'Tướng kỵ binh nóng nảy tự ý thúc quân, không chờ lệnh chủ soái!';
        }
      }
    }
    if (weather === 'Nắng gắt') next = next.map(u => ({ ...u, morale: Math.max(0, u.morale - 3) }));
    const enemy = next.filter(u => u.side === 'enemy');
    for (const foe of enemy) {
      const friends = next.filter(u => u.side === 'player');
      if (!friends.length) break;
      const target = friends.sort((a, b) => {
        if (props.enemyTemperament === 'hot_blooded' || props.enemyTemperament === 'ambitious') return a.hp - b.hp || distance(foe, a.x, a.y) - distance(foe, b.x, b.y);
        if (props.enemyTemperament === 'scheming') return (a.kind === 'archer' ? -1 : 0) - (b.kind === 'archer' ? -1 : 0) || distance(foe, a.x, a.y) - distance(foe, b.x, b.y);
        return distance(foe, a.x, a.y) - distance(foe, b.x, b.y);
      })[0];
      if (!target) continue;
      if (distance(foe, target.x, target.y) <= INFO[foe.kind].range) {
        const fortBonus = props.fortLevel > 0 && !props.playerIsAttacker && target.y === 1 ? 1 : 0;
        const moraleBonus = foe.morale >= 80 ? 1 : foe.morale < 30 ? -1 : 0;
        const damage = Math.max(1, INFO[foe.kind].power + moraleBonus + Math.floor((props.enemySkill - 50) / 40) - TERRAIN[board[target.y][target.x].terrain].defence - fortBonus - (tactic === 'defence' ? 1 : 0));
        next = next.map(u => u.id === target.id ? { ...u, hp: u.hp - damage, morale: u.morale - 15 } : u);
      } else {
        const candidates = [[foe.x + 1, foe.y], [foe.x - 1, foe.y], [foe.x, foe.y + 1], [foe.x, foe.y - 1], ...(INFO[foe.kind].move > 1 ? [[foe.x + 2, foe.y], [foe.x - 2, foe.y], [foe.x, foe.y + 2], [foe.x, foe.y - 2]] : [])];
        const spot = candidates.find(([x, y]) => !next.some(u => u.id !== foe.id && u.x === x && u.y === y) && canMove(foe, x, y));
        if (spot) next = next.map(u => u.id === foe.id ? { ...u, x: spot[0], y: spot[1] } : u);
      }
    }
    next = next.filter(u => u.hp > 0);
    setUnits(next);
    if (commanderWarning) setEvent(commanderWarning);
    if (!next.some(u => u.side === 'player')) { finish('defeat', next); return; }
    if (!next.some(u => u.side === 'enemy')) { finish('victory', next); return; }
    setRound(r => r + 1);
    setSkillUsed(false);
    setMoraleBuff(false);
    if (Math.random() < 0.22) {
      const nextWeather = ['Trời quang', 'Mưa lớn', 'Sương mù', 'Nắng gắt'][Math.floor(Math.random() * 4)];
      setWeather(nextWeather);
      if (!commanderWarning) setEvent('Thời tiết đổi thành ' + nextWeather + '. ' + (nextWeather === 'Mưa lớn' ? 'Cung binh giảm tầm bắn, đường hành quân lầy lội.' : nextWeather === 'Sương mù' ? 'Tầm nhìn bị hạn chế, khó xác định mục tiêu.' : 'Quân sĩ phải điều chỉnh đội hình.'));
    }
    if (Math.random() < 0.25) {
      const incident = Math.floor(Math.random() * 3);
      if (incident === 0) {
        setUnits(old => old.map(u => u.side === 'player' ? { ...u, morale: clamp(u.morale + 10, 0, 100) } : u));
        if (!commanderWarning) setEvent('Sự kiện: Trống trận vang lên, sĩ khí quân ta được khích lệ.');
      } else if (incident === 1) {
        setUnits(old => old.map(u => u.side === 'player' && u.hp < u.maxHp ? { ...u, hp: Math.min(u.maxHp, u.hp + 1) } : u));
        if (!commanderWarning) setEvent('Sự kiện: Đội quân dự bị tiếp ứng, một cánh quân được bổ sung lực lượng.');
      } else {
        const exposed = next.find(u => u.side === 'player');
        if (exposed) setUnits(old => old.map(u => u.id === exposed.id ? { ...u, morale: Math.max(0, u.morale - 12) } : u));
        if (!commanderWarning) setEvent('Sự kiện: Tin dữ lan trong doanh trại, một cánh quân dao động sĩ khí.');
      }
    }
  };
  const cellSize = 'minmax(0, 1fr)';
  const selectedEnemy = active && active.side === 'player' ? enemyAlive.filter(u => distance(active, u.x, u.y) <= INFO[active.kind].range) : [];
  const canSelectTile = (x: number, y: number) => !!active && active.side === 'player' && (canMove(active, x, y) || selectedEnemy.some(u => u.x === x && u.y === y));
  const fortText = props.fortLevel > 0 ? 'Thành lũy có tường và cổng; quân phòng thủ phía sau tường được tăng phòng ngự.' : 'Địa hình tự nhiên quyết định lợi thế phòng ngự.';
  return <div className="fixed inset-0 z-[80] overflow-y-auto bg-[#171b1b] p-2 text-[#f4ead4] sm:p-4">
    <div className="mx-auto max-w-7xl">
      <header className="mb-3 flex flex-wrap items-center justify-between gap-3 border-b border-[#8b7652] pb-3">
        <div><p className="text-xs uppercase tracking-[.25em] text-[#c7a66a]">Chiến trường · Năm 1428 trở đi · Vòng {round}</p><h2 className="text-2xl font-bold">{props.provinceName}</h2><p className="text-xs text-[#c8c0ae]">{props.playerName} đối đầu {props.enemyName}</p></div>
        <div className="flex flex-wrap gap-2 text-xs"><span className="rounded bg-[#344c3b] px-3 py-2">🌦 {weather}</span><span className="rounded bg-[#554632] px-3 py-2">🧭 {tactic === 'assault' ? 'Tổng tiến công' : tactic === 'ambush' ? 'Phục kích' : 'Phòng ngự'}</span><button onClick={() => finish('retreat')} className="rounded border border-[#b28a65] px-3 py-2 hover:bg-[#553d30]">Rút quân</button></div>
      </header>
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_260px]">
        <section className="rounded-xl border border-[#79694f] bg-[#282e2b] p-2 sm:p-3">
          <div className="mb-2 flex flex-wrap justify-between gap-2 text-xs"><span>🟦 Quân ta: {playerHp} sinh lực · Chủ soái {props.playerGeneral} ({props.playerSkill})</span><span>🟥 Địch: {enemyHp} sinh lực · {props.enemyGeneral} ({props.enemySkill})</span></div>
          <div className="grid gap-[3px]" style={{ gridTemplateColumns: `repeat(${W}, ${cellSize})` }}>
            {board.flatMap((row, y) => row.map((tile, x) => {
              const unit = units.find(u => u.x === x && u.y === y);
              const selectedHere = active?.x === x && active?.y === y;
              const bg: Record<Terrain, string> = { plain: 'bg-[#b6a777]', forest: 'bg-[#426044]', hill: 'bg-[#897b55]', mountain: 'bg-[#696b69]', river: 'bg-[#326b88]', marsh: 'bg-[#637c62]', wall: 'bg-[#77716a]', gate: 'bg-[#a17a48]' };
              return <button key={x + '-' + y} onClick={() => {
                if (unit?.side === 'player') { setSelected(unit.id === selected ? null : unit.id); return; }
                if (unit?.side === 'enemy' && active?.side === 'player') { attack(active, unit); return; }
                if (active && canMove(active, x, y)) moveSelected(x, y);
              }} title={TERRAIN[tile.terrain].label} className={`relative flex aspect-square min-w-0 items-center justify-center rounded-[3px] text-base sm:text-xl ${bg[tile.terrain]} ${selectedHere ? 'ring-2 ring-yellow-300' : ''} ${canSelectTile(x, y) ? 'outline outline-2 outline-yellow-200' : ''} `}>
                <span className="absolute left-0 top-0 text-[8px] opacity-70 sm:text-[9px]">{TERRAIN[tile.terrain].icon}</span>
                {unit && <><span className="relative z-10 drop-shadow">{INFO[unit.kind].icon}</span><span className={`absolute bottom-0 right-0 rounded px-1 text-[8px] font-bold ${unit.side === 'player' ? 'bg-blue-900 text-white' : 'bg-red-900 text-white'}`}>{unit.hp}</span></>}
              </button>;
            }))}
          </div>
          <p className="mt-2 text-[11px] text-[#c7b99c]">Chọn quân ta, sau đó chọn ô viền vàng để di chuyển hoặc chọn quân địch trong tầm để tấn công. 🧱 Tường thành không thể vượt qua; 🚪 cổng thành là điểm đột phá.</p>
        </section>
        <aside className="space-y-3">
          <section className="rounded-xl border border-[#79694f] bg-[#282e2b] p-3"><h3 className="font-bold text-[#e4c58d]">Lệnh chủ soái</h3><p className="mt-1 text-xs text-[#c8c0ae]">{props.playerGeneral} · {props.playerSkill} điểm thao lược</p><div className="mt-2 grid gap-2"><button disabled={skillUsed} onClick={() => useSkill('inspire')} className="rounded bg-[#506b4c] p-2 text-left text-xs disabled:opacity-40">📣 Khích lệ quân sĩ <span className="block opacity-70">Tăng sĩ khí và sức đánh trong lượt</span></button><button disabled={skillUsed} onClick={() => useSkill('ambush')} className="rounded bg-[#596044] p-2 text-left text-xs disabled:opacity-40">🌲 Bày trận phục kích <span className="block opacity-70">Chọn thế trận phục kích</span></button><button disabled={skillUsed} onClick={() => useSkill('charge')} className="rounded bg-[#78513a] p-2 text-left text-xs disabled:opacity-40">⚔️ Tổng tiến công <span className="block opacity-70">Tăng sức đột kích</span></button><button disabled={skillUsed} onClick={() => useSkill('defence')} className="rounded bg-[#3f5963] p-2 text-left text-xs disabled:opacity-40">🛡️ Giữ trận tuyến <span className="block opacity-70">Giảm sát thương nhận trong lượt</span></button></div></section>
          <section className="rounded-xl border border-[#79694f] bg-[#282e2b] p-3"><h3 className="font-bold text-[#e4c58d]">Tình hình chiến trường</h3><p className="mt-2 text-xs">{event}</p><p className="mt-2 text-[11px] text-[#c8c0ae]">{weatherHint}</p><p className="mt-2 text-[11px] text-[#c8c0ae]">{fortText}</p><div className="mt-3 grid grid-cols-2 gap-2 text-[11px]"><span>Bộ binh · 1 ô</span><span>Cung binh · bắn 2 ô</span><span>Kỵ binh · 2 ô</span><span>Tượng binh · phá trận</span><span>Thủy binh · đường nước</span><span>Địa hình · có lợi thế</span></div></section>
          <section className="rounded-xl border border-[#79694f] bg-[#282e2b] p-3"><h3 className="font-bold text-[#e4c58d]">Quân lệnh</h3><p className="mt-1 text-xs text-[#c8c0ae]">Kết thúc lượt để quân địch hành động. Tướng giỏi làm tăng hiệu quả chiến đấu; quân giữ vị trí cao hoặc trong thành khó bị đánh bật.</p><button onClick={endTurn} className="mt-3 w-full rounded bg-[#b18a4d] p-3 font-bold text-[#201b13] hover:bg-[#c9a568]">Kết thúc lượt {round}</button></section>
        </aside>
      </div>
    </div>
  </div>;
}
