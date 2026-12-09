import { PROVINCE_BY_ID } from '../data/nations';
import { provincesOf } from './state';
import { computeStrength, declareWar, makePeace } from './military';
import { listRelations } from './diplomacy';
import { getCouncilAdvice, enactCouncilPolicy } from './ai';
import type { GameState, NationId, MinisterRole, ExamCandidate, NpcSocialProfile, SocialCrisis, SocialCrisisChoice } from '../types';


const TEMPERAMENTS: NpcSocialProfile['temperament'][] = ['upright', 'ambitious', 'cautious', 'hot_blooded', 'benevolent', 'scheming', 'diligent'];
const LIFESTYLES: NpcSocialProfile['lifestyle'][] = ['frugal', 'scholarly', 'martial', 'luxurious', 'religious', 'social'];

export function createNpcSocialProfile(seed: number, role: string): NpcSocialProfile {
  const temperament = TEMPERAMENTS[Math.abs(seed * 7 + role.length * 3) % TEMPERAMENTS.length];
  const lifestyle = LIFESTYLES[Math.abs(seed * 11 + role.length) % LIFESTYLES.length];
  return {
    temperament, lifestyle, age: 28 + Math.abs(seed * 13) % 42,
    health: 58 + Math.abs(seed * 5) % 40, reputation: 45 + Math.abs(seed * 9) % 50, affinity: 40 + Math.abs(seed * 7) % 60,
    familyInfluence: 15 + Math.abs(seed * 17) % 65,
    faction: temperament === 'ambitious' || temperament === 'scheming' ? 'Phe chủ trương cải cách' : temperament === 'upright' ? 'Phe thanh liêm' : 'Phe trung dung',
    happiness: 55 + Math.abs(seed * 3) % 40, ambition: 20 + Math.abs(seed * 19) % 75,
    fear: 10 + Math.abs(seed * 23) % 60, experience: 20 + Math.abs(seed * 29) % 75,
    canResign: true,
  };
}

