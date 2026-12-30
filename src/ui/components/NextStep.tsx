import { SITE_BY_ID } from '../../rules/content';
import type { GameCommand, PlayerView } from '../../rules/types';
import type { ScreenId } from './BottomNav';

export function NextStep({ view, onDispatch, onNavigate }: { view: PlayerView; onDispatch: (c: GameCommand) => void; onNavigate: (s: ScreenId) => void }) {
  const me = view.self;
  let text = 'No new clue yet. More arrive on Days 2, 3 and 15.';
  let label = '';
  let run = () => {};
  const found = view.orbs.find((o) => o.siteFound && o.status === 'hidden');
  const target = view.orbs
    .filter((o) => o.status === 'hidden' && !o.siteFound)
    .flatMap((o) => o.clueSiteIds)
    .find((id) => !view.sites[id]?.exploredBy.includes(me.id));
  if (me.progressionStage === 'species_design') {
    text = 'The Orb is yours. Create the people who will live with it.';
    label = 'Design your species';
    run = () => onNavigate('species');
  } else if (me.isCreator) {
    text = 'Your people are alive. Answer their troubles and set their direction.';
    label = 'Govern your people';
    run = () => onNavigate('people');
  } else if (view.activeContest?.active) {
    text = 'Orb Hour is open. Place a secret bid in each of the three rounds.';
    label = 'Go to the contest';
    run = () => onNavigate('contest');
  } else if (found) {
    text = `${found.name} is found. Keep your Aether and bid when Orb Hour opens.`;
  } else if (target) {
    text = `An Orb clue points to ${SITE_BY_ID[target].name}. You are a Godling: explore there to find it.`;
    label = `Explore ${SITE_BY_ID[target].name} (10 Aether)`;
    run = () => onDispatch({ type: 'EXPLORE_SITE', godId: me.id, siteId: target });
  }
  return (
    <div className="next-step" role="status">
      <span>{text}</span>
      {label && <button type="button" onClick={run}>{label}</button>}
    </div>
  );
}
