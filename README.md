# Pelagia

A peaceful 3D ocean in the browser. Pick an animal and live as it.

**Play it: [fishgame.eriskii.net](https://fishgame.eriskii.net)**

![A family photo of a sea bunny, crab, flapjack octopus, sunfish, clownfish, whale shark and manta on the reef](public/og.jpg)

You start with the giant manta ray, whale shark, ocean sunfish and clownfish. Stay calmly beside any other animal for a few seconds and you can play as it too: 62 playable species in all, from whale sharks to crabs, octopuses, jellies, sea bunnies and a sponge. Two are found another way: the giant isopod and one very small maker (see below).

## Run it

```bash
npm install
npm run dev
```

Then open http://localhost:5188. For a production copy, `npm run build` writes a static site to `dist/` that any web host can serve. The live site is a Cloudflare Pages project:

```bash
npm run build && npx wrangler pages deploy dist --project-name=fishgame --branch=main
```

It needs WebGL 2 and a reasonably modern GPU. Picture quality is under Settings. The game also lowers its own resolution when frames run late.

## What there is to do

- Follow trails of living light. Each one plays a rising tune and builds Flow, which multiplies the light you gather.
- Sing. Small fish join your parade, giant clams open, and sleeping coral gardens wake if you carry enough light.
- Wake all 12 gardens. Colour spreads out from you and the fish come back.
- Leap out of the water, spin in the air, ride currents, and bask at the surface as a sunfish.
- Sing to lobsters and they line up behind you. Walk up to one as a small animal for a high five.
- Find 18 places, 62 field guide entries, and pearls that unlock new colours for the three giants.
- Rest where animals rest: in the light shafts of a sunken cave, among the cleaner fish, inside a drowned seaplane, over an underwater lake.
- Bring the manta, the whale shark and the sunfish to the Court of Giants to wake its statues.
- Find the whale fall on the deep seabed to play as a giant isopod.
- Follow the tapping under the south tower of the Golden Reef. Only a small crab fits through the gap. Build a doodad at the bench to earn the crab that lives there.

Nothing can hurt you and there is no way to lose. Progress is saved in the browser.

## Controls

| Input | Action |
| --- | --- |
| Mouse | Look and steer |
| W A S D | Swim or walk, drift sideways, slow down |
| Shift | Sprint. Aim up through the surface to leap |
| Space, C | Rise, sink |
| F or click | Sing, greet, use |
| Q, E | Barrel roll |
| R | Keep swimming |
| P, Tab, M, H | Photo mode, field guide, sea chart, hide interface |

Touch and gamepads work as well.

## How it is made

TypeScript, three.js and WebGL 2. There are no downloaded models, textures or sounds. Animals are built from anatomical curves in `src/fish`, their skins are painted by shaders at load, the seabed and reef come from `src/world`, and all audio is synthesised in `src/audio`.

| Folder | What is in it |
| --- | --- |
| `src/core` | Render pipeline, shadows, light shafts, tone mapping |
| `src/water` | Underwater optics, waves, caustics, sky |
| `src/fish` | Meshes, skins and movement for every species |
| `src/world` | Terrain, carved rock, coral, kelp, wreck, bridge reef, whale fall, the hive |
| `src/world/places` | Landmarks such as the cave, the court and the black smokers |
| `src/sim` | Schools, wandering animals and everything that crawls |
| `src/game` | Player, camera, lights, goals, doodad bench, saving |
| `src/ui` | Interface, animal picker, field guide portraits, sea chart |

`tools/play.mjs` plays the real page in a headless browser on the CPU, for screenshots and tests that never touch the GPU.
