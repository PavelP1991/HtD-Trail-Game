export type CropTheme = {
  name: string;
  field: string;
  rows: string;
  owned: string;
  ownedRows: string;
  trail: string;
};

export type LakeConfig = {
  x: number;
  y: number;
  radiusX: number;
  radiusY: number;
  rotation?: number;
};

export type FieldShape = "full" | "twin-circles" | "three-meadows";
export type StartClaim = "patch" | "half" | "quarter";

export type LevelConfig = {
  id: number;
  title: string;
  landscape: string;
  crop: CropTheme;
  seed: number;
  rockCount: number;
  moveMs: number;
  lakes: LakeConfig[];
  roseBeds?: LakeConfig[];
  fieldShape?: FieldShape;
  startClaim?: StartClaim;
  slimeCount?: number;
};

const regenerativeCorn: CropTheme = {
  name: "Regenerative corn",
  field: "oklch(0.70 0.15 123)",
  rows: "oklch(0.58 0.13 128)",
  owned: "oklch(0.83 0.14 88)",
  ownedRows: "oklch(0.70 0.13 75)",
  trail: "oklch(0.57 0.18 29)",
};

const cornerLakes: LakeConfig[] = [
  { x: 0, y: 0, radiusX: 24, radiusY: 15 },
  { x: 59, y: 0, radiusX: 24, radiusY: 15 },
  { x: 0, y: 39, radiusX: 24, radiusY: 15 },
  { x: 59, y: 39, radiusX: 24, radiusY: 15 },
];

const finalCornerLakes: LakeConfig[] = [
  { x: 2, y: 2, radiusX: 9, radiusY: 6, rotation: 0.18 },
  { x: 57, y: 2, radiusX: 9, radiusY: 6, rotation: -0.18 },
  { x: 2, y: 37, radiusX: 9, radiusY: 6, rotation: -0.18 },
  { x: 57, y: 37, radiusX: 9, radiusY: 6, rotation: 0.18 },
];

export const LEVELS: LevelConfig[] = [
  {
    id: 1,
    title: "First Furrow",
    landscape: "Half-restored field",
    crop: regenerativeCorn,
    seed: 141,
    rockCount: 2,
    moveMs: 236,
    lakes: [],
    startClaim: "half",
  },
  {
    id: 2,
    title: "Four-Lake Crossing",
    landscape: "Plus-shaped field",
    crop: regenerativeCorn,
    seed: 238,
    rockCount: 3,
    moveMs: 232,
    lakes: cornerLakes,
  },
  {
    id: 3,
    title: "Great Blue Acre",
    landscape: "One great lake",
    crop: regenerativeCorn,
    seed: 335,
    rockCount: 4,
    moveMs: 228,
    lakes: [{ x: 44, y: 19.5, radiusX: 14, radiusY: 19 }],
  },
  {
    id: 4,
    title: "Rose Causeway",
    landscape: "Twin circular meadows",
    crop: regenerativeCorn,
    seed: 432,
    rockCount: 4,
    moveMs: 224,
    lakes: [],
    fieldShape: "twin-circles",
  },
  {
    id: 5,
    title: "Chemical Drift",
    landscape: "Living slime field",
    crop: regenerativeCorn,
    seed: 529,
    rockCount: 5,
    moveMs: 220,
    lakes: [],
    slimeCount: 3,
  },
  {
    id: 6,
    title: "Winding Waters",
    landscape: "Three-lake channel",
    crop: regenerativeCorn,
    seed: 626,
    rockCount: 5,
    moveMs: 216,
    lakes: [
      { x: 18, y: 7, radiusX: 13, radiusY: 5, rotation: 0.2 },
      { x: 42, y: 32, radiusX: 13, radiusY: 5, rotation: 0.2 },
      { x: 38, y: 17, radiusX: 5, radiusY: 3, rotation: -0.25 },
    ],
  },
  {
    id: 7,
    title: "Rose Garden Run",
    landscape: "Rose-bed slalom",
    crop: regenerativeCorn,
    seed: 723,
    rockCount: 4,
    moveMs: 212,
    lakes: [],
    roseBeds: [
      { x: 12, y: 10, radiusX: 8, radiusY: 5, rotation: 0.35 },
      { x: 46, y: 29, radiusX: 9, radiusY: 5, rotation: -0.25 },
      { x: 47, y: 8, radiusX: 5, radiusY: 4 },
    ],
  },
  {
    id: 8,
    title: "Toxic Tributary",
    landscape: "Water and chemical drift",
    crop: regenerativeCorn,
    seed: 820,
    rockCount: 4,
    moveMs: 208,
    lakes: [
      { x: 12, y: 30, radiusX: 10, radiusY: 6, rotation: -0.18 },
      { x: 47, y: 9, radiusX: 11, radiusY: 7, rotation: 0.22 },
    ],
    slimeCount: 4,
  },
  {
    id: 9,
    title: "Three Meadow Link",
    landscape: "Three rose-bound meadows",
    crop: regenerativeCorn,
    seed: 917,
    rockCount: 5,
    moveMs: 204,
    lakes: [],
    fieldShape: "three-meadows",
    slimeCount: 2,
  },
  {
    id: 10,
    title: "Final Regeneration",
    landscape: "Four coves and chemical drift",
    crop: regenerativeCorn,
    seed: 1014,
    rockCount: 7,
    moveMs: 200,
    lakes: finalCornerLakes,
    roseBeds: [{ x: 13, y: 20, radiusX: 5, radiusY: 3, rotation: 0.25 }],
    slimeCount: 5,
    startClaim: "quarter",
  },
];

export const tierLimit = {
  anonymous: 3,
  registered: 10,
  subscriber: 10,
} as const;

export type UserTier = keyof typeof tierLimit;
