// Level definitions: each maze is bigger, hungrier for oil, and adds a tool
// that changes the route — first shards alone, then a key and locked door,
// then a second key, more shards and campfires you must plan around.

export const LEVELS = [
  {
    name: "The Sunken Library",
    cols: 15,
    rows: 11,
    shards: 3,
    keys: 0,
    doors: 0,
    campfires: 1,
    oil: 320,
    braid: 0.10,
    blurb: "Three sun shards wake the exit gate. Learn the lantern's appetite.",
  },
  {
    name: "The Flooded Vault",
    cols: 19,
    rows: 13,
    shards: 3,
    keys: 1,
    doors: 1,
    campfires: 2,
    oil: 430,
    braid: 0.14,
    blurb: "A brass key, a violet door. The shortcut is real — if you find the key first.",
  },
  {
    name: "The Cartographer's Tomb",
    cols: 23,
    rows: 15,
    shards: 4,
    keys: 2,
    doors: 2,
    campfires: 3,
    oil: 560,
    braid: 0.18,
    blurb: "Four shards, two locked doors, and oil that will not forgive wandering.",
  },
];

export const OIL_PER_STEP = 1;
export const CAMPFIRE_REFILL = 90;
export const LANTERN_OUT_TIME_PENALTY = 15;
export const SCORE_PER_SHARD = 250;
export const SCORE_PER_LEVEL = 1000;
