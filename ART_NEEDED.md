# ART_NEEDED — Art Status for Gods of the Living Universe

Every picture shown in the game is read through `src/assets/manifest.ts`. To replace an asset, put the new file in `public/assets/` and point the manifest key at it. No screen code needs to change.

**Style bible for new art**
- Painted celestial fantasy. Fine linework, moonlit skies, layered mountains, mist, blossom trees, warm lanterns, thin gold ornament.
- Palette: Night `#1B1930`, Panel `#2E2745`, Mist `#A996C4`, Blossom `#D88BB5`, Gold `#D9B26A`, Lantern `#FFC46B`, Vermilion `#B5462F`, Ivory `#F2E8D5`, Water `#4F9DA6`.
- No text, UI frames, legends, or watermarks inside the image.
- No real-world place names, living-religion names, or religious symbols.

---

## 1. Painted assets that are in use (final-style, active)

| File | Used for | Size | Status |
|---|---|---|---|
| `celestial-region-map.jpg` | Region map, site scenes, desktop title backdrop, wall panels | 1280×720 JPEG | Painted, active |
| `valley-dry.jpg` | Drought valley (before rain), People village background (dry river) | 1000×667 JPEG | Painted, active |
| `valley-rain.jpg` | Drought valley (after rain), People village background (river flowing), phone title backdrop, Results backdrop | 1000×667 JPEG | Painted, active |
| `moon-satellite-base.png` | Moon map (site scenes on the moon) | 512×512 PNG | Painted, active |
| `god-fire.jpg` | Rival god portrait (real art) | 640×640 JPEG | Painted, active |
| `sun.png`, `aurelia.png`, `selene.png` | Orrery: sun, planet, moon | 384×384 PNG with alpha | Painted, active |
| `sky.jpg` | Space backdrop for the orrery | 960×620 JPEG | Painted, listed in manifest |

The following files exist in `public/assets/` and in the manifest, but the current screens do not load them: `celestial-bridge-bg.jpg` (507×819), `celestial-bridge-wide.jpg` (1456×819), `cinder_world.png`, `tideglass.png`, `ashfall.png` (384×384 each), `map-planet.jpg` (618×475), `planet-satellite-base.jpg` (1280×720), `wild-map.jpg` (1920×1080). Keep them or remove their manifest entries when final art is delivered.

---

## 2. Placeholder assets (painted faces reused in the wrong slot)

The game shows a **“Placeholder portrait”** chip on rival god details when the portrait is not `god-fire.jpg`. Players and rivals share a small set of painted faces until the art below is delivered.

### A. Rival god portraits — 7 needed
Format: **640×640 JPEG** each (square, head and shoulders, painted in the palette above, facing slightly toward the viewer). One unique face per god. Each file goes in `godPortraits` under a new key, and the `portrait` field of the matching `AI_GOD_TEMPLATES` entry in `src/rules/content.ts` is updated to that key.

| God (template id) | Domain / style | Current placeholder | Needed portrait |
|---|---|---|---|
| Vaelor of the Hearth (`ai_vaelor`) | Fire / ambitious | `god-fire.jpg` (real art) | Done. Use as the style target. |
| Beren of Iron Ridge (`ai_cinder`) | Fire / cautious | `god-fire.jpg` (same face as Vaelor) | **Needed.** Blunt, careful smith-god. Warm olive-copper skin, braided auburn hair, iron-grey and vermilion robes, hammered gold shoulder plates, ember forge light. Different face from Vaelor. |
| Nerea of the Shoals (`ai_nerea`) | Water / cautious | `portrait-wary.jpg` (placeholder) | **Needed.** Patient watcher of the tides. Deep brown skin, silver-threaded dark hair, teal and ivory robes, pearl and shell ornaments, cool moonlit water behind her. |
| Solon the Cartographer (`ai_solon`) | Wisdom / cautious | `portrait-wayfarer-wary.jpg` (placeholder) | **Needed.** Measured map-maker. Weathered tan skin, short grey beard, midnight-indigo robes with gold star-chart stitches, rolled charts under one arm. |
| Korra of Red Clay (`ai_korra`) | Fire / ambitious | `portrait-angry.jpg` (placeholder) | **Needed.** Fierce and restless. Red-brown skin, dark hair in a tight braid, clay-red and gold shoulder wraps, sun-baked dunes behind her. |
| Thalos of the Mist (`ai_thalos`) | Water / loyal | `portrait-hopeful.jpg` (placeholder) | **Needed.** Warm and steady. Broad face, soft moss-green and grey robes, a small lantern at his collar, misty forest behind him. |
| Lyra of the Meridian (`ai_lyra`) | Wisdom / loyal | `portrait-grieving.jpg` (placeholder) | **Needed.** Quiet scholar. Pale silver-violet hair, warm tan skin, deep purple archive robes, faint gold star-ring at the collar, candlelit shelves behind her. |

### B. Player god portrait — placeholder
| Asset | Current placeholder | Needed |
|---|---|---|
| Human player portrait (Godling and Creator) | `portrait-wayfarer-wary.jpg` (512×512) | **Needed.** `640×640 JPEG`. A neutral, friendly traveller-god in indigo and ivory robes with a brass lantern clasp, painted in the same style as the rival portraits. One option is to let the player pick from 2–3 faces later. |

