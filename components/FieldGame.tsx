"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LEVELS, tierLimit, type LevelConfig, type UserTier } from "@/lib/levels";

const COLS = 60;
const ROWS = 40;
const VIEW_COLS = 30;
const VIEW_ROWS = 20;
const CELL = 32;
const WIDTH = VIEW_COLS * CELL;
const HEIGHT = VIEW_ROWS * CELL;
const GOAL = 70;
const SPEED_MULTIPLIER = 1.35;
const ROCK_RENDER_SIZE = 104;
const ROCK_COLLISION_RADIUS = 0.78;
const TRAIL_COLLISION_RADIUS = 0.22;
const TRAIL_TIP_CLEARANCE = 0.9;
const TRAIL_POINTER_RADIUS = 0.34;
const ROCK_VARIANT_COUNT = 3;
const CAPTURE_SCALE = 4;
const CAPTURE_COLS = COLS * CAPTURE_SCALE;
const CAPTURE_ROWS = ROWS * CAPTURE_SCALE;
const START_MIN_X = Math.floor(COLS / 2) - 2;
const START_MIN_Y = Math.floor(ROWS / 2) - 2;
const START_MAX_X = START_MIN_X + 3;
const START_MAX_Y = START_MIN_Y + 3;
const START_X = START_MIN_X + 1;
const START_Y = START_MIN_Y + 1;

type Direction = "up" | "down" | "left" | "right";
type GameStatus = "ready" | "playing" | "paused" | "crashed" | "won";
type Point = { x: number; y: number };
type Slime = Point & { vx: number; vy: number; radius: number; phase: number };

const directionVector: Record<Direction, Point> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

function distanceToSegment(point: Point, start: Point, end: Point) {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const lengthSquared = dx * dx + dy * dy;
  if (lengthSquared < 0.000001) return Math.hypot(point.x - start.x, point.y - start.y);
  const projection = Math.max(0, Math.min(1, ((point.x - start.x) * dx + (point.y - start.y) * dy) / lengthSquared));
  return Math.hypot(point.x - (start.x + dx * projection), point.y - (start.y + dy * projection));
}

function touchesOwnTrail(point: Point, path: Point[], tip: Point) {
  let distanceFromTip = 0;
  let segmentEnd = tip;

  for (let index = path.length - 1; index >= 0; index -= 1) {
    const segmentStart = path[index];
    const segmentLength = Math.hypot(segmentEnd.x - segmentStart.x, segmentEnd.y - segmentStart.y);
    if (segmentLength < 0.000001) {
      segmentEnd = segmentStart;
      continue;
    }

    if (distanceFromTip + segmentLength <= TRAIL_TIP_CLEARANCE) {
      distanceFromTip += segmentLength;
      segmentEnd = segmentStart;
      continue;
    }

    let collisionEnd = segmentEnd;
    if (distanceFromTip < TRAIL_TIP_CLEARANCE) {
      const skippedFraction = (TRAIL_TIP_CLEARANCE - distanceFromTip) / segmentLength;
      collisionEnd = {
        x: segmentEnd.x + (segmentStart.x - segmentEnd.x) * skippedFraction,
        y: segmentEnd.y + (segmentStart.y - segmentEnd.y) * skippedFraction,
      };
    }

    if (distanceToSegment(point, segmentStart, collisionEnd) < TRAIL_COLLISION_RADIUS) return true;
    distanceFromTip += segmentLength;
    segmentEnd = segmentStart;
  }

  return false;
}

function distanceToTrail(point: Point, path: Point[], tip: Point) {
  if (path.length === 0) return Number.POSITIVE_INFINITY;
  let nearestDistance = Number.POSITIVE_INFINITY;
  let segmentEnd = tip;
  for (let index = path.length - 1; index >= 0; index -= 1) {
    const segmentStart = path[index];
    nearestDistance = Math.min(nearestDistance, distanceToSegment(point, segmentStart, segmentEnd));
    segmentEnd = segmentStart;
  }
  return nearestDistance;
}

function normalizeClaimedPath(path: Point[]) {
  let twiceArea = 0;
  path.forEach((point, index) => {
    const next = path[(index + 1) % path.length];
    twiceArea += point.x * next.y - next.x * point.y;
  });
  return twiceArea < 0 ? [...path].reverse() : path;
}

function buildTerritoryVisualPath(territory: Uint8Array, claimedRegions: Point[][]) {
  const path = new Path2D();
  let ownedCells = 0;
  for (let y = 0; y < CAPTURE_ROWS; y += 1) {
    let x = 0;
    while (x < CAPTURE_COLS) {
      while (x < CAPTURE_COLS && territory[y * CAPTURE_COLS + x] !== 1) x += 1;
      const runStart = x;
      while (x < CAPTURE_COLS && territory[y * CAPTURE_COLS + x] === 1) x += 1;
      if (x === runStart) continue;
      ownedCells += x - runStart;
      path.rect(
        (runStart / CAPTURE_SCALE - 0.5) * CELL,
        (y / CAPTURE_SCALE - 0.5) * CELL,
        ((x - runStart) / CAPTURE_SCALE) * CELL,
        CELL / CAPTURE_SCALE + 0.35,
      );
    }
  }
  claimedRegions.forEach((region) => {
    region.forEach((point, index) => {
      const x = (point.x + 0.5) * CELL;
      const y = (point.y + 0.5) * CELL;
      if (index === 0) path.moveTo(x, y);
      else path.lineTo(x, y);
    });
    path.closePath();
  });
  return { path, ownedCells };
}

function buildBlockedVisualPath(blocked: Uint8Array, value: number) {
  const path = new Path2D();
  let cells = 0;
  for (let y = 0; y < CAPTURE_ROWS; y += 1) {
    let x = 0;
    while (x < CAPTURE_COLS) {
      while (x < CAPTURE_COLS && blocked[y * CAPTURE_COLS + x] !== value) x += 1;
      const runStart = x;
      while (x < CAPTURE_COLS && blocked[y * CAPTURE_COLS + x] === value) x += 1;
      if (x === runStart) continue;
      cells += x - runStart;
      path.rect(
        (runStart / CAPTURE_SCALE - 0.5) * CELL,
        (y / CAPTURE_SCALE - 0.5) * CELL,
        ((x - runStart) / CAPTURE_SCALE) * CELL,
        CELL / CAPTURE_SCALE + 0.35,
      );
    }
  }
  return { path, cells };
}

function seededRandom(seed: number) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

function makeGrid(level: LevelConfig) {
  const grid = new Uint8Array(COLS * ROWS);
  for (let y = START_MIN_Y; y <= START_MAX_Y; y += 1) {
    for (let x = START_MIN_X; x <= START_MAX_X; x += 1) grid[y * COLS + x] = 1;
  }

  const random = seededRandom(level.seed);
  let placed = 0;
  let attempts = 0;
  while (placed < level.rockCount && attempts < 4000) {
    attempts += 1;
    const x = level.id === 1 ? 34 + Math.floor(random() * (COLS - 36)) : 2 + Math.floor(random() * (COLS - 4));
    const y = 2 + Math.floor(random() * (ROWS - 4));
    const isStartBuffer = x >= START_MIN_X - 3 && x <= START_MAX_X + 3 && y >= START_MIN_Y - 3 && y <= START_MAX_Y + 3;
    const index = y * COLS + x;
    if (!isStartBuffer && grid[index] === 0 && terrainTypeAt({ x, y }, level) === "field") {
      grid[index] = 2 + (placed % ROCK_VARIANT_COUNT);
      placed += 1;
    }
  }
  return grid;
}

function isRockCell(value: number) {
  return value >= 2 && value < 2 + ROCK_VARIANT_COUNT;
}

function worldToCapture(point: Point) {
  return {
    x: Math.max(0, Math.min(CAPTURE_COLS - 1, Math.floor((point.x + 0.5) * CAPTURE_SCALE))),
    y: Math.max(0, Math.min(CAPTURE_ROWS - 1, Math.floor((point.y + 0.5) * CAPTURE_SCALE))),
  };
}

