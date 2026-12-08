import { PROVINCE_BY_ID } from '../data/nations';
import { provincesOf } from './state';
import { computeStrength, declareWar, makePeace } from './military';
import { listRelations } from './diplomacy';
import { getCouncilAdvice, enactCouncilPolicy } from './ai';
import type { GameState, NationId, MinisterRole, ExamCandidate } from '../types';

const SIX_ROLES: MinisterRole[] = ['personnel', 'finance', 'rites', 'military', 'justice', 'works'];

function clamp(value: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, value));
}

function ministerForRole(state: GameState, nation: NationId, role: MinisterRole) {
  const ministers = state.nations[nation].court?.ministers ?? [];
  return ministers.find((minister) => minister.role === role);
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
