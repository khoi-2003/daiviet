export type NationId = 'daiviet' | 'minh' | 'lanxang' | 'khmer' | 'champa';

export type TerrainType = 'plains' | 'hills' | 'mountains' | 'coast' | 'river_delta';

export type NationRelation = 'peace' | 'war' | 'truce' | 'vassal';
export type GameMode = 'historical' | 'sandbox';
export type CampaignEra = 1428 | 1460;
export type GameDifficulty = 'easy' | 'normal' | 'hard';
export type RulerTravelPurpose = 'inspection' | 'pilgrimage' | 'campaign';
export interface RulerJourney { destinationProvinceId: string; purpose: RulerTravelPurpose; monthsRemaining: number; }
export type CourtModel = 'auto' | 'chief-minister' | 'six-ministries';

export interface ResourceState {
  copperCash: number;
  silver: number;
  rice: number;
  manpower: number;
  prestige: number;
  wood?: number;
  iron?: number;
  horses?: number;
  cloth?: number;
  fish?: number;
}

export interface ProvinceEconomyState {
  population: number;
  arableLand: number;
  fertility: number;
  riceReserve: number;
}

export interface RulerTraits {
  military: number;
  politics: number;
  economy: number;
  wisdom: number;
  ambition: number;
  benevolence: number;
  suspicion: number;
  decisiveness: number;
}

export type MinisterRole = 'military' | 'finance' | 'interior' | 'diplomacy' | 'personnel' | 'rites' | 'justice' | 'works';
export type NpcTemperament = 'upright' | 'ambitious' | 'cautious' | 'hot_blooded' | 'benevolent' | 'scheming' | 'diligent';
export type NpcLifestyle = 'frugal' | 'scholarly' | 'martial' | 'luxurious' | 'religious' | 'social';
export interface NpcSocialProfile {
  temperament: NpcTemperament;
  lifestyle: NpcLifestyle;
  age: number;
  health: number;
  reputation: number;
  affinity: number;
  familyInfluence: number;
  faction: string;
  happiness: number;
  ambition: number;
  fear: number;
  experience: number;
  canResign: boolean;
}

export interface CourtMinister {
  id: string;
  name: string;
  role: MinisterRole;
  skill: number;
  loyalty: number;
  ambition: number;
  integrity: number;
  office?: string;
  branch?: 'civil' | 'military';
  social?: NpcSocialProfile;
  historical?: boolean;
}

export interface LocalGovernor {
  id: string;
  provinceId: string;
  name: string;
  office: string;
  civilSkill: number;
  militarySkill: number;
  integrity: number;
  loyalty: number;
  ambition: number;
  social?: NpcSocialProfile;
  threeTy?: {
    thuaTuyen: { name: string; skill: number };
    doTongBinh: { name: string; skill: number };
    hienSat: { name: string; skill: number };
  };
}

export interface ExamCandidate {
  id: string;
  name: string;
  talent: number;
  integrity: number;
  loyalty: number;
  ambition: number;
  specialty: MinisterRole;
}

export interface PendingEdict {
  id: string;
  title: string;
  description: string;
  category: 'war' | 'peace' | 'tax' | 'reform' | 'appointment';
  proposedBy: string;
  risk: number;
}

export interface RulerActivity {
  activity: 'retreat' | 'martial' | 'strategy' | 'statecraft';
  monthsRemaining: number;
}

export interface SocialCrisisChoice { id: string; label: string; effects: { stability?: number; copperCash?: number; rice?: number; order?: number; prosperity?: number; corruption?: number; loyalty?: number }; }
export interface SocialCrisis { id: string; kind: 'drought' | 'flood' | 'locusts' | 'banditry' | 'revolt' | 'corruption' | 'plague' | 'fire'; title: string; description: string; provinceId: string; severity: number; choices: SocialCrisisChoice[]; }

export interface CourtProfile {
  rulerName: string;
  rulerTitle: string;
  traits: RulerTraits;
  ministers: CourtMinister[];
  chiefMinister?: CourtMinister;
  longTermGoal: 'prosperity' | 'expansion' | 'security' | 'influence' | 'stability';
  lastDecision?: string;
  examCandidates?: ExamCandidate[];
  pendingEdicts?: PendingEdict[];
  rulerActivity?: RulerActivity;
  chancellorId?: string;
  governmentModel?: 'chancellor' | 'six-ministries';
  selectedAudienceNpcId?: string;
  audienceCooldowns?: Record<string, string>;
}

export interface ResearchProject {
  technologyId: string;
  targetLevel: number;
  monthsTotal: number;
  monthsRemaining: number;
  startedYear: number;
  startedMonth: number;
}

