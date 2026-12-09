import { useEffect, useMemo, useRef, useState } from 'react';
import { LeSoUnitArt, TerrainArt, type BattleArtTerrain } from './BattleArtwork';
import { battlefieldDimensions, createBattlefieldPlan, type BattlefieldFeature } from '../game/systems/battlefield';
import { HISTORICAL_BATTLE_SCENARIOS, getHistoricalScenario, historicalScenarioPlan } from '../game/systems/historicalBattleScenarios';

type Side = 'player' | 'enemy';
type UnitKind = 'infantry' | 'archer' | 'cavalry' | 'elephant' | 'navy';
type Terrain = BattleArtTerrain;
type FieldStructure = 'trap' | 'palisade';
interface Tile { terrain: Terrain; feature?: BattlefieldFeature; }
interface Unit {
  id: string; side: Side; kind: UnitKind; x: number; y: number;
  hp: number; maxHp: number; soldiers: number; moved: boolean; attacked: boolean; morale: number; bogged?: boolean; wing: number; embarkedIn?: string; transportCapacity?: number;
}
interface BattleResult { outcome: 'victory' | 'defeat' | 'retreat'; attackerLosses: number; defenderLosses: number; }
interface Props {
  provinceId: string; provinceName: string; provinceTerrain: 'plains' | 'hills' | 'mountains' | 'coast' | 'river_delta'; currentMonth: number; currentYear: number; playerName: string; enemyName: string;
  playerForce: number; enemyForce: number; fortLevel: number; settlementSize: 'small' | 'medium' | 'large'; playerIsAttacker: boolean;
  playerGeneral: string; playerSkill: number; enemyGeneral: string; enemySkill: number; playerTemperament?: string; enemyTemperament?: string;
  playerCommandCapacity: number; enemyCommandCapacity: number;\n  playerSupply: number; enemySupply: number;
  technologies?: Record<string, number>;
  onFinish: (result: BattleResult) => void;
}
const INFO: Record<UnitKind, { label: string; move: number; range: number; power: number }> = {
  infantry: { label: 'Bộ binh', move: 1, range: 1, power: 2 },
  archer: { label: 'Cung binh', move: 1, range: 2, power: 2 },
  cavalry: { label: 'Kỵ binh', move: 2, range: 1, power: 3 },
  elephant: { label: 'Tượng binh', move: 1, range: 1, power: 4 },
  navy: { label: 'Thủy binh', move: 2, range: 1, power: 2 },
};
const TERRAIN: Record<Terrain, { label: string; cost: number; defence: number }> = {
  plain: { label: 'Đồng bằng', cost: 1, defence: 0 }, forest: { label: 'Rừng', cost: 2, defence: 1 },
  hill: { label: 'Đồi cao', cost: 2, defence: 2 }, mountain: { label: 'Núi đá', cost: 99, defence: 2 },
  river: { label: 'Sông', cost: 99, defence: 0 }, marsh: { label: 'Đầm lầy', cost: 3, defence: 0 },
  lake: { label: 'Hồ nước', cost: 99, defence: 0 }, wall: { label: 'Tường thành', cost: 99, defence: 3 },
  gate: { label: 'Cổng thành', cost: 1, defence: 2 }, fieldFort: { label: 'Lũy đất tạm', cost: 99, defence: 3 },
};
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
const distance = (a: { x: number; y: number }, x: number, y: number) => Math.abs(a.x - x) + Math.abs(a.y - y);
const keyOf = (x: number, y: number) => x + ':' + y;


