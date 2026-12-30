import { ABILITIES } from '../../rules/content';
import type { PlayerView } from '../../rules/types';
import { PowerIcon } from './glyphs';

interface PowerDockProps {
  view: PlayerView;
  pendingAbilityId: string | null;
  onChoose: (abilityId: string) => void;
}

export function PowerDock({ view, pendingAbilityId, onChoose }: PowerDockProps) {
  const powers = ABILITIES.filter((a) => a.domain === view.self.domain);

  return (
    <nav className="g-dock" aria-label={`${view.self.domain} domain powers`}>
      {powers.map((ability) => {
        const cooldownUntil = view.self.abilityCooldowns[ability.id] ?? 0;
        const onCooldown = cooldownUntil > view.day;
        const locked = view.self.lockedAbilityId === ability.id && view.day < view.self.lockedAbilityUntilDay;
        const tooPoor = view.self.aether < ability.cost;
        const disabled = onCooldown || locked || tooPoor;
        const status = locked
          ? `Locked · Day ${view.self.lockedAbilityUntilDay}`
          : onCooldown
            ? `Cooldown · Day ${cooldownUntil}`
            : tooPoor
              ? `Need ${ability.cost} Aether`
              : `${ability.cost} Aether · Ready`;
        return (
          <button
            key={ability.id}
            type="button"
            className={`g-power ${pendingAbilityId === ability.id ? 'pending' : ''} ${!disabled ? 'ready' : ''}`}
            disabled={disabled}
            onClick={() => onChoose(ability.id)}
            aria-pressed={pendingAbilityId === ability.id}
            aria-label={`${ability.name}, ${status}. ${ability.effectText}`}
            title={`${ability.effectText} Side effect: ${ability.sideEffectText}`}
          >
            <span className="g-power-icon" aria-hidden="true">
              <PowerIcon abilityId={ability.id} />
            </span>
            <span className="g-power-copy">
              <strong>{ability.name}</strong>
              <small>{status}</small>
            </span>
          </button>
        );
      })}
    </nav>
  );
}