export interface NationState {
  id: NationId;
  name: string;
  colorKey: string;
  resources: ResourceState;
  army: number;
  navy: number;
  stability: number;
  warExhaustion: number;
  aiAggression: number;
  court?: CourtProfile;
  technologies?: Record<string, number>;
  researchProject?: ResearchProject;
}

export interface Province {
  id: string;
  name: string;
  owner: NationId;
  terrain: TerrainType;
  /** center point on the strategic map, in world coordinates */
  center: { x: number; y: number };
  /** polygon outline of the province in world coordinates */
  polygon: { x: number; y: number }[];
  baseTax: number;
  baseManpower: number;
  fortLevel: number;
  isCapital: boolean;
  neighbors: string[];
}

export interface River {
  id: string;
  name: string;
  /** polyline in world coordinates */
  path: { x: number; y: number }[];
  width: number;
}

export interface MountainRange {
  id: string;
  name: string;
  path: { x: number; y: number }[];
  peaks: { x: number; y: number; height: number }[];
}

export interface DiplomaticState {
  relation: NationRelation;
  truceUntilYear?: number;
}

export interface GameEventChoice {
  id: string;
  courtModel?: Exclude<CourtModel, 'auto'>;
  rulerChange?: { name: string; title: string; traits?: Partial<RulerTraits> };
  label: string;
  effects: Partial<ResourceState> & { stability?: number; army?: number; navy?: number };
}

export interface GameEvent {
  id: string;
  yearStart: number;
  yearEnd: number;
  scheduledYear?: number;
  historical?: boolean;
  requiresRuler?: string;
  title: string;
  description: string;
  targetNations?: NationId[];
  choices: GameEventChoice[];
}

export interface LogEntry {
  year: number;
  text: string;
}

export type BuildingType = 'farm' | 'granary' | 'market' | 'smithy' | 'mine' | 'port' | 'road' | 'river_dock' | 'fortress';

export interface ProvinceBuilding {
  type: BuildingType;
  level: number;
}

export interface ConstructionProject {
  type: BuildingType;
  targetLevel: number;
  monthsTotal: number;
  monthsRemaining: number;
  startedYear: number;
  startedMonth: number;
}

export interface PendingBattle { attacker: NationId; defender: NationId; provinceId: string; fromProvinceId: string; }

export interface ProvinceSiegeState { attacker: NationId; defender: NationId; fromProvinceId: string; force: number; months: number; progress: number; }

export interface MilitaryCampaignState {
  targetNation: NationId;
  targetProvinceId: string;
  frontProvinceId: string;
  startedYear: number;
  lastActionYear: number;
  phase: 'mobilizing' | 'assaulting';
}

export interface GameState {
  version: number;
  savedAt: number;
  mode: GameMode;
  campaignEra: CampaignEra;
  difficulty: GameDifficulty;
  rulerJourney?: RulerJourney;
  rulerStatus?: 'healthy' | 'wounded' | 'assassinated';
  pendingBattle?: PendingBattle;
  provinceSieges?: Record<string, ProvinceSiegeState>;
  /** Persistent AI operational plans; each plan coordinates reserve movements toward a selected front. */
  militaryCampaigns?: Partial<Record<NationId, MilitaryCampaignState>>;
  triggeredEvents: string[];
  courtModel: CourtModel;
  currentYear: number;
  currentMonth: number;
  playerNation: NationId;
  nations: Record<NationId, NationState>;
  provinceOwners: Record<string, NationId>;
  provinceArmies: Record<string, number>;
  provinceBuildings: Record<string, ProvinceBuilding[]>;
  provinceConstruction?: Record<string, ConstructionProject>;
  provinceEconomy?: Record<string, ProvinceEconomyState>;
  /** Levels of the six-ministry technology tracks, keyed by technology id. */
  technologies?: Record<string, number>;
  /** One active court policy for each ministry branch. */
  ministryPolicies?: Partial<Record<'personnel' | 'finance' | 'rites' | 'military' | 'justice' | 'works', string>>;
  localGovernors?: Record<string, LocalGovernor>;
  provinceAdministration?: Record<string, { taxRate: number; order: number; prosperity: number; corruption: number }>;
  administrativeReform?: 'five-circuits' | 'twelve-circuits' | 'thirteen-circuits';
  mapDetailLevel?: 'world' | 'regional' | 'local';
  pendingCrisis?: SocialCrisis;
  socialEventCooldown?: number;
  diplomacy: Record<string, DiplomaticState>;
  history: LogEntry[];
}
