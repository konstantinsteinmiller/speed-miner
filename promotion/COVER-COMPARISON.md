# Speed Miner covers: which scene, and why (roadmap #120)

**These are judgements, not measurements.** No click-through rate has been measured for any of them, and nothing here
shows that a 20 % CTR is reachable. Only a portal A/B test can say which wins.

## Scores (my own, 1 to 5, seen at about 220 px wide)

| Cover | One clear subject | Face reads | Colour pops on a dark page | Story / curiosity | Matches the game |
|---|---|---|---|---|---|
| **Dwarf breakthrough (chosen)** | 5 | 4 | 4 | 5 | 5 |
| Layer dive (runner-up) | 4 | 2 | 4 | 3 | 5 |
| So close (diamond) | 4 | 2 | 2 | 4 | 4 |
| Face first | rejected: the porthole is painted floating beside the capsule | | | | |
| Current `art/covers` | 4 | 3 | 4 | 3 | 5 |
| First prototype (`old-tech-game-root/covers`) | 4 | 1 | 5 | 2 | 1: a vehicle the game does not have |

The first prototype cover is the most saturated of all and could well draw more clicks. It is not used because it
promises a different vehicle and art style from the game.

At export the chosen painting gets a colour lift: card-size saturation 109 before, about 147 after (current cover 130,
prototype 176).

## What the research supports

- CrazyGames: one clear focal point, the title on the cover, no promise the game lacks. CTR is being added as a Basic
  Launch metric. https://docs.crazygames.com/resources/basic-launch-metrics/
- Poki: the main character, motion, one clear object, **no text**. https://developers.poki.com/guide/game-thumbnail
- Steam (vendor blogs, weak sourcing): one focal point, high contrast, readable at very small size.
  https://rocketbrush.com/blog/steam-capsule-art
- Faces and expression (app-store icon tests and thumbnail-tool blogs, not web portals): mixed to positive.
  https://www.gameanalytics.com/blog/5-essentials-top-performing-game-app-store-page

No published, controlled web-portal cover experiment turned up. GameDistribution, GamePix and GameMonetize size rules
could not be confirmed; the sizes are the ones listed in the roadmap. Steam capsule sizes are not in that list and are
not exported.

## Files

- `speed-miner-<w>x<h>` without text (use these on Poki), `-logo` with the logo.
- Logo: bottom left on wide shapes, bottom centre on tall ones, top right on squares; never top left.
- Sharpness probe: the small sizes rate sharp, the mid sizes soft, 1920x1080 and 1080x1920 blurry (the painting is
  1376 px and is enlarged 1.4 times). The face is crisp at 1:1. The older 1920x1080 cover rates blurry as well.

## First A/B test

Chosen cover against the layer dive: it changes backdrop and story, keeps the hero.

Rebuild: `python scripts/art/miner/promo.py [scene]`. Repaint: `node scripts/art/miner/promo-paint.mjs <scene>-<shape>`.

## Variant A: plain background (promotion/A/)

Same hero and logo placement on a plain teal glow, no village. The hero is much larger at card size; there is no story
element. It fits Poki's "one clear object" guidance best, and is the natural second A/B test against the dwarf cover.
Rebuild: `python scripts/art/miner/promo.py plain A`.
