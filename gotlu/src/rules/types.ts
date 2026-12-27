import type { RngState } from './rng';

export type DomainId = 'water' | 'fire' | 'wisdom';
export type AiStyle = 'cautious' | 'ambitious' | 'loyal';
export type Mood = 'hopeful' | 'wary' | 'grieving' | 'angry';
export type TrustBand = 'Hostile' | 'Wary' | 'Devoted';
export type OrbStatus = 'hidden' | 'contested' | 'bonded';
export type Habitat = 'wetland' | 'coast' | 'highland' | 'desert' | 'lunar';
export type BodyPlan = 'amphibious' | 'biped' | 'winged' | 'burrower' | 'crustacean';
export type PactClause =
  | 'non_aggression'
  | 'shared_clues'
  | 'aether_tithe'
  | 'mutual_defense';
export type PactStatus = 'proposed' | 'active' | 'declined' | 'expired' | 'left' | 'broken';

export interface SiteDef {
  id: string;
  name: string;
  body: 'planet' | 'moon';
  biome: Habitat;
  x: number; // SVG coordinate in 0..800 viewBox
  y: number; // SVG coordinate in 0..520 viewBox
  labelDx: number; // Collision-free label offset
  labelDy: number;
  labelAnchor: 'start' | 'middle' | 'end';
  wildLife: string;
  description: string;
  icon: 'mountain' | 'forest' | 'volcano' | 'wetland' | 'ruins' | 'village' | 'temple' | 'crater';
  isRiverSite?: boolean;
  isHutVillage?: boolean;
}

export interface SiteState {
  id: string;
  exploredBy: string[]; // godIds
  riverRefilled: boolean;
  emptyHutIndex: number | null; // 0..2 if an empty hut marker is active on that exact hut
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
  siteId: string; // SECRET while hidden unless clue discovered / owned
  clueSiteIds: string[]; // sites holding clues to this Orb
  clueDay: number; // day clue becomes public (1, 2, 3, or 15)
  clueRevealed: boolean;
  finderGodId: string | null;
  holderGodId: string | null;
  pastHolders: OrbPastHolder[];
}

export interface ProxyState {
  name: string;
  heirName: string;
  ageDays: number;
  alive: boolean;
  rejected: boolean;
  rejectionReason: string | null;
}

export interface PeopleState {
  name: string;
  population: number;
  food: number; // 0..100
  knowledge: number; // 0..100
  cooperation: number; // 0..100
  progress: number; // monotonic civilization progress
  trust: number; // 0..100
  mood: Mood;
  lastReactionReason: string;
  ageDirection: 'harvest' | 'study' | 'accord';
  proxy: ProxyState;
  absencePopLost: number;
}

export interface SpeciesTraitDef {
  id: string;
  name: string;
  description: string;
  allowedHabitats: Habitat[]; // empty = all habitats
  effectTag: 'food' | 'knowledge' | 'cooperation' | 'defense' | 'exploration';
}

export interface SpeciesChangePending {
  targetHabitat: Habitat;
  targetBodyPlan: BodyPlan;
  targetTraits: string[];
  startedDay: number;
  completesDay: number;
}

export interface SpeciesState {
  name: string;
  habitat: Habitat;
  bodyPlan: BodyPlan;
  traitIds: string[]; // exactly 3
  pendingChange: SpeciesChangePending | null;
  inheritedFromGodId: string | null;
}

export interface AbilityDef {
  id: string;
  domain: DomainId;
  name: string;
  cost: number;
  effectText: string;
  sideEffectText: string;
  previewText: string;
  counteredBy: string; // abilityId
  counters: string; // abilityId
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
  title: string;
  prompt: string;
  choices: DilemmaChoice[];
}

export interface GodState {
  id: string;
  name: string;
  domain: DomainId;
  isHuman: boolean;
  aiStyle: AiStyle | null;
  aether: number;
  aetherTransferredToday: number;
  spark: number;
  isCreator: boolean;
  creatorCooldownUntilDay: number;
  weakenedUntilDay: number;
  warCooldownUntilDay: number;
  protectedLeaveUntilDay: number | null;
  hoursSinceLastAction: number;
  homeSiteId: string;
  people: PeopleState;
  species: SpeciesState;
  activeDilemmaId: string | null;
  dilemmasResolved: string[];
  abilityCooldowns: Record<string, number>; // abilityId -> readyDay
  wards: string[]; // active counter abilityIds
  titles: string[];
  warsWon: number;
  orbsHeldCount: number;
  pactsKept: number;
  pactsBroken: number;
  abilitiesUsed: number;
  discoveredClues: string[]; // orbIds whose clue this god knows
}

export interface ContestBid {
  godId: string;
  round: number; // 1..3
  amount: number;
  helperGodId: string | null;
  helperAmount: number;
}

export interface ContestRoundResult {
  round: number;
  winnerGodId: string | null;
  winningEffectiveBid: number;
  refunds: Record<string, number>;
  note: string;
}