function captureCellCenter(x: number, y: number) {
  return {
    x: (x + 0.5) / CAPTURE_SCALE - 0.5,
    y: (y + 0.5) / CAPTURE_SCALE - 0.5,
  };
}

function isInsideEllipse(point: Point, ellipse: { x: number; y: number; radiusX: number; radiusY: number; rotation?: number }) {
  const dx = point.x - ellipse.x;
  const dy = point.y - ellipse.y;
  const cosine = Math.cos(-(ellipse.rotation ?? 0));
  const sine = Math.sin(-(ellipse.rotation ?? 0));
  const localX = dx * cosine - dy * sine;
  const localY = dx * sine + dy * cosine;
  return (localX * localX) / (ellipse.radiusX * ellipse.radiusX)
    + (localY * localY) / (ellipse.radiusY * ellipse.radiusY) <= 1;
}

function isPlayableShape(point: Point, level: LevelConfig) {
  if (level.fieldShape === "twin-circles") {
    const left = Math.hypot(point.x - 16, point.y - 20) <= 10.5;
    const right = Math.hypot(point.x - 44, point.y - 20) <= 10.5;
    const corridor = point.x >= 16 && point.x <= 44 && Math.abs(point.y - 20) <= 2.25;
    return left || right || corridor;
  }
  if (level.fieldShape === "three-meadows") {
    const first = Math.hypot(point.x - 15, point.y - 12) <= 9.5;
    const second = Math.hypot(point.x - 30, point.y - 27) <= 9.5;
    const third = Math.hypot(point.x - 46, point.y - 12) <= 9.5;
    const corridorOne = distanceToSegment(point, { x: 15, y: 12 }, { x: 30, y: 27 }) <= 2.3;
    const corridorTwo = distanceToSegment(point, { x: 30, y: 27 }, { x: 46, y: 12 }) <= 2.3;
    return first || second || third || corridorOne || corridorTwo;
  }
  return true;
}

function terrainTypeAt(point: Point, level: LevelConfig): "field" | "water" | "rose" {
  if (level.lakes.some((lake) => isInsideEllipse(point, lake))) return "water";
  if (!isPlayableShape(point, level) || level.roseBeds?.some((bed) => isInsideEllipse(point, bed))) return "rose";
  return "field";
}

function isInsideLake(point: Point, level: LevelConfig) {
  return level.lakes.some((lake) => isInsideEllipse(point, lake));
}

function makeCaptureState(grid: Uint8Array, level: LevelConfig) {
  const territory = new Uint8Array(CAPTURE_COLS * CAPTURE_ROWS);
  const blocked = new Uint8Array(CAPTURE_COLS * CAPTURE_ROWS);
  let lakeExcluded = 0;
  let roseExcluded = 0;

  for (let y = 0; y < CAPTURE_ROWS; y += 1) {
    for (let x = 0; x < CAPTURE_COLS; x += 1) {
      const point = captureCellCenter(x, y);
      const index = y * CAPTURE_COLS + x;
      const inPatch = point.x >= START_MIN_X - 0.5 && point.x < START_MAX_X + 0.5
        && point.y >= START_MIN_Y - 0.5 && point.y < START_MAX_Y + 0.5;
      const inHalf = level.startClaim === "half" && point.x < COLS / 2;
      const inQuarter = level.startClaim === "quarter" && point.x < COLS / 2 && point.y >= ROWS / 2;
      if (inPatch || inHalf || inQuarter) {
        territory[index] = 1;
      }
      const terrain = terrainTypeAt(point, level);
      if (terrain === "water") {
        blocked[index] = 2;
        territory[index] = 0;
        lakeExcluded += 1;
      } else if (terrain === "rose") {
        blocked[index] = 3;
        territory[index] = 0;
        roseExcluded += 1;
      }
    }
  }

  for (let rockY = 0; rockY < ROWS; rockY += 1) {
    for (let rockX = 0; rockX < COLS; rockX += 1) {
      if (!isRockCell(grid[rockY * COLS + rockX])) continue;
      const min = worldToCapture({ x: rockX - ROCK_COLLISION_RADIUS, y: rockY - ROCK_COLLISION_RADIUS });
      const max = worldToCapture({ x: rockX + ROCK_COLLISION_RADIUS, y: rockY + ROCK_COLLISION_RADIUS });
      for (let y = min.y; y <= max.y; y += 1) {
        for (let x = min.x; x <= max.x; x += 1) {
          const point = captureCellCenter(x, y);
          if (Math.hypot(point.x - rockX, point.y - rockY) <= ROCK_COLLISION_RADIUS) {
            const index = y * CAPTURE_COLS + x;
            blocked[index] = 1;
            territory[index] = 0;
          }
        }
      }
    }
  }
  return { territory, blocked, lakeExcluded, roseExcluded };
}

function pointIsBlocked(point: Point, blocked: Uint8Array) {
  if (point.x < 0.75 || point.x > COLS - 1.75 || point.y < 0.75 || point.y > ROWS - 1.75) return true;
  const cell = worldToCapture(point);
  return blocked[cell.y * CAPTURE_COLS + cell.x] !== 0;
}

function makeSlimes(level: LevelConfig, blocked: Uint8Array): Slime[] {
  const random = seededRandom(level.seed + 1777);
  const preferred = [
    { x: 37, y: 20, vx: -0.72, vy: 0.24 }, { x: 21, y: 9, vx: 0.54, vy: 0.68 },
    { x: 45, y: 31, vx: -0.62, vy: -0.5 }, { x: 12, y: 29, vx: 0.72, vy: -0.36 },
    { x: 50, y: 17, vx: -0.74, vy: 0.3 },
  ];
  const slimes: Slime[] = [];
  for (let index = 0; index < (level.slimeCount ?? 0); index += 1) {
    let candidate = preferred[index % preferred.length];
    let attempts = 0;
    while ((pointIsBlocked(candidate, blocked) || Math.hypot(candidate.x - START_X, candidate.y - START_Y) < 6) && attempts < 300) {
      candidate = {
        x: 3 + random() * (COLS - 6), y: 3 + random() * (ROWS - 6),
        vx: (random() - 0.5) * 1.7, vy: (random() - 0.5) * 1.7,
      };
      attempts += 1;
    }
    const velocityLength = Math.max(0.2, Math.hypot(candidate.vx, candidate.vy));
    slimes.push({
      x: candidate.x,
      y: candidate.y,
      vx: candidate.vx / velocityLength * (0.72 + index * 0.07),
      vy: candidate.vy / velocityLength * (0.72 + index * 0.07),
      radius: 0.72 + (index % 2) * 0.08,
      phase: random() * Math.PI * 2,
    });
  }
  return slimes;
}

function ownedPercent(territory: Uint8Array, blocked: Uint8Array) {
  let owned = 0;
  let capturable = 0;
  territory.forEach((cell, index) => {
    if (blocked[index] === 0) {
      capturable += 1;
      if (cell === 1) owned += 1;
    } else if (blocked[index] === 2) {
      capturable += 1;
      owned += 1;
    }
  });
  return Math.round((owned / capturable) * 1000) / 10;
}

function rockPath(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  ctx.beginPath();
  ctx.moveTo(x + size * 0.16, y + size * 0.46);
  ctx.lineTo(x + size * 0.28, y + size * 0.19);
  ctx.lineTo(x + size * 0.59, y + size * 0.1);
  ctx.lineTo(x + size * 0.83, y + size * 0.31);
  ctx.lineTo(x + size * 0.89, y + size * 0.64);
  ctx.lineTo(x + size * 0.66, y + size * 0.87);
  ctx.lineTo(x + size * 0.31, y + size * 0.81);
  ctx.closePath();
}

function TractorIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20">
      <path d="M4 14h13l2 2v2H4v-4Zm4-7h6l2 6H7l1-6Zm2 2-.5 4h4.5l-1-4h-3Z" fill="currentColor" />
      <circle cx="7" cy="19" r="2.5" fill="currentColor" />
      <circle cx="17" cy="19" r="3.5" fill="currentColor" />
    </svg>
  );
}

function LockIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" width="13" height="13">
      <path d="M5.5 8V6a4.5 4.5 0 0 1 9 0v2H16a1 1 0 0 1 1 1v8H3V9a1 1 0 0 1 1-1h1.5Zm2 0h5V6a2.5 2.5 0 0 0-5 0v2Z" fill="currentColor" />
    </svg>
  );
}

export function FieldGame() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const gridRef = useRef<Uint8Array>(new Uint8Array(COLS * ROWS));
  const territoryRef = useRef<Uint8Array>(new Uint8Array(CAPTURE_COLS * CAPTURE_ROWS));
  const blockedRef = useRef<Uint8Array>(new Uint8Array(CAPTURE_COLS * CAPTURE_ROWS));
  const trailRef = useRef<Set<number>>(new Set());
  const trailPathRef = useRef<Point[]>([]);
  const claimedRegionsRef = useRef<Point[][]>([]);
  const territoryVisualPathRef = useRef<Path2D | null>(null);
  const roseVisualPathRef = useRef<Path2D | null>(null);
  const slimesRef = useRef<Slime[]>([]);
  const playerRef = useRef<Point>({ x: START_X, y: START_Y });
  const playerCellRef = useRef<Point>(worldToCapture({ x: START_X, y: START_Y }));
  const movingRef = useRef(false);
  const headingRef = useRef<Point>({ x: 0, y: -1 });
  const statusRef = useRef<GameStatus>("ready");
  const pauseStartedAtRef = useRef(0);
  const cameraRef = useRef<Point>({ x: START_X + 0.5 - VIEW_COLS / 2, y: START_Y + 0.5 - VIEW_ROWS / 2 });
  const rotationRef = useRef(0);
  const lastFrameTimeRef = useRef(0);
  const lastMovementTimeRef = useRef(0);
  const lastSlimeTimeRef = useRef(0);
  const reducedMotionRef = useRef(false);
  const tractorImageRef = useRef<HTMLImageElement | null>(null);
  const rockImagesRef = useRef<Array<HTMLImageElement | null>>(Array.from({ length: ROCK_VARIANT_COUNT }, () => null));
  const cornTextureRef = useRef<HTMLImageElement | null>(null);
  const unclaimedTextureRef = useRef<HTMLImageElement | null>(null);
  const roseTextureRef = useRef<HTMLImageElement | null>(null);
  const slimeImageRef = useRef<HTMLImageElement | null>(null);
  const pointerStartRef = useRef<Point | null>(null);

  const [tier, setTier] = useState<UserTier>("anonymous");
  const [levelId, setLevelId] = useState(1);
  const [status, setStatus] = useState<GameStatus>("ready");
  const [percent, setPercent] = useState(0);
  const [completed, setCompleted] = useState<Set<number>>(new Set());
  const [announcement, setAnnouncement] = useState("Choose a direction or point on the field to begin.");

  const level = LEVELS[levelId - 1];
  const maxLevel = tierLimit[tier];

  useEffect(() => {
    const saved = window.localStorage.getItem(`fieldlines-progress-${tier}`);
    setCompleted(new Set(saved ? (JSON.parse(saved) as number[]) : []));
    if (levelId > tierLimit[tier]) setLevelId(1);
  }, [tier, levelId]);

  const persistCompleted = useCallback(
    (id: number) => {
      setCompleted((previous) => {
        const next = new Set(previous);
        next.add(id);
        window.localStorage.setItem(`fieldlines-progress-${tier}`, JSON.stringify([...next]));
        return next;
      });
    },
    [tier],
  );

  const setGameStatus = useCallback((next: GameStatus) => {
    statusRef.current = next;
    setStatus(next);
  }, []);

  const resetLevel = useCallback(() => {
    gridRef.current = makeGrid(level);
    const captureState = makeCaptureState(gridRef.current, level);
    territoryRef.current = captureState.territory;
    blockedRef.current = captureState.blocked;
    trailRef.current = new Set();
    trailPathRef.current = [];
    claimedRegionsRef.current = [];
    const roseVisual = buildBlockedVisualPath(blockedRef.current, 3);
    roseVisualPathRef.current = roseVisual.path;
    slimesRef.current = makeSlimes(level, blockedRef.current);
    playerRef.current = { x: START_X, y: START_Y };
    playerCellRef.current = worldToCapture(playerRef.current);
    movingRef.current = false;
    headingRef.current = { x: 0, y: -1 };
    pauseStartedAtRef.current = 0;
    cameraRef.current = {
      x: Math.max(0, Math.min(COLS - VIEW_COLS, START_X + 0.5 - VIEW_COLS / 2)),
      y: Math.max(0, Math.min(ROWS - VIEW_ROWS, START_Y + 0.5 - VIEW_ROWS / 2)),
    };
    rotationRef.current = 0;
    lastFrameTimeRef.current = performance.now();
    lastMovementTimeRef.current = performance.now();
    lastSlimeTimeRef.current = performance.now();
    const territoryVisual = buildTerritoryVisualPath(territoryRef.current, claimedRegionsRef.current);
    territoryVisualPathRef.current = territoryVisual.path;
    const startingPercent = ownedPercent(territoryRef.current, blockedRef.current);
    if (canvasRef.current) {
      canvasRef.current.dataset.lakeExcludedCells = String(captureState.lakeExcluded);
      canvasRef.current.dataset.lakeClaimedCells = String(captureState.lakeExcluded);
      canvasRef.current.dataset.roseExcludedCells = String(captureState.roseExcluded);
      canvasRef.current.dataset.levelId = String(level.id);
      canvasRef.current.dataset.landscape = level.landscape;
      canvasRef.current.dataset.rockCount = String(level.rockCount);
      canvasRef.current.dataset.lakeCount = String(level.lakes.length);
      canvasRef.current.dataset.slimeCount = String(slimesRef.current.length);
      canvasRef.current.dataset.slimePositions = slimesRef.current.map((slime) => `${slime.x.toFixed(2)},${slime.y.toFixed(2)}`).join(";");
      canvasRef.current.dataset.startingOwnedPercent = String(startingPercent);
      canvasRef.current.dataset.claimedRegions = "0";
      canvasRef.current.dataset.claimWinding = "none";
      canvasRef.current.dataset.visualOwnedCells = String(territoryVisual.ownedCells);
      canvasRef.current.dataset.ownedPercentSnapshot = String(startingPercent);
      canvasRef.current.dataset.ownershipRenderer = "capture-mask";
    }
    setPercent(startingPercent);
    setGameStatus("ready");
    setAnnouncement(`Level ${level.id}. ${level.title}. Choose a direction or point on the field to begin.`);
  }, [level, setGameStatus]);

  useEffect(() => {
    const loadImage = (src: string, onLoad: (image: HTMLImageElement) => void) => {
      const image = new Image();
      image.src = src;
      image.onload = () => onLoad(image);
    };
    loadImage("/assets/tractor.png", (image) => { tractorImageRef.current = image; });
    ["rock-polished.webp", "rock-cluster.webp", "rock-split.webp"].forEach((filename, index) => {
      loadImage(`/assets/${filename}`, (image) => { rockImagesRef.current[index] = image; });
    });
    loadImage("/assets/cultivated-corn.webp", (image) => { cornTextureRef.current = image; });
    loadImage("/assets/unclaimed-field.webp", (image) => { unclaimedTextureRef.current = image; });
    loadImage("/assets/rose-field.webp", (image) => { roseTextureRef.current = image; });
    loadImage("/assets/chemical-slime.webp", (image) => { slimeImageRef.current = image; });
  }, []);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncPreference = () => {
      reducedMotionRef.current = media.matches;
    };
    syncPreference();
    media.addEventListener("change", syncPreference);
    return () => media.removeEventListener("change", syncPreference);
  }, []);

  useEffect(() => {
    resetLevel();
  }, [levelId, resetLevel]);

  const captureTerritory = useCallback((endpoint: Point) => {
    const territory = territoryRef.current;
    const blocked = blockedRef.current;
    const capturedPath = normalizeClaimedPath([...trailPathRef.current, { ...endpoint }]);
    if (capturedPath.length > 2) {
      claimedRegionsRef.current.push(capturedPath);
      if (canvasRef.current) canvasRef.current.dataset.claimWinding = "clockwise";
    }
    trailRef.current.forEach((index) => {
      territory[index] = 1;
    });

    const outside = new Uint8Array(territory.length);
    const queue = new Int32Array(territory.length);
    let head = 0;
    let tail = 0;

    const enqueue = (x: number, y: number) => {
      const index = y * CAPTURE_COLS + x;
      if (territory[index] === 0 && blocked[index] === 0 && outside[index] === 0) {
        outside[index] = 1;
        queue[tail] = index;
        tail += 1;
      }
    };

    for (let x = 0; x < CAPTURE_COLS; x += 1) {
      enqueue(x, 0);
      enqueue(x, CAPTURE_ROWS - 1);
    }
    for (let y = 1; y < CAPTURE_ROWS - 1; y += 1) {
      enqueue(0, y);
      enqueue(CAPTURE_COLS - 1, y);
    }
    if (level.fieldShape) {
      for (let y = 1; y < CAPTURE_ROWS - 1; y += 1) {
        for (let x = 1; x < CAPTURE_COLS - 1; x += 1) {
          const index = y * CAPTURE_COLS + x;
          if (blocked[index] !== 0) continue;
          if (blocked[index - 1] === 3 || blocked[index + 1] === 3
            || blocked[index - CAPTURE_COLS] === 3 || blocked[index + CAPTURE_COLS] === 3) enqueue(x, y);
        }
      }
    }

    while (head < tail) {
      const index = queue[head];
      head += 1;
      const x = index % CAPTURE_COLS;
      const y = Math.floor(index / CAPTURE_COLS);
      if (x > 0) enqueue(x - 1, y);
      if (x < CAPTURE_COLS - 1) enqueue(x + 1, y);
      if (y > 0) enqueue(x, y - 1);
      if (y < CAPTURE_ROWS - 1) enqueue(x, y + 1);
    }

    for (let index = 0; index < territory.length; index += 1) {
      if (territory[index] === 0 && blocked[index] === 0 && outside[index] === 0) territory[index] = 1;
    }
    const territoryVisual = buildTerritoryVisualPath(territory, claimedRegionsRef.current);
    territoryVisualPathRef.current = territoryVisual.path;
    trailRef.current.clear();
    trailPathRef.current = [];

    if (canvasRef.current) {
      canvasRef.current.dataset.claimedRegions = String(claimedRegionsRef.current.length);
      canvasRef.current.dataset.visualOwnedCells = String(territoryVisual.ownedCells);
      canvasRef.current.dataset.ownedPercentSnapshot = String(ownedPercent(territory, blocked));
    }
    const nextPercent = ownedPercent(territory, blocked);
    setPercent(nextPercent);
    if (nextPercent >= GOAL) {
      setGameStatus("won");
      persistCompleted(level.id);
      setAnnouncement(`Harvest complete. You claimed ${nextPercent.toFixed(1)} percent of the field.`);
    } else {
      setAnnouncement(`${nextPercent.toFixed(1)} percent claimed. Keep going.`);
    }
  }, [level, persistCompleted, setGameStatus]);

  const crash = useCallback(
    (message: string) => {
      movingRef.current = false;
      setGameStatus("crashed");
      setAnnouncement(message);
    },
    [setGameStatus],
  );

  const steer = useCallback((vector: Point) => {
    if (statusRef.current === "crashed" || statusRef.current === "won") return;
    const length = Math.hypot(vector.x, vector.y);
    if (length < 0.001) return;
    headingRef.current = { x: vector.x / length, y: vector.y / length };
    if (canvasRef.current) {
      canvasRef.current.dataset.headingX = headingRef.current.x.toFixed(3);
      canvasRef.current.dataset.headingY = headingRef.current.y.toFixed(3);
    }
    if (statusRef.current === "ready") {
      movingRef.current = true;
      const startedAt = performance.now();
      lastMovementTimeRef.current = startedAt;
      lastFrameTimeRef.current = startedAt;
      setGameStatus("playing");
      setAnnouncement("Tractor moving. Move your mouse anywhere over the field to steer freely.");
    }
  }, [setGameStatus]);

  const chooseDirection = useCallback((next: Direction) => {
    steer(directionVector[next]);
  }, [steer]);

  const updateSlimes = useCallback((time: number) => {
    const deltaSeconds = Math.max(0, Math.min(0.05, (time - lastSlimeTimeRef.current) / 1000));
    lastSlimeTimeRef.current = time;
    if (statusRef.current !== "playing") return;
    for (const slime of slimesRef.current) {
      let nextX = slime.x + slime.vx * deltaSeconds;
      let nextY = slime.y + slime.vy * deltaSeconds;
      if (pointIsBlocked({ x: nextX, y: slime.y }, blockedRef.current)) {
        slime.vx *= -1;
        nextX = slime.x + slime.vx * deltaSeconds;
      }
      if (pointIsBlocked({ x: slime.x, y: nextY }, blockedRef.current)) {
        slime.vy *= -1;
        nextY = slime.y + slime.vy * deltaSeconds;
      }
      if (!pointIsBlocked({ x: nextX, y: nextY }, blockedRef.current)) {
        slime.x = nextX;
        slime.y = nextY;
      } else {
        const turn = 0.45 + (slime.phase % 0.6);
        const vx = slime.vx;
        slime.vx = -slime.vy * turn;
        slime.vy = vx / turn;
      }
      if (Math.hypot(slime.x - playerRef.current.x, slime.y - playerRef.current.y) < slime.radius + 0.48) {
        crash("Chemical slime touched the tractor. Press R or choose Try again.");
        return;
      }
      if (trailRef.current.size > 0
        && distanceToTrail(slime, trailPathRef.current, playerRef.current) < slime.radius + TRAIL_COLLISION_RADIUS) {
        crash("Chemical slime dissolved the tractor's active trail. Press R or choose Try again.");
        return;
      }
    }
    if (canvasRef.current) {
      canvasRef.current.dataset.slimePositions = slimesRef.current.map((slime) => `${slime.x.toFixed(2)},${slime.y.toFixed(2)}`).join(";");
    }
  }, [crash]);

  const advanceMovement = useCallback((time: number) => {
    if (statusRef.current !== "playing" || !movingRef.current) {
      lastMovementTimeRef.current = time;
      return;
    }

    const previousTime = lastMovementTimeRef.current || time;
    const deltaTime = Math.max(0, Math.min(50, time - previousTime));
    lastMovementTimeRef.current = time;
    const distance = (1000 / level.moveMs) * SPEED_MULTIPLIER * (deltaTime / 1000);
    const steps = Math.max(1, Math.ceil(distance / 0.08));
    const stepDistance = distance / steps;

    for (let step = 0; step < steps; step += 1) {
      const heading = headingRef.current;
      const current = playerRef.current;
      const candidate = {
        x: current.x + heading.x * stepDistance,
        y: current.y + heading.y * stepDistance,
      };

      if (candidate.x < 0 || candidate.x > COLS - 1 || candidate.y < 0 || candidate.y > ROWS - 1) {
        crash("You reached the fence. Press R or choose Try again.");
        return;
      }

      if (isInsideLake(candidate, level)) {
        crash("The tractor drove into the lake. Press R or choose Try again.");
        return;
      }

      if (slimesRef.current.some((slime) => Math.hypot(candidate.x - slime.x, candidate.y - slime.y) < slime.radius + 0.48)) {
        crash("Chemical slime touched the tractor. Press R or choose Try again.");
        return;
      }

      const rockMinX = Math.max(0, Math.floor(candidate.x - 1));
      const rockMaxX = Math.min(COLS - 1, Math.ceil(candidate.x + 1));
      const rockMinY = Math.max(0, Math.floor(candidate.y - 1));
      const rockMaxY = Math.min(ROWS - 1, Math.ceil(candidate.y + 1));
      for (let rockY = rockMinY; rockY <= rockMaxY; rockY += 1) {
        for (let rockX = rockMinX; rockX <= rockMaxX; rockX += 1) {
          if (isRockCell(gridRef.current[rockY * COLS + rockX])
            && Math.hypot(candidate.x - rockX, candidate.y - rockY) < ROCK_COLLISION_RADIUS) {
            crash("The tractor hit a rock. Press R or choose Try again.");
            return;
          }
        }
      }

      if (trailRef.current.size > 0 && touchesOwnTrail(candidate, trailPathRef.current, current)) {
        crash("The tractor crossed its own furrow. Press R or choose Try again.");
        return;
      }

      const previousCell = playerCellRef.current;
      const nextCell = worldToCapture(candidate);
      if (nextCell.x !== previousCell.x || nextCell.y !== previousCell.y) {
        const enteredCells: Point[] = [];
        if (nextCell.x !== previousCell.x && nextCell.y !== previousCell.y) {
          enteredCells.push(
            Math.abs(heading.x) >= Math.abs(heading.y)
              ? { x: nextCell.x, y: previousCell.y }
              : { x: previousCell.x, y: nextCell.y },
          );
        }
        enteredCells.push(nextCell);

        for (const cell of enteredCells) {
          if (cell.x < 0 || cell.x >= CAPTURE_COLS || cell.y < 0 || cell.y >= CAPTURE_ROWS) {
            crash("You reached the fence. Press R or choose Try again.");
            return;
          }
          const index = cell.y * CAPTURE_COLS + cell.x;
          if (blockedRef.current[index] !== 0) {
            const message = blockedRef.current[index] === 2
              ? "The tractor drove into the lake. Press R or choose Try again."
              : blockedRef.current[index] === 3
                ? "The tractor drove into the rose beds. Press R or choose Try again."
                : "The tractor hit a rock. Press R or choose Try again.";
            crash(message);
            return;
          }
        }

        for (const cell of enteredCells) {
          const index = cell.y * CAPTURE_COLS + cell.x;
          const cellValue = territoryRef.current[index];
          if (cellValue === 0) {
            if (trailRef.current.size === 0) trailPathRef.current = [{ ...current }];
            trailRef.current.add(index);
          } else if (cellValue === 1 && trailRef.current.size > 0) {
            captureTerritory(candidate);
          }
          playerCellRef.current = cell;
          if (statusRef.current !== "playing") return;
        }
      }

      playerRef.current = candidate;
      if (trailRef.current.size > 0) {
        const lastPoint = trailPathRef.current[trailPathRef.current.length - 1];
        if (!lastPoint || Math.hypot(candidate.x - lastPoint.x, candidate.y - lastPoint.y) >= 0.12) {
          trailPathRef.current.push({ ...candidate });
        }
      }
    }
  }, [captureTerritory, crash, level]);

  const togglePause = useCallback(() => {
    if (statusRef.current === "playing") {
      pauseStartedAtRef.current = performance.now();
      setGameStatus("paused");
      setAnnouncement("Game paused.");
    } else if (statusRef.current === "paused") {
      const resumedAt = performance.now();
      lastFrameTimeRef.current = resumedAt;
      lastMovementTimeRef.current = resumedAt;
      lastSlimeTimeRef.current = resumedAt;
      setGameStatus("playing");
      setAnnouncement("Game resumed.");
    }
  }, [setGameStatus]);

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      const directions: Record<string, Direction | undefined> = {
        ArrowUp: "up",
        w: "up",
        W: "up",
        ArrowDown: "down",
        s: "down",
        S: "down",
        ArrowLeft: "left",
        a: "left",
        A: "left",
        ArrowRight: "right",
        d: "right",
        D: "right",
      };
      const next = directions[event.key];
      if (next) {
        event.preventDefault();
        chooseDirection(next);
      } else if (event.key === "p" || event.key === "P" || event.key === " ") {
        event.preventDefault();
        togglePause();
      } else if (event.key === "r" || event.key === "R") {
        resetLevel();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [chooseDirection, resetLevel, togglePause]);

  const drawFrame = useCallback((time: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const grid = gridRef.current;
    const crop = level.crop;
    const frameTime = statusRef.current === "paused" ? pauseStartedAtRef.current : time;
    const visualPlayer = playerRef.current;

    const previousFrame = lastFrameTimeRef.current || frameTime;
    const deltaTime = Math.max(0, Math.min(50, frameTime - previousFrame));
    lastFrameTimeRef.current = frameTime;

    const cameraTarget = {
      x: Math.max(0, Math.min(COLS - VIEW_COLS, visualPlayer.x + 0.5 - VIEW_COLS / 2)),
      y: Math.max(0, Math.min(ROWS - VIEW_ROWS, visualPlayer.y + 0.5 - VIEW_ROWS / 2)),
    };
    if (reducedMotionRef.current || statusRef.current === "ready") {
      cameraRef.current = cameraTarget;
    } else {
      const cameraEase = 1 - Math.exp(-deltaTime / 85);
      cameraRef.current.x += (cameraTarget.x - cameraRef.current.x) * cameraEase;
      cameraRef.current.y += (cameraTarget.y - cameraRef.current.y) * cameraEase;
    }
    const camera = cameraRef.current;

    const heading = headingRef.current;
    const targetRotation = Math.atan2(heading.y, heading.x) + Math.PI / 2;
    if (reducedMotionRef.current) {
      rotationRef.current = targetRotation;
    } else {
      const rotationEase = 1 - Math.exp(-deltaTime / 60);
      const rotationDelta = ((targetRotation - rotationRef.current + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      rotationRef.current += rotationDelta * rotationEase;
    }

    ctx.clearRect(0, 0, WIDTH, HEIGHT);
    ctx.fillStyle = crop.field;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.imageSmoothingEnabled = true;

    const firstX = Math.max(0, Math.floor(camera.x) - 1);
    const lastX = Math.min(COLS - 1, Math.ceil(camera.x + VIEW_COLS) + 1);
    const firstY = Math.max(0, Math.floor(camera.y) - 1);
    const lastY = Math.min(ROWS - 1, Math.ceil(camera.y + VIEW_ROWS) + 1);

    for (let y = firstY; y <= lastY; y += 1) {
      for (let x = firstX; x <= lastX; x += 1) {
        const px = (x - camera.x) * CELL;
        const py = (y - camera.y) * CELL;

        const unclaimedTexture = unclaimedTextureRef.current;
        const useUnclaimedTexture = unclaimedTexture !== null;
        if (useUnclaimedTexture) {
          const textureCells = 8;
          const sourceWidth = unclaimedTexture.naturalWidth / textureCells;
          const sourceHeight = unclaimedTexture.naturalHeight / textureCells;
          const sourceX = (x % textureCells) * sourceWidth;
          const sourceY = (y % textureCells) * sourceHeight;
          ctx.drawImage(unclaimedTexture, sourceX, sourceY, sourceWidth, sourceHeight, px, py, CELL + 0.75, CELL + 0.75);
          ctx.strokeStyle = "oklch(0.34 0.09 137 / 0.36)";
        } else {
          ctx.strokeStyle = crop.rows;
        }
        if (!useUnclaimedTexture) {
          ctx.globalAlpha = 0.34;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(px + 8, py);
          ctx.lineTo(px + 8, py + CELL);
          ctx.moveTo(px + 24, py);
          ctx.lineTo(px + 24, py + CELL);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
      }
    }

    if (claimedRegionsRef.current.length) {
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.strokeStyle = "oklch(0.39 0.105 51)";
      ctx.lineWidth = 18;
      claimedRegionsRef.current.forEach((region) => {
        ctx.beginPath();
        region.forEach((point, index) => {
          const x = (point.x - camera.x) * CELL + CELL / 2;
          const y = (point.y - camera.y) * CELL + CELL / 2;
          if (index === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.closePath();
        ctx.stroke();
      });
      ctx.restore();
    }

    ctx.save();
    const territoryVisualPath = territoryVisualPathRef.current;
    if (territoryVisualPath) {
      ctx.translate(-camera.x * CELL, -camera.y * CELL);
      ctx.clip(territoryVisualPath);
      ctx.translate(camera.x * CELL, camera.y * CELL);
    } else {
      ctx.beginPath();
      ctx.rect(
        (START_MIN_X - camera.x) * CELL,
        (START_MIN_Y - camera.y) * CELL,
        (START_MAX_X - START_MIN_X + 1) * CELL,
        (START_MAX_Y - START_MIN_Y + 1) * CELL,
      );
      ctx.clip();
    }
    const cornTexture = cornTextureRef.current;
    if (cornTexture) {
      const textureCells = 8;
      const sourceWidth = cornTexture.naturalWidth / textureCells;
      const sourceHeight = cornTexture.naturalHeight / textureCells;
      for (let y = firstY; y <= lastY; y += 1) {
        for (let x = firstX; x <= lastX; x += 1) {
          ctx.drawImage(
            cornTexture,
            (x % textureCells) * sourceWidth,
            (y % textureCells) * sourceHeight,
            sourceWidth,
            sourceHeight,
            (x - camera.x) * CELL,
            (y - camera.y) * CELL,
            CELL + 0.75,
            CELL + 0.75,
          );
        }
      }
    } else {
      ctx.fillStyle = crop.owned;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
      ctx.strokeStyle = crop.ownedRows;
      ctx.globalAlpha = 0.34;
      ctx.lineWidth = 2;
      for (let x = firstX; x <= lastX; x += 1) {
        const px = (x - camera.x) * CELL;
        ctx.beginPath();
        ctx.moveTo(px + 8, 0); ctx.lineTo(px + 8, HEIGHT);
        ctx.moveTo(px + 24, 0); ctx.lineTo(px + 24, HEIGHT);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    const roseTexture = roseTextureRef.current;
    const roseVisualPath = roseVisualPathRef.current;
    if (roseTexture && roseVisualPath) {
      ctx.save();
      ctx.translate(-camera.x * CELL, -camera.y * CELL);
      ctx.clip(roseVisualPath);
      ctx.translate(camera.x * CELL, camera.y * CELL);
      const tileCells = 4;
      const startX = Math.floor(firstX / tileCells) * tileCells;
      const startY = Math.floor(firstY / tileCells) * tileCells;
      for (let y = startY; y <= lastY; y += tileCells) {
        for (let x = startX; x <= lastX; x += tileCells) {
          ctx.drawImage(roseTexture, (x - camera.x) * CELL, (y - camera.y) * CELL, tileCells * CELL + 1, tileCells * CELL + 1);
        }
      }
      ctx.restore();
    }

    level.lakes.forEach((lake, lakeIndex) => {
      const lakeCenterX = (lake.x - camera.x) * CELL + CELL / 2;
      const lakeCenterY = (lake.y - camera.y) * CELL + CELL / 2;
      const lakeRadiusX = lake.radiusX * CELL;
      const lakeRadiusY = lake.radiusY * CELL;
      ctx.save();
      ctx.translate(lakeCenterX, lakeCenterY);
      ctx.rotate(lake.rotation ?? 0);
      ctx.shadowColor = "oklch(0.13 0.035 80 / 0.34)";
      ctx.shadowBlur = 8;
      ctx.shadowOffsetY = 5;
      ctx.beginPath();
      ctx.ellipse(0, 0, lakeRadiusX + 11, lakeRadiusY + 11, 0, 0, Math.PI * 2);
      ctx.fillStyle = "oklch(0.31 0.055 77)";
      ctx.fill();
      ctx.shadowColor = "transparent";
      ctx.beginPath();
      ctx.ellipse(0, 0, lakeRadiusX + 6, lakeRadiusY + 6, 0, 0, Math.PI * 2);
      ctx.fillStyle = "oklch(0.49 0.075 104)";
      ctx.fill();
      const lakeTime = reducedMotionRef.current ? 0 : frameTime / 1000;
      const highlightDrift = Math.sin(lakeTime * 0.36) * lakeRadiusX * 0.025;
      const water = ctx.createRadialGradient(-lakeRadiusX * 0.34 + highlightDrift, -lakeRadiusY * 0.38, 3, 0, 0, lakeRadiusX * 1.05);
      water.addColorStop(0, "oklch(0.82 0.075 205)");
      water.addColorStop(0.38, "oklch(0.68 0.105 215)");
      water.addColorStop(0.76, "oklch(0.53 0.125 226)");
      water.addColorStop(1, "oklch(0.38 0.105 235)");
      ctx.beginPath();
      ctx.ellipse(0, 0, lakeRadiusX, lakeRadiusY, 0, 0, Math.PI * 2);
      ctx.fillStyle = water;
      ctx.fill();
      ctx.strokeStyle = "oklch(0.84 0.06 201 / 0.58)";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, 0, lakeRadiusX - 2, lakeRadiusY - 2, 0, 0, Math.PI * 2);
      ctx.clip();
      const surfaceLight = ctx.createRadialGradient(-lakeRadiusX * 0.42, -lakeRadiusY * 0.48, 0, -lakeRadiusX * 0.42, -lakeRadiusY * 0.48, lakeRadiusX * 0.72);
      surfaceLight.addColorStop(0, "oklch(0.98 0.025 200 / 0.25)");
      surfaceLight.addColorStop(0.52, "oklch(0.92 0.04 205 / 0.08)");
      surfaceLight.addColorStop(1, "oklch(0.8 0.06 215 / 0)");
      ctx.fillStyle = surfaceLight;
      ctx.fillRect(-lakeRadiusX, -lakeRadiusY, lakeRadiusX * 2, lakeRadiusY * 2);
      ctx.strokeStyle = "oklch(0.96 0.035 201)";
      ctx.lineWidth = 1.35;
      ctx.lineCap = "round";
      for (let index = 0; index < 7; index += 1) {
        const phase = lakeTime * 0.2 + index * 0.83 + lakeIndex * 0.61;
        const bandY = (-0.62 + index * 0.205) * lakeRadiusY
          + Math.sin(lakeTime * 0.42 + index * 1.31) * lakeRadiusY * 0.025;
        const center = Math.sin(phase) * lakeRadiusX * 0.16;
        const halfWidth = lakeRadiusX * (0.18 + (index % 3) * 0.055);
        const lift = lakeRadiusY * (0.018 + (index % 2) * 0.008);
        ctx.beginPath();
        ctx.globalAlpha = 0.11 + (index % 3) * 0.035;
        ctx.moveTo(center - halfWidth, bandY);
        ctx.bezierCurveTo(
          center - halfWidth * 0.42,
          bandY - lift,
          center + halfWidth * 0.42,
          bandY + lift,
          center + halfWidth,
          bandY,
        );
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.restore();
    });

    for (let y = firstY; y <= lastY; y += 1) {
      for (let x = firstX; x <= lastX; x += 1) {
        const cell = grid[y * COLS + x];
        if (!isRockCell(cell)) continue;
        const px = (x - camera.x) * CELL;
        const py = (y - camera.y) * CELL;
        const rockImage = rockImagesRef.current[cell - 2];
        if (rockImage) {
          const variation = Math.abs((x * 73856093) ^ (y * 19349663));
          const scale = 0.92 + (variation % 5) * 0.025;
          const angle = ((variation % 9) - 4) * 0.035;
          const size = ROCK_RENDER_SIZE * scale;
          ctx.save();
          ctx.translate(px + CELL / 2, py + CELL / 2 + 1);
          ctx.rotate(angle);
          ctx.shadowColor = "oklch(0.12 0.025 70 / 0.46)";
          ctx.shadowBlur = 4;
          ctx.shadowOffsetY = 3;
          ctx.drawImage(rockImage, -size / 2, -size / 2, size, size);
          ctx.restore();
        } else {
          rockPath(ctx, px, py, CELL);
          ctx.fillStyle = "oklch(0.43 0.025 65)";
          ctx.fill();
          ctx.strokeStyle = "oklch(0.26 0.02 60)";
          ctx.lineWidth = 2;
          ctx.stroke();
        }
      }
    }

    const trailPath = trailPathRef.current;
    if (trailPath.length > 1) {
      const points = trailRef.current.size > 0 ? [...trailPath, visualPlayer] : trailPath;
      const screenPoints = points.map((trailPoint) => {
        return {
          x: (trailPoint.x - camera.x) * CELL + CELL / 2,
          y: (trailPoint.y - camera.y) * CELL + CELL / 2,
        };
      });
      const traceTrail = () => {
        ctx.beginPath();
        screenPoints.forEach((point, index) => {
          if (index === 0) ctx.moveTo(point.x, point.y);
          else ctx.lineTo(point.x, point.y);
        });
      };

      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      traceTrail();
      ctx.strokeStyle = "oklch(0.19 0.055 48 / 0.72)";
      ctx.lineWidth = 22;
      ctx.stroke();
      traceTrail();
      ctx.strokeStyle = "oklch(0.39 0.105 51)";
      ctx.lineWidth = 17;
      ctx.stroke();
      traceTrail();
      ctx.setLineDash([3, 7]);
      ctx.strokeStyle = "oklch(0.68 0.105 73 / 0.58)";
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = "oklch(0.17 0.045 43 / 0.68)";
      for (let index = 1; index < screenPoints.length; index += 1) {
        const fromPoint = screenPoints[index - 1];
        const toPoint = screenPoints[index];
        const dx = toPoint.x - fromPoint.x;
        const dy = toPoint.y - fromPoint.y;
        const length = Math.hypot(dx, dy);
        if (length < 1) continue;
        const alongX = dx / length;
        const alongY = dy / length;
        const normalX = -alongY;
        const normalY = alongX;
        const angle = Math.atan2(dy, dx);
        for (let distance = 5; distance < length; distance += 8) {
          const centerX = fromPoint.x + alongX * distance;
          const centerY = fromPoint.y + alongY * distance;
          [-1, 1].forEach((side) => {
            ctx.beginPath();
            ctx.ellipse(centerX + normalX * 5 * side, centerY + normalY * 5 * side, 2.4, 0.9, angle, 0, Math.PI * 2);
            ctx.fill();
          });
        }
      }
      ctx.restore();
    }

    slimesRef.current.forEach((slime) => {
      const x = (slime.x - camera.x) * CELL + CELL / 2;
      const y = (slime.y - camera.y) * CELL + CELL / 2;
      const wobble = reducedMotionRef.current ? 0 : Math.sin(frameTime * 0.004 + slime.phase);
      const pulse = reducedMotionRef.current ? 0 : Math.sin(frameTime * 0.0062 + slime.phase * 1.7);
      const size = slime.radius * CELL * 2.65;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(wobble * 0.075);
      ctx.scale(1 + wobble * 0.08, 1 - wobble * 0.055 + pulse * 0.025);
      ctx.shadowColor = "oklch(0.3 0.18 310 / 0.34)";
      ctx.shadowBlur = 12;
      ctx.shadowOffsetY = 5;
      if (slimeImageRef.current) {
        ctx.drawImage(slimeImageRef.current, -size / 2, -size / 2, size, size);
      } else {
        const fallback = ctx.createRadialGradient(-size * 0.16, -size * 0.2, 2, 0, 0, size * 0.55);
        fallback.addColorStop(0, "#4df4e3");
        fallback.addColorStop(0.48, "#7c3aed");
        fallback.addColorStop(1, "#e11d48");
        ctx.fillStyle = fallback;
        ctx.beginPath();
        ctx.arc(0, 0, size * 0.42, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    });

    ctx.strokeStyle = "oklch(0.22 0.06 145 / 0.55)";
    ctx.lineWidth = 6;
    ctx.strokeRect(3 - camera.x * CELL, 3 - camera.y * CELL, COLS * CELL - 6, ROWS * CELL - 6);

    const centerX = (visualPlayer.x - camera.x) * CELL + CELL / 2;
    const centerY = (visualPlayer.y - camera.y) * CELL + CELL / 2;
    ctx.save();
    ctx.translate(centerX, centerY);
    ctx.rotate(rotationRef.current);
    ctx.shadowColor = "oklch(0.12 0 0 / 0.38)";
    ctx.shadowBlur = 4;
    ctx.shadowOffsetY = 3;
    if (tractorImageRef.current) {
      ctx.drawImage(tractorImageRef.current, -25, -35, 50, 70);
    } else {
      ctx.fillStyle = "oklch(0.48 0.17 142)";
      ctx.fillRect(-13, -20, 26, 40);
      ctx.fillStyle = "oklch(0.84 0.18 92)";
      ctx.fillRect(-9, -23, 18, 13);
    }
    ctx.restore();

    if (statusRef.current === "paused") {
      ctx.fillStyle = "oklch(0.1 0 0 / 0.54)";
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
    }
  }, [level]);

  useEffect(() => {
    let frame = 0;
    const loop = (time: number) => {
      updateSlimes(time);
      advanceMovement(time);
      drawFrame(time);
      frame = window.requestAnimationFrame(loop);
    };
    frame = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(frame);
  }, [advanceMovement, drawFrame, updateSlimes]);

  const steerTowardPointer = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const bounds = canvas.getBoundingClientRect();
    const canvasX = ((clientX - bounds.left) / bounds.width) * WIDTH;
    const canvasY = ((clientY - bounds.top) / bounds.height) * HEIGHT;
    const worldTarget = {
      x: canvasX / CELL + cameraRef.current.x - 0.5,
      y: canvasY / CELL + cameraRef.current.y - 0.5,
    };
    if (distanceToTrail(worldTarget, trailPathRef.current, playerRef.current) <= TRAIL_POINTER_RADIUS) return;
    steer({ x: worldTarget.x - playerRef.current.x, y: worldTarget.y - playerRef.current.y });
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (event.pointerType === "touch") {
      event.currentTarget.setPointerCapture(event.pointerId);
      pointerStartRef.current = { x: event.clientX, y: event.clientY };
    } else {
      steerTowardPointer(event.clientX, event.clientY);
    }
  };

  const handleStagePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== "touch" && statusRef.current !== "ready") steerTowardPointer(event.clientX, event.clientY);
  };

  const handlePointerUp = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (event.pointerType !== "touch") return;
    const start = pointerStartRef.current;
    if (!start) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    pointerStartRef.current = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 16) return;
    chooseDirection(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up");
  };

  const handlePointerCancel = () => {
    pointerStartRef.current = null;
  };

  const statusLabel = useMemo(() => {
    if (status === "ready") return "Ready";
    if (status === "playing") return "In field";
    if (status === "paused") return "Paused";
    if (status === "crashed") return "Tractor stopped";
    return "Harvest complete";
  }, [status]);

  return (
    <main className="page-shell">
      <header className="site-header">
        <a className="brand" href="#game" aria-label="Heal the Dirt: The Trail Game home">
          <span className="brand-mark"><TractorIcon /></span>
          <span>Heal the Dirt: The Trail Game</span>
        </a>
        <div className="access-switcher" aria-label="Prototype access level">
          <span className="access-label">Preview as</span>
          {(["anonymous", "registered", "subscriber"] as UserTier[]).map((option) => (
            <button
              className={tier === option ? "tier-button active" : "tier-button"}
              key={option}
              onClick={() => setTier(option)}
              type="button"
            >
              {option === "anonymous" ? "Guest" : option === "registered" ? "Member" : "Subscriber"}
            </button>
          ))}
        </div>
      </header>

      <section className="intro" aria-labelledby="page-title">
        <div>
          <p className="prototype-label">Playable prototype</p>
          <h1 id="page-title">Be a regenerative farmer. Avoid rocks, chemical slimes and others.</h1>
        </div>
        <p className="intro-copy">
          Guide the tractor out from cultivated land, loop back safely, and restore 70% of the map. Lake water begins fully restored and counts toward the goal; rocks and rose beds do not.
        </p>
      </section>

      <div className="game-layout" id="game">
        <section className="game-stage" aria-label={`Level ${level.id}: ${level.title}`}>
          <div className="game-toolbar">
            <div className="level-heading">
              <span className="level-number">Level {level.id}</span>
              <strong>{level.title}</strong>
              <span className="crop-name">{level.crop.name}</span>
            </div>
            <div className="game-actions">
              <span className={`status-badge status-${status}`}>{statusLabel}</span>
              <button className="icon-button" onClick={togglePause} disabled={status === "ready" || status === "crashed" || status === "won"} type="button">
                {status === "paused" ? "Resume" : "Pause"}
              </button>
              <button className="icon-button" onClick={resetLevel} type="button">Restart</button>
            </div>
          </div>

          <div className="progress-row">
            <div className="progress-copy">
              <span>Field claimed</span>
              <strong>{percent.toFixed(1)}%</strong>
            </div>
            <div className="progress-track" role="progressbar" aria-valuemin={0} aria-valuemax={GOAL} aria-valuenow={Math.min(percent, GOAL)} aria-label="Field claimed toward 70 percent goal">
              <span style={{ width: `${Math.min(100, (percent / GOAL) * 100)}%` }} />
              <i style={{ left: "100%" }}>70%</i>
            </div>
          </div>

          <div className="canvas-wrap" onPointerMove={handleStagePointerMove}>
            <canvas
              ref={canvasRef}
              width={WIDTH}
              height={HEIGHT}
              data-world-size={`${COLS}x${ROWS}`}
              data-view-size={`${VIEW_COLS}x${VIEW_ROWS}`}
              data-speed-multiplier={SPEED_MULTIPLIER}
              data-rock-scale="2"
              data-rock-variants={ROCK_VARIANT_COUNT}
              data-capture-scale={CAPTURE_SCALE}
              data-lake-excluded-cells="0"
              data-lake-claimed-cells="0"
              data-rose-excluded-cells="0"
              data-level-id="1"
              data-landscape="Half-restored field"
              data-rock-count="2"
              data-lake-count="0"
              data-slime-count="0"
              data-slime-positions=""
              data-starting-owned-percent="0"
              data-claimed-regions="0"
              data-claim-winding="none"
              data-visual-owned-cells="0"
              data-owned-percent-snapshot="0"
              data-ownership-renderer="capture-mask"
              data-heading-x="0"
              data-heading-y="-1"
              aria-label="Farm field game board. Move the mouse over the field to steer freely, swipe, or use the direction controls."
              onPointerDown={handlePointerDown}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerCancel}
            />

            {status === "ready" && (
              <div className="game-overlay">
                <div className="overlay-panel">
                  <span className="overlay-icon"><TractorIcon /></span>
                  <h2>Ready to cultivate?</h2>
                  <p>Use arrows or WASD, move your mouse over the field to steer freely, swipe, or tap a direction below.</p>
                  <button className="primary-button" onClick={() => chooseDirection("up")} type="button">Start tractor</button>
                </div>
              </div>
            )}

            {status === "crashed" && (
              <div className="game-overlay">
                <div className="overlay-panel">
                  <span className="overlay-kicker">Route interrupted</span>
                  <h2>Back to the barn.</h2>
                  <p>{announcement}</p>
                  <button className="primary-button" onClick={resetLevel} type="button">Try again</button>
                </div>
              </div>
            )}

            {status === "won" && (
              <div className="game-overlay win-overlay completion-overlay">
                <div className="overlay-panel completion-panel">
                  <span className="overlay-kicker">Level complete</span>
                  <h2>That field is yours.</h2>
                  <p>{announcement}</p>
                  <section className="soil-health-message" aria-label="Soil health message">
                    <blockquote>“You can’t have human health without soil health.”</blockquote>
                    <p className="soil-health-attribution"><strong>—Dr. Ben Edwards</strong><span>Family doctor, Texas</span></p>
                    <p className="soil-health-prompt">Do you want to know more?</p>
                    <a
                      className="primary-button watch-button"
                      href="https://www.theepochtimes.com/epochtv/heal-the-dirt-how-farmers-are-detoxing-america-6027593"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Watch &quot;Heal the Dirt&quot; Now
                    </a>
                  </section>
                  <button
                    className="secondary-button"
                    onClick={() => {
                      if (levelId < maxLevel) setLevelId(levelId + 1);
                      else resetLevel();
                    }}
                    type="button"
                  >
                    {levelId < maxLevel ? "Play next level" : "Play again"}
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="mobile-controls" aria-label="Tractor direction controls">
            <button className="direction-button up" onClick={() => chooseDirection("up")} aria-label="Drive up" type="button">↑</button>
            <button className="direction-button left" onClick={() => chooseDirection("left")} aria-label="Drive left" type="button">←</button>
            <span className="control-hub"><TractorIcon /></span>
            <button className="direction-button right" onClick={() => chooseDirection("right")} aria-label="Drive right" type="button">→</button>
            <button className="direction-button down" onClick={() => chooseDirection("down")} aria-label="Drive down" type="button">↓</button>
          </div>

          <p className="sr-only" aria-live="polite">{announcement}</p>
          <div className="control-hint" aria-hidden="true">
            <span><kbd>↑</kbd><kbd>↓</kbd><kbd>←</kbd><kbd>→</kbd> or <kbd>WASD</kbd> to steer</span>
            <span>Move the mouse for free steering</span>
            <span><kbd>P</kbd> to pause</span>
            <span><kbd>R</kbd> to restart</span>
          </div>
        </section>

        <aside className="level-panel" aria-labelledby="level-heading">
          <div className="level-panel-heading">
            <div>
              <span className="panel-label">Season map</span>
              <h2 id="level-heading">Ten fields</h2>
            </div>
            <span className="completion-count">{completed.size}/{maxLevel}</span>
          </div>
          <p className="access-summary">
            {tier === "anonymous" && "Guests can play the first 3 fields."}
            {tier === "registered" && "Members can play the first 10 fields."}
            {tier === "subscriber" && "Subscribers can play the full season."}
          </p>
          <div className="level-list">
            {LEVELS.map((item) => {
              const locked = item.id > maxLevel;
              const isComplete = completed.has(item.id);
              return (
                <button
                  className={`level-button ${item.id === levelId ? "selected" : ""} ${isComplete ? "complete" : ""}`}
                  disabled={locked}
                  data-level={item.id}
                  key={item.id}
                  onClick={() => setLevelId(item.id)}
                  title={locked ? `${tier === "anonymous" ? "Register or subscribe" : "Subscribe"} to unlock level ${item.id}` : item.title}
                  type="button"
                >
                  <span className="level-id">{item.id}</span>
                  <span className="level-meta">
                    <strong>{item.title}</strong>
                    <small>{locked ? "Locked" : isComplete ? "Complete" : item.crop.name}</small>
                  </span>
                  <span className="level-state">{locked ? <LockIcon /> : isComplete ? "✓" : "→"}</span>
                </button>
              );
            })}
          </div>
          {tier === "anonymous" && (
            <div className="upgrade-note">
              <strong>Keep your harvest</strong>
              <p>Create an account to save progress and open 7 more fields.</p>
              <button onClick={() => setTier("registered")} type="button">Preview membership</button>
            </div>
          )}
        </aside>
      </div>

      <footer className="prototype-footer">
        <span>Original prototype artwork and game logic</span>
        <span>Progress is saved locally for each preview access level</span>
      </footer>
    </main>
  );
}