export function runSocialSimulation(state: GameState): void {
  const nation = state.nations[state.playerNation];
  const court = nation.court;
  if (!court) return;
  const chancellor = court.chiefMinister;
  if (chancellor) chancellor.social ??= createNpcSocialProfile(chancellor.skill + chancellor.ambition, 'chancellor');
  court.ministers.forEach((minister, index) => {
    minister.social ??= createNpcSocialProfile(index + state.currentYear, minister.role);
    const social = minister.social;
    if (minister.loyalty < 30 && social.temperament === 'upright' && Math.random() < 0.12) {
      social.happiness = clamp(social.happiness - 2);
      if (Math.random() < 0.04) {
        state.history.push({ year: state.currentYear, text: `${minister.name} dâng sớ xin cáo quan vì bất đồng với triều đình; chức vụ cần được bổ khuyết.` });
        minister.office = 'Đã xin cáo quan';
        minister.loyalty = clamp(minister.loyalty + 8);
      }
    }
    if (social.temperament === 'scheming' && minister.ambition > 70 && minister.loyalty < 45) {
      social.faction = 'Phe quyền thần';
      if (Math.random() < 0.025) state.history.push({ year: state.currentYear, text: `${minister.name} bí mật kết giao với các quan cùng chí hướng, làm triều đình thêm chia rẽ.` });
    }
    social.health = clamp(social.health - (social.lifestyle === 'luxurious' ? 0.08 : 0.025));
    social.experience = clamp(social.experience + 0.05);
  });
  for (const [provinceId, governor] of Object.entries(state.localGovernors ?? {})) {
    if (state.provinceOwners[provinceId] !== state.playerNation) continue;
    governor.social ??= createNpcSocialProfile(provinceId.length + state.currentYear, governor.office);
    const social = governor.social;
    const admin = state.provinceAdministration?.[provinceId];
    if (!admin) continue;
    if (governor.loyalty < 25 && social.temperament === 'ambitious' && Math.random() < 0.025) {
      admin.order = clamp(admin.order - 1.5);
      admin.corruption = clamp(admin.corruption + 1);
    }
    social.happiness = clamp(social.happiness + (governor.loyalty - 55) * 0.002);
  }

  const conspirators = court.ministers.filter((minister) => minister.ambition > 78 && minister.loyalty < 28 && minister.social?.temperament === 'scheming');
  if (conspirators.length >= 2 && Math.random() < 0.035) {
    nation.stability = clamp(nation.stability - 3);
    state.history.push({ year: state.currentYear, text: 'Phát hiện một nhóm quan lại kết bè, âm mưu lũng đoạn triều chính. Hoàng đế cần điều tra hoặc thu phục họ.' });
  }
  state.socialEventCooldown = Math.max(0, (state.socialEventCooldown ?? 0) - 1);
  if (state.pendingCrisis || state.socialEventCooldown > 0 || Math.random() > 0.035) return;
  const owned = Object.keys(state.provinceOwners).filter((id) => state.provinceOwners[id] === state.playerNation);
  if (!owned.length) return;
  const provinceId = owned[Math.floor(Math.random() * owned.length)];
  const province = PROVINCE_BY_ID[provinceId];
  const admin = state.provinceAdministration?.[provinceId];
  if (!province || !admin) return;
  const roll = Math.random();
  const kind: SocialCrisis['kind'] = admin.order < 32 && roll < 0.55 ? 'revolt'
    : roll < 0.18 ? 'drought' : roll < 0.34 ? 'flood' : roll < 0.48 ? 'locusts'
      : roll < 0.64 ? 'banditry' : roll < 0.78 ? 'corruption' : roll < 0.9 ? 'plague' : 'fire';
  const labels: Record<SocialCrisis['kind'], [string,string]> = {
    drought: ['Hạn hán và thiếu nước', 'Mưa ít kéo dài, ruộng đồng thiếu nước, giá gạo có nguy cơ tăng.'],
    flood: ['Lũ lụt ven sông', 'Nước sông dâng cao, đê điều và mùa màng tại địa phương bị đe dọa.'],
    locusts: ['Sâu keo và châu chấu', 'Sâu bọ phá hoại hoa màu, dân chúng lo thiếu lương thực.'],
    banditry: ['Thổ phỉ quấy nhiễu đường vận lương', 'Các toán cướp chặn đường, gây bất an cho dân cư và thương nhân.'],
    revolt: ['Dân biến tại địa phương', 'Sưu dịch, đói kém hoặc quan lại hà khắc khiến dân chúng tụ tập phản kháng.'],
    corruption: ['Đơn kiện quan lại nhũng nhiễu', 'Hương lão và dân đinh gửi đơn tố cáo việc thu thuế sai lệch, sách nhiễu.'],
    plague: ['Dịch bệnh trong dân', 'Dịch bệnh lan trong một số thôn xóm, cần cứu chữa và hạn chế đi lại.'],
    fire: ['Hỏa hoạn tại phố chợ', 'Một vụ hỏa hoạn thiêu rụi nhà cửa và hàng quán trong khu dân cư.'],
  };
  const [title, description] = labels[kind];
  const choices: Record<SocialCrisis['kind'], SocialCrisisChoice[]> = {
    drought: [{id:'relief',label:'Phát chẩn, mở kho lương',effects:{rice:-35,stability:3,order:7,prosperity:2}},{id:'tax',label:'Giảm thuế và hoãn sưu dịch',effects:{copperCash:-35,stability:2,order:5,prosperity:3}},{id:'ignore',label:'Chờ mưa, không can thiệp',effects:{stability:-5,order:-8,prosperity:-6}}],
    flood: [{id:'dyke',label:'Huy động dân phu hộ đê',effects:{copperCash:-35,order:5,prosperity:-2}},{id:'relief',label:'Cứu tế vùng ngập',effects:{rice:-30,stability:3,order:3}},{id:'ignore',label:'Để địa phương tự xoay xở',effects:{stability:-4,order:-7,prosperity:-5}}],
    locusts: [{id:'grain',label:'Phát lương cứu đói',effects:{rice:-30,stability:3,order:3}},{id:'tax',label:'Miễn giảm tô thuế',effects:{copperCash:-25,stability:2,prosperity:2}},{id:'ignore',label:'Không cứu trợ',effects:{stability:-4,prosperity:-6}}],
    banditry: [{id:'patrol',label:'Phái quân tuần tiễu',effects:{copperCash:-25,order:7,stability:2}},{id:'amnesty',label:'Chiêu an, xét nguyên nhân',effects:{copperCash:-15,order:3,stability:3}},{id:'ignore',label:'Bỏ mặc',effects:{order:-8,prosperity:-3}}],
    revolt: [{id:'reform',label:'Tra xét quan lại, giảm sưu dịch',effects:{copperCash:-30,stability:5,order:8,corruption:-8}},{id:'force',label:'Điều quân trấn áp',effects:{stability:-3,order:5,prosperity:-4}},{id:'ignore',label:'Không xử lý',effects:{stability:-10,order:-12}}],
    corruption: [{id:'purge',label:'Sai Ngự sử điều tra',effects:{stability:3,order:5,corruption:-12}},{id:'fine',label:'Phạt tiền và bồi hoàn',effects:{copperCash:30,order:2,corruption:-5}},{id:'cover',label:'Bao che quan địa phương',effects:{stability:-4,order:-5,corruption:10}}],
    plague: [{id:'care',label:'Lập nơi cứu chữa, phát thuốc',effects:{copperCash:-30,rice:-10,stability:3,order:3}},{id:'isolate',label:'Khoanh vùng dịch bệnh',effects:{prosperity:-2,order:4,stability:1}},{id:'ignore',label:'Không can thiệp',effects:{stability:-6,order:-5}}],
    fire: [{id:'rebuild',label:'Cấp gỗ, tiền dựng lại nhà cửa',effects:{copperCash:-30,stability:2,prosperity:4}},{id:'relief',label:'Phát chẩn cho hộ bị nạn',effects:{rice:-15,stability:3,order:2}},{id:'ignore',label:'Để dân tự khắc phục',effects:{stability:-3,prosperity:-4}}],
  };
  state.pendingCrisis = { id: `${kind}-${state.currentYear}-${state.currentMonth}-${provinceId}`, kind, title, description, provinceId, severity: Math.round(25 + (100 - admin.order) * 0.65), choices: choices[kind] };
}