function seededNoise(x: number, y: number, seed: number) {
  const value = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453;
  return value - Math.floor(value);
}
function makeBoard(width: number, height: number, fort: number, terrainType: Props['provinceTerrain'], provinceId: string, plan: ReturnType<typeof createBattlefieldPlan>): Tile[][] {
  const seed = [...provinceId].reduce((sum, char) => sum + char.charCodeAt(0), 0);
  const midX = Math.floor(width / 2);
  const midY = Math.floor(height / 2);
  const riverRegion = ['thanglong', 'thanhhoa', 'hue', 'quangnam', 'tonle_sap', 'mekong_delta', 'angkor'].includes(provinceId);
  const terrainAt = (x: number, y: number): Terrain => {
    const noise = seededNoise(x, y, seed);
    let terrain: Terrain = 'plain';
    if (noise > (terrainType === 'mountains' ? 0.68 : terrainType === 'hills' ? 0.79 : 0.9)) terrain = 'forest';
    if (terrainType === 'hills' && noise < 0.24) terrain = 'hill';
    if (terrainType === 'mountains' && noise < 0.42) terrain = 'hill';
    if (terrainType === 'mountains' && (Math.abs(x - (width * 0.28 + Math.sin(y / 4 + seed) * 3)) < 1.2 || Math.abs(x - (width * 0.72 + Math.sin(y / 5 + seed) * 3)) < 1.2)) terrain = 'mountain';
    if (terrainType === 'coast' && (seed % 2 === 0 ? x < Math.max(2, width * 0.12) : x > width - Math.max(3, width * 0.12))) terrain = 'lake';
    if (terrainType === 'river_delta') {
      const mainChannel = Math.abs(x - (midX + Math.sin((y - midY) / 4 + seed * 0.01) * Math.max(2, width * 0.08))) < 2.1;
      const branchOne = Math.abs(y - (height * 0.34 + Math.sin(x / 5 + seed) * 2)) < 0.9 && x > width * 0.35;
      const branchTwo = Math.abs(y - (height * 0.7 + Math.sin(x / 6 + seed) * 2)) < 0.9 && x < width * 0.7;
      if (mainChannel || branchOne || branchTwo) terrain = 'river';
      else if (noise > 0.58 && (x + y) % 4 === 0) terrain = 'marsh';
    } else if (riverRegion || terrainType === 'coast') {
      const channelX = midX + Math.sin((y - midY) / 5 + seed * 0.01) * Math.max(2, width * 0.09);
      if (Math.abs(x - channelX) < (width >= 50 ? 1.5 : 1)) terrain = 'river';
      if (terrainType === 'coast' && y > height * 0.68 && Math.abs(x - (midX + Math.sin((y - midY) / 4 + seed * 0.01) * 4)) < 1) terrain = 'river';
    }
    if (terrainType === 'plains' && noise > 0.94 && (x + y) % 3 === 0) terrain = 'marsh';
    // Deployment zones remain passable; terrain obstacles begin behind the front rows.
    if (y <= 1 || y >= height - 2) {
      if (terrain === 'mountain' || terrain === 'forest' || terrain === 'hill' || terrain === 'marsh') terrain = 'plain';
    }
    if (fort > 0 && Math.abs(y - midY) <= 1 && x >= 2 && x <= width - 3 && terrain === 'plain') terrain = x === midX ? 'gate' : 'wall';
    return terrain;
  };
  const tiles: Tile[][] = Array.from({ length: height }, (_, y) => Array.from({ length: width }, (_, x) => ({ terrain: terrainAt(x, y) })));
  for (const feature of plan.features) {
    if (feature.kind === 'bridge' || feature.kind === 'ford') {
      let nearest: { x: number; y: number; distance: number } | null = null;
      for (let y = Math.max(2, feature.y - 2); y <= Math.min(height - 3, feature.y + 2); y++) {
        for (let x = Math.max(1, feature.x - 5); x <= Math.min(width - 2, feature.x + 5); x++) {
          if (tiles[y][x].terrain !== 'river') continue;
          const d = Math.abs(x - feature.x) + Math.abs(y - feature.y);
          if (!nearest || d < nearest.distance) nearest = { x, y, distance: d };
        }
      }
      if (nearest) {
        tiles[nearest.y][nearest.x] = { terrain: 'plain', feature };
        for (const dx of [-1, 1]) if (tiles[nearest.y][nearest.x + dx]?.terrain === 'river') tiles[nearest.y][nearest.x + dx] = { terrain: 'plain' };
      } else tiles[feature.y][feature.x] = { ...tiles[feature.y][feature.x], feature };
    } else if (feature.kind === 'pass') {
      tiles[feature.y][feature.x] = { terrain: 'plain', feature };
    } else {
      tiles[feature.y][feature.x] = { ...tiles[feature.y][feature.x], feature };
    }
  }
  if (plan.flooded) {
    for (let y = 2; y < height - 2; y++) for (let x = 1; x < width - 1; x++) {
      if (tiles[y][x].terrain === 'plain' && tiles[y][x - 1]?.terrain === 'river' && (x + y) % 3 === 0) tiles[y][x].terrain = 'marsh';
    }
  }
  return tiles;
}
function makeArmy(side: Side, force: number, isDefender: boolean, width: number, height: number, hasWater: boolean, moraleBonus: number): Unit[] {
  // One formation represents a wing/regiment-sized body, not individual soldiers.
  const groupCount = force <= 0 ? (isDefender ? 1 : 0) : Math.max(3, Math.min(32, Math.ceil(force / 10)));
  const kinds: UnitKind[] = ['infantry', 'archer', 'infantry', 'cavalry', ...(force >= 12 ? ['elephant' as const] : []), ...(force >= 16 && hasWater ? ['navy' as const] : [])];
  return Array.from({ length: groupCount }, (_, i) => {
    const kind = kinds[i % kinds.length];
    const soldiers = groupCount ? force / groupCount : 0;
    const hp = clamp(Math.round(soldiers / 2), 2, 5);
    const row = isDefender ? 1 : height - 2;
    const x = kind === 'navy' ? Math.floor(width / 2) : 1 + (i % Math.max(1, width - 2));
    const y = kind === 'navy' ? Math.floor(height / 2) + (isDefender ? -1 : 1) : row + Math.floor(i / Math.max(1, width - 2)) * (isDefender ? 1 : -1);
    return { id: side + '-' + i, side, kind, x, y, hp, maxHp: hp, soldiers, moved: false, attacked: false, morale: 70 + moraleBonus, wing: Math.floor(i / 3) + 1, ...(kind === 'navy' ? { transportCapacity: Math.max(2, soldiers * 2) } : {}) };
  });
}
function troopCount(units: Unit[], side: Side) {
  return units.filter(u => u.side === side).reduce((sum, unit) => sum + unit.soldiers * unit.hp / unit.maxHp, 0);
}