export interface OrbContestState {
  id: string;
  orbId: string;
  day: number;
  round: number; // 1..3
  minutesLeftInRound: number;
  active: boolean;
  bids: ContestBid[]; // SECRET from other players until round resolves
  roundResults: ContestRoundResult[];
  winnerGodId: string | null;
  finderGodId: string | null;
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
  attackerPower: number;
  defenderPower: number;
  winnerId: string;
  note: string;
}

export interface WarState {
  id: string;
  attackerId: string;
  defenderId: string;
  stakeAether: number;
  currentRound: number; // 1..3
  rounds: WarRoundResult[];
  attackerWins: number;
  defenderWins: number;
  active: boolean;
  winnerId: string | null;
  declaredDay: number;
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
  visibleToGodIds?: string[]; // used when visibility === 'private'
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
  totalMinutes: number; // starts at 0 (Day 1, 00:00)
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
  seasonTitles: Record<string, { godId: string; godName: string; reason: string }>;
}

// --- Typed Commands ---
export type GameCommand =
  | { type: 'START_GAME'; name: string; domain: DomainId; seed?: number }
  | { type: 'DISMISS_TUTORIAL' }
  | { type: 'SET_AGE_DIRECTION'; godId: string; direction: 'harvest' | 'study' | 'accord' }
  | { type: 'EXPLORE_SITE'; godId: string; siteId: string }
  | { type: 'RESOLVE_DILEMMA'; godId: string; dilemmaId: string; choiceId: string }
  | { type: 'USE_ABILITY'; godId: string; abilityId: string; targetGodId?: string }
  | { type: 'PLACE_BID'; godId: string; amount: number; helperGodId?: string; helperAmount?: number }
  | { type: 'GIVE_UP_ORB'; godId: string; orbId: string }
  | { type: 'DESIGN_SPECIES'; godId: string; name: string; habitat: Habitat; bodyPlan: BodyPlan; traitIds: string[] }
  | { type: 'TRANSFER_AETHER'; fromGodId: string; toGodId: string; amount: number }
  | { type: 'PROPOSE_PACT'; proposerId: string; targetId: string; clause: PactClause }
  | { type: 'RESPOND_PACT'; godId: string; pactId: string; accept: boolean }
  | { type: 'LEAVE_PACT'; godId: string; pactId: string }
  | { type: 'BREAK_PACT'; godId: string; pactId: string }
  | { type: 'SEND_MESSAGE'; fromGodId: string; toGodId: string; text: string }
  | { type: 'DECLARE_WAR'; attackerId: string; defenderId: string }
  | { type: 'RESOLVE_WAR_ROUND'; godId: string; warId: string }
  | { type: 'SET_PROTECTED_LEAVE'; godId: string; days: number }
  | { type: 'END_PROTECTED_LEAVE'; godId: string }
  | { type: 'ADVANCE_TIME'; minutes: number }
  // Dev-panel commands (hidden from normal play)
  | { type: 'DEV_GRANT_AETHER'; godId: string; amount: number }
  | { type: 'DEV_START_CONTEST'; orbId?: string }
  | { type: 'DEV_START_WAR'; attackerId: string; defenderId: string }
  | { type: 'DEV_SET_SEED'; seed: number };

export interface CommandResult {
  ok: boolean;
  error?: string;
  state: GameState;
  events: GameEvent[];
}

export interface RulesContext {
  /** Injected logical clock delta when needed; rules never call Date.now(). */
  nowLabel?: string;
}

// --- Per-player visibility filtered view (Stage 2 server boundary) ---
export interface PublicOrbView {
  id: string;
  name: string;
  status: OrbStatus;
  siteId: string | null; // null while hidden!
  clueRevealed: boolean;
  clueSiteIds: string[];
  holderGodId: string | null;
  finderGodId: string | null;
  pastHolders: OrbPastHolder[];
}

export interface PublicContestView {
  id: string;
  orbId: string;
  day: number;
  round: number;
  minutesLeftInRound: number;
  active: boolean;
  myBids: ContestBid[]; // ONLY viewer's own secret bids!
  otherBidCount: number; // count only, never amounts
  roundResults: ContestRoundResult[];
  winnerGodId: string | null;
  finderGodId: string | null;
}

export interface PublicGodView {
  id: string;
  name: string;
  domain: DomainId;
  isHuman: boolean;
  aiStyle: AiStyle | null; // hidden for others in Stage 2 if desired; null for non-self
  isCreator: boolean;
  weakenedUntilDay: number;
  protectedLeaveUntilDay: number | null;
  homeSiteId: string;
  peopleName: string;
  population: number;
  trustBand: TrustBand;
  aether: number | null; // null for other gods!
  spark: number | null; // null for other gods!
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
  minutesUntilOrbHour: number;
  inOrbHour: boolean;
  self: GodState;
  others: PublicGodView[];
  sites: Record<string, SiteState>;
  orbs: PublicOrbView[];
  activeContest: PublicContestView | null;
  lastContestResult: PublicContestView | null;
  pacts: PactState[];
  wars: WarState[];
  messages: MessageState[]; // only sent/received by viewer
  chronicle: ChronicleEntry[]; // only public or viewer-visible
  tutorialDismissed: boolean;
  seasonTitles: GameState['seasonTitles'];
}