export function resolveSocialCrisis(state: GameState, choiceId: string): boolean {
  const crisis = state.pendingCrisis;
  if (!crisis) return false;
  const choice = crisis.choices.find((item) => item.id === choiceId);
  if (!choice) return false;
  const nation = state.nations[state.playerNation];
  const admin = state.provinceAdministration?.[crisis.provinceId];
  if (!admin) return false;
  const effects = choice.effects;
  if (effects.copperCash) nation.resources.copperCash = Math.max(0, nation.resources.copperCash + effects.copperCash);
  if (effects.rice) nation.resources.rice = Math.max(0, nation.resources.rice + effects.rice);
  if (effects.stability) nation.stability = clamp(nation.stability + effects.stability);
  if (effects.order) admin.order = clamp(admin.order + effects.order);
  if (effects.prosperity) admin.prosperity = clamp(admin.prosperity + effects.prosperity);
  if (effects.corruption) admin.corruption = clamp(admin.corruption + effects.corruption);
  state.history.push({ year: state.currentYear, text: `Triều đình xử lý “${crisis.title}” tại ${PROVINCE_BY_ID[crisis.provinceId]?.name}: ${choice.label}.` });
  state.pendingCrisis = undefined;
  state.socialEventCooldown = 3;
  return true;
}

const SIX_ROLES: MinisterRole[] = ['personnel', 'finance', 'rites', 'military', 'justice', 'works'];

function clamp(value: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, value));
}

function ministerForRole(state: GameState, nation: NationId, role: MinisterRole) {
  const ministers = state.nations[nation].court?.ministers ?? [];
  return ministers.find((minister) => minister.role === role && !minister.office?.startsWith('Đã '));
}