### C. Speaker portrait moods — 5 needed
Format: **512×512 JPEG** each. The same character must keep the same clothes, hair and lighting in every mood.

**Wayfarer (mortal speaker, used in human-species dilemmas)**
| File | Current source | Needed |
|---|---|---|
| `portrait-wayfarer-wary.jpg` | Real painted art (512×512) | Done. |
| `portrait-wayfarer-hopeful.jpg` | Missing. Manifest points to `portrait-wayfarer-wary.jpg`. | **Needed.** Same wayfarer, smiling with quiet relief in warm lantern light. |
| `portrait-wayfarer-grieving.jpg` | Missing. Manifest points to `portrait-grieving.jpg` (a different face). | **Needed.** Same wayfarer, bowed head, rain-soaked eyes. |
| `portrait-wayfarer-angry.jpg` | Missing. Manifest points to `portrait-angry.jpg` (a different face). | **Needed.** Same wayfarer, furrowed brow, amber rim light. |

**High Scholar (Reed Folk proxy speaker, used in Creator dilemmas and People)**
| File | Current source | Needed |
|---|---|---|
| `portrait-hopeful.jpg` | Painted placeholder, 360×360 | **Upgrade.** 512×512 final High Scholar, hopeful. Non-human Reed Folk with faint river-scale temples, tall woven ivory-teal hood, brass astrolabe collar, night-purple background. |
| `portrait-wary.jpg` | Painted placeholder, 360×360 | **Upgrade.** 512×512 final High Scholar, wary. Same character. |
| `portrait-grieving.jpg` | Painted placeholder, 360×360 | **Upgrade.** 512×512 final High Scholar, grieving. Same character. |
| `portrait-angry.jpg` | Painted placeholder, 360×360 | **Upgrade.** 512×512 final High Scholar, angry. Same character. |

### D. Species art — placeholder SVG, painted art needed
The species designer and world hero show `CreaturePreview.tsx`, a **procedural SVG drawing**. The UI labels it “Preview” and notes that final species portraits are not ready. It reacts to habitat, body plan and traits, but it is not painted final art.

| Needed asset | Size | Description |
|---|---|---|
| Species founder portrait per habitat (8) | 640×640 PNG with alpha, each | One painted founder of each habitat people: `wetland`, `coast`, `highland`, `desert`, `water`, `cold`, `hot`, `dark`. Each shows a proud standing figure of the people in woven gold-and-teal garments with a small home-landscape prop. |
| Species body-plan standing pose (5) | 640×640 PNG with alpha, each | One painted example for each body plan: `amphibious`, `biped`, `winged`, `burrower`, `crustacean`. Painted in the palette above. |
| Trait overlays (20) | 640×640 PNG with alpha, each | Optional overlay layers for each trait id in `src/rules/content.ts` (wings, thick hide, glow speech, fast breeding, hive bond, cold lover, heat lover, and so on). Draw only the visual feature, aligned to the standing pose. |
| Small species token for map and people rows | 256×256 PNG with alpha | A simplified head-and-shoulders token of the player's species for the Region map and People screen lists. |

### E. Living village plates — upgrade from shared drought plates
The People screen currently shows `valley-dry.jpg` when the river is dry and `valley-rain.jpg` when it flows. These are the drought valley plates, not a close view of a village.

| Needed asset | Size | Description |
|---|---|---|
| `village-flowing.jpg` | 1280×720 JPEG | Close painted view of a living riverside settlement: reed-and-timber houses with warm lantern windows, terraced fields, small figures working and children at the bank, a full teal river, blossom trees, misty mountains behind. No text. |
| `village-dry.jpg` | 1280×720 JPEG | The same settlement and camera angle in the dry season: low cracked river bed, pale mist, dimmer lanterns, wilted fields, same houses. |

### F. Optional upgrades for existing painted plates
| Asset | Current | Needed |
|---|---|---|
| Moon map plate | `moon-satellite-base.png`, 512×512 | 1280×720 painted moon landscape in the same style as `celestial-region-map.jpg`, so moon sites match planet sites. |
| Orrery bodies | `sun.png`, `aurelia.png`, `selene.png`, 384×384 | 768×768 painted bodies with the same alpha edges for high-density desktop displays. |
| Space backdrop | `sky.jpg`, 960×620 | 1920×1080 painted night-sky plate. |
| Title backdrops | `valley-rain.jpg` (phone) and `celestial-region-map.jpg` (desktop) stills | Optional: final title key art, 1080×1920 phone and 1920×1080 desktop, with empty space for the title and button. |
| Drought valley plates | `valley-dry.jpg`, `valley-rain.jpg`, 1000×667 | Optional: repaint at 1280×720 for sharper desktop display. |

---

## 3. Sound
All sound is synthesized in the browser with Web Audio (`src/ui/sound.ts`): rain burst, river ripple, ritual drum, and a soft ambient pad. No audio files are missing. Mute is in the top bar and in Settings.

## 4. How to check a replacement
1. Put the new file in `public/assets/`.
2. Point the manifest key in `src/assets/manifest.ts` at `./assets/<file>`.
3. Run `npm run build` and `npm run dev`, then open the screen that shows it.
4. Rival god details drop the “Placeholder portrait” chip only when that god's portrait is no longer `godPortraits['god-fire']` and the unique-file check is updated in `src/ui/game/GodsScreen.tsx`.
