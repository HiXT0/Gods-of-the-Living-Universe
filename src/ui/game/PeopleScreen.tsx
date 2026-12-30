import { useMemo, useState } from 'react';
import { ASSET_MANIFEST } from '../../assets/manifest';
import { GAME_CONFIG } from '../../rules/config';
import { DILEMMA_BY_ID, SPECIES_TRAITS, TRAIT_BY_ID } from '../../rules/content';
import { PROXY_FLAWS, clampStat, getTraitEffects } from '../../rules/effects';
import { getTrustBand } from '../../rules/view';
import type { AgeDirection, GameCommand, PeopleState, PlayerView, ProxyState, SpeciesState } from '../../rules/types';
import { atlasSound } from '../sound';
import { ArrowRight, NavGlyph } from './glyphs';
import { DIRECTION_INFO, HABITAT_INFO, signed } from './layout';
import type { GameScreen } from './Nav';

interface PeopleScreenProps {
  view: PlayerView;
  onDispatch: (cmd: GameCommand) => void;
  onNavigate: (screen: GameScreen) => void;
}

const DIRECTIONS: AgeDirection[] = ['explore', 'grow', 'learn', 'defend'];

function Villager({ x, y, scale, plan, color, cloak, delay = 0 }: { x: number; y: number; scale: number; plan: string; color: string; cloak: string; delay?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`} className="g-villager" style={{ animationDelay: `${delay}s` }}>
      {plan === 'winged' && (
        <path d="M-7 -22 C-22 -34 -34 -30 -38 -18 C-24 -22 -14 -18 -7 -10 Z M7 -22 C22 -34 34 -30 38 -18 C24 -22 14 -18 7 -10 Z" fill={color} opacity="0.85" stroke="#1b1930" strokeWidth="1.2" />
      )}
      {plan === 'burrower' ? (
        <path d="M-14 -2 C-18 -22 -8 -32 0 -32 C10 -32 18 -22 14 -2 Z" fill={color} stroke="#1b1930" strokeWidth="1.4" />
      ) : plan === 'crustacean' ? (
        <ellipse cx="0" cy="-14" rx="13" ry="17" fill={color} stroke="#1b1930" strokeWidth="1.4" />
      ) : (
        <path d="M-11 0 C-12 -16 -8 -28 0 -30 C8 -28 12 -16 11 0 Z" fill={cloak} stroke="#1b1930" strokeWidth="1.4" />
      )}
      {plan !== 'crustacean' && <circle cx="0" cy="-35" r="7.5" fill={color} stroke="#1b1930" strokeWidth="1.3" />}
      {plan === 'amphibious' && <path d="M-5 -40 q5 -9 11 -3 q-3 4 -4 7" fill={color} stroke="#1b1930" strokeWidth="1.2" />}
      {plan === 'biped' && <path d="M-8 -24 l-7 9 M8 -24 l7 9" stroke={color} strokeWidth="3" strokeLinecap="round" />}
      {plan === 'crustacean' && (
        <>
          <path d="M-10 -8 l-9 5 M10 -8 l9 5 M-11 2 l-8 8 M11 2 l8 8" stroke={color} strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="-5" cy="-37" r="3" fill="#fff8e6" />
          <circle cx="5" cy="-37" r="3" fill="#fff8e6" />
        </>
      )}
    </g>
  );
}

function VillageScene({ people, species, riverFlowing, emptyHut, lanterns }: { people: PeopleState; species: SpeciesState; riverFlowing: boolean; emptyHut: boolean; lanterns: boolean }) {
  const hutCount = Math.max(4, Math.min(7, 3 + Math.floor(people.population / 90) + (people.progress >= 50 ? 1 : 0)));
  const villagers = Math.max(3, Math.min(8, 2 + Math.floor(people.population / 55)));
  const palette = HABITAT_INFO[species.habitat]?.palette ?? ['#1b1930', '#4f9da6'];
  const huts = Array.from({ length: hutCount }, (_, i) => ({
    x: 110 + i * (580 / Math.max(1, hutCount - 1)),
    y: 214 - (i % 2) * 20,
    s: 0.82 + (i % 3) * 0.1,
    empty: emptyHut && i === 1,
  }));

  return (
    <div className="g-village-scene" aria-label={`${people.name} village beside the ${riverFlowing ? 'full' : 'dry'} river`}>
      <img src={riverFlowing ? ASSET_MANIFEST.drought.rain : ASSET_MANIFEST.drought.dry} alt="" className="g-village-bg" draggable={false} />
      <div className="g-village-shade" aria-hidden="true" />
      <svg viewBox="0 0 800 300" preserveAspectRatio="xMidYMax slice" className="g-village-svg" aria-hidden="true">
        <defs>
          <radialGradient id="vLantern" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FFC46B" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#FFC46B" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="vWater" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#4F9DA6" stopOpacity="0.3" />
            <stop offset="50%" stopColor="#9EE3E8" stopOpacity="0.75" />
            <stop offset="100%" stopColor="#4F9DA6" stopOpacity="0.3" />
          </linearGradient>
        </defs>
        <path d="M0 252 C140 230 260 246 400 240 C560 232 680 244 800 236 L800 300 L0 300 Z" fill="#141126" opacity="0.72" />
        {riverFlowing ? (
          <path d="M0 268 C150 248 300 280 460 262 C610 246 720 268 800 258 L800 278 C700 286 600 270 460 284 C300 298 150 270 0 286 Z" fill="url(#vWater)" className="g-village-water" />
        ) : (
          <path d="M0 268 C170 262 320 272 470 264 C620 256 720 266 800 260" fill="none" stroke="#d99a73" strokeWidth="3" strokeDasharray="10 9" opacity="0.55" />
        )}
        {huts.map((h, i) => (
          <g key={i} transform={`translate(${h.x} ${h.y}) scale(${h.s})`}>
            {lanterns && !h.empty && <ellipse cx="0" cy="-18" rx="62" ry="44" fill="url(#vLantern)" opacity="0.5" />}
            <rect x="-34" y="-24" width="68" height="44" rx="5" fill="#3e2f46" stroke="#1b1930" strokeWidth="2.5" />
            <path d="M-44 -24 L0 -60 L44 -24 Z" fill="#8a5a3a" stroke="#1b1930" strokeWidth="2.5" strokeLinejoin="round" />
            <path d="M-28 -24 L0 -50 L28 -24" fill="none" stroke="#d9b26a" strokeWidth="1.5" opacity="0.55" />
            <rect x="-10" y="-6" width="20" height="26" rx="3" fill={h.empty ? '#120f22' : lanterns ? '#ffc46b' : '#57405c'} opacity={h.empty ? 0.9 : 0.95} />
            {!h.empty && <rect x="18" y="-16" width="8" height="8" rx="2" fill={lanterns ? '#ffd98f' : '#3a2b40'} />}
            {h.empty && <path d="M-16 -16 L16 -16 L6 -8 L-6 -8 Z" fill="#5b4a55" opacity="0.8" />}
          </g>
        ))}
        {Array.from({ length: villagers }, (_, i) => (
          <Villager
            key={i}
            x={84 + ((i * 107 + (i % 2) * 22) % 650)}
            y={286 - (i % 3) * 8}
            scale={0.82 + (i % 3) * 0.08}
            plan={species.bodyPlan}
            color={palette[1]}
            cloak={i % 2 ? '#d88bb5' : '#d9b26a'}
            delay={i * 0.22}
          />
        ))}
      </svg>
      <div className="g-village-caption">
        <span>{people.name}</span>
        <small>
          {people.population} people · {HABITAT_INFO[species.habitat]?.name} · {species.bodyPlan}
        </small>
      </div>
    </div>
  );
}

function NeedMeter({ label, value, color, hint }: { label: string; value: number; color: string; hint: string }) {
  const v = clampStat(value);
  return (
    <div className="g-meter">
      <div className="g-meter-head">
        <span>{label}</span>
        <strong>{Math.round(v)}</strong>
      </div>
      <div className="g-meter-track">
        <i style={{ width: `${v}%`, background: color }} />
      </div>
      <small>{hint}</small>
    </div>
  );
}

function ProxyCard({ proxy, aether, onAppoint }: { proxy: ProxyState | null; aether: number; onAppoint: (data: { name: string; heirName: string; loyalty: number; flaw: string }) => void }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('High Scholar');
  const [heirName, setHeirName] = useState('Named Heir');
  const [loyalty, setLoyalty] = useState(3);
  const [flaw, setFlaw] = useState<string>(PROXY_FLAWS[0].id);
  const flawInfo = PROXY_FLAWS.find((f) => f.id === flaw) ?? PROXY_FLAWS[0];
  const active = Boolean(proxy && proxy.alive && !proxy.rejected);
  const needsAppoint = !active;
  const canAfford = aether >= GAME_CONFIG.aetherAppointProxyCost;

  return (
    <section className="g-card-block" aria-label="Proxy">
      <div className="g-spread">
        <span className="g-small-label">Proxy</span>
        <span className="g-chip cost">{GAME_CONFIG.aetherAppointProxyCost} Aether to appoint</span>
      </div>
      {proxy ? (
        <div className={`g-proxy ${proxy.rejected ? 'rejected' : ''}`}>
          <div className="g-proxy-avatar" aria-hidden="true">⌂</div>
          <div className="g-proxy-copy">
            <strong>{proxy.name} {proxy.rejected ? '· rejected' : '· in office'}</strong>
            <small>Heir: {proxy.heirName} · age {proxy.ageDays}/{GAME_CONFIG.proxyMaxLifespanDays} days</small>
            <small>Loyalty: {'★'.repeat(Math.max(1, Math.min(5, proxy.loyalty ?? 3)))} · Flaw: {PROXY_FLAWS.find((f) => f.id === proxy.flaw)?.label ?? proxy.flaw}</small>
            <small>{PROXY_FLAWS.find((f) => f.id === proxy.flaw)?.effect ?? 'A proxy adds trust each day and names a successor.'}</small>
          </div>
        </div>
      ) : (
        <p className="g-note">No proxy yet. A proxy adds +1 Trust or +2 Trust each day, carries a known flaw, and names an heir who takes office when they die (every {GAME_CONFIG.proxyMaxLifespanDays} days). Trust below {GAME_CONFIG.proxyRejectionTrustThreshold} makes the people reject the proxy.</p>
      )}
      {proxy && proxy.rejected && <p className="g-choice-why">{proxy.rejectionReason}</p>}
      {needsAppoint && (
        <>
          <button type="button" className="g-btn ghost small" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
            {open ? 'Hide proxy form' : proxy?.rejected ? 'Appoint a new proxy' : 'Appoint a proxy'}
          </button>
          {open && (
            <div className="g-subcard">
              <label className="g-field">
                <span>Proxy name</span>
                <input value={name} maxLength={28} onChange={(e) => setName(e.target.value)} />
              </label>
              <label className="g-field">
                <span>Named heir (takes office at 14 days)</span>
                <input value={heirName} maxLength={28} onChange={(e) => setHeirName(e.target.value)} />
              </label>
              <div className="g-form-row">
                <label className="g-field">
                  <span>Loyalty (1–5)</span>
                  <select value={loyalty} onChange={(e) => setLoyalty(Number(e.target.value))}>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <option key={n} value={n}>{n} {n >= 4 ? '· +2 Trust/day' : n <= 2 ? '· +0 Trust/day' : '· +1 Trust/day'}</option>
                    ))}
                  </select>
                </label>
                <label className="g-field">
                  <span>Flaw</span>
                  <select value={flaw} onChange={(e) => setFlaw(e.target.value)}>
                    {PROXY_FLAWS.map((f) => (
                      <option key={f.id} value={f.id}>{f.label}</option>
                    ))}
                  </select>
                </label>
              </div>
              <p className="g-note">{flawInfo.effect}</p>
              <button
                type="button"
                className="g-btn primary"
                disabled={!canAfford || !name.trim() || !heirName.trim()}
                onClick={() => {
                  atlasSound.playChime();
                  onAppoint({ name: name.trim(), heirName: heirName.trim(), loyalty, flaw });
                  setOpen(false);
                }}
              >
                Appoint {name.trim() || 'proxy'} · −{GAME_CONFIG.aetherAppointProxyCost} Aether
              </button>
              {!canAfford && <p className="g-note">You have {aether} Aether; appointing costs {GAME_CONFIG.aetherAppointProxyCost}.</p>}
            </div>
          )}
        </>
      )}
    </section>
  );
}

export function PeopleScreen({ view, onDispatch, onNavigate }: PeopleScreenProps) {
  const self = view.self;
  const p = self.people;
  const sp = self.species;
  const [showHistory, setShowHistory] = useState(false);

  const riverFlowing = Object.values(view.sites).some((s) => s.riverRefilled);
  const history = useMemo(() => {
    const wanted = new Set(['people', 'dilemma', 'creator', 'ability']);
    const entries = view.chronicle.filter((c) => wanted.has(c.category));
    return entries
      .map((c, index) => ({ c, index, at: c.day * 1440 + c.hour * 60 + c.minute }))
      .sort((a, b) => b.at - a.at || b.index - a.index)
      .slice(0, 7)
      .map((x) => x.c);
  }, [view.chronicle]);

  if (!p || !sp) {
    return (
      <div className="g-screen g-scroll g-simple-screen">
        <div className="g-panel-body g-empty-state">
          <span className="g-eyebrow">People</span>
          <h1>No people yet</h1>
          <p className="g-lead">
            Under the rules only a Creator has a people. Win an Orb at Orb Hour, shape a species, and your people will settle at your home site. Until then, other gods’ villages appear on the region map only after they become Creators.
          </p>
          <button type="button" className="g-btn primary" onClick={() => onNavigate('world')}>
            Return to the world <ArrowRight />
          </button>
        </div>
      </div>
    );
  }

  const domain = self.domain;
  const activeDilemma = self.activeDilemmaId ? DILEMMA_BY_ID[self.activeDilemmaId] : null;
  const fx = getTraitEffects(sp, p.food, view.age);
  const eco = p.ecology;
  const yieldPerHour = Math.max(
    0,
    0.62 + eco.producers * 0.015 + eco.recyclers * 0.003 - eco.disease * 0.01 + fx.foodProduction + (riverFlowing ? 0.18 : -0.12),
  );
  const needPerHour = (p.population / 200) * 1.35 * fx.foodNeedMult;
  const spoilPerHour = p.food > 80 ? (p.food - 80) * 0.035 : 0.04;
  const netFood = yieldPerHour - needPerHour - spoilPerHour;
  const trustBand = getTrustBand(p.trust);
  const hostile = trustBand === 'Hostile';
  const popTrend = p.food > GAME_CONFIG.peopleFoodGrowThreshold && netFood > -0.2 ? 'growing' : p.food < GAME_CONFIG.peopleFoodFallThreshold || netFood < -0.9 ? 'falling' : 'steady';
  const mood = p.mood;
  const portrait = ASSET_MANIFEST.scholar[mood as keyof typeof ASSET_MANIFEST.scholar];
  const emptyHut = view.sites[self.homeSiteId]?.emptyHutIndex !== null && view.sites[self.homeSiteId]?.emptyHutIndex !== undefined;
  const lanterns = !hostile && (riverFlowing || p.trust >= 45);
  const foodHint = p.food > 40 ? 'Above 40: growth is allowed. Food above 80 spoils faster.' : p.food < 25 ? 'Below 25: the people go hungry and population falls.' : 'Between 25 and 40: steady, but growth is slow.';
  const spark = view.selfOrbSpark ?? 0;

  const setDirection = (direction: AgeDirection) => {
    if (hostile || p.ageDirection === direction) return;
    atlasSound.playClick();
    onDispatch({ type: 'SET_AGE_DIRECTION', godId: self.id, direction });
  };

  const appointProxy = (data: { name: string; heirName: string; loyalty: number; flaw: string }) => {
    onDispatch({ type: 'APPOINT_PROXY', godId: self.id, ...data });
  };

  return (
    <div className="g-screen g-scroll g-people-screen">
      <div className="g-people-wrap">
        {activeDilemma && (
          <div className="g-pending-dilemma" role="status">
            <div className="g-pending-portrait">
              <img src={portrait} alt="" />
            </div>
            <div className="g-pending-copy">
              <span className="g-eyebrow">A dilemma is waiting · {activeDilemma.speaker}</span>
              <strong>{activeDilemma.title}</strong>
              <small>Nothing changes until you answer. It opens on the World panel, so it never hides under scrolling.</small>
            </div>
            <button type="button" className="g-btn primary" onClick={() => onNavigate('world')}>
              Answer the dilemma <ArrowRight />
            </button>
          </div>
        )}

        <VillageScene people={p} species={sp} riverFlowing={riverFlowing} emptyHut={emptyHut} lanterns={lanterns} />

        <header className="g-people-head">
          <div>
            <span className="g-eyebrow">Your people · {self.name}</span>
            <h1>{p.name}</h1>
            <div className="g-badges">
              <span className={`g-badge mood ${mood}`}>{mood}</span>
              <span className={`g-badge trust ${trustBand.toLowerCase()}`}>{trustBand} trust {Math.round(p.trust)}</span>
              <span className={`g-badge trend ${popTrend}`}>{popTrend}</span>
              <span className="g-badge">{p.population} people</span>
              <span className="g-badge">{p.ageDirection}</span>
            </div>
          </div>
          <div className="g-people-head-actions">
            <button type="button" className="g-btn ghost small" onClick={() => onNavigate('species')}>
              Species & Spark
            </button>
          </div>
        </header>

        <div className="g-people-grid">
          <div className="g-people-main">
            <section className="g-voice-card" aria-label="What your people say">
              <div className="g-voice-portrait">
                <img src={portrait} alt={`High Scholar, ${mood}`} />
              </div>
              <div>
                <span className="g-eyebrow">In their own words</span>
                <blockquote className="g-quote">“{p.lastReactionReason}”</blockquote>
                <p className="g-note">
                  Mood is <strong>{mood}</strong>, trust is <strong>{trustBand}</strong> ({Math.round(p.trust)}). {hostile ? 'Hostile people refuse half of every kind miracle and tell you why.' : 'Trust rises when Food, Knowledge and Cooperation stay healthy and when dilemmas are answered well.'}
                </p>
              </div>
            </section>

            {hostile && (
              <div className="g-warning" role="alert">
                <strong>Your people are Hostile.</strong> Directions are ignored and helpful powers give only half their benefit (the drawback still lands). Trust must climb back to {GAME_CONFIG.trustHostileBelow} before they follow a new direction. Keep them fed, answer their dilemmas, and use Calm a flood, Bring rain or Warn a people.
              </div>
            )}

            <section className="g-card-block" aria-label="Needs">
              <div className="g-spread">
                <span className="g-small-label">Needs of {p.population} people</span>
                <span className={`g-chip ${netFood >= 0 ? 'gain' : 'cost'}`}>Net food {signed(netFood, 2)}/h</span>
              </div>
              <div className="g-meters">
                <NeedMeter label="Food" value={p.food} color="#FFC46B" hint={foodHint} />
                <NeedMeter label="Knowledge" value={p.knowledge} color="#C7B7E8" hint="Tools, memory and craft. 100 is not a cap on progress, only the meter’s top." />
                <NeedMeter label="Cooperation" value={p.cooperation} color="#93E2B7" hint="Shared work and calm. Low cooperation makes people resist changes and rulers." />
                <NeedMeter label="Trust" value={p.trust} color="#D88BB5" hint="Below 35 Hostile, 35–69 Wary, 70+ Devoted. Trust limits what people accept." />
              </div>
              <div className="g-food-math">
                <span><small>Harvest</small><strong>+{yieldPerHour.toFixed(2)}/h</strong></span>
                <span><small>Mouths</small><strong>−{needPerHour.toFixed(2)}/h</strong></span>
                <span><small>Spoilage</small><strong>−{spoilPerHour.toFixed(2)}/h</strong></span>
                <span className={netFood >= 0 ? 'good' : 'bad'}><small>Net</small><strong>{signed(netFood, 2)}/h</strong></span>
              </div>
              <p className="g-note">
                Food grows when above {GAME_CONFIG.peopleFoodGrowThreshold} and falls when below {GAME_CONFIG.peopleFoodFallThreshold}. Overcrowding or a food crash never wipes out your people: they settle at no fewer than {GAME_CONFIG.peoplePopMin}, and absence takes at most 25% of the Age-start population. {p.crisesSurvived > 0 ? `Crises survived: ${p.crisesSurvived}.` : ''}
              </p>
            </section>

            <section className="g-card-block" aria-label="Ecology">
              <div className="g-spread">
                <span className="g-small-label">Living land around the village</span>
                <span className="g-chip">{riverFlowing ? 'River flowing' : 'River dry'}</span>
              </div>
              <div className="g-eco-grid">
                {(
                  [
                    ['Producers', eco.producers, 'Plants and reeds that feed everyone. +0.015 harvest each per hour.'],
                    ['Grazers', eco.grazers, 'Plant-eaters. They turn plants into meat and spread with the herds.'],
                    ['Predators', eco.predators, 'Hold grazers in check. Too many hurt herds; too few let grazers strip the land.'],
                    ['Recyclers', eco.recyclers, 'Return waste to soil. +0.003 harvest each per hour.'],
                    ['Disease', eco.disease, 'Rises with crowding and lowers harvest. Clean water and low crowding keep it down.'],
                  ] as [string, number, string][]
                ).map(([label, value, hint]) => (
                  <div key={label} className="g-eco-cell" title={hint}>
                    <div className="g-eco-head"><span>{label}</span><strong>{Math.round(value)}</strong></div>
                    <div className="g-eco-track"><i style={{ width: `${clampStat(value)}%` }} /></div>
                    <small>{hint}</small>
                  </div>
                ))}
              </div>
              {p.ageStartPopulation > 0 && (
                <p className="g-note">
                  Age-start population: {p.ageStartPopulation}. Absence loss this Age: {p.absencePopLostThisAge} of a possible {Math.floor(p.ageStartPopulation * GAME_CONFIG.absenceMaxPopLossFractionPerAge)} (25% cap).
                </p>
              )}
            </section>

            <section className="g-card-block" aria-label="Directions">
              <span className="g-small-label">Direction for this Age</span>
              <div className="g-direction-grid">
                {DIRECTIONS.map((d) => {
                  const info = DIRECTION_INFO[d];
                  const active = p.ageDirection === d;
                  return (
                    <button
                      key={d}
                      type="button"
                      className={`g-direction ${active ? 'active' : ''}`}
                      aria-pressed={active}
                      disabled={hostile}
                      onClick={() => setDirection(d)}
                      title={info.effect}
                    >
                      <strong>{info.title}</strong>
                      <small>{info.desc}</small>
                      <em>{info.effect}</em>
                    </button>
                  );
                })}
              </div>
              <p className="g-note">{hostile ? 'Ignored while Hostile: win back trust first.' : 'One direction guides the whole Age. The chosen direction applies every hour.'}</p>
            </section>

            <ProxyCard proxy={p.proxy} aether={self.aether} onAppoint={appointProxy} />
          </div>

          <aside className="g-people-side">
            <section className="g-card-block" aria-label="Spark and species">
              <div className="g-spread">
                <span className="g-small-label">Spark of your Orb</span>
                <span className="g-chip gain">{spark}/{GAME_CONFIG.sparkMax} Spark</span>
              </div>
              <div className="g-meter-track spark">
                <i style={{ width: `${clampStat(spark)}%` }} />
              </div>
              <p className="g-note">
                Spark lives in your Orb and grows +{GAME_CONFIG.sparkRechargePerDay}/day. Spark changes happen on the Species screen and take 1 Age: small {GAME_CONFIG.sparkSmallChangeCost} softens a drawback, major {GAME_CONFIG.sparkMajorChangeCost} adds or swaps a trait (up to {GAME_CONFIG.speciesTraitsMax}).
              </p>
              {sp.pendingChange ? (
                <div className="g-pending-mini">
                  <strong>Change spreading</strong>
                  <small>Completes Day {sp.pendingChange.completesDay}. Reception depends on trust & cooperation.</small>
                </div>
              ) : null}
              <button type="button" className="g-btn primary" onClick={() => onNavigate('species')}>
                Open Spark changes <ArrowRight />
              </button>
            </section>

            <section className="g-card-block" aria-label="Species traits">
              <span className="g-small-label">Traits in daily life</span>
              <div className="g-trait-chips">
                {sp.traitIds.map((id) => {
                  const tr = TRAIT_BY_ID[id] ?? SPECIES_TRAITS.find((t) => t.id === id);
                  if (!tr) return null;
                  return (
                    <span key={id} className="g-trait-line">
                      <strong>{tr.name}</strong>
                      <small>+ {tr.strength}</small>
                      <small>− {sp.softenedDrawbacks.includes(id) ? `Halved: ${tr.drawback}` : tr.drawback}</small>
                    </span>
                  );
                })}
              </div>
              {fx.notes.length > 0 && <p className="g-note">Active effects: {fx.notes.join(' ')}</p>}
              <p className="g-note">
                Appearance follows habitat and body plan on the village scene above. {HABITAT_INFO[sp.habitat]?.name} country, {sp.bodyPlan} people.
              </p>
            </section>

            <section className="g-card-block" aria-label="Wards and powers">
              <span className="g-small-label">Wards & floods</span>
              {self.wards.length === 0 ? (
                <p className="g-note">No active ward. {riverFlowing ? 'The full river can flood: Calm a flood blocks the next flood completely; Warn a people halves the loss and protects trust.' : 'Once rain fills the river, a flood can strike. Calm a flood or Warn a people before it does.'}</p>
              ) : (
                <div className="g-effect-list">
                  {self.wards.map((w) => (
                    <span key={w} className="g-chip gain">
                      {w === 'w_calm_flood' ? 'Calm a flood ward: blocks next flood' : w === 's_warn' ? 'Warning ward: halves next flood loss' : w}
                      {self.wardExpiresDay?.[w] ? ` · until Day ${self.wardExpiresDay[w]}` : ''}
                    </span>
                  ))}
                </div>
              )}
              <p className="g-note">{domain === 'water' ? 'Calm a flood also clears the empty hut.' : domain === 'wisdom' ? 'Warn a people raises Cooperation and Trust.' : 'Fire powers warm and forge; Burn a barrier removes a rival ward.'} Every power applies its drawback even when people refuse half its help.</p>
              <button type="button" className="g-btn ghost small" onClick={() => setShowHistory((v) => !v)} aria-expanded={showHistory}>
                {showHistory ? 'Hide recent history' : 'Show recent history'}
              </button>
              {showHistory && (
                <div className="g-mini-history">
                  {history.length === 0 && <p className="g-note">No entries yet. History appears after your first day.</p>}
                  {history.map((c) => (
                    <div key={c.id} className="g-history-row">
                      <span>Day {c.day} · {String(c.hour).padStart(2, '0')}:{String(c.minute).padStart(2, '0')}</span>
                      <p>{c.text}</p>
                      {c.reason && <small>{c.reason}</small>}
                    </div>
                  ))}
                  <button type="button" className="g-btn ghost small" onClick={() => onNavigate('chronicle')}>
                    <span className="g-icon-inline"><NavGlyph id="chronicle" /></span> Open full chronicle
                  </button>
                </div>
              )}
            </section>
          </aside>
        </div>
      </div>
    </div>
  );
}