function proposeMajorDecisions(state: GameState): void {
  const nation = state.playerNation;
  const court = state.nations[nation].court;
  if (!court) return;
  court.pendingEdicts = court.pendingEdicts ?? [];
  if (court.pendingEdicts.length >= 3) return;
  const relations = listRelations(state, nation);
  const currentWar = relations.find((relation) => relation.relation === 'war');
  if (state.nations[nation].warExhaustion >= 30 && currentWar
    && !court.pendingEdicts.some((edict) => edict.category === 'peace')) {
    court.pendingEdicts.push({
      id: `peace-${state.currentYear}`, title: 'Đề nghị nghị hòa',
      description: `Chiến phí và tổn thất tăng cao. Bộ Binh cùng bộ Hộ đề nghị thương lượng với ${currentWar.other}.`,
      category: 'peace', proposedBy: 'Bộ Binh và Bộ Hộ', risk: 28,
    });
  } else if (!currentWar && court.traits.ambition >= 68 && court.traits.military >= 65
    && state.nations[nation].stability >= 65
    && !court.pendingEdicts.some((edict) => edict.category === 'war')) {
    const ownPower = computeStrength(state, nation).power;
    const target = relations.filter((relation) => relation.relation === 'peace')
      .map((relation) => ({ id: relation.other, power: computeStrength(state, relation.other).power }))
      .filter((entry) => ownPower > entry.power * 1.5)
      .sort((a, b) => a.power - b.power)[0];
    if (target) court.pendingEdicts.push({
      id: `war-${state.currentYear}`, title: 'Tấu trình xuất binh',
      description: `Bộ Binh nhận định có ưu thế quân sự trước ${target.id}. Đây là quyết định trọng đại, chỉ được thi hành khi nhà vua chuẩn y.`,
      category: 'war', proposedBy: 'Bộ Binh và Hội đồng quân cơ', risk: Math.round(court.traits.ambition * 0.55),
    });
  }
  if (state.currentYear >= 1466 && state.nations[nation].stability > 82
    && !court.pendingEdicts.some((edict) => edict.category === 'reform')) {
    court.pendingEdicts.push({
      id: `reform-${state.currentYear}`, title: 'Tấu trình chỉnh đốn hành chính',
      description: 'Lục bộ đề nghị tăng cường thanh tra và chuẩn hóa sổ sách ở các địa phương. Nhà vua quyết định có ban hành hay không.',
      category: 'reform', proposedBy: 'Bộ Lại và Hiến sát ty', risk: 18,
    });
  }
}

export function resolveMajorDecision(state: GameState, edictId: string, approve: boolean): boolean {
  const court = state.nations[state.playerNation].court;
  const edict = court?.pendingEdicts?.find((item) => item.id === edictId);
  if (!court || !edict) return false;
  court.pendingEdicts = court.pendingEdicts!.filter((item) => item.id !== edictId);
  if (!approve) {
    state.history.push({ year: state.currentYear, text: `Nhà vua bác tấu: ${edict.title}. Triều đình tiếp tục duy trì chính sách hiện hành.` });
    return true;
  }
  let applied = false;
  if (edict.category === 'peace') {
    const target = listRelations(state, state.playerNation).find((relation) => relation.relation === 'war');
    if (target) { makePeace(state, state.playerNation, target.other); applied = true; }
  } else if (edict.category === 'war') {
    const targetId = edict.description.match(/trước ([^.]+)/)?.[1];
    const target = listRelations(state, state.playerNation).find((relation) => relation.other === targetId && relation.relation !== 'war');
    if (target) { declareWar(state, state.playerNation, target.other); applied = true; }
  } else if (edict.category === 'reform') {
    for (const provinceId of provincesOf(state, state.playerNation)) {
      const admin = state.provinceAdministration?.[provinceId];
      if (admin) admin.corruption = clamp(admin.corruption - 3);
    }
    applied = true;
  }
  if (applied) state.history.push({ year: state.currentYear, text: `Nhà vua chuẩn y đại sự: ${edict.title} theo tấu trình của ${edict.proposedBy}.` });
  return applied;
}