export default function BattleScreen(props: Props) {
  const initialScenario = HISTORICAL_BATTLE_SCENARIOS.find((item) => item.provinceId === props.provinceId && props.currentYear <= item.year);
  const [scenarioId, setScenarioId] = useState(initialScenario?.id ?? 'custom');
  const scenario = getHistoricalScenario(scenarioId);
  const generated = battlefieldDimensions(props.playerForce + props.enemyForce, props.provinceTerrain, props.provinceId, props.fortLevel, props.settlementSize);
  const width = scenario?.width ?? generated.width;
  const height = scenario?.height ?? generated.height;
  const size = scenario ? 'Kịch bản lịch sử' : generated.size;
  const battleTerrain = scenario?.terrain ?? props.provinceTerrain;
  const plan = scenario
    ? historicalScenarioPlan(scenario, width, height)
    : createBattlefieldPlan(props.provinceId, props.provinceTerrain, width, height, props.currentMonth, props.playerForce + props.enemyForce);
  const hasWater = battleTerrain === 'coast' || battleTerrain === 'river_delta' || Boolean(plan.riverName);
  const board = useMemo(() => makeBoard(width, height, props.fortLevel, battleTerrain, props.provinceId, plan), [width, height, props.fortLevel, battleTerrain, props.provinceId, scenarioId, props.currentMonth]);
  const createArmies = () => [
    ...makeArmy('player', props.playerForce, !props.playerIsAttacker, width, height, hasWater, Math.min(15, (props.technologies?.military_rites ?? 0) * 5) + Math.round((props.playerSupply - 50) * 0.22)),
    ...makeArmy('enemy', props.enemyForce, props.playerIsAttacker, width, height, hasWater, Math.round((props.enemySupply - 50) * 0.22)),
  ];
  const [units, setUnits] = useState<Unit[]>(createArmies);
  const [structures, setStructures] = useState<Record<string, FieldStructure>>({});
  const [selected, setSelected] = useState<string | null>(null);
  const [round, setRound] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [weather, setWeather] = useState(() => plan.flooded ? 'Mưa lớn' : plan.muddy ? 'Mưa phùn' : ['Trời quang', 'Sương mù', 'Nắng gắt'][Math.floor(Math.random() * 3)]);
  const [event, setEvent] = useState('Quân sĩ dàn trận theo phép hiệu kỳ, chờ lệnh chủ soái.');
  const [tactic, setTactic] = useState<'assault' | 'defence' | 'ambush'> (props.playerIsAttacker ? 'assault' : 'defence');
  const [skillUsed, setSkillUsed] = useState(false);
  const [moraleBuff, setMoraleBuff] = useState(false);
  const [construction, setConstruction] = useState<FieldStructure | null>(null);
  const finished = useRef(false);
  const initialUnits = useRef(units);
  useEffect(() => {
    if (!scenario) return;
    const nextUnits = createArmies();
    setUnits(nextUnits);
    initialUnits.current = nextUnits;
    setSelected(null);
    setRound(1);
    setStructures({});
    setConstruction(null);
    setWeather(scenario?.id === 'tot-dong-chuc-dong-1426' ? 'Mưa phùn' : plan.flooded ? 'Mưa lớn' : plan.muddy ? 'Mưa phùn' : 'Trời quang');
    setEvent('Đã nạp bố trí chiến trường lịch sử. Hãy kiểm tra các hướng tiến quân và địa hình trước khi ra lệnh.');
    finished.current = false;
  }, [scenarioId]);
  const active = units.find(u => u.id === selected);
  const playerAlive = units.filter(u => u.side === 'player');
  const enemyAlive = units.filter(u => u.side === 'enemy');
  const playerCount = troopCount(units, 'player');
  const enemyCount = troopCount(units, 'enemy');
  const weatherHint = weather === 'Mưa lớn' ? 'Mặt đất nhão, cung binh giảm tầm bắn; vùng trũng ngập và bến vượt bị hạn chế.' : weather === 'Mưa phùn' ? 'Đường đất lầy, hành quân ngoài đường cái và kỵ binh bị chậm.' : weather === 'Sương mù' ? 'Tầm nhìn hạn chế, cung binh giảm tầm bắn.' : weather === 'Nắng gắt' ? 'Sĩ khí giảm nhẹ khi trận đánh kéo dài.' : 'Thời tiết thuận lợi cho hành quân.';
  const finish = (outcome: BattleResult['outcome'], nextUnits = units) => {
    if (finished.current) return;
    finished.current = true;
    const lost = (side: Side) => {
      const original = side === 'player' ? props.playerForce : props.enemyForce;
      const initial = initialUnits.current.filter(u => u.side === side);
      const survivors = nextUnits.filter(u => u.side === side).reduce((sum, u) => sum + u.soldiers * u.hp / u.maxHp, 0);
      const committed = initial.reduce((sum, u) => sum + u.soldiers, 0);
      return clamp(Math.round((committed - survivors) * 10) / 10, 0, original);
    };
    props.onFinish({ outcome, attackerLosses: props.playerIsAttacker ? lost('player') : lost('enemy'), defenderLosses: props.playerIsAttacker ? lost('enemy') : lost('player') });
  };
  useEffect(() => {
    if (enemyAlive.length === 0) finish('victory');
    else if (playerAlive.length === 0) finish('defeat');
  }, [enemyAlive.length, playerAlive.length]);

  const occupied = (x: number, y: number, except?: string, list = units) => list.some(u => !u.embarkedIn && u.id !== except && u.x === x && u.y === y);
  const canMove = (u: Unit, x: number, y: number, list = units) => {
    if (u.embarkedIn || u.moved || occupied(x, y, u.id, list) || x < 0 || x >= width || y < 0 || y >= height) return false;
    const steps = distance(u, x, y);
    const max = u.bogged || ((weather === 'Mưa phùn' || weather === 'Mưa lớn') && u.kind === 'cavalry') ? 1 : INFO[u.kind].move;
    if (steps < 1 || steps > max) return false;
    const dx = Math.sign(x - u.x), dy = Math.sign(y - u.y);
    if (dx !== 0 && dy !== 0) return false;
    let movementCost = 0;
    for (let step = 1; step <= steps; step++) {
      const tile = board[u.y + dy * step][u.x + dx * step].terrain;
      if (TERRAIN[tile].cost >= 99 || (u.kind === 'navy' ? tile !== 'river' && tile !== 'lake' : tile === 'river' || tile === 'lake')) return false;
      movementCost += TERRAIN[tile].cost;
    }
    return movementCost <= max;
  };
  const moveSelected = (x: number, y: number) => {
    if (!active || !canMove(active, x, y)) return;
    const trap = structures[keyOf(x, y)] === 'trap';
    setUnits(old => old.map(u => u.id === active.id ? { ...u, x, y, moved: true, bogged: board[y][x].terrain === 'marsh' } : active.kind === 'navy' && u.embarkedIn === active.id ? { ...u, x, y } : u).map(u => trap && u.side === 'player' && u.x === x && u.y === y ? { ...u, hp: u.hp - 1, morale: u.morale - 15 } : u).filter(u => u.hp > 0));
    if (trap) { setStructures(old => { const next = { ...old }; delete next[keyOf(x, y)]; return next; }); setEvent('Quân ta giẫm phải bẫy chông của đối phương!'); }
    else if (board[y][x].terrain === 'marsh') setEvent('Đội quân sa lầy! Sang lượt tới chỉ di chuyển tối đa 1 ô.');
    setSelected(null);
  };
  const nearbyTransport = (unit: Unit) => units.find(candidate => candidate.side === unit.side && candidate.kind === 'navy' && !candidate.embarkedIn && distance(candidate, unit.x, unit.y) === 1 && (candidate.transportCapacity ?? 0) >= units.filter(cargo => cargo.embarkedIn === candidate.id).reduce((sum, cargo) => sum + cargo.soldiers, 0) + unit.soldiers);
  const embarkSelected = () => {
    if (!active || active.kind === 'navy' || active.embarkedIn || active.moved) return;
    const boat = nearbyTransport(active);
    if (!boat) { setEvent('Không có thuyền vận tải đủ sức chở ở gần đội quân này.'); return; }
    setUnits(old => old.map(unit => unit.id === active.id ? { ...unit, embarkedIn: boat.id, x: boat.x, y: boat.y, moved: true } : unit));
    setSelected(null);
    setEvent('Đội quân đã lên thuyền. Chọn thủy binh để di chuyển dọc tuyến sông; quân sẽ đi theo thuyền.');
  };
  const disembarkSelected = (x: number, y: number) => {
    if (!active?.embarkedIn || x < 0 || x >= width || y < 0 || y >= height || occupied(x, y) || board[y][x].terrain === 'river' || board[y][x].terrain === 'lake' || board[y][x].terrain === 'wall') return;
    const boat = units.find(unit => unit.id === active.embarkedIn);
    if (!boat || distance(boat, x, y) > 1) return;
    setUnits(old => old.map(unit => unit.id === active.id ? { ...unit, x, y, embarkedIn: undefined, moved: true, bogged: board[y][x].terrain === 'marsh' } : unit));
    setSelected(null);
    setEvent('Đội quân đã cập bờ và triển khai khỏi thuyền.');
  };
  const attack = (attacker: Unit, target: Unit) => {
    const range = INFO[attacker.kind].range - ((weather === 'Mưa lớn' || weather === 'Sương mù') && attacker.kind === 'archer' ? 1 : 0);
    if (attacker.attacked || distance(attacker, target.x, target.y) > Math.max(1, range)) return;
    const fortBonus = structures[keyOf(target.x, target.y)] === 'palisade' ? 2 : 0;
    const terrainDef = TERRAIN[board[target.y][target.x].terrain].defence + fortBonus;
    const heightBonus = board[attacker.y][attacker.x].terrain === 'hill' ? 1 : 0;
    const moraleBonus = attacker.morale >= 80 ? 1 : attacker.morale < 30 ? -1 : 0;
    const power = INFO[attacker.kind].power + moraleBonus + heightBonus + (moraleBuff ? 1 : 0) + (tactic === 'assault' ? 1 : 0) + (tactic === 'ambush' && board[attacker.y][attacker.x].terrain === 'forest' ? 2 : 0);
    const techBonus = attacker.kind === 'infantry' ? (props.technologies?.formation_drill ?? 0) : (props.technologies?.military_academy ?? 0);
    const siegeBonus = board[target.y][target.x].terrain === 'gate' ? (props.technologies?.siege_engineering ?? 0) : 0;
    const damage = Math.max(1, power + Math.floor((props.playerSkill - 50) / 35) + techBonus + siegeBonus - terrainDef);
    const next = units.map(u => u.id === attacker.id ? { ...u, attacked: true } : u.id === target.id ? { ...u, hp: u.hp - damage, morale: u.morale - 18 } : u).filter(u => u.hp > 0);
    setUnits(next); setSelected(null);
    setEvent(attacker.kind === 'cavalry' ? 'Kỵ đội xung phong, đánh thốc vào sườn địch!' : attacker.kind === 'elephant' ? 'Tượng binh rống vang, phá rối đội hình đối phương!' : 'Quân ta đã tiến công.');
    if (!next.some(u => u.side === 'enemy')) finish('victory', next);
  };
  const useSkill = (skill: 'inspire' | 'ambush' | 'charge' | 'defence') => {
    if (skillUsed) return;
    setSkillUsed(true);
    if (skill === 'inspire') {
      setMoraleBuff(true);
      setUnits(old => old.map(u => u.side === 'player' ? { ...u, morale: clamp(u.morale + 20, 0, 100) } : u));
      setEvent(props.playerGeneral + ' thân chinh đốc chiến, sĩ khí ba quân tăng mạnh.');
    } else if (skill === 'ambush') {
      setTactic('ambush'); setEvent('Chủ soái truyền cờ hiệu phục kích; quân trong rừng được tăng sức đánh.');
    } else if (skill === 'defence') {
      setTactic('defence'); setEvent('Chủ soái hạ lệnh kết trận, giữ vững phòng tuyến.');
    } else {
      setTactic('assault'); setEvent('Trống lệnh nổi lên, toàn quân tổng tiến công!');
    }
  };
  const placeStructure = (x: number, y: number) => {
    if (!construction || !active || active.side !== 'player' || distance(active, x, y) > 1 || occupied(x, y) || board[y][x].terrain !== 'plain') return;
    setStructures(old => ({ ...old, [keyOf(x, y)]: construction }));
    setEvent(construction === 'trap' ? 'Đã bố trí bẫy chông ngụy trang trên đường tiến quân.' : 'Quân lính đắp lũy đất và dựng cọc gỗ tạm thời.');
    setConstruction(null); setSkillUsed(true); setSelected(null);
  };
  const endTurn = () => {
    let next = units.map(u => ({ ...u, moved: false, attacked: false }));
    let commanderWarning = '';
    const discipline = props.technologies?.military_discipline ?? 0;
    const disobeyChance = Math.max(0, (props.playerTemperament === 'hot_blooded' ? 0.2 : props.playerTemperament === 'ambitious' ? 0.1 : 0) - discipline * 0.06);
    if (disobeyChance > 0 && Math.random() < disobeyChance) {
      const cavalry = next.find(u => u.side === 'player' && u.kind === 'cavalry');
      const target = next.filter(u => u.side === 'enemy').sort((a, b) => distance(cavalry ?? a, a.x, a.y) - distance(cavalry ?? b, b.x, b.y))[0];
      if (cavalry && target) {
        const candidates = [[cavalry.x + Math.sign(target.x - cavalry.x), cavalry.y], [cavalry.x, cavalry.y + Math.sign(target.y - cavalry.y)]];
        const spot = candidates.find(([x, y]) => x >= 0 && x < width && y >= 0 && y < height && !occupied(x, y, cavalry.id, next) && board[y][x].terrain === 'plain');
        if (spot) { next = next.map(u => u.id === cavalry.id ? { ...u, x: spot[0], y: spot[1], moved: true } : u); commanderWarning = 'Tướng kỵ nóng nảy tự ý thúc quân, trái với hiệu lệnh chủ soái!'; }
      }
    }
    if (weather === 'Nắng gắt') next = next.map(u => ({ ...u, morale: Math.max(0, u.morale - 3) }));
    if (weather === 'Mưa phùn' || weather === 'Mưa lớn') next = next.map(u => u.kind === 'cavalry' ? { ...u, morale: Math.max(0, u.morale - 2) } : u);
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
        const damage = Math.max(1, INFO[foe.kind].power + Math.floor((props.enemySkill - 50) / 40) - TERRAIN[board[target.y][target.x].terrain].defence - (tactic === 'defence' ? 1 : 0) - (structures[keyOf(target.x, target.y)] === 'palisade' ? 2 : 0));
        next = next.map(u => u.id === target.id ? { ...u, hp: u.hp - damage, morale: u.morale - 15 } : u);
      } else {
        const candidates = [[foe.x + 1, foe.y], [foe.x - 1, foe.y], [foe.x, foe.y + 1], [foe.x, foe.y - 1], ...(INFO[foe.kind].move > 1 ? [[foe.x + 2, foe.y], [foe.x - 2, foe.y], [foe.x, foe.y + 2], [foe.x, foe.y - 2]] : [])];
        const spot = candidates.find(([x, y]) => x >= 0 && x < width && y >= 0 && y < height && !occupied(x, y, foe.id, next) && canMove({ ...foe, moved: false }, x, y, next));
        if (spot) {
          const trap = structures[keyOf(spot[0], spot[1])] === 'trap';
          next = next.map(u => u.id === foe.id ? { ...u, x: spot[0], y: spot[1], hp: u.hp - (trap ? 1 : 0), morale: u.morale - (trap ? 15 : 0), bogged: board[spot[1]][spot[0]].terrain === 'marsh' } : u);
          if (trap) setStructures(old => { const copy = { ...old }; delete copy[keyOf(spot[0], spot[1])]; return copy; });
        }
      }
    }
    next = next.filter(u => u.hp > 0);
    setUnits(next);
    if (commanderWarning) setEvent(commanderWarning);
    if (!next.some(u => u.side === 'player')) { finish('defeat', next); return; }
    if (!next.some(u => u.side === 'enemy')) { finish('victory', next); return; }
    setRound(r => r + 1); setSkillUsed(false); setMoraleBuff(false);
    if (Math.random() < 0.22) {
      const nextWeather = ['Trời quang', 'Mưa lớn', 'Sương mù', 'Nắng gắt'][Math.floor(Math.random() * 4)];
      setWeather(nextWeather);
      if (!commanderWarning) setEvent('Thời tiết chuyển thành ' + nextWeather + '.');
    }
    if (Math.random() < 0.25 && !commanderWarning) {
      const incident = Math.floor(Math.random() * 3);
      if (incident === 0) { setUnits(old => old.map(u => u.side === 'player' ? { ...u, morale: clamp(u.morale + 10, 0, 100) } : u)); setEvent('Trống trận vang lên, sĩ khí quân ta được khích lệ.'); }
      else if (incident === 1) { setUnits(old => old.map(u => u.side === 'player' && u.hp < u.maxHp ? { ...u, hp: Math.min(u.maxHp, u.hp + 1) } : u)); setEvent('Đội quân dự bị tiếp ứng, một cánh quân được bổ sung lực lượng.'); }
      else { const exposed = next.find(u => u.side === 'player'); if (exposed) setUnits(old => old.map(u => u.id === exposed.id ? { ...u, morale: Math.max(0, u.morale - 12) } : u)); setEvent('Tin dữ lan trong doanh trại, một cánh quân dao động sĩ khí.'); }
    }
  };

  const selectedEnemy = active && active.side === 'player' ? enemyAlive.filter(u => distance(active, u.x, u.y) <= Math.max(1, INFO[active.kind].range - ((weather === 'Mưa lớn' || weather === 'Sương mù') && active.kind === 'archer' ? 1 : 0))) : [];
  const bg: Record<Terrain, string> = {
    plain: 'bg-[#b6a777]', forest: 'bg-[#426044]', hill: 'bg-[#897b55]', mountain: 'bg-[#696b69]',
    river: 'bg-[#326b88]', marsh: 'bg-[#637c62]', lake: 'bg-[#397d9a]', wall: 'bg-[#77716a]',
    gate: 'bg-[#a17a48]', fieldFort: 'bg-[#8a6c43]',
  };
  const tileClick = (x: number, y: number) => {
    if (construction) { placeStructure(x, y); return; }
    const unit = units.find(u => !u.embarkedIn && u.x === x && u.y === y);
    if (active?.embarkedIn && unit?.kind !== 'navy') { disembarkSelected(x, y); return; }
    if (unit?.side === 'player') { setSelected(unit.id === selected ? null : unit.id); return; }
    if (unit?.side === 'enemy' && active?.side === 'player') { attack(active, unit); return; }
    if (active && canMove(active, x, y)) moveSelected(x, y);
  };
  const currentPlayerCount = playerCount.toFixed(1);
  const currentEnemyCount = enemyCount.toFixed(1);

  return <div className="fixed inset-0 z-[80] overflow-y-auto bg-[#171b1b] p-2 text-[#f4ead4] sm:p-4">
    <div className="mx-auto max-w-[1600px]">
      <header className="mb-3 flex flex-wrap items-center justify-between gap-3 border-b border-[#8b7652] pb-3">
        <div className="min-w-0"><p className="text-xs uppercase tracking-[.25em] text-[#c7a66a]">Chiến trường Lê sơ · Vòng {round} · {size}</p><h2 className="text-2xl font-bold">{scenario?.name ?? props.provinceName}</h2><p className="text-xs text-[#c8c0ae]">{scenario ? scenario.dateLabel + ' · ' + scenario.location : props.playerName + ' đối đầu ' + props.enemyName}</p><label className="mt-2 flex flex-wrap items-center gap-2 text-xs text-[#e4c58d]">Kịch bản chiến sử<select value={scenarioId} onChange={(event) => setScenarioId(event.target.value)} className="max-w-full rounded border border-[#8b7652] bg-[#28332e] px-2 py-1 text-[#f4ead4]"><option value="custom">Chiến trường theo chiến dịch hiện tại</option>{HISTORICAL_BATTLE_SCENARIOS.map((item) => <option key={item.id} value={item.id}>{item.name} · {item.year}</option>)}</select></label></div>
        <div className="flex flex-wrap items-center gap-2 text-xs"><span className="rounded bg-[#344c3b] px-3 py-2">🌦 {weather}</span><span className="rounded bg-[#554632] px-3 py-2">🧭 {tactic === 'assault' ? 'Tổng tiến công' : tactic === 'ambush' ? 'Phục kích' : 'Phòng ngự'}</span><button onClick={() => finish('retreat')} className="rounded border border-[#b28a65] px-3 py-2 hover:bg-[#553d30]">Rút quân</button></div>
      </header>
      <div className="mb-2 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
        <div className="rounded border border-blue-800 bg-blue-950/60 p-2">🟦 Quân ta <strong className="block text-lg">{currentPlayerCount} nghìn</strong><span className="text-[#c8c0ae]">Chỉ huy tối đa {props.playerCommandCapacity} nghìn · Tiếp tế {props.playerSupply}%</span></div>
        <div className="rounded border border-red-900 bg-red-950/60 p-2">🟥 Quân địch <strong className="block text-lg">{currentEnemyCount} nghìn</strong><span className="text-[#c8c0ae]">Chỉ huy tối đa {props.enemyCommandCapacity} nghìn · Tiếp tế {props.enemySupply}% · Tướng {props.enemyGeneral}</span></div>
        <div className="rounded border border-[#79694f] bg-[#282e2b] p-2">Chủ soái <strong className="block">{props.playerGeneral}</strong><span className="text-[#c8c0ae]">Thao lược {props.playerSkill}/100</span></div>
        <div className="rounded border border-[#79694f] bg-[#282e2b] p-2">Địa bàn <strong className="block">{width} × {height} ô</strong><span className="text-[#c8c0ae]">Thành trì cấp {props.fortLevel}</span></div>
      </div>
      <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_280px]">
        <section className="min-w-0 rounded-xl border border-[#79694f] bg-[#282e2b] p-2 sm:p-3">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span>Phóng to / thu nhỏ bản đồ</span>
            <div className="flex items-center gap-2"><button onClick={() => setZoom(z => Math.max(0.65, +(z - 0.15).toFixed(2)))} className="rounded bg-[#554632] px-2 py-1">−</button><input aria-label="Độ phóng bản đồ" type="range" min="0.65" max="1.6" step="0.05" value={zoom} onChange={e => setZoom(Number(e.target.value))}/><button onClick={() => setZoom(z => Math.min(1.6, +(z + 0.15).toFixed(2)))} className="rounded bg-[#554632] px-2 py-1">+</button><span>{Math.round(zoom * 100)}%</span></div>
          </div>
          <div className="max-h-[68vh] overflow-auto rounded-lg border border-[#79694f] bg-[#1d2924] p-2">
            <div className="grid gap-[3px] mx-auto" style={{ gridTemplateColumns: `repeat(${width}, ${Math.round(58 * zoom)}px)`, width: 'max-content' }}>
              {board.flatMap((row, y) => row.map((tile, x) => {
                const unit = units.find(u => !u.embarkedIn && u.x === x && u.y === y);
                const selectedHere = active?.x === x && active?.y === y;
                const structure = structures[keyOf(x, y)];
                const reachable = active?.side === 'player' && canMove(active, x, y);
                return <button key={keyOf(x, y)} onClick={() => tileClick(x, y)} title={TERRAIN[tile.terrain].label + (tile.feature ? ' · ' + tile.feature.label : '') + (structure ? ' · ' + (structure === 'trap' ? 'Bẫy' : 'Lũy tạm') : '')} className={`relative flex aspect-square items-center justify-center overflow-hidden rounded-[4px] border border-black/20 ${bg[tile.terrain]} ${selectedHere ? 'ring-2 ring-yellow-300 z-10' : ''} ${reachable || selectedEnemy.some(u => u.x === x && u.y === y) ? 'outline outline-2 outline-yellow-200' : ''}`} style={{ width: Math.round(58 * zoom), height: Math.round(58 * zoom) }}>
                  <TerrainArt terrain={tile.terrain}/>
                  {tile.feature && <span className="absolute right-0 top-0 z-10 rounded bg-black/70 px-1 text-[10px] text-white">{tile.feature.kind === 'bridge' ? '🌉' : tile.feature.kind === 'ford' ? '⚑' : tile.feature.kind === 'pass' ? '⛰' : tile.feature.kind === 'camp' ? '🏕' : tile.feature.kind === 'ambush' ? '🌲' : tile.feature.kind === 'approach' ? (tile.feature.side === 'player' ? '⬆' : '⬇') : '🛡'}</span>}
                  {structure && <span className="absolute right-0 top-0 z-10 text-sm">{structure === 'trap' ? '✣' : '🪵'}</span>}
                  {unit && <><span className="relative z-10 h-[82%] w-[82%]"><LeSoUnitArt kind={unit.kind} side={unit.side}/></span><span className="absolute left-0 top-0 z-20 rounded bg-black/70 px-1 text-[8px] text-white">C{unit.wing}</span><span className={`absolute bottom-0 right-0 z-20 rounded px-1 text-[9px] font-bold ${unit.side === 'player' ? 'bg-blue-950 text-white' : 'bg-red-950 text-white'}`}>{unit.soldiers.toFixed(1)}k</span><span className="absolute left-0 bottom-0 z-20 rounded bg-black/70 px-1 text-[8px] text-white">HP {unit.hp}</span></>}
                  {unit?.bogged && <span className="absolute left-0 top-0 z-20 text-[10px]">🟤</span>}
                </button>;
              }))}
            </div>
          </div>
          <div className="mt-2 rounded bg-[#1d2924] p-2 text-[11px] text-[#d7c7a9]"><strong>{plan.regionName}</strong> · {plan.campaignScale} · {plan.riverName ?? 'Không có sông lớn xác định'}<p className="mt-1">Hướng tiến quân: {plan.approaches.join(' · ')}</p><p>{plan.seasonalNote} {scenario ? scenario.dateLabel : 'Năm ' + props.currentYear + ', tháng ' + props.currentMonth + '.'}</p>{scenario && <><p className="mt-1">{scenario.summary}</p><p className="mt-1">{scenario.historicalTactics}</p><p className="mt-1 italic text-[#d2b987]">Lưu ý: {scenario.accuracyNote}</p><p className="mt-1">Lực lượng hai bên lấy theo trận chiến hiện tại; đây là tái hiện địa hình và thế trận, chưa phải chế độ tái đấu quân số lịch sử.</p></>}<p className="mt-1">Biểu tượng: 🌉 cầu · ⚑ bến vượt · ⛰ cửa ải · 🏕 doanh trại · 🌲 phục kích · 🛡 tuyến phòng thủ · ⬆⬇ hướng quân.</p></div>
          {construction && <p className="mt-2 rounded bg-[#6a5135] p-2 text-xs">Đang chọn vị trí {construction === 'trap' ? 'đặt bẫy chông' : 'đắp lũy tạm'}: chọn ô trống cạnh đội quân đang chọn.</p>}
        </section>
        <aside className="space-y-3">
          <section className="rounded-xl border border-[#79694f] bg-[#282e2b] p-3"><h3 className="font-bold text-[#e4c58d]">Chủ soái & chiến thuật</h3><p className="mt-1 text-xs text-[#c8c0ae]">{props.playerGeneral} · năng lực {props.playerSkill}/100 · quân lệnh {props.playerCommandCapacity} nghìn</p>
            <div className="mt-2 grid gap-2">
              <button disabled={skillUsed} onClick={() => useSkill('inspire')} className="rounded bg-[#506b4c] p-2 text-left text-xs disabled:opacity-40">📣 Khích lệ quân sĩ</button>
              <button disabled={skillUsed} onClick={() => useSkill('ambush')} className="rounded bg-[#596044] p-2 text-left text-xs disabled:opacity-40">🌲 Bày trận phục kích</button>
              <button disabled={skillUsed} onClick={() => useSkill('charge')} className="rounded bg-[#78513a] p-2 text-left text-xs disabled:opacity-40">⚔️ Tổng tiến công</button>
              <button disabled={skillUsed} onClick={() => useSkill('defence')} className="rounded bg-[#3f5963] p-2 text-left text-xs disabled:opacity-40">🛡️ Giữ trận tuyến</button>
              <button disabled={skillUsed || !(props.technologies?.field_traps)} onClick={() => { setConstruction('trap'); setEvent('Chọn một ô trống cạnh quân ta để đặt bẫy chông.'); }} className="rounded bg-[#5b5540] p-2 text-left text-xs disabled:opacity-40">✣ Đặt bẫy chông <span className="block opacity-70">Cần nghiên cứu Hình bộ</span></button>
              <button disabled={skillUsed || !(props.technologies?.field_fortification)} onClick={() => { setConstruction('palisade'); setEvent('Chọn một ô đất trống cạnh quân ta để đắp lũy tạm.'); }} className="rounded bg-[#735b3d] p-2 text-left text-xs disabled:opacity-40">🪵 Đắp lũy dã chiến <span className="block opacity-70">Cần nghiên cứu Công bộ</span></button>
              {construction && <button onClick={() => setConstruction(null)} className="rounded border border-[#b28a65] p-2 text-xs">Hủy bố trí</button>}
            </div>
          </section>
          <section className="rounded-xl border border-[#79694f] bg-[#282e2b] p-3"><h3 className="font-bold text-[#e4c58d]">Đội quân đang chọn</h3>{active ? <><p className="mt-1 text-sm font-semibold">{INFO[active.kind].label}</p><p className="text-xs text-[#c8c0ae]">{active.soldiers.toFixed(1)} nghìn quân · Sinh lực {active.hp}/{active.maxHp} · Sĩ khí {active.morale}</p><p className="text-xs text-[#c8c0ae]">Cánh quân số {active.wing}{active.embarkedIn ? ' · Đang ở trên thuyền' : ''}</p>{active.kind !== 'navy' && !active.embarkedIn && <button disabled={active.moved || !nearbyTransport(active)} onClick={embarkSelected} className="mt-2 w-full rounded bg-[#356b83] p-2 text-xs disabled:opacity-40">🚣 Lên thuyền vận tải</button>}{active.embarkedIn && <p className="mt-1 text-xs text-sky-300">Chọn ô đất liền cạnh thuyền để cập bờ và đổ bộ.</p>}{active.kind === 'navy' && units.filter(cargo => cargo.embarkedIn === active.id).map(cargo => <button key={cargo.id} onClick={() => setSelected(cargo.id)} className="mt-1 w-full rounded bg-[#356b83] p-2 text-left text-xs">Chọn quân đổ bộ · Cánh {cargo.wing} · {cargo.soldiers.toFixed(1)}k</button>)}<p className="text-xs text-[#c8c0ae]">Cơ động {active.bogged ? 1 : INFO[active.kind].move} ô · Tầm đánh {INFO[active.kind].range} ô</p>{active.bogged && <p className="mt-1 text-xs text-amber-300">Đang sa lầy, giảm cơ động!</p>}</> : <p className="mt-1 text-xs text-[#c8c0ae]">Chọn một đội quân trên bản đồ để ra lệnh.</p>}</section>
          <section className="rounded-xl border border-[#79694f] bg-[#282e2b] p-3"><h3 className="font-bold text-[#e4c58d]">Tình hình chiến trường</h3><p className="mt-2 text-xs">{event}</p><p className="mt-2 text-[11px] text-[#c8c0ae]">{weatherHint}</p><div className="mt-2 grid grid-cols-2 gap-2 text-[11px]"><span>Bộ binh · 1 ô</span><span>Cung binh · bắn 2 ô</span><span>Kỵ binh · 2 ô</span><span>Tượng binh · phá trận</span><span>Thủy binh · đường nước</span><span>Đầm lầy · sa lầy</span></div><button onClick={endTurn} className="mt-3 w-full rounded bg-[#b18a4d] p-3 font-bold text-[#201b13] hover:bg-[#c9a568]">Kết thúc lượt {round}</button></section>
        </aside>
      </div>
    </div>
  </div>;
}
