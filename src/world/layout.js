// The maps in one place: metres, +x east, -z north. 'home' is the village and its valley; 'alagi' is the mountain of Level Three.
export const WORLD = +new URLSearchParams(location.search).get('chapter') === 5 ? 'alagi' : 'home';
const HOME = {
  meadow: { x: 58, z: 66 },
  plaza: { x: 0, z: 0 },
  elder: { x: 3.4, z: 5.2 },
  home: { x: 22.5, z: 12.5 },
  training: { x: -38, z: 20 },
  church: { x: -78, z: -52 },
  ridge: { x: 26, z: -112 },
  northGate: { x: 14, z: -46 },
  flag: { x: -1.2, z: 8.4 },
  fire: { x: 2.2, z: 2.4 },
  court: { x: 96, z: 40 }, // the Emperor's tent stands here only during the opening
};
/** Footpaths as polylines [x, z] with half-width. */
const H_PATHS = [
  {
    w: 2.0,
    p: [
      [74, 82],
      [60, 66],
      [44, 48],
      [34, 30],
      [20, 20],
      [8, 8],
      [0, 0],
    ],
  },
  {
    w: 2.3,
    p: [
      [0, 0],
      [6, -18],
      [13, -34],
      [16, -54],
      [12, -78],
      [22, -98],
      [27, -112],
    ],
  },
  {
    w: 1.5,
    p: [
      [0, 0],
      [-14, 6],
      [-26, 14],
      [-38, 20],
    ],
  },
  {
    w: 1.5,
    p: [
      [0, 0],
      [-16, -10],
      [-38, -22],
      [-58, -38],
      [-72, -47],
    ],
  },
  {
    w: 1.1,
    p: [
      [8, 8],
      [14, 0],
      [30, -6],
      [46, -14],
    ],
  },
];
const H_TUKULS = [
  { x: 22.5, z: 12.5, r: 3.3, h: 2.1, a: -2.5 },
  { x: -13, z: 17, r: 3.0, h: 2.0, a: 2.3 },
  { x: -17, z: -3.5, r: 3.6, h: 2.2, a: 1.5 },
  { x: 23, z: -13, r: 3.1, h: 2.0, a: -1.2 },
  { x: -6, z: -21, r: 3.3, h: 2.1, a: 0.25 },
  { x: 33, z: 3, r: 2.7, h: 1.9, a: -1.6 },
  { x: 2, z: 27, r: 2.9, h: 2.0, a: 3.1 },
  { x: -29, z: -15, r: 2.8, h: 2.0, a: 1.1 },
  { x: 27, z: -31, r: 2.9, h: 2.0, a: -1.4 },
];
const H_HIDMOS = [
  { x: -21, z: 32, w: 9, d: 5.6, h: 2.8, a: 2.5 },
  { x: 12, z: -9.5, w: 8, d: 5, h: 2.7, a: -0.5 },
  { x: 38, z: 19, w: 8.5, d: 5.2, h: 2.7, a: -2.1 },
];
const H_WALLS = [
  [
    [10, 19],
    [15, 24],
    [21, 28],
    [27, 31],
  ],
  [
    [-9, 24],
    [-16, 24.5],
    [-20, 20],
  ],
  [
    [-22, -10],
    [-15, -11.5],
    [-10, -8],
  ],
  [
    [28, -9],
    [30, -15],
    [27, -20],
    [20, -20.5],
  ],
  [
    [43, 35],
    [48, 34],
    [56, 38],
    [66, 50],
  ],
  [
    [-46, 8],
    [-52, 16],
    [-51, 27],
    [-44, 33],
  ],
  [
    [4, -40],
    [2, -50],
    [5, -62],
  ],
  [
    [25, -44],
    [25, -56],
    [20, -68],
  ],
  [
    [-60, -28],
    [-72, -34],
    [-86, -36],
    [-96, -46],
    [-94, -62],
    [-82, -69],
    [-66, -66],
  ],
];

/* Amba Alagi: a camp in the south, a track climbing north past three stone lines to the guns and the summit. */
const ALAGI = {
  meadow: { x: 8, z: 150 },
  plaza: { x: 0, z: 150 },
  elder: { x: 60, z: 176 },
  home: { x: 40, z: 172 },
  training: { x: -16, z: 134 },
  church: { x: 66, z: 150 },
  ridge: { x: 0, z: 40 },
  northGate: { x: 0, z: 90 },
  flag: { x: 18, z: 140 },
  fire: { x: 4, z: 142 },
};
const A_PATHS = [
  {
    w: 2.6,
    p: [
      [4, 200],
      [6, 150],
      [2, 112],
      [-6, 84],
      [8, 56],
      [0, 24],
      [-12, 4],
      [4, -24],
      [0, -48],
      [10, -74],
      [0, -106],
    ],
  },
  {
    w: 1.4,
    p: [
      [6, 150],
      [30, 150],
      [56, 150],
    ],
  },
  {
    w: 1.4,
    p: [
      [6, 146],
      [-16, 134],
    ],
  },
];
const A_WALLS = [
  [
    [-46, 24],
    [-28, 20],
    [-7, 21],
  ],
  [
    [7, 21],
    [24, 19],
    [46, 25],
  ],
  [
    [-38, -46],
    [-18, -50],
    [-6, -49],
  ],
  [
    [7, -49],
    [24, -50],
    [40, -45],
  ],
  [
    [-13, 52],
    [-8, 50.5],
  ],
  [
    [12, 42],
    [17, 43],
  ],
  [
    [-9, 35],
    [-4, 34],
  ],
  [
    [4, -8],
    [9, -9],
  ],
  [
    [-15, -17],
    [-10, -18],
  ],
  [
    [8, -29],
    [13, -30],
  ],
  [
    [-8, -84],
    [-3, -85],
  ],
];
const at = (home, alagi) => (WORLD === 'alagi' ? alagi : home);
export const PLACES = at(HOME, ALAGI),
  PATHS = at(H_PATHS, A_PATHS),
  TUKULS = at(H_TUKULS, [
    { x: 44, z: 170, r: 3.0, h: 2.0, a: -2.6 },
    { x: 36, z: 180, r: 2.7, h: 1.9, a: -2.9 },
  ]),
  HIDMOS = at(H_HIDMOS, []),
  WALLS = at(H_WALLS, A_WALLS);