/** Routine government is delegated to ministers and provincial officials; major choices stay with the player. */
export function runPlayerAdministration(state: GameState): void {
  const nation = state.playerNation;
  const court = state.nations[nation].court;
  if (!court) return;
  if (state.mode === 'historical' && nation === 'daiviet') {
    const retired: Record<string, number> = { 'Lê Sát': 1437, 'Nguyễn Trãi': 1442, 'Nguyễn Xí': 1465, 'Đinh Liệt': 1471 };
    court.ministers.forEach((minister) => {
      const year = retired[minister.name];
      if (year && state.currentYear > year && !minister.office?.startsWith('Đã ')) {
        minister.office = `Đã rời triều (${year})`;
        minister.historical = true;
      }
    });
    if (state.currentYear >= 1465) {
      const militaryMinister = court.ministers.find((minister) => minister.role === 'military' && !minister.office?.startsWith('Đã '));
      if (militaryMinister?.name === 'Nguyễn Xí') { militaryMinister.name = 'Đinh Liệt'; militaryMinister.office = 'Đại tướng quân (võ ban)'; militaryMinister.historical = true; }
    }
  }
  const rulerAway = Boolean(state.rulerJourney);
  const rulerAbility = (court.traits.politics + court.traits.wisdom + court.traits.decisiveness) / 3;
  const usesChancellor = state.courtModel === 'chief-minister'
    || (state.courtModel === 'auto' && (state.currentYear < 1466 || state.campaignEra === 1428 && state.currentYear < 1466));
  court.governmentModel = usesChancellor ? 'chancellor' : 'six-ministries';
  if (state.mode === 'historical' && state.playerNation === 'daiviet') {
    state.administrativeReform = state.currentYear >= 1471 ? 'thirteen-circuits' : state.currentYear >= 1466 ? 'twelve-circuits' : 'five-circuits';
  }

  const chancellor = court.chiefMinister;
  const delegatedToChancellor = usesChancellor && Boolean(chancellor)
    && (rulerAway || rulerAbility < 45);
  const councilRoles = usesChancellor
    ? (delegatedToChancellor ? ['interior', 'finance', 'military', 'diplomacy'] as MinisterRole[] : ['interior', 'finance', 'military'] as MinisterRole[])
    : SIX_ROLES;

  // Six ministries (or the chancellor's council) make one routine decision each year.
  proposeMajorDecisions(state);
  const advice = getCouncilAdvice(state, nation);
  const best = advice[0];
  const leadRole = best?.id === 'farm' || best?.id === 'market' ? 'finance'
    : best?.id === 'fortress' || best?.id === 'recruit' ? 'military'
      : best?.id === 'relief' ? 'justice' : 'rites';
  const leadMinister = ministerForRole(state, nation, leadRole)
    ?? court.ministers.find((m) => councilRoles.includes(m.role))
    ?? chancellor;
  if (best && leadMinister) {
    const success = enactCouncilPolicy(state, nation, best.id);
    if (success) {
      state.history.push({
        year: state.currentYear,
        text: `${leadMinister.office ?? leadMinister.name} tự quyết việc thường chính: ${best.title}. Hiệu quả dựa trên tài năng ${leadMinister.skill}, liêm chính ${leadMinister.integrity} và mức trung thành ${leadMinister.loyalty}.`,
      });
    }
  }

  // Every province is administered by its own governor. Skill and integrity shape order,
  // prosperity and leakage; ambition/low loyalty can increase corruption and separatist risk.
  for (const [provinceId, governor] of Object.entries(state.localGovernors ?? {})) {
    if (state.provinceOwners[provinceId] !== nation) continue;
    const admin = state.provinceAdministration?.[provinceId];
    if (!admin) continue;
    const civilCapacity = governor.civilSkill * 0.35 + (governor.threeTy?.thuaTuyen.skill ?? governor.civilSkill) * 0.2 + (governor.threeTy?.hienSat.skill ?? governor.integrity) * 0.15 + governor.integrity * 0.2 + governor.loyalty * 0.1;
    const militaryCapacity = governor.militarySkill * 0.45 + (governor.threeTy?.doTongBinh.skill ?? governor.militarySkill) * 0.3 + governor.loyalty * 0.15 + governor.integrity * 0.1;
    const province = PROVINCE_BY_ID[provinceId];
    const frontier = province?.terrain === 'mountains' || province?.terrain === 'coast';
    admin.order = clamp(admin.order + (civilCapacity - 60) * 0.035 + (frontier ? (militaryCapacity - 55) * 0.018 : 0) - governor.ambition * 0.006);
    admin.prosperity = clamp(admin.prosperity + (civilCapacity - 58) * 0.028 + (admin.order - 60) * 0.012);
    const graft = (100 - governor.integrity) * 0.018 + governor.ambition * 0.009 - governor.loyalty * 0.006;
    admin.corruption = clamp(admin.corruption + graft - (governor.integrity > 75 ? 0.25 : 0));
    if (admin.corruption > 65 && Math.random() < 0.18) {
      state.nations[nation].resources.copperCash = Math.max(0, state.nations[nation].resources.copperCash - 25);
      admin.order = clamp(admin.order - 2);
      state.history.push({ year: state.currentYear, text: `Quan lại tại ${province?.name ?? provinceId} bị tố cáo tham nhũng, thất thoát 25 tiền đồng và làm dân tình bất bình.` });
    }
    if (admin.order < 25 && Math.random() < 0.12) {
      state.nations[nation].stability = clamp(state.nations[nation].stability - 1.5);
      state.history.push({ year: state.currentYear, text: `Trật tự tại ${province?.name ?? provinceId} suy giảm; triều đình cần xem xét thay quan hoặc giảm sưu dịch.` });
    }
  }

  if (rulerAway) {
    const acting = delegatedToChancellor ? `Tể tướng ${chancellor?.name}` : 'Sáu bộ và hội đồng đại thần';
    if (Math.random() < 0.35) state.history.push({ year: state.currentYear, text: `Nhà vua đang ở ngoài kinh thành; ${acting} thay mặt triều đình giải quyết chính vụ thường nhật.` });
  } else if (rulerAbility < 45 && chancellor) {
    state.history.push({ year: state.currentYear, text: `Vì vua thiếu tư chất tự quyết, Tể tướng ${chancellor.name} chủ trì triều chính; các đại sự vẫn chờ hoàng đế chuẩn y.` });
  }
}



