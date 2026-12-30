import { SEASON_TITLE_DEFS } from '../../rules/content';
import type { PlayerView } from '../../rules/types';
import type { ScreenId } from '../components/BottomNav';

interface SeasonResultsScreenProps {
  view: PlayerView;
  onNavigate: (screen: ScreenId) => void;
  onResetGame: () => void;
}

export function SeasonResultsScreen({ view, onNavigate, onResetGame }: SeasonResultsScreenProps) {
  return (
    <div className="stack">
      <div className="spread">
        <h2>Season Results</h2>
        <button type="button" className="compact" onClick={() => onNavigate('chronicle')}>
          ← Chronicle
        </button>
      </div>

      {!view.seasonEnded ? (
        <section className="card">
          <p className="muted" style={{ margin: 0 }}>
            The six-week season is still underway (Day {view.day} of 42). Titles are inscribed automatically when Day 42 closes.
          </p>
        </section>
      ) : (
        <section className="card">
          <div className="card-header">
            <h3>Titles of the Living Universe</h3>
            <span className="badge ochre">Season Closed</span>
          </div>
          <div className="table-scroll">
            <table className="atlas-table">
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Winner</th>
                  <th>Record</th>
                </tr>
              </thead>
              <tbody>
                {SEASON_TITLE_DEFS.map((t) => {
                  const award = view.seasonTitles[t.id];
                  return (
                    <tr key={t.id}>
                      <td>
                        <strong>{t.title}</strong>
                      </td>
                      <td>{award?.map((a) => a.godName).join(', ') || '—'}</td>
                      <td className="muted">{award?.map((a) => a.reason).join('; ') || t.description}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <button type="button" className="primary" onClick={onResetGame}>
            Start a New Season
          </button>
        </section>
      )}
    </div>
  );
}
