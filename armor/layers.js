// What goes under and over a full plate armor, from the skin outwards. Every piece belongs to one layer and fits between its
// limits, in millimetres from the skin, so whatever is built later goes over what is there without touching it.
// Loose clothes may stand out further while nothing is worn over them; the next layer presses them flat.
export const TORSO = [
  ['shirt', 'Shirt', 0, 4],      // linen shirt
  ['padding', 'Padding', 6, 24], // arming doublet: takes the blow, and carries the ties the armor hangs from. A tunic can take its place.
  ['mail', 'Mail', 26, 32],      // covers what plates leave open: armpits, elbows, below the waist
  ['plate', 'Plate', 34, 60],    // breastplate, backplate and the skirt of hoops below them
  ['over', 'Over', 62, 90],      // surcoat or tabard. Belts go round everything.
];
export const groups = (layers) => layers.map(([id, name]) => [id, name]);
