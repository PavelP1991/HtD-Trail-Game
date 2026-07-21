export type CropTheme = {
  name: string;
  field: string;
  rows: string;
  owned: string;
  ownedRows: string;
  trail: string;
};

export type LevelConfig = {
  id: number;
  title: string;
  crop: CropTheme;
  seed: number;
  rockCount: number;
  moveMs: number;
};

const crops: CropTheme[] = [
  {
    name: "Sweet corn",
    field: "oklch(0.70 0.15 123)",
    rows: "oklch(0.58 0.13 128)",
    owned: "oklch(0.83 0.14 88)",
    ownedRows: "oklch(0.70 0.13 75)",
    trail: "oklch(0.57 0.18 29)",
  },
  {
    name: "Golden wheat",
    field: "oklch(0.78 0.13 91)",
    rows: "oklch(0.66 0.12 78)",
    owned: "oklch(0.66 0.17 45)",
    ownedRows: "oklch(0.54 0.15 39)",
    trail: "oklch(0.49 0.19 354)",
  },
  {
    name: "Blue flax",
    field: "oklch(0.72 0.10 235)",
    rows: "oklch(0.60 0.10 238)",
    owned: "oklch(0.77 0.15 82)",
    ownedRows: "oklch(0.64 0.13 69)",
    trail: "oklch(0.50 0.19 353)",
  },
  {
    name: "Lavender",
    field: "oklch(0.67 0.13 304)",
    rows: "oklch(0.55 0.13 306)",
    owned: "oklch(0.79 0.16 87)",
    ownedRows: "oklch(0.65 0.14 70)",
    trail: "oklch(0.51 0.18 354)",
  },
  {
    name: "Soybean",
    field: "oklch(0.66 0.13 146)",
    rows: "oklch(0.52 0.12 147)",
    owned: "oklch(0.80 0.14 90)",
    ownedRows: "oklch(0.67 0.12 76)",
    trail: "oklch(0.53 0.19 27)",
  },
];

const names = [
  "First Furrow",
  "Rocky Acre",
  "Long Meadow",
  "Old Windbreak",
  "Creek Bend",
  "North Forty",
  "Stone Fence",
  "Rolling Rows",
  "Harvest Run",
  "Twilight Field",
  "Orchard Edge",
  "Granary Road",
  "Red Barn Rise",
  "Prairie Turn",
  "Sunset Slope",
  "County Line",
  "Weathered Gate",
  "High Plains",
  "Last Light",
  "Grand Harvest",
];

export const LEVELS: LevelConfig[] = names.map((title, index) => ({
  id: index + 1,
  title,
  crop: crops[index % crops.length],
  seed: 141 + index * 97,
  rockCount: (8 + Math.floor(index * 0.9)) * 4,
  moveMs: Math.max(64, 118 - index * 2.5) * 2,
}));

export const tierLimit = {
  anonymous: 3,
  registered: 10,
  subscriber: 20,
} as const;

export type UserTier = keyof typeof tierLimit;
