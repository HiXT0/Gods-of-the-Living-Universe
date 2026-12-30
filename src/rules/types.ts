import type { RngState } from './rng';

export type GodSigil = 'sun' | 'wave' | 'flame' | 'eye' | 'crescent';
export type ProgressionStage =
  | 'godling_explore'
  | 'orb_contest'
  | 'species_design'
  | 'early_civilization';

export interface GodAppearance {
  sigil: GodSigil;
  color: string;
  formTitle: string;
}

export interface CelestialBodyDef {
  id: string;
  name: string;
  kind: 'star' | 'planet' | 'moon';
  parentId: string | null;
  x: number;
  y: number;
  radius: number;
  orbitRadius?: number;
  color: string;
  description: string;
}

export type DomainId = 'water' | 'fire' | 'wisdom';
export type AiStyle = 'cautious' | 'ambitious' | 'loyal';
export type Mood = 'hopeful' | 'wary' | 'grieving' | 'angry';
export type TrustBand = 'Hostile' | 'Wary' | 'Devoted';
export type OrbStatus = 'hidden' | 'contested' | 'bonded';
export type Habitat = 'wetland' | 'coast' | 'highland' | 'desert' | 'water' | 'cold' | 'hot' | 'dark';
export type BodyPlan = 'amphibious' | 'biped' | 'winged' | 'burrower' | 'crustacean';
export type AgeDirection = 'explore' | 'grow' | 'learn' | 'defend';
export type PactClause =
  | 'non_aggression'
  | 'shared_clues'
  | 'aether_tithe'
  | 'mutual_defense'
  | 'open_borders';
export type PermissionKind = 'visit' | 'power' | 'research' | 'trade' | 'settle';
export type EcologyState = {
  producers: number;
  grazers: number;
  predators: number;
  recyclers: number;
  disease: number;
};
export type PactStatus = 'proposed' | 'active' | 'declined' | 'expired' | 'left' | 'broken';
export type WarStake = 'orb' | 'territory' | 'research' | 'tribute';

export interface SiteDef {
  id: string;
  name: string;
  body: 'planet' | 'moon';
  biome: Habitat;
  x: number;
  y: number;
  labelDx: number;
  labelDy: number;
  labelAnchor: 'start' | 'middle' | 'end';
  minZoomToShow: number; // zoom threshold for progressive atlas labeling
  wildLife: string;
  description: string;
  icon: 'mountain' | 'forest' | 'volcano' | 'wetland' | 'ruins' | 'village' | 'temple' | 'crater';
  isRiverSite?: boolean;
  isHutVillage?: boolean;
}

export interface SiteState {
  id: string;
  exploredBy: string[];
  riverRefilled: boolean;
  plantsRecovered: boolean;
  emptyHutIndex: number | null;
  lastVisitedDay: number | null;
}

export interface OrbPastHolder {
  godId: string;
  godName: string;
  fromDay: number;
  toDay: number | null;
  reason: string;
}

export interface OrbState {
  id: string;
  name: string;
  status: OrbStatus;
  siteId: string;
  clueSiteIds: string[];
  clueDay: number;
  clueRevealed: boolean;
  siteFound: boolean;
  finderGodId: string | null;
  holderGodId: string | null;
  spark: number; // [PLAN v7] Spark lives on the Orb (0..100, starts empty)
  drawnByGodIds: string[]; // Creator's draw allowed once per Orb per season
  carriesSpecies: boolean;
  /** Last civilization bonded to this Orb; restored when another god inherits it. */
  speciesSnapshot?: SpeciesState | null;
  peopleSnapshot?: PeopleState | null;
  pastHolders: OrbPastHolder[];
}

export interface ProxyState {
  name: string;
  heirName: string;
  ageDays: number;
  alive: boolean;
  rejected: boolean;
  rejectionReason: string | null;
  loyalty: number; // 1..5, set when appointed
  flaw: string; // one of PROXY_FLAWS
}

export interface PeopleState {
  name: string;
  population: number;
  food: number;
  knowledge: number;
  cooperation: number;
  progress: number;
  trust: number;
  mood: Mood;
  lastReactionReason: string;
  ageDirection: AgeDirection; // [PLAN v7] explore, grow, learn, defend
  proxy: ProxyState | null; // appointing a proxy costs 30 Aether
  absencePopLostThisAge: number;
  ageStartPopulation: number;
  ecology: EcologyState;
  crisesSurvived: number;
}