export function interactWithGovernor(state: GameState, provinceId: string, action: 'audience' | 'reward' | 'investigate' | 'dismiss'): boolean {
  const governor = state.localGovernors?.[provinceId];
  const admin = state.provinceAdministration?.[provinceId];
  if (!governor || !admin || state.provinceOwners[provinceId] !== state.playerNation) return false;
  governor.social ??= createNpcSocialProfile(governor.civilSkill + governor.militarySkill, governor.office);
  if (action === 'audience') {
    governor.social.happiness = clamp(governor.social.happiness + 4);
    governor.social.affinity = clamp(governor.social.affinity + 5);
    state.history.push({ year: state.currentYear, text: `Nhà vua triệu kiến ${governor.name}, nghe báo cáo dân tình tại ${PROVINCE_BY_ID[provinceId]?.name}.` });
  } else if (action === 'reward') {
    const nation = state.nations[state.playerNation];
    if (nation.resources.copperCash < 30) return false;
    nation.resources.copperCash -= 30;
    governor.loyalty = clamp(governor.loyalty + 8);
    governor.social.affinity = clamp(governor.social.affinity + 8);
    governor.social.happiness = clamp(governor.social.happiness + 6);
  } else if (action === 'investigate') {
    admin.corruption = clamp(admin.corruption - 12);
    if (governor.integrity < 40) governor.loyalty = clamp(governor.loyalty - 8);
    else governor.integrity = clamp(governor.integrity + 2);
    state.history.push({ year: state.currentYear, text: `Triều đình cử quan thanh tra đến ${PROVINCE_BY_ID[provinceId]?.name}, kiểm tra sổ thuế và việc dùng công quỹ.` });
  } else {
    governor.office = 'Đã bị cách chức';
    governor.loyalty = clamp(governor.loyalty - 20);
    admin.corruption = clamp(admin.corruption - 4);
    admin.order = clamp(admin.order - 3);
    state.history.push({ year: state.currentYear, text: `Quan cai trị ${PROVINCE_BY_ID[provinceId]?.name} bị cách chức; triều đình phải bổ nhiệm người thay thế.` });
  }
  return true;
}

