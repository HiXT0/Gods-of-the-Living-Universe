/**
 * Single asset manifest for Gods of the Living Universe.
 * Every screen reads art through this file so painted assets can be replaced one-for-one.
 * Entries marked "placeholder" reuse painted art from another slot until final portraits exist.
 */
export const ASSET_MANIFEST = {
  celestial: {
    bridgeBg: './assets/valley-rain.jpg',
    bridgeWideBg: './assets/celestial-region-map.jpg',
    regionMap: './assets/celestial-region-map.jpg',
    moonMap: './assets/moon-satellite-base.png',
    wayfarerPortrait: './assets/portrait-wayfarer-wary.jpg',
  },
  opening: {
    mobileBg: './assets/valley-rain.jpg',
    desktopBg: './assets/celestial-region-map.jpg',
  },
  // Painted states of the drought valley
  drought: {
    dry: './assets/valley-dry.jpg',
    rain: './assets/valley-rain.jpg',
  },
  // High Scholar, the Reed Folk proxy: four painted moods
  scholar: {
    hopeful: './assets/portrait-hopeful.jpg',
    wary: './assets/portrait-wary.jpg',
    grieving: './assets/portrait-grieving.jpg',
    angry: './assets/portrait-angry.jpg',
  },
  // Wayfarer (human traveller) moods
  portraits: {
    hopeful: './assets/portrait-wayfarer-wary.jpg',
    wary: './assets/portrait-wayfarer-wary.jpg',
    grieving: './assets/portrait-grieving.jpg',
    angry: './assets/portrait-angry.jpg',
  },
  // Rival god portraits. Reused painted faces are placeholders (see ART_NEEDED.md).
  godPortraits: {
    'god-fire': './assets/god-fire.jpg',
    'scholar-wary': './assets/portrait-wary.jpg',
    'wayfarer-wary': './assets/portrait-wayfarer-wary.jpg',
    'scholar-angry': './assets/portrait-angry.jpg',
    'scholar-hopeful': './assets/portrait-hopeful.jpg',
    'scholar-grieving': './assets/portrait-grieving.jpg',
  },
  // Painted plates for the celestial orrery
  space: {
    sky: './assets/sky.jpg',
    star: './assets/sun.png',
    planet: './assets/aurelia.png',
    moon: './assets/selene.png',
    sceneryPlanet: './assets/cinder_world.png',
    sceneryMoonA: './assets/tideglass.png',
    sceneryMoonB: './assets/ashfall.png',
  },
  // Painted site scenes are live crops of the region plate (layered, not baked labels).
  mapPlates: {
    planetBase: './assets/celestial-region-map.jpg',
    moonBase: './assets/moon-satellite-base.png',
  },
  // Live dynamic SVG layers drawn above the painted region map
  mapLayers: {
    baseTerrain: './assets/celestial-region-map.jpg',
    moonTerrain: './assets/moon-satellite-base.png',
    riverBed: 'procedural-svg://dry-river-overlay',
    settlementLanterns: 'procedural-svg://lantern-flicker-layer',
    fogMist: 'procedural-svg://lavender-mist-layer',
    rainStrokes: 'procedural-svg://rain-ink-strokes',
    petals: 'procedural-svg://blossom-petal-drift',
  },
  // Synthesized Web Audio cues (no external copyrighted audio)
  audio: {
    rain: 'webaudio://soft-rain-burst',
    water: 'webaudio://river-ripple',
    drum: 'webaudio://ritual-drum-cue',
    ambient: 'webaudio://ambient-celestial-pad',
  },
} as const;
