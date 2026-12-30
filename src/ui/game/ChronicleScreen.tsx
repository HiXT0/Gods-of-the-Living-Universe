import { useMemo, useState } from 'react';
import type { PlayerView } from '../../rules/types';
import { ArrowRight, OrbMark } from './glyphs';
import type { GameScreen } from './Nav';

interface ChronicleScreenProps {
  view: PlayerView;
  onNavigate: (screen: GameScreen) => void;
}

type FilterKey = 'all' | 'orbs' | 'people' | 'gods' | 'world';

const FILTERS: { key: FilterKey; label: string; cats: string[] | null }[] = [
  { key: 'all', label: 'All', cats: null },
  { key: 'orbs', label: 'Orbs & contests', cats: ['orb', 'contest'] },
  { key: 'people', label: 'People & dilemmas', cats: ['people', 'dilemma'] },
  { key: 'gods', label: 'Gods, pacts & war', cats: ['ability', 'pact', 'war', 'creator'] },
  { key: 'world', label: 'World & season', cats: ['world', 'season'] },
];

const CAT_LABEL: Record<string, string> = {
  world: 'World',
  orb: 'Orb',
  contest: 'Contest',
  people: 'People',
  dilemma: 'Dilemma',
  ability: 'Miracle',
  pact: 'Pact',
  war: 'War',
  creator: 'Creator',
  season: 'Season',
};

export function ChronicleScreen({ view, onNavigate }: ChronicleScreenProps) {
  const [filter, setFilter] = useState<FilterKey>('all');
  const self = view.self;

  const nameOf = (id: string | null) => {
    if (!id) return null;
    if (id === self.id) return self.name;
    return view.others.find((o) => o.id === id)?.name ?? id;
  };

  const entries = useMemo(() => {
    const f = FILTERS.find((x) => x.key === filter);
    return view.chronicle
      .map((c, index) => ({ c, index, at: c.day * 1440 + c.hour * 60 + c.minute }))
      .filter(({ c }) => !f?.cats || f.cats.includes(c.category))
      .sort((a, b) => b.at - a.at || b.index - a.index);
  }, [view.chronicle, filter]);

  return (
    <div className="g-screen g-scroll g-chronicle-screen">
      <div className="g-chronicle-wrap">
        <header className="g-screen-head">
          <div>
            <span className="g-eyebrow">The living record · Day {view.day} of 42</span>
            <h1>Chronicle</h1>
            <p className="g-lead">Every Orb bond, round total, dilemma outcome, miracle and pact is written here with its reason. Orb holders are public knowledge.</p>
          </div>
          <div className="g-head-actions">
            <button type="button" className="g-btn ghost small" onClick={() => onNavigate('world')}>World</button>
            <button type="button" className={`g-btn small ${view.seasonEnded ? 'primary' : 'ghost'}`} onClick={() => onNavigate('results')}>
              {view.seasonEnded ? 'Season results' : 'Titles'} <ArrowRight />
            </button>
          </div>
        </header>

        <section className="g-lineage" aria-label="Orb holders">
          {view.orbs.map((orb) => {
            const heldByName = nameOf(orb.holderGodId);
            const status = orb.status === 'bonded' ? 'Bonded' : orb.status === 'contested' ? 'Contested' : orb.siteFound ? 'Found · awaiting Orb Hour' : orb.clueRevealed ? 'Hidden · clue revealed' : 'Hidden';
            return (
              <article key={orb.id} className={`g-lineage-card ${orb.holderGodId === self.id ? 'mine' : ''}`}>
                <div className="g-lineage-head">
                  <OrbMark size={38} />
                  <div>
                    <strong>{orb.name}</strong>
                    <small>{status}</small>
                  </div>
                </div>
                <p className="g-lineage-holder">
                  Current holder: <strong>{heldByName ?? 'none'}</strong>
                </p>
                {orb.pastHolders.length > 0 ? (
                  <ul className="g-holder-line">
                    {orb.pastHolders.map((h, i) => (
                      <li key={`${h.godId}-${h.fromDay}-${i}`}>
                        <span>{h.godName}</span>
                        <small>Day {h.fromDay}–{h.toDay ?? 'now'} · {h.reason}</small>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="g-note">No god has bonded with this Orb yet. {orb.clueRevealed && orb.clueSiteIds[0] ? `Its riddle points to ${orb.clueSiteIds.length} possible site clue${orb.clueSiteIds.length === 1 ? '' : 's'}.` : ''}</p>
                )}
              </article>
            );
          })}
        </section>

        <div className="g-filter-row" role="tablist" aria-label="Chronicle filters">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              role="tab"
              aria-selected={filter === f.key}
              className={`g-filter ${filter === f.key ? 'active' : ''}`}
              onClick={() => setFilter(f.key)}
            >
              {f.label}
            </button>
          ))}
        </div>

        <section className="g-timeline" aria-label="Chronicle timeline">
          {entries.length === 0 && <p className="g-note">Nothing has been written in this filter yet. Play a few hours, answer a dilemma, or explore a site and the record will fill.</p>}
          {entries.map(({ c, index }) => (
            <article key={c.id ?? index} className={`g-timeline-row cat-${c.category}`}>
              <div className="g-timeline-mark" aria-hidden="true" />
              <div className="g-timeline-main">
                <div className="g-timeline-meta">
                  <span className="g-timeline-time">Day {c.day} · {String(c.hour).padStart(2, '0')}:{String(c.minute).padStart(2, '0')}</span>
                  <span className={`g-cat-badge ${c.category}`}>{CAT_LABEL[c.category] ?? c.category}</span>
                </div>
                <p className="g-timeline-text">{c.text}</p>
                {c.reason && <p className="g-timeline-reason"><strong>Why:</strong> {c.reason}</p>}
              </div>
            </article>
          ))}
        </section>
        {entries.length < view.chronicle.length && (
          <p className="g-note">Showing {entries.length} of {view.chronicle.length} entries. Switch to All to read the full record.</p>
        )}
      </div>
    </div>
  );
}
