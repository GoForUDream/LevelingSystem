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
| `src/three/` | The 3D scene (Three.js): world, gate tiers, hero, army, cloth, camera |
| `src/scene/` | The light 2D version, used without a graphics card or when chosen in Settings |
| `src/lib/fx.ts` | Quest-cleared effects and the events the warrior reacts to |

## Differences from the server version

- EXP, level and streak are derived from the task history instead of being stored.
- Missed quests are settled when the app is opened, one penalty per missed occurrence.
- A streak drops to 0 as soon as a full day is missed.
- There is no login; the artifact is private to its owner.

## The hero and his army

The **Ashbearer** is an original character: a masked fighter with loose hair that turns to ash, a black iron blade in one hand and a pale bone one in the other. The **Hollow Mail** follows him: empty suits of armour lit from inside by embers. One more joins at almost every title.

| In the app | What he does |
| --- | --- |
| Quest of rank D, C or B cleared | Dashes in with two crossing cuts |
| Quest of rank A or S cleared | Drives the pale blade into the ground; thorns break out, the army dives and comes up beside him to strike |
| All quests of the day cleared | Everyone raises their weapons |
| New title | New gear, and a new soldier walks in through the gate |

Both are carved in code as distance functions: `sculpt/hunter.c` for the hero and the polearms, `sculpt/sculpt.c` for the heavy armour. The app only loads the results, `src/three/hunter.bin` and `src/three/shade.bin`. To change a piece, edit it, then run (needs gcc, Python with numpy and scikit-image):

    SRC=hunter python3 sculpt/bake.py 2.2 && python3 sculpt/bake.py 3.5
    node sculpt/pack.mjs hunter && node sculpt/pack.mjs shade

`src/three/gear.ts` lists what each of the 12 forms wears, `src/constants/legion.ts` when each soldier joins and where he stands, `src/three/poses.ts` the moves, `src/three/dark.ts` the pool, thorns and cuts. `stage.html?f=5&m=call&t=2` on the dev server shows one moment of the scene. The pictures for the light 2D version (`src/assets/warrior/`) come from `sprites.html`: save what `sheet(0)` to `sheet(11)`, `strip()` and `legion()` return.

## Keeping it smooth

`src/three/pace.ts` draws on an even beat of the screen (60 to 82 pictures a second on common screens) and changes sharpness as frames run late or on time. `src/three/picture.ts` holds the finishing passes, and the far city and sky are drawn at half size, only when needed. Settings shows the live frame rate and the graphics card in use.