export function interactWithMinister(state: GameState, ministerId: string, action: 'audience' | 'reward' | 'reprimand' | 'dismiss'): boolean {
  const court = state.nations[state.playerNation].court;
  const minister = court?.ministers.find((item) => item.id === ministerId) ?? (court?.chiefMinister?.id === ministerId ? court.chiefMinister : undefined);
  if (!court || !minister || minister.office === 'Đã bãi chức' || minister.office === 'Đã xin cáo quan') return false;
  minister.social ??= createNpcSocialProfile(minister.skill + minister.ambition, minister.role);
  const social = minister.social;
  if (action === 'audience') {
    const monthKey = String(state.currentYear) + '-' + String(state.currentMonth);
    court.audienceCooldowns ??= {};
    if (court.audienceCooldowns[minister.id] === monthKey) return false;
    court.audienceCooldowns[minister.id] = monthKey;
    court.selectedAudienceNpcId = minister.id;
    social.happiness = clamp(social.happiness + 3);
    social.affinity = clamp(social.affinity + 4);
    state.history.push({ year: state.currentYear, text: `Nhà vua triệu kiến ${minister.name}, nghe trình bày về công việc ${minister.office ?? minister.role}.` });
  } else if (action === 'reward') {
    const nation = state.nations[state.playerNation];
    if (nation.resources.copperCash < 40) return false;
    nation.resources.copperCash -= 40;
    minister.loyalty = clamp(minister.loyalty + 7);
    social.happiness = clamp(social.happiness + 9);
    social.affinity = clamp(social.affinity + 8);
    social.reputation = clamp(social.reputation + 2);
    state.history.push({ year: state.currentYear, text: `Nhà vua ban thưởng 40 tiền đồng cho ${minister.name}; lòng trung thành tăng lên.` });
  } else if (action === 'reprimand') {
    minister.loyalty = clamp(minister.loyalty - (social.temperament === 'upright' ? 1 : 6));
    social.happiness = clamp(social.happiness - 8);
    social.affinity = clamp(social.affinity - 6);
    social.fear = clamp(social.fear + 5);
    if (social.temperament === 'hot_blooded' || social.temperament === 'scheming') minister.ambition = clamp(minister.ambition + 3);
    state.history.push({ year: state.currentYear, text: `Nhà vua khiển trách ${minister.name}; phản ứng của quan tùy thuộc tính cách.` });
  } else {
    minister.office = 'Đã bãi chức';
    minister.loyalty = clamp(minister.loyalty - 15);
    social.happiness = clamp(social.happiness - 20);
    social.affinity = clamp(social.affinity - 15);
    const replacementNames = ['Phạm Văn Kính', 'Nguyễn Đức Hòa', 'Trần Công Đạt', 'Lê Hữu Tín', 'Đỗ Minh Chính', 'Vũ Quốc An'];
    const seed = state.currentYear * 13 + state.currentMonth * 7 + court.ministers.length * 3;
    const replacement = {
      id: `replacement-${minister.role}-${state.currentYear}-${state.currentMonth}-${court.ministers.length}`,
      name: replacementNames[Math.abs(seed) % replacementNames.length],
      role: minister.role,
      skill: clamp(Math.round(minister.skill * 0.65 + 25 + (seed % 11)), 35, 82),
      loyalty: 65,
      ambition: 35 + Math.abs(seed * 3) % 35,
      integrity: 55 + Math.abs(seed * 5) % 35,
      office: minister.office?.replace(/^Đã bãi chức:?\s*/, '') || 'Quan phụ trách',
      branch: minister.branch,
      historical: false,
    };
    court.ministers.push(replacement);
    if (court.chiefMinister?.id === minister.id || court.chancellorId === minister.id) {
      court.chiefMinister = { ...replacement, office: 'Tể tướng / Tả tướng quốc' };
      court.chancellorId = replacement.id;
    }
    state.history.push({ year: state.currentYear, text: `Nhà vua bãi chức ${minister.name} và bổ nhiệm ${replacement.name} tạm thay giữ chức ${replacement.office}. Có thể khảo xét, bổ nhiệm người tài hơn sau này.` });
  }
  return true;
}

export function conductRoyalExam(state: GameState): ExamCandidate[] {
  const court = state.nations[state.playerNation].court;
  if (!court || state.nations[state.playerNation].resources.copperCash < 120) return [];
  state.nations[state.playerNation].resources.copperCash -= 120;
  const specialties: MinisterRole[] = ['personnel', 'finance', 'rites', 'military', 'justice', 'works'];
  const surnames = ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Vũ', 'Đỗ', 'Bùi', 'Đặng', 'Hoàng', 'Dương'];
  const given = ['Văn', 'Công', 'Hữu', 'Minh', 'Quốc', 'Đức', 'Trọng', 'Khắc', 'Bá', 'Thành'];
  const candidates = Array.from({ length: 5 }, (_, index) => ({
    id: `exam-${state.currentYear}-${state.currentMonth}-${index}-${Math.floor(Math.random() * 10000)}`,
    name: surnames[Math.floor(Math.random() * surnames.length)] + ' ' + given[Math.floor(Math.random() * given.length)],
    talent: 45 + Math.floor(Math.random() * 51),
    integrity: 40 + Math.floor(Math.random() * 61),
    loyalty: 45 + Math.floor(Math.random() * 51),
    ambition: 20 + Math.floor(Math.random() * 71),
    specialty: specialties[Math.floor(Math.random() * specialties.length)],
  }));
  court.examCandidates = [...(court.examCandidates ?? []), ...candidates].slice(-30);
  state.history.push({ year: state.currentYear, text: `Triều đình mở khoa thi, thu nhận ${candidates.length} sĩ tử có triển vọng. Nhà vua có thể xem bài, khảo xét và đề bạt người tài.` });
  return candidates;
}