export interface SpeciesTraitDef {
  id: string;
  name: string;
  strength: string;
  drawback: string;
  allowedHabitats: Habitat[]; // empty = Any
  conflictsWith?: string; // e.g., Heat lover vs Cold lover
  effectTag: 'food' | 'knowledge' | 'cooperation' | 'defense' | 'exploration';
}

export interface SpeciesChangePending {
  kind: 'small' | 'major';
  targetHabitat: Habitat;
  targetBodyPlan: BodyPlan;
  targetTraits: string[];
  softenedDrawback?: string;
  startedDay: number;
  completesDay: number;
}

export interface SpeciesState {
  name: string;
  habitat: Habitat;
  bodyPlan: BodyPlan;
  traitIds: string[]; // 3 initial, up to 4 after major Spark change
  softenedDrawbacks: string[];
  pendingChange: SpeciesChangePending | null;
  inheritedFromGodId: string | null;
  lastChangeReception?: 'welcomed' | 'feared' | 'split' | null;
}

export interface AbilityDef {
  id: string;
  domain: DomainId;
  name: string;
  cost: number; // [PLAN v7] 20 Aether
  effectText: string;
  sideEffectText: string;
  previewText: string;
  counters: string;
  counteredBy: string;
  needsSiteTarget?: boolean;
}

export interface DilemmaChoice {
  id: string;
  label: string;
  costSummary: string;
  gainSummary: string;
  effects: {
    food?: number;
    knowledge?: number;
    cooperation?: number;
    trust?: number;
    aether?: number;
    population?: number;
  };
  moodIfChosen: Mood;
  reasonText: string;
}

export interface DilemmaDef {
  id: string;
  role: 'godling' | 'creator' | 'any';
  title: string;
  speaker: string;
  prompt: string;
  choices: DilemmaChoice[];
  requiresHabitat?: Habitat[];
  requiresTrait?: string[];
  requiresMinPopulation?: number;
  speakerMood?: Mood;
}

export interface GodState {
  id: string;
  name: string;
  domain: DomainId;
  isHuman: boolean;
  aiStyle: AiStyle | null;
  aether: number;
  aetherReceivedToday: number;
  deedsAetherEarnedToday: number;
  isCreator: boolean;
  bondedOrbId: string | null;
  creatorBondedDay: number | null;
  hasRemnantFaith: boolean; // [PLAN v7] +3 Aether/day after losing an Orb until bonded again
  creatorCooldownUntilDay: number; // 7-day wait after giving up an Orb
  weakenedUntilDay: number; // 3 real days when defeated
  lockedAbilityId: string | null; // 1 ability locked while weakened or after Godling war loss
  lockedAbilityUntilDay: number;
  lastAttackedDay: number; // attacked at most once in 7 days
  protectedLeaveScheduledDay: number | null; // 48h advance notice
  protectedLeaveUntilDay: number | null;
  protectedLeaveUsedThisSeason: boolean;
  lateJoinerWaitUntilDay?: number; // late joiners cannot back Orb claims for 3 days
  wardExpiresDay?: Record<string, number>;
  hoursSinceLastAction: number;
  homeSiteId: string;
  people: PeopleState | null; // [PLAN v7] ONLY Creators have a people! Godlings have null.
  species: SpeciesState | null; // [PLAN v7] ONLY Creators have a species!
  activeDilemmaId: string | null;
  dilemmasResolved: string[];
  abilityCooldowns: Record<string, number>;
  wards: string[];
  titles: string[];
  warsWon: number;
  orbsHeldCount: number;
  lostOrbOnce: boolean;
  comebackAfterLoss: boolean;
  longestOrbHoldDays: number;
  sitesExploredCount: number;
  pactsKept: number;
  pactsBroken: number;
  abilitiesUsed: number;
  discoveredClues: string[];
  appearance?: GodAppearance;
  progressionStage?: ProgressionStage;
  rainSceneCompleted: boolean;
}

export interface ContestBid {
  godId: string;
  round: number;
  amount: number;
  alliedGodlingIds: string[]; // up to 2 other Godlings
  alliedAmounts: Record<string, number>;
  helperCreatorId: string | null; // at most 1 Creator helper
  helperAmount: number; // up to 20 Aether
}

export interface ContestRoundResult {
  round: number;
  totalsByGod: Record<string, number>;
  leaderGodId: string | null;
  note: string;
}

