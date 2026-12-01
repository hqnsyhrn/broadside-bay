[![make.fun · best-pirate-game-20261130-1000](https://make.fun/badge/best-pirate-game-20261130-1000.svg)](https://make.fun/bounty/best-pirate-game-20261130-1000?utm_source=github&utm_medium=readme&utm_campaign=best-pirate-game-20261130-1000)
[![rank](https://make.fun/badge/best-pirate-game-20261130-1000/hqnsyhrn/broadside-bay/rank.svg)](https://make.fun/bounty/best-pirate-game-20261130-1000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-pirate-game-20261130-1000)
[![reward](https://make.fun/badge/best-pirate-game-20261130-1000/hqnsyhrn/broadside-bay/reward.svg)](https://make.fun/bounty/best-pirate-game-20261130-1000?utm_source=github&utm_medium=readme&utm_campaign=best-pirate-game-20261130-1000)

# BROADSIDE BAY

A real-time pirate broadside battle on the Turquoise Reach. You are Capt.
Anselm Vane of the frigate THE RED JACKDAW. Six waves close in from the
horizon — sloops, the brigantine THE PALE WIDOW, and at the end the galleon
THE IRON MAW. Sail with inertia, read the wind, fire broadsides across the
water, take their loot, and mind the weight of your hold.

## How to play

- `←` `→` sail (the ship has inertia; the wind pushes her)
- `↑` `↓` steer up and down through open water (no lanes — the sea is yours)
- `Space` fire a broadside at the nearest enemy
- `1` round shot · `2` chain shot (tears sails, slows her) · `3` grape shot (sweeps every deck in reach)
- `Shift` brace — half damage, half speed
- `B` board a crippled enemy close by — musket volley, cutlass charge, hold the rail
- `P` pause · `M` mute · `R` sail again after victory or defeat

Between waves, the chart opens — and the chart is sailed, not picked.
Steer the Jackdaw across it with the arrow keys: the wind pushes her,
a full hold drags her down, and her dotted track is where she actually
went. Cross a hunting ground's ring to dock — Coral Shoals, Widow's
Teeth, Gull's Rest, Maw's Lair — and the harbour of that ground waits,
with its own prices: buy cheap where the chart says so, sail on, sell
dear. In the harbour: trade cargo in the market, hire hands and an
officer in the tavern, refit the ship and repair her hull in the shipyard,
and sign contracts on the board. Then set sail — a day passes, and the crew
is paid their wages. Sunk enemies drop gold and repairs; every tonne in the
hold costs speed.

## Build

- `node serve.ts` serves `game/` at http://localhost:8080.
- `node scripts/test.mjs` runs the headless play-tests.
- `node scripts/shots.mjs` takes the four screenshots into `screenshots/`.
- `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts` writes the hand-in.

## Art

Every ship is an original oil painting, generated for this game and keyed
out of its green screen at load; the sea is a painted bright-day backdrop.
All sound is synthesized WebAudio. No network request is ever made.
