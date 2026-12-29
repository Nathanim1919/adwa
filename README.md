# ADWA (አድዋ)

A playable prototype of a third-person historical action-adventure, set in the Ethiopian highlands in September 1895, months before the Battle of Adwa. You are Belay, a village boy with a herder's staff. It runs in the browser on PC and mobile, built with Three.js.

## Run it

```bash
npm ci --ignore-scripts
npm run dev        # http://localhost:5173, also reachable from a phone on the same network
npm run build      # static site in dist/
```

## Controls

| Action | PC | Touch |
| --- | --- | --- |
| Move / run | WASD / Shift | Left stick / push it all the way |
| Camera | Mouse | Drag on the right side |
| Jump, crouch | Space, C | Jump, Crouch |
| Ride or get down | E beside your horse | Ride, Get off |
| Horse: stay or come | H | Horse |
| On horseback | Shift gallop, Space leap, C walk | Stick fully, Jump, Crouch |
| Talk, continue (story conversations start when you walk up) | E or click | Talk, tap |
| Strike (three in a row ends in a finisher) | Left click | Strike |
| Heavy blow, breaks a guard | F | Heavy |
| Guard; raise it as the blow lands to parry | Right click | Guard |
| Roll | Q | Roll |
| Rushing strike / leaping slam | Shift + click / Space, click | Run or jump, then Strike |
| Lion's Fury, when the gold bar is full | R | Fury |
| Kick: opens a guard; after a parry it knocks the weapon away | V | Kick |
| Throw a spear (from Level Three on) | G | Spear |
| Aim a captured rifle (from Level Three on); let go to fire, roll to cancel | Hold X or the middle button | Aim |
| Slide under a blow | C while running | Run, then Crouch |
| Whirl / cleave | Click, F / click, click, F | Strike, Heavy / Strike, Strike, Heavy |
| Counter, just after a parry | Left click | Strike |

## Training

**Training** on the title screen, or `?chapter=8`, opens short lessons in Gebre's yard: moving, striking, defending, spear and rifle, riding, and free practice. A step ends when the player has done it. The pause menu can skip a step or go back to the list of lessons. The lessons are in `src/game/Training.js`, their words under `training` in `src/text/en.js`.

## Story

A short prologue, your mother on the meadow, your grandfather by the fire, Gebre in the training yard, the messenger's news, the trial, the gifts of the sword and the horse Koster, then the gallop to the northern ridge. Level Two starts on the march north: ride with Gebre and drive off a colonial patrol together. For testing, `?chapter=1` starts at the training yard, `2` at the trial, `3` before the ridge, `4` at Level Two, `5` at Level Three (`?chapter=5&part=guns` skips to its second half, `part=captain` to the duel) and `6` at Level Five.

Level Three is the battle of Amba Alagi, December 1895. Level Four is Adwa, 1 March 1896: one night and one day, from Belay's news in the dark to the last field (`?chapter=7`; for tests, `&part=dawn`, `noon`, `field` or `evening` starts in the middle). Level Five jumps to 1936, when Italian aircraft bombed Ethiopia, and is played as Belay's grandson. [docs/STORY-BOOK.md](docs/STORY-BOOK.md) records what is history and what is invented.

Graphics quality is in Settings, or `?q=low|medium|high|ultra`. Resolution drops automatically when frames are slow.

## Code

- `src/core`: assets, input, renderer and post-processing, synthesised sound effects
- `src/text`: the words. Every conversation shows Amharic above English; `amharic.js` holds the Amharic. After changing a line, run `node tools/check-amharic.mjs` to see what is missing
- `src/voices`: recordings of the Amharic, played with their lines. See the README there; `node tools/voice-sheet.mjs` lists what to record
- `src/world`: terrain, sky, plants, village, collision, the marching army. `layout.js` holds the map
- `src/characters`: loading, materials, hair, faces, weapons and clothing
- `src/game`: camera, `Fighter.js` (moves and opponent AI), `Techniques.js` (kick, whirl, counter, spears), `Riflemen.js`, `CapturedRifle.js`, `Enemies.js`, `Player.js`, `UI.js`, `LevelPicker.js`, and the story: `Mission.js` (Level One), `LevelTwo.js`, `Battle.js` (shared battle tools), `LevelThree.js`, `LevelSky.js`
- `src/text`: words on screen, one file per language. Level Three and the menus are here; the other levels still hold their own text
- `src/data/levels.js`: the list of levels
- `src/world/Alagi.js`, `War.js` and `Planes.js`: the mountain, shells and fire, the bombers
- `tools`: rebuild `public/assets` from raw downloads, which are not in this folder
- `dev/share-image.html`: the picture shown when a link to the game is shared (`public/share.jpg`), made from the game's own characters. After changing it, run `node tools/render-share-image.mjs` with the dev server running. On a host other than Vercel, build with `SITE_URL=https://...` so link previews find the picture
- `dev/characters.html`: character viewer, for example `/dev/characters.html?k=boy&a=talk`

## Visitor numbers

Vercel Web Analytics counts visits, without cookies. Turn it on once in the Vercel project, under Analytics. Only builds made on Vercel include it (`src/core/analytics.js`).

## Historical notes

- Belay is a fictional boy, named in honour of Belay Zeleke, who led resistance to the Italian occupation of 1936 to 1941. The game is set a generation before him.
- The people and the village are fictional. Gebre having fought at Dogali is invented backstory.
- The opening quotes passages of Menelik II's call to arms of September 1895, in Amharic, from Gebre Selassie's chronicle as printed by Dechasa Abebe (2022). The English is our own translation. The messenger in Level One repeats it in short.
- The flag with the crowned Lion of Judah, over the village and carried by the army, follows a picture of the imperial flag dated 1935. In 1895 the colours usually flew as three separate pennants, so this is a symbolic choice. `tools/build-flag.py` makes its texture.
- Belay's horse is named after Abba Koster, the horse-name of Belay Zeleke. The horse, its coat and saddlery are original work, sculpted by `tools/build-horse.mjs`; the saddlery is inspired by Ethiopian tack and has not been checked by a historian.
- `tools/build-skins.mjs` prepares the skins and `tools/build-characters.mjs` the people, including the soldiers. `tools/build-faces.mjs` reshapes a head into Menelik, Taytu and Tewodros, and `tools/build-lion.mjs` makes the lion.
- Level One opens on Enkutatash, the Ethiopian New Year, a few days before the Emperor's call. Christians and Muslims sharing a feast follows accounts of Wollo; the village, the mare Dalcha and the dance steps are invented. `docs/STORY-BOOK.md` has the sources.
- The grandfather's story joins history (Aksum, Lalibela, the Ethiopic letters, Gundet, Gura and Dogali) with tradition (the angels of Lalibela, the king who sheltered the first Muslims). `docs/STORY-BOOK.md` says which is which. The children play ganna, a traditional stick-and-ball game linked with Ethiopian Christmas.
- Landscape, plants and the boy's clothes and hair rest on general knowledge and the images in `adwaImages/`, not on a specific source. Have someone who knows the region and period review them.