export interface OrbContestState {
  id: string;
  orbId: string;
  day: number;
  round: number;
  minutesLeftInRound: number;
  active: boolean;
  bids: ContestBid[]; // SECRET from other players until round totals show
  roundResults: ContestRoundResult[];
  winnerGodId: string | null;
  finderGodId: string | null;
  finderPayout: number;
  refunds: Record<string, number>;
}

export interface PactState {
  id: string;
  proposerId: string;
  targetId: string;
  clause: PactClause;
  status: PactStatus;
  createdDay: number;
  expiresDay: number;
  note: string;
}

export interface WarRoundResult {
  round: number;
  attackerBid: number;
  defenderBid: number;
  attackerEffective: number;
  defenderEffective: number;
  winnerId: string;
  note: string;
}

export interface WarState {
  id: string;
  attackerId: string;
  defenderId: string;
  attackerAllies: string[]; // up to 3 gods total per side
  defenderAllies: string[];
  stake: WarStake;
  noticeEndsTotalMinutes: number; // 48h notice
  nextRoundTotalMinutes: number; // 1 round every 12h
  attackerSpent: number; // max 150
  defenderSpent: number; // max 150
  currentRound: number;
  rounds: WarRoundResult[];
  attackerWins: number;
  defenderWins: number;
  active: boolean;
  winnerId: string | null;
  declaredDay: number;
  pendingA?: number;
  pendingD?: number;
  tributeUntilDay?: number;
  territoryUntilDay?: number;
  researchUntilDay?: number;
  attackerHelperId?: string | null;
  attackerHelperAmount?: number;
  defenderHelperId?: string | null;
  defenderHelperAmount?: number;
  beneficiaryId?: string | null; // named Godling who bonds if a Godling side wins an Orb
}

export interface MessageState {
  id: string;
  fromGodId: string;
  toGodId: string;
  day: number;
  text: string;
  read: boolean;
}

export interface ChronicleEntry {
  id: string;
  day: number;
  hour: number;
  minute: number;
  category:
    | 'world'
    | 'orb'
    | 'contest'
    | 'people'
    | 'dilemma'
    | 'ability'
    | 'pact'
    | 'war'
    | 'creator'
    | 'season';
  text: string;
  reason?: string;
  visibility: 'public' | 'private';
  visibleToGodIds?: string[];
}

export interface GameEvent {
  type: string;
  message: string;
  reason?: string;
  godId?: string;
}

export interface GameState {
  version: number;
  seed: number;
  rng: RngState;
  started: boolean;
  seasonEnded: boolean;
  totalMinutes: number;
  humanGodId: string;
  gods: Record<string, GodState>;
  godOrder: string[];
  sites: Record<string, SiteState>;
  orbs: Record<string, OrbState>;
  activeContest: OrbContestState | null;
  lastContestResult: OrbContestState | null;
  pacts: PactState[];
  wars: WarState[];
  messages: MessageState[];
  chronicle: ChronicleEntry[];
  nextIdCounter: number;
  tutorialDismissed: boolean;
  seasonTitles: Record<string, { godId: string; godName: string; reason: string }[]>;
}

