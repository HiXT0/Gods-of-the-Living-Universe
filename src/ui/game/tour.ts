import { getClueRiddle } from '../../rules/content';
import type { PlayerView } from '../../rules/types';
import { siteName } from './layout';

export type TourKind = 'explore' | 'wait' | 'lost' | 'contest' | 'design' | 'dilemma' | null;

export interface TourStep {
  kind: TourKind;
  title: string;
  text: string;
  targetSiteId?: string | null;
}

export function findObjectiveTarget(view: PlayerView): string | null {
  if (view.self.isCreator) return null;
  const hidden = view.orbs.filter((o) => o.status === 'hidden' && !o.siteFound && o.holderGodId === null);
  const isUnexplored = (id: string) => (view.sites[id]?.exploredBy.length ?? 0) === 0;
  for (const orb of hidden) {
    if (!orb.clueRevealed && !orb.siteId) continue;
    if (orb.siteId && isUnexplored(orb.siteId)) return orb.siteId;
    const clueSite = orb.clueSiteIds.find((id) => isUnexplored(id));
    if (clueSite) return clueSite;
  }
  return null;
}

/** Compact, skippable guide. It follows the actual game state, so it works even if the first contest is lost. */
export function getTourStep(view: PlayerView): TourStep | null {
  if (view.tutorialDismissed || view.seasonEnded || !view.started) return null;
  const self = view.self;

  if (!self.isCreator) {
    if (view.activeContest?.active) {
      return {
        kind: 'contest',
        title: 'Guided hunt · Orb Hour',
        text: 'Seal one secret bid each round. Up to two allied Godlings and one Creator helper can add Aether to your claim. If you lose, you keep half of every losing bid and the next clue is yours to follow.',
      };
    }
    const last = view.lastContestResult;
    const tookPart = Boolean(last && (last.myBids.length > 0 || last.finderGodId === self.id));
    if (last && !last.active && last.winnerGodId !== self.id && tookPart) {
      const winnerName = view.others.find((o) => o.id === last.winnerGodId)?.name ?? 'A rival';
      return {
        kind: 'lost',
        title: 'Guided hunt · you lost this Orb',
        text: `${winnerName} won ${view.orbs.find((o) => o.id === last.orbId)?.name ?? 'the Orb'}. You kept 50% of every losing bid${last.finderGodId === self.id ? ` and the ${last.finderPayout} Aether finder share` : ''}. No dead end: follow your next clue and try again at the next Orb Hour.`,
      };
    }
    const anyFound = view.orbs.some((o) => o.status === 'hidden' && o.siteFound);
    const target = findObjectiveTarget(view);
    if (anyFound) {
      return {
        kind: 'wait',
        title: 'Guided hunt · the Orb is found',
        text: 'An Orb has been uncovered. Rest until Orb Hour and win the bidding with Aether, allied Godlings and a Creator helper. Resting never counts as time away.',
      };
    }
    if (target) {
      return {
        kind: 'explore',
        title: 'Guided hunt · find your first Orb',
        text: 'Explore, find an Orb, then bid for it at Orb Hour. The glowing clue points to one site and its riddle names that place exactly.',
        targetSiteId: target,
      };
    }
    return {
      kind: 'explore',
      title: 'Guided hunt · explore for clues',
      text: 'Explore wild sites for 10 Aether each. A clue names one exact site; explore that site to uncover its Orb. Then rest or wait for Orb Hour.',
      targetSiteId: null,
    };
  }

  if (self.progressionStage === 'species_design') {
    return {
      kind: 'design',
      title: 'Guided creation · design your species',
      text: 'Pick a habitat, a body plan and three traits. The creature preview changes live. Found your people when the choice feels right — this takes under a minute.',
    };
  }

  const dilemma = self.activeDilemmaId;
  if (self.progressionStage === 'early_civilization' && dilemma) {
    return {
      kind: 'dilemma',
      title: 'Guided creation · your first dilemma',
      text: 'Choose one answer. The card names every cost and gain, and the outcome explains what changed, by how much and why.',
    };
  }

  return null;
}

export function riddleFor(siteId: string | null | undefined): string {
  if (!siteId) return '';
  return `“${getClueRiddle(siteId)}” — ${siteName(siteId)}`;
}
