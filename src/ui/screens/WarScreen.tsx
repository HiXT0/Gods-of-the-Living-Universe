import type { GameCommand, PlayerView } from '../../rules/types';
import type { ScreenId } from '../components/BottomNav';

interface WarScreenProps {
  view: PlayerView;
  onNavigate: (screen: ScreenId) => void;
  onDispatch: (cmd: GameCommand) => void;
}

export function WarScreen({ view, onNavigate, onDispatch }: WarScreenProps) {
  const godName = (id: string | null) => {
    if (!id) return 'None';
    if (id === view.viewerGodId) return view.self.name;
    return view.others.find((o) => o.id === id)?.name ?? id;
  };

  return (
    <div className="stack">
      <div className="spread">
        <h2>War Ledger (3-Round System)</h2>
        <button type="button" className="compact" onClick={() => onNavigate('pantheon')}>
          ← Pantheon
        </button>
      </div>

      {view.wars.length === 0 ? (
        <section className="card">
          <p className="muted" style={{ margin: 0 }}>
            No wars have been declared this season. Declare war from the Pantheon after new-god protection ends (Day 3).
          </p>
        </section>
      ) : (
        view.wars.map((war) => (
          <section key={war.id} className="card">
            <div className="card-header">
              <h3>
                {godName(war.attackerId)} vs {godName(war.defenderId)}
              </h3>
              <span className={`badge ${war.active ? 'clay' : 'teal'}`}>
                {war.active ? `Round ${war.currentRound}/3` : `Won by ${godName(war.winnerId)}`}
              </span>
            </div>
            <div className="muted">
              Stake: {war.stake} • Score: {war.attackerWins} – {war.defenderWins} • Declared Day {war.declaredDay}
            </div>
            {war.rounds.map((r) => (
              <div key={r.round} className="card-subtle">
                {r.note}
              </div>
            ))}
            {war.active && [war.attackerId, war.defenderId, ...war.attackerAllies].includes(view.viewerGodId) && (
              <div className="stack">
                <div className="muted">
                  Your secret bid this round: {(war.attackerId === view.viewerGodId || war.attackerAllies.includes(view.viewerGodId) ? war.pendingA : war.pendingD) ?? 0} Aether. Rounds end on their own every 12 hours, after 48 hours’ notice.
                </div>
                {[10, 25, 50].map((n) => (
                  <button key={n} type="button" disabled={view.self.aether < n}
                    onClick={() => onDispatch({ type: 'PLACE_WAR_BID', godId: view.viewerGodId, warId: war.id, amount: n })}>
                    Add {n} Aether
                  </button>
                ))}
              </div>
            )}
          </section>
        ))
      )}
    </div>
  );
}
