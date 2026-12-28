# Leveling System, artifact edition

A single-user build of the app that runs entirely in the browser and is hosted as a private Claude artifact.
It has no server: the FastAPI rules are ported to TypeScript, and data is kept in the artifact's own database.

`frontend/`, `backend/` and `mobile/` are not affected by this folder.

## Run it

```bash
npm install
npm run dev      # http://localhost:5173, data kept in localStorage
npm run check    # types and lint
npm test
npm run build    # dist/ holds the files to host
```

## Where things are

| Path | What it does |
| --- | --- |
| `src/local/engine.ts` | Game rules: EXP, levels, recurrence, overdue penalties, streaks, badges, stats |
| `src/local/store.ts` | Persistence: artifact database, or localStorage on localhost |
| `src/local/api.ts` | Answers the same requests the FastAPI backend did, plus backup and restore |
| `src/three/` | The 3D scene (Three.js): world, gate tiers, warrior, armour, cloth, camera |
| `src/scene/` | The light 2D version, used without a graphics card or when chosen in Settings |
| `src/lib/fx.ts` | Quest-cleared effects and the events the warrior reacts to |

## Differences from the server version

- EXP, level and streak are derived from the task history instead of being stored.
- Missed quests are settled when the app is opened, one penalty per missed occurrence.
- A streak drops to 0 as soon as a full day is missed.
- There is no login; the artifact is private to its owner.

## The warrior's model

He is carved in code. `sculpt/sculpt.c` describes every piece of armour as a distance function; the app only loads the result, `src/three/warrior.bin`.

To change a piece, edit `sculpt/sculpt.c`, then run (needs gcc, Python with numpy and scikit-image):

    python3 sculpt/bake.py 3.5
    node sculpt/pack.mjs 0.0015

`src/three/gear.ts` lists which pieces each of the 12 forms wears, and `src/three/surface.ts` holds the steel, rust and ember materials. The pictures for the light 2D version (`src/assets/warrior/`) come from `sprites.html`: open it from the dev server and save what `sheet(0)` to `sheet(11)` and `strip()` return.

## Keeping it smooth

`src/three/pace.ts` draws on an even beat of the screen (60 to 82 pictures a second on common screens) and changes sharpness as frames run late or on time. `src/three/picture.ts` holds the finishing passes, and the far city and sky are drawn at half size, only when needed. Settings shows the live frame rate and the graphics card in use.
