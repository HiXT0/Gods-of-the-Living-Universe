import { useState } from 'react';
import { ABILITIES, DOMAIN_META } from '../../rules/content';
import { GAME_CONFIG } from '../../rules/config';
import type { GameCommand, PlayerView } from '../../rules/types';
import type { ScreenId } from '../components/BottomNav';

interface MyGodScreenProps {
  view: PlayerView;
  onNavigate: (screen: ScreenId) => void;
  onDispatch: (cmd: GameCommand) => void;
}

export function MyGodScreen({ view, onNavigate, onDispatch }: MyGodScreenProps) {
  const self = view.self;
  const domainAbilities = ABILITIES.filter((a) => a.domain === self.domain);
  const heldOrbs = view.orbs.filter((o) => o.holderGodId === self.id);
  const [targetId, setTargetId] = useState(view.others[0]?.id ?? '');

  return (
    <div className="stack">
      <div className="spread">
        <h2>{self.name}</h2>
        <span className="badge teal">{DOMAIN_META[self.domain].label} Domain</span>
      </div>

      <section className="card">
        <div className="grid-3">
          <div>
            <div className="muted">Status</div>
            <strong>{self.isCreator ? 'Creator' : 'Seeker'}</strong>
          </div>
          <div>
            <div className="muted">Aether Cap</div>
            <strong className="mono-num">
              {self.aether} / {self.isCreator ? GAME_CONFIG.aetherCreatorCap : GAME_CONFIG.aetherCap}
            </strong>
          </div>
          <div>
            <div className="muted">Weakened Until</div>
            <strong className="mono-num">
              {view.day < self.weakenedUntilDay ? `Day ${self.weakenedUntilDay}` : 'Healthy'}
            </strong>
          </div>
        </div>

        <div className="row">
          <button type="button" className="accent" onClick={() => onNavigate('species')}>
            Species Designer
          </button>
          {self.protectedLeaveUntilDay !== null && view.day <= self.protectedLeaveUntilDay ? (
            <button type="button" onClick={() => onDispatch({ type: 'END_PROTECTED_LEAVE', godId: self.id })}>
              End Protected Leave (Day {self.protectedLeaveUntilDay})
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onDispatch({ type: 'SET_PROTECTED_LEAVE', godId: self.id, days: 3 })}
            >
              Take 3-Day Protected Leave
            </button>
          )}
        </div>

        {heldOrbs.length > 0 && (
          <div className="card-subtle stack">
            <strong>Bonded Creator Orbs</strong>
            {heldOrbs.map((orb) => (
              <div key={orb.id} className="spread">
                <span>{orb.name}</span>
                <button
                  type="button"
                  className="compact danger"
                  onClick={() => onDispatch({ type: 'GIVE_UP_ORB', godId: self.id, orbId: orb.id })}
                >
                  Give Up Orb (7-day wait)
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="card">
        <div className="card-header">
          <h3>Domain Abilities</h3>
          <span className="muted">3 abilities • 1-day cooldown each</span>
        </div>

        <label className="field">
          Optional Target (for offensive / counter powers)
          <select value={targetId} onChange={(e) => setTargetId(e.target.value)}>
            {view.others.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </select>
        </label>

        {domainAbilities.map((ab) => {
          const readyDay = self.abilityCooldowns[ab.id] ?? 0;
          const onCooldown = readyDay > view.day;
          const canAfford = self.aether >= ab.cost;
          return (
            <div key={ab.id} className="card-subtle stack">
              <div className="spread">
                <strong>{ab.name}</strong>
                <span className="badge">{ab.cost} Aether</span>
              </div>
              <div style={{ fontSize: '0.86rem' }}>
                <strong>Preview:</strong> {ab.previewText}
              </div>
              <div className="muted">
                <strong>Side effect:</strong> {ab.sideEffectText}
              </div>
              <button
                type="button"
                className="primary compact"
                disabled={onCooldown || !canAfford}
                onClick={() =>
                  onDispatch({
                    type: 'USE_ABILITY',
                    godId: self.id,
                    abilityId: ab.id,
                    targetGodId: targetId || undefined,
                  })
                }
              >
                {onCooldown ? `Cooldown until Day ${readyDay}` : `Invoke ${ab.name}`}
              </button>
            </div>
          );
        })}
      </section>
    </div>
  );
}
