# DUSKROOT

![make.fun](https://make.fun/badge/best-survival-game-20261130-2200.svg)
![rank](https://make.fun/badge/best-survival-game-20261130-2200/0xgabiru/duskroot-survival/rank.svg)
![reward](https://make.fun/badge/best-survival-game-20261130-2200/0xgabiru/duskroot-survival/reward.svg)

A survival game built for [make.fun — Make the best survival game](https://make.fun/bounty/best-survival-game-20261130-2200).

RIN, a forager, is stranded in Hollowmere — a small fog-ringed forest valley.
Survive 3 nights, gather emberwood, stone and glowberries, build a campfire,
a shelter and finally a beacon, and light it so the rescue ship sees the
valley at dawn. Shade-wolves hunt at night; fire is the only thing they fear.

## How to play

- **WASD / arrows** — move. **Mouse** — aim. **Click / Space** — swing the axe.
- **E** — gather / chop / build at the beacon site / light the beacon.
- **Q** — build menu (campfire, shelter, beacon). **F** — eat a berry.
- **R** — roast a berry at a lit campfire. **Esc** — pause.
- **1 / 2 / 3** — pick a build in the menu.

Win by lighting the beacon and living to see the dawn. Lose if health or
hunger reaches zero. Hunger drains constantly; glowberries fill it, roasted
berries fill it more and heal. Wolves avoid campfire light — unless they are
hungry enough to lunge.

## Tech

Vanilla JavaScript + Canvas 2D, no libraries, no network. Sound is
synthesised with WebAudio. Play it by serving `game/` from any static server
and opening `game/index.html` in desktop Chrome.