// --- Typed Commands ---
export type GameCommand =
  | { type: 'START_GAME'; name?: string; domain: DomainId; appearance?: GodAppearance; seed?: number; startAsCreator?: boolean }
  | { type: 'SET_NAME'; godId: string; name: string }
  | { type: 'DISMISS_TUTORIAL' }
  | { type: 'SET_AGE_DIRECTION'; godId: string; direction: AgeDirection }
  | { type: 'REST_UNTIL_ORB_HOUR' }
  | { type: 'EXPLORE_SITE'; godId: string; siteId: string }
  | { type: 'APPOINT_PROXY'; godId: string; name: string; heirName: string; loyalty?: number; flaw?: string }
  | { type: 'RESOLVE_DILEMMA'; godId: string; dilemmaId: string; choiceId: string }
  | { type: 'USE_ABILITY'; godId: string; abilityId: string; targetGodId?: string; targetSiteId?: string }
  | { type: 'PLACE_BID'; godId: string; amount: number; alliedGodlingIds?: string[]; alliedAmounts?: Record<string, number>; helperCreatorId?: string; helperAmount?: number }
  | { type: 'CREATOR_DRAW_SPARK'; godId: string; orbId: string }
  | { type: 'GIVE_UP_ORB'; godId: string; orbId: string }
  | { type: 'DESIGN_SPECIES'; godId: string; name: string; habitat: Habitat; bodyPlan: BodyPlan; traitIds: string[] }
  | { type: 'EVOLVE_SPECIES_SMALL'; godId: string; drawbackTraitId: string }
  | { type: 'EVOLVE_SPECIES_MAJOR'; godId: string; newTraitId: string; replaceTraitId?: string }
  | { type: 'TRANSFER_AETHER'; fromGodId: string; toGodId: string; amount: number }
  | { type: 'PROPOSE_PACT'; proposerId: string; targetId: string; clause: PactClause }
  | { type: 'RESPOND_PACT'; godId: string; pactId: string; accept: boolean }
  | { type: 'LEAVE_PACT'; godId: string; pactId: string }
  | { type: 'BREAK_PACT'; godId: string; pactId: string }
  | { type: 'SEND_MESSAGE'; fromGodId: string; toGodId: string; text: string }
  | { type: 'DECLARE_WAR'; attackerId: string; defenderId: string; stake: WarStake; allyIds?: string[]; beneficiaryId?: string; helperCreatorId?: string; helperAmount?: number }
  | { type: 'ASSIGN_WAR_HELPER'; godId: string; warId: string; side: 'attacker' | 'defender'; helperCreatorId: string; amount: number }
  | { type: 'PLACE_WAR_BID'; godId: string; warId: string; amount: number }
  | { type: 'RESOLVE_WAR_ROUND'; godId: string; warId: string }
  | { type: 'SCHEDULE_PROTECTED_LEAVE'; godId: string; days: number }
  | { type: 'END_PROTECTED_LEAVE'; godId: string }
  | { type: 'ADVANCE_TIME'; minutes: number; active?: boolean }
  // Dev-panel commands (hidden from normal play)
  | { type: 'DEV_GRANT_AETHER'; godId: string; amount: number }
  | { type: 'DEV_START_CONTEST'; orbId?: string }
  | { type: 'DEV_SKIP'; minutes: number }
  | { type: 'DEV_UNLOCK' }
  | { type: 'DEV_MAKE_CREATOR'; godId: string }
  | { type: 'DEV_START_WAR'; attackerId: string; defenderId: string }
  | { type: 'DEV_START_DILEMMA'; godId: string; dilemmaId: string }
  | { type: 'DEV_SET_SEED'; seed: number };

export interface CommandResult {
  ok: boolean;
  error?: string;
  state: GameState;
  events: GameEvent[];
}

export interface RulesContext {
  nowLabel?: string;
}

export interface PublicOrbView {
  id: string;
  name: string;
  status: OrbStatus;
  siteId: string | null;
  siteFound: boolean;
  clueRevealed: boolean;
  clueSiteIds: string[];
  holderGodId: string | null;
  finderGodId: string | null;
  spark: number | null; // visible only to holder
  pastHolders: OrbPastHolder[];
}

export interface PublicContestView {
  id: string;
  orbId: string;
  day: number;
  round: number;
  minutesLeftInRound: number;
  active: boolean;
  myBids: ContestBid[];
  otherBidCount: number;
  roundResults: ContestRoundResult[];
  winnerGodId: string | null;
  finderGodId: string | null;
  finderPayout: number;
}

export interface PublicGodView {
  id: string;
  name: string;
  domain: DomainId;
  isHuman: boolean;
  aiStyle: AiStyle | null;
  isCreator: boolean;
  weakenedUntilDay: number;
  protectedLeaveUntilDay: number | null;
  homeSiteId: string;
  peopleName: string | null;
  population: number | null;
  trustBand: TrustBand | null;
  aether: number | null;
  spark: number | null;
  wards: string[];
  warsWon: number;
  orbsHeldCount: number;
  pactsKept: number;
  pactsBroken: number;
  titles: string[];
}

export interface PlayerView {
  viewerGodId: string;
  started: boolean;
  seasonEnded: boolean;
  seed: number;
  totalMinutes: number;
  day: number;
  hour: number;
  minute: number;
  age: number;
  year: number; // [PLAN v7] 100 civilization years per real day
  minutesUntilOrbHour: number;
  inOrbHour: boolean;
  self: GodState;
  selfOrbSpark: number | null;
  others: PublicGodView[];
  sites: Record<string, SiteState>;
  orbs: PublicOrbView[];
  activeContest: PublicContestView | null;
  lastContestResult: PublicContestView | null;
  pacts: PactState[];
  wars: WarState[];
  messages: MessageState[];
  chronicle: ChronicleEntry[];
  tutorialDismissed: boolean;
  seasonTitles: GameState['seasonTitles'];
}
