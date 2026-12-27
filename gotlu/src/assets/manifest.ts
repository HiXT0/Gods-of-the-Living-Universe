/**
 * Single asset manifest for Stage 1.
 * Replace any path here to swap temporary art for final illustrations
 * without touching component code.
 */
export type MoodKey = 'hopeful' | 'wary' | 'grieving' | 'angry';

export interface AssetManifest {
  portraits: Record<MoodKey, string>;
  referenceMap: string;
}

export const ASSET_MANIFEST: AssetManifest = {
  portraits: {
    hopeful: '/assets/portrait-hopeful.jpg',
    wary: '/assets/portrait-wary.jpg',
    grieving: '/assets/portrait-grieving.jpg',
    angry: '/assets/portrait-angry.jpg',
  },
  referenceMap: '/assets/map-planet.jpg',
};
