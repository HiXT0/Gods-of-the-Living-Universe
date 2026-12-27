import type { PlayerView } from '../../rules/types';
import type { ScreenId } from '../components/BottomNav';

interface ChronicleScreenProps {
  view: PlayerView;
  onNavigate: (screen: ScreenId) => void;
}

export function ChronicleScreen({ view, onNavigate }: ChronicleScreenProps) {
  return (
    <div className="stack">
      <div className="spread">
        <h2>Chronicle & Orb Lineage</h2>
        <button type="button" className="compact accent" onClick={() => onNavigate('results')}>
          Season Results
        </button>
      </div>

      {/* Each Orb's past holders */}
      <section className="card">
        <div className="card-header">
          <h3>Creator Orbs — Past Holders</h3>
          <span className="muted">4 Orbs</span>
        </div>
        <div className="grid-2">
          {view.orbs.map((orb) => (
            <div key={orb.id} className="card-subtle stack" style={{ gap: '4px' }}>
              <div className="spread">
                <strong>{orb.name}</strong>
                <span className="badge">{orb.status}</span>
              </div>
              {orb.pastHolders.length === 0 ? (
                <span className="muted">No god has bonded this Orb yet.</span>
              ) : (
                orb.pastHolders.map((h, i) => (
                  <div key={i} className="muted" style={{ fontSize: '0.8rem' }}>
                    <strong>{h.godName}</strong> (Day {h.fromDay}–{h.toDay ?? 'present'}) — {h.reason}
                  </div>
                ))
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Event log */}
      <section className="card">
        <div className="card-header">
          <h3>Inscribed Events</h3>
          <span className="muted">{view.chronicle.length} entries</span>
        </div>
        <div className="stack">
          {view.chronicle.slice(0, 60).map((entry) => (
            <div key={entry.id} className="card-subtle" style={{ padding: '8px 10px' }}>
              <div className="spread">
                <span className="badge">{entry.category}</span>
                <span className="muted mono-num">
                  Day {entry.day} • {String(entry.hour).padStart(2, '0')}:{String(entry.minute).padStart(2, '0')}
                </span>
              </div>
              <div style={{ marginTop: '3px' }}>{entry.text}</div>
              {entry.reason && (
                <div className="muted speech" style={{ fontSize: '0.92rem' }}>
                  “{entry.reason}”
                </div>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