export function appointExamCandidate(state: GameState, candidateId: string): boolean {
  const court = state.nations[state.playerNation].court;
  if (!court) return false;
  const index = (court.examCandidates ?? []).findIndex((candidate) => candidate.id === candidateId);
  if (index < 0) return false;
  const candidate = court.examCandidates![index];
  const role = candidate.specialty;
  const current = court.ministers.find((minister) => minister.role === role);
  if (current) {
    current.name = candidate.name;
    current.skill = candidate.talent;
    current.integrity = candidate.integrity;
    current.loyalty = candidate.loyalty;
    current.ambition = candidate.ambition;
  } else {
    court.ministers.push({
      id: candidate.id, name: candidate.name, role, skill: candidate.talent,
      integrity: candidate.integrity, loyalty: candidate.loyalty, ambition: candidate.ambition,
      office: ({ personnel: 'Thượng thư Lại bộ', finance: 'Thượng thư Hộ bộ', rites: 'Thượng thư Lễ bộ', military: 'Thượng thư Binh bộ', justice: 'Thượng thư Hình bộ', works: 'Thượng thư Công bộ' } as Record<string, string>)[role],
      branch: role === 'military' ? 'military' : 'civil',
    });
  }
  court.examCandidates!.splice(index, 1);
  state.history.push({ year: state.currentYear, text: `Nhà vua khảo xét và bổ nhiệm ${candidate.name} vào chức vụ thuộc ${role}. Tài năng ${candidate.talent}, liêm chính ${candidate.integrity}.` });
  return true;
}

export function performRulerActivity(state: GameState, activity: 'retreat' | 'martial' | 'strategy' | 'statecraft'): boolean {
  const nation = state.nations[state.playerNation];
  const court = nation.court;
  if (!court || nation.resources.copperCash < 60 || court.rulerActivity) return false;
  nation.resources.copperCash -= 60;
  court.rulerActivity = { activity, monthsRemaining: activity === 'retreat' ? 2 : 1 };
  state.history.push({ year: state.currentYear, text: `${court.rulerName} bắt đầu ${activity === 'retreat' ? 'tĩnh dưỡng, điều dưỡng tâm tính' : activity === 'martial' ? 'luyện võ và thao diễn' : activity === 'strategy' ? 'học binh pháp, luyện chiến thuật' : 'ngự lãm chính vụ, học cách trị quốc'}.` });
  return true;
}

export function completeRulerActivity(state: GameState): void {
  const nation = state.nations[state.playerNation];
  const court = nation.court;
  const activity = court?.rulerActivity;
  if (!court || !activity) return;
  activity.monthsRemaining -= 1;
  if (activity.monthsRemaining > 0) return;
  if (activity.activity === 'retreat') {
    court.traits.benevolence = clamp(court.traits.benevolence + 2);
    court.traits.suspicion = clamp(court.traits.suspicion - 3);
    nation.stability = clamp(nation.stability + 1);
  } else if (activity.activity === 'martial') court.traits.military = clamp(court.traits.military + 2);
  else if (activity.activity === 'strategy') {
    court.traits.wisdom = clamp(court.traits.wisdom + 2);
    court.traits.decisiveness = clamp(court.traits.decisiveness + 1);
  } else {
    court.traits.politics = clamp(court.traits.politics + 2);
    court.traits.economy = clamp(court.traits.economy + 1);
  }
  state.history.push({ year: state.currentYear, text: `${court.rulerName} hoàn thành thời gian tu dưỡng; tư chất được cải thiện.` });
  court.rulerActivity = undefined;
}
