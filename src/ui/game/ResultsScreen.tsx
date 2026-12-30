import { ASSET_MANIFEST } from '../../assets/manifest';
import { GAME_CONFIG } from '../../rules/config';
import { DOMAIN_META, SEASON_TITLE_DEFS } from '../../rules/content';
import type { PlayerView } from '../../rules/types';
import { ArrowRight, OrbMark } from './glyphs';
import { DOMAIN_COLOR, DOMAIN_GLYPH } from './layout';
import type { GameScreen } from './Nav';

interface ResultsScreenProps {
  view: PlayerView;
  onNavigate: (screen: GameScreen) => void;
  onResetGame: () => void;
}

export function ResultsScreen({ view, onNavigate, onResetGame }: ResultsScreenProps) {
  const self = view.self;

  if (!view.seasonEnded) {
    return (
      <div className="g-screen g-scroll g-results-screen">
        <div className="g-results-ongoing g-panel-body">
          <span className="g-eyebrow">Season in progress · Day {view.day} of {GAME_CONFIG.seasonDays}</span>
          <h1>Six weeks make a season</h1>
          <p className="g-lead">
            The season closes after Day {GAME_CONFIG.seasonDays} (six Ages). Titles are awarded for crises survived, pacts kept, sites explored, Orbs held and wonders shaped. You can preview the standings, but the chronicle is still being written.
          </p>
          <div className="g-progress"><i style={{ width: `${Math.min(100, (view.day / GAME_CONFIG.seasonDays) * 100)}%` }} /></div>
          <div className="g-delta-strip">
            <div><span>Days left</span><strong>{Math.max(0, GAME_CONFIG.seasonDays - view.day)}</strong></div>
            <div><span>Orbs held</span><strong>{view.orbs.filter((o) => o.holderGodId === self.id).length}</strong></div>
            <div><span>Pacts kept</span><strong>{self.pactsKept}</strong></div>
            <div><span>Wars won</span><strong>{self.warsWon}</strong></div>
          </div>
          <button type="button" className="g-btn primary" onClick={() => onNavigate('world')}>
            Return to the world <ArrowRight />
          </button>
          <button type="button" className="g-btn ghost" onClick={() => onNavigate('chronicle')}>
            Read the chronicle so far
          </button>
        </div>
      </div>
    );
  }

  const titleDefs: { id: string; title: string; description: string }[] = SEASON_TITLE_DEFS.map((t) => ({ ...t }));
  const titlesEarned = titleDefs.filter((t) => (view.seasonTitles[t.id] ?? []).some((w) => w.godId === self.id));
  const roster = [
    {
      id: self.id,
      name: self.name,
      domain: self.domain,
      isCreator: self.isCreator,
      orbs: view.orbs.filter((o) => o.holderGodId === self.id).length,
      pactsKept: self.pactsKept,
      pactsBroken: self.pactsBroken,
      warsWon: self.warsWon,
      sites: self.sitesExploredCount,
      titleCount: titlesEarned.length,
      trust: self.people?.trust,
      people: self.people?.population,
      isSelf: true,
    },
    ...view.others.map((g) => ({
      id: g.id,
      name: g.name,
      domain: g.domain,
      isCreator: g.isCreator,
      orbs: g.orbsHeldCount,
      pactsKept: g.pactsKept,
      pactsBroken: g.pactsBroken,
      warsWon: g.warsWon,
      sites: null as number | null,
      titleCount: titleDefs.filter((t) => (view.seasonTitles[t.id] ?? []).some((w) => w.godId === g.id)).length,
      trust: null as number | null,
      people: g.population,
      isSelf: false,
    })),
  ].sort((a, b) => b.orbs - a.orbs || b.titleCount - a.titleCount || b.pactsKept - a.pactsKept || b.warsWon - a.warsWon);

  return (
    <div className="g-screen g-scroll g-results-screen ended">
      <div className="g-results-bg" style={{ backgroundImage: `url(${ASSET_MANIFEST.drought.rain})` }} aria-hidden="true" />
      <div className="g-results-shade" aria-hidden="true" />
      <div className="g-results-wrap">
        <header className="g-results-hero">
          <OrbMark size={86} />
          <span className="g-eyebrow">Day {GAME_CONFIG.seasonDays} · six Ages complete</span>
          <h1>The Six Weeks Close</h1>
          <p>
            {self.name}, {self.isCreator ? `Creator of ${self.people?.name ?? 'a people'}` : 'Godling of the solar system'}, wrote a page in the living universe.
            {titlesEarned.length > 0 ? ` You earned ${titlesEarned.length} title${titlesEarned.length === 1 ? '' : 's'}: ${titlesEarned.map((t) => t.title).join(', ')}.` : ' No title this season — the next one begins with a single clue.'}
          </p>
        </header>

        <section className="g-title-grid" aria-label="Season titles">
          {titleDefs.map((def) => {
            const winners = view.seasonTitles[def.id] ?? [];
            const mine = winners.some((w) => w.godId === self.id);
            return (
              <article key={def.id} className={`g-title-card ${mine ? 'mine' : ''}`}>
                <span className="g-eyebrow">{def.description}</span>
                <h2>{def.title}</h2>
                {winners.length === 0 ? (
                  <p className="g-note">No god earned this title this season.</p>
                ) : (
                  <ul>
                    {winners.map((w) => (
                      <li key={w.godId}>
                        <strong>{w.godName}{w.godId === self.id ? ' (you)' : ''}</strong>
                        <small>{w.reason}</small>
                      </li>
                    ))}
                  </ul>
                )}
              </article>
            );
          })}
        </section>

        <div className="g-results-columns">
          <section className="g-results-card" aria-label="Your season">
            <span className="g-eyebrow">Your story</span>
            <h2>{self.name}</h2>
            <div className="g-results-stats">
              <div><span>Orbs held at close</span><strong>{roster.find((r) => r.isSelf)?.orbs ?? 0}</strong></div>
              <div><span>Sites explored</span><strong>{self.sitesExploredCount}</strong></div>
              <div><span>Pacts kept / broken</span><strong>{self.pactsKept} / {self.pactsBroken}</strong></div>
              <div><span>Wars won</span><strong>{self.warsWon}</strong></div>
              <div><span>Dilemmas answered</span><strong>{self.dilemmasResolved.length}</strong></div>
              <div><span>Titles earned</span><strong>{titlesEarned.length}</strong></div>
            </div>
            {self.people && (
              <p className="g-note">
                {self.people.name}: {self.people.population} people, mood {self.people.mood}, trust {Math.round(self.people.trust)}. Crises survived: {self.people.crisesSurvived}. No species goes extinct: population never fell below {GAME_CONFIG.peoplePopMin} in a crash.
              </p>
            )}
            {self.species && (
              <p className="g-note">
                Species: {self.species.name} · {self.species.habitat} · {self.species.bodyPlan} · traits {self.species.traitIds.join(', ')}.
              </p>
            )}
            <div className="g-effect-list">
              {self.titles.map((t) => (
                <span key={t} className="g-chip gain">{t}</span>
              ))}
              {self.people?.ageDirection && <span className="g-chip">Last Age direction: {self.people.ageDirection}</span>}
            </div>
          </section>

          <section className="g-results-card" aria-label="Pantheon table">
            <span className="g-eyebrow">The pantheon at the close</span>
            <h2>Who shaped the age</h2>
            <div className="g-pantheon-table" role="table">
              <div className="g-pantheon-row head" role="row">
                <span>God</span><span>Domain</span><span>Orbs</span><span>Titles</span><span>Pacts</span><span>Wars</span>
              </div>
              {roster.map((r) => (
                <div key={r.id} className={`g-pantheon-row ${r.isSelf ? 'mine' : ''}`} role="row">
                  <span>
                    <strong>{r.name}{r.isSelf ? ' · you' : ''}</strong>
                    <small>{r.isCreator ? `Creator${r.people ? ` · ${r.people} people` : ''}` : 'Godling'}</small>
                  </span>
                  <span style={{ color: DOMAIN_COLOR[r.domain] }}>{DOMAIN_GLYPH[r.domain]} {DOMAIN_META[r.domain].label}</span>
                  <span>{r.orbs}</span>
                  <span>{r.titleCount}</span>
                  <span>{r.pactsKept}/{r.pactsBroken}</span>
                  <span>{r.warsWon}</span>
                </div>
              ))}
            </div>
          </section>
        </div>

        <div className="g-results-actions">
          <button type="button" className="g-btn primary big" onClick={onResetGame}>
            Begin a new season <ArrowRight />
          </button>
          <button type="button" className="g-btn ghost" onClick={() => onNavigate('chronicle')}>
            Read the full chronicle
          </button>
          <button type="button" className="g-btn ghost" onClick={() => onNavigate('world')}>
            Look at the finished world
          </button>
        </div>
      </div>
    </div>
  );
}
