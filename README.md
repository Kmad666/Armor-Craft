# Armor Craft

A dressing-up game built around armor, in the spirit of Dressmaker. The player picks pieces of armor and accessories, puts them on the figure, and tweaks each one until it looks right.

What every step builds towards:

1. A selection of armor pieces and accessories to put on the figure, over his clothes.
2. Every piece has its own Adjust menu: what it is made of, its shape and where it sits.
3. Pieces fit the body and layer over what is already worn.

Live: https://kmad666.github.io/armor-craft/ (every push to `main` deploys)

- `model/hero.glb`: game model, about 200k triangles, with the depth of each muscle line stored as a color. `model/hero.blend`: full-detail sculpt. `model/hero.json`: measurements and joint positions.
- `index.html`, `room.js`: the viewing room. No build step: `python3 -m http.server` and open it. three.js 0.170 is in `vendor/`. The wardrobe has a tab and icon per part of the body (`SECTIONS` in `room.js`), each showing its pieces as large thumbnails, four across; a piece's `section` says where it goes.
- `armor/tunic.js`: the wool tunic, worked out live from its settings (skirt and sleeve length, puff, cuff, looseness, and a color and pattern for the torso, sleeves and skirt). `garments/tunic.py` measures the figure and writes the fitted base it starts from, `garments/tunic.json`. `armor/wool.js` makes the weave, dyes and patterns.
- `armor/layers.js`: the order things are worn in, from the skin out, with the room each layer may take up. The torso's list (shirt, padding, mail, plate, over) is also what the Chest menu shows. Build inner layers first and keep every new piece inside its limits.
- The arming doublet is in `armor/tunic.js` too: the same cut as the tunic, with a collar, lacing, ties for the armor and quilting worked out per pixel (`quilted()` in `armor/wool.js`). `COATS` lists everything worn as padding.
- The mail shirt (`mail` in `armor/tunic.js`) uses the same cut again, standing clear of the coat beneath, which `press()` holds flat. `armor/rings.js` models one patch of linked rings and repeats it.
- `armor/cuirass.js`: the breastplate and backplate, with their straps. `measure()` pulls a taut outline round whatever is worn beneath, and both plates are cut from it. Plates press the clothes and mail under them flat (`NIP`, `mail.held()`).
- `armor/head.js`: the helmet bowl and the four face covers. `bowl()` describes the bowl as numbers, so anything else on the head can fit it; the helmet's node carries empty mounts named `crest`, `nape`, `left` and `right` for the parts still to come. Covers hinge at the temples, and `plate()` cuts real holes in curved metal. A piece's `group` puts it in a subsection of the menu, and `needs` names the piece it hangs from.
- `armor/belts.js`: a buckled leather belt and a knotted rope, one worn at a time. They go round whatever is worn (`armor/waist.js`), draw the tunic in, and carry up to three bags and a ring (`armor/bags.js`). The ring is an object named `anchor` in the belt's node: its position and rotation are where a scabbard or arrow bundle hangs. `armor/leather.js` paints leather and rope, `armor/shapes.js` is the modelling kit.
- `armor/build.js`: his body menu: height, muscle, weight, definition and parts, with ready-made builds. `model/bodies.bin` holds one smooth grid of offsets per build, made by `figure/bodies.py`. They are added up and the figure, clothes and belts are all bent through the result on the graphics card, so clothing cut for the standard figure fits every body. Rigid pieces are placed on the bent body instead (`bend()`); the head only ever shifts, so helmets always fit.
- `packed/`: what the page actually downloads. `./pack.sh` makes it from `model/` and `garments/`; run it after rebuilding either.
- How it stays quick: `refit()` in `room.js` remakes only the pieces whose `shape()` has changed (a color never re-cuts anything), and nothing is drawn while nothing moves (`stir()` asks for a new frame).
- `looks.js`: save and load. Looks are named and kept in the player's browser.
- `figure/recipe.py`: proportions, every one a number (`DRAWN` is the figure the muscle strokes were drawn on). `figure/sculpt.py`: muscle definition, drawn as brush strokes. `figure/build.py`: pose.
- `garments/`: clothing. Each piece is its own `.glb`, modelled in the figure's space so it snaps on at his origin, and listed in `garments.json` with its slot, colour and thumbnail (one piece per slot). `trousers.py`, `socks.py` and `shirt.py` cut them from his measurements, check that no skin pokes through and render the thumbnail; shared steps are in `pattern.py`.
- `armor/`: armor, made in the browser from numbers so it can be adjusted live. `disk.js` is one piece: its controls, starting values, shape and how it rests on the body. `metals.js` paints iron and bronze, `body.js` maps the dressed chest so plates never cut into it, and `editor.js` builds the Adjust menu from a piece's list of controls.

## Rebuild

    pip install bpy numpy scipy pillow
    git clone --depth 1 https://github.com/makehumancommunity/makehuman
    python3 figure/bodies.py model          # the other builds
    python3 figure/export.py model          # or: python3 figure/preview.py test full upper face

## Credit

The base anatomy, shape targets and skeleton are from the [MakeHuman](https://github.com/makehumancommunity/makehuman) assets, released as CC0 (public domain).
