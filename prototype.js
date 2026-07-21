(() => {
  "use strict";

  const COLS = 60;
  const ROWS = 40;
  const VIEW_COLS = 30;
  const VIEW_ROWS = 20;
  const CELL = 32;
  const GOAL = 70;
  const SPEED_MULTIPLIER = 1.35;
  const ROCK_RENDER_SIZE = 104;
  const ROCK_COLLISION_RADIUS = 0.78;
  const TRAIL_COLLISION_RADIUS = 0.22;
  const TRAIL_TIP_CLEARANCE = 0.9;
  const TRAIL_POINTER_RADIUS = 0.34;
  const CAPTURE_SCALE = 4;
  const CAPTURE_COLS = COLS * CAPTURE_SCALE;
  const CAPTURE_ROWS = ROWS * CAPTURE_SCALE;
  const START_MIN_X = Math.floor(COLS / 2) - 2;
  const START_MIN_Y = Math.floor(ROWS / 2) - 2;
  const START_MAX_X = START_MIN_X + 3;
  const START_MAX_Y = START_MIN_Y + 3;
  const START_X = START_MIN_X + 1;
  const START_Y = START_MIN_Y + 1;
  const tierLimits = { anonymous: 3, registered: 10, subscriber: 10 };
  const crops = [
    ["Regenerative corn", "oklch(0.70 0.15 123)", "oklch(0.58 0.13 128)", "oklch(0.83 0.14 88)", "oklch(0.70 0.13 75)", "oklch(0.57 0.18 29)"],
    ["Golden wheat", "oklch(0.78 0.13 91)", "oklch(0.66 0.12 78)", "oklch(0.66 0.17 45)", "oklch(0.54 0.15 39)", "oklch(0.49 0.19 354)"],
    ["Blue flax", "oklch(0.72 0.10 235)", "oklch(0.60 0.10 238)", "oklch(0.77 0.15 82)", "oklch(0.64 0.13 69)", "oklch(0.50 0.19 353)"],
    ["Lavender", "oklch(0.67 0.13 304)", "oklch(0.55 0.13 306)", "oklch(0.79 0.16 87)", "oklch(0.65 0.14 70)", "oklch(0.51 0.18 354)"],
    ["Soybean", "oklch(0.66 0.13 146)", "oklch(0.52 0.12 147)", "oklch(0.80 0.14 90)", "oklch(0.67 0.12 76)", "oklch(0.53 0.19 27)"],
  ];
  const cornerLakes = [
    { x: 0, y: 0, radiusX: 24, radiusY: 15 }, { x: 59, y: 0, radiusX: 24, radiusY: 15 },
    { x: 0, y: 39, radiusX: 24, radiusY: 15 }, { x: 59, y: 39, radiusX: 24, radiusY: 15 },
  ];
  const levels = [
    { id: 1, title: "First Furrow", landscape: "Half-restored field", crop: crops[0], seed: 141, rocks: 2, moveMs: 236, lakes: [], startClaim: "half" },
    { id: 2, title: "Four-Lake Crossing", landscape: "Plus-shaped field", crop: crops[0], seed: 238, rocks: 3, moveMs: 232, lakes: cornerLakes },
    { id: 3, title: "Great Blue Acre", landscape: "One great lake", crop: crops[0], seed: 335, rocks: 4, moveMs: 228, lakes: [{ x: 44, y: 19.5, radiusX: 14, radiusY: 19 }] },
    { id: 4, title: "Rose Causeway", landscape: "Twin circular meadows", crop: crops[0], seed: 432, rocks: 4, moveMs: 224, lakes: [], fieldShape: "twin-circles" },
    { id: 5, title: "Chemical Drift", landscape: "Living slime field", crop: crops[0], seed: 529, rocks: 5, moveMs: 220, lakes: [], slimeCount: 3 },
    { id: 6, title: "Winding Waters", landscape: "Three-lake channel", crop: crops[0], seed: 626, rocks: 5, moveMs: 216, lakes: [
      { x: 18, y: 7, radiusX: 13, radiusY: 5, rotation: 0.2 }, { x: 42, y: 32, radiusX: 13, radiusY: 5, rotation: 0.2 },
      { x: 38, y: 17, radiusX: 5, radiusY: 3, rotation: -0.25 },
    ] },
    { id: 7, title: "Rose Garden Run", landscape: "Rose-bed slalom", crop: crops[0], seed: 723, rocks: 4, moveMs: 212, lakes: [], roseBeds: [
      { x: 12, y: 10, radiusX: 8, radiusY: 5, rotation: 0.35 }, { x: 46, y: 29, radiusX: 9, radiusY: 5, rotation: -0.25 },
      { x: 47, y: 8, radiusX: 5, radiusY: 4 },
    ] },
    { id: 8, title: "Toxic Tributary", landscape: "Water and chemical drift", crop: crops[0], seed: 820, rocks: 4, moveMs: 208, lakes: [
      { x: 12, y: 30, radiusX: 10, radiusY: 6, rotation: -0.18 }, { x: 47, y: 9, radiusX: 11, radiusY: 7, rotation: 0.22 },
    ], slimeCount: 4 },
    { id: 9, title: "Three Meadow Link", landscape: "Three rose-bound meadows", crop: crops[0], seed: 917, rocks: 5, moveMs: 204, lakes: [], fieldShape: "three-meadows", slimeCount: 2 },
    { id: 10, title: "Final Regeneration", landscape: "Four coves and chemical drift", crop: crops[0], seed: 1014, rocks: 7, moveMs: 200, lakes: [
      { x: 2, y: 2, radiusX: 9, radiusY: 6, rotation: 0.18 }, { x: 57, y: 2, radiusX: 9, radiusY: 6, rotation: -0.18 },
      { x: 2, y: 37, radiusX: 9, radiusY: 6, rotation: -0.18 }, { x: 57, y: 37, radiusX: 9, radiusY: 6, rotation: 0.18 },
    ], roseBeds: [{ x: 13, y: 20, radiusX: 5, radiusY: 3, rotation: 0.25 }], slimeCount: 5, startClaim: "quarter" },
  ];

  const canvas = document.querySelector("#field");
  const ctx = canvas.getContext("2d");
  const tractor = new Image();
  tractor.src = "public/assets/tractor.png";
  const rockImages = ["rock-polished.webp", "rock-cluster.webp", "rock-split.webp"].map((filename) => {
    const image = new Image();
    image.src = `public/assets/${filename}`;
    return image;
  });
  const cultivatedCorn = new Image();
  cultivatedCorn.src = "public/assets/cultivated-corn.webp";
  const unclaimedField = new Image();
  unclaimedField.src = "public/assets/unclaimed-field.webp";
  const roseField = new Image();
  roseField.src = "public/assets/rose-field.webp";
  const chemicalSlime = new Image();
  chemicalSlime.src = "public/assets/chemical-slime.webp";
  const vectors = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  let tier = "anonymous";
  let levelId = 1;
  let grid = new Uint8Array(COLS * ROWS);
  let territory = new Uint8Array(CAPTURE_COLS * CAPTURE_ROWS);
  let blocked = new Uint8Array(CAPTURE_COLS * CAPTURE_ROWS);
  let trail = new Set();
  let trailPath = [];
  let claimedRegions = [];
  let territoryVisualPath = new Path2D();
  let roseVisualPath = new Path2D();
  let slimes = [];
  let player = { x: START_X, y: START_Y };
  let playerCell = { x: 0, y: 0 };
  let moving = false;
  let heading = { x: 0, y: -1 };
  let status = "ready";
  let pauseStartedAt = 0;
  let camera = { x: START_X + 0.5 - VIEW_COLS / 2, y: START_Y + 0.5 - VIEW_ROWS / 2 };
  let rotation = 0;
  let lastFrameTime = performance.now();
  let lastMovementTime = performance.now();
  let lastSlimeTime = performance.now();
  let reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let pointerStart = null;
  let completed = new Set();

  const $ = (selector) => document.querySelector(selector);
  const levelList = $("#level-list");
  const overlay = $("#overlay");
  const statusBadge = $("#status-badge");
  const progress = $(".progress-track");

  function randomFor(seed) {
    let value = seed >>> 0;
    return () => {
      value = (value * 1664525 + 1013904223) >>> 0;
      return value / 4294967296;
    };
  }

  function createGrid(level) {
    const next = new Uint8Array(COLS * ROWS);
    for (let y = START_MIN_Y; y <= START_MAX_Y; y += 1) {
      for (let x = START_MIN_X; x <= START_MAX_X; x += 1) next[y * COLS + x] = 1;
    }
    const random = randomFor(level.seed);
    let placed = 0;
    let attempts = 0;
    while (placed < level.rocks && attempts < 6000) {
      attempts += 1;
      const x = level.id === 1 ? 34 + Math.floor(random() * (COLS - 36)) : 2 + Math.floor(random() * (COLS - 4));
      const y = 2 + Math.floor(random() * (ROWS - 4));
      const index = y * COLS + x;
      const nearStart = x >= START_MIN_X - 3 && x <= START_MAX_X + 3 && y >= START_MIN_Y - 3 && y <= START_MAX_Y + 3;
      if (!nearStart && next[index] === 0 && terrainTypeAt({ x, y }, level) === "field") {
        next[index] = 2 + (placed % rockImages.length);
        placed += 1;
      }
    }
    return next;
  }

  function isRockCell(value) {
    return value >= 2 && value < 2 + rockImages.length;
  }

  function worldToCapture(point) {
    return {
      x: Math.max(0, Math.min(CAPTURE_COLS - 1, Math.floor((point.x + 0.5) * CAPTURE_SCALE))),
      y: Math.max(0, Math.min(CAPTURE_ROWS - 1, Math.floor((point.y + 0.5) * CAPTURE_SCALE))),
    };
  }

  function captureCellCenter(x, y) {
    return {
      x: (x + 0.5) / CAPTURE_SCALE - 0.5,
      y: (y + 0.5) / CAPTURE_SCALE - 0.5,
    };
  }

  function isInsideEllipse(point, ellipse) {
    const dx = point.x - ellipse.x;
    const dy = point.y - ellipse.y;
    const cosine = Math.cos(-(ellipse.rotation || 0));
    const sine = Math.sin(-(ellipse.rotation || 0));
    const localX = dx * cosine - dy * sine;
    const localY = dx * sine + dy * cosine;
    return (localX * localX) / (ellipse.radiusX * ellipse.radiusX)
      + (localY * localY) / (ellipse.radiusY * ellipse.radiusY) <= 1;
  }

  function isPlayableShape(point, level) {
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

  function terrainTypeAt(point, level = levels[levelId - 1]) {
    if ((level.lakes || []).some((lake) => isInsideEllipse(point, lake))) return "water";
    if (!isPlayableShape(point, level) || (level.roseBeds || []).some((bed) => isInsideEllipse(point, bed))) return "rose";
    return "field";
  }

  function isInsideLake(point, level = levels[levelId - 1]) {
    return (level.lakes || []).some((lake) => isInsideEllipse(point, lake));
  }

  function createCaptureState(activeGrid, level) {
    const nextTerritory = new Uint8Array(CAPTURE_COLS * CAPTURE_ROWS);
    const nextBlocked = new Uint8Array(CAPTURE_COLS * CAPTURE_ROWS);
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
          nextTerritory[index] = 1;
        }
        const terrain = terrainTypeAt(point, level);
        if (terrain === "water") {
          nextBlocked[index] = 2;
          nextTerritory[index] = 0;
          lakeExcluded += 1;
        } else if (terrain === "rose") {
          nextBlocked[index] = 3;
          nextTerritory[index] = 0;
          roseExcluded += 1;
        }
      }
    }

    for (let rockY = 0; rockY < ROWS; rockY += 1) {
      for (let rockX = 0; rockX < COLS; rockX += 1) {
        if (!isRockCell(activeGrid[rockY * COLS + rockX])) continue;
        const min = worldToCapture({ x: rockX - ROCK_COLLISION_RADIUS, y: rockY - ROCK_COLLISION_RADIUS });
        const max = worldToCapture({ x: rockX + ROCK_COLLISION_RADIUS, y: rockY + ROCK_COLLISION_RADIUS });
        for (let y = min.y; y <= max.y; y += 1) {
          for (let x = min.x; x <= max.x; x += 1) {
            const point = captureCellCenter(x, y);
            if (Math.hypot(point.x - rockX, point.y - rockY) <= ROCK_COLLISION_RADIUS) {
              const index = y * CAPTURE_COLS + x;
              nextBlocked[index] = 1;
              nextTerritory[index] = 0;
            }
          }
        }
      }
    }
    return { territory: nextTerritory, blocked: nextBlocked, lakeExcluded, roseExcluded };
  }

  function percentOwned() {
    let owned = 0;
    let available = 0;
    territory.forEach((cell, index) => {
      if (blocked[index] === 0) {
        available += 1;
        if (cell === 1) owned += 1;
      } else if (blocked[index] === 2) {
        available += 1;
        owned += 1;
      }
    });
    return Math.round((owned / available) * 1000) / 10;
  }

  function distanceToSegment(point, start, end) {
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const lengthSquared = dx * dx + dy * dy;
    if (lengthSquared < 0.000001) return Math.hypot(point.x - start.x, point.y - start.y);
    const projection = Math.max(0, Math.min(1, ((point.x - start.x) * dx + (point.y - start.y) * dy) / lengthSquared));
    return Math.hypot(point.x - (start.x + dx * projection), point.y - (start.y + dy * projection));
  }

  function touchesOwnTrail(point, path, tip) {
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

  function distanceToTrail(point, path, tip) {
    if (!path.length) return Number.POSITIVE_INFINITY;
    let nearestDistance = Number.POSITIVE_INFINITY;
    let segmentEnd = tip;
    for (let index = path.length - 1; index >= 0; index -= 1) {
      const segmentStart = path[index];
      nearestDistance = Math.min(nearestDistance, distanceToSegment(point, segmentStart, segmentEnd));
      segmentEnd = segmentStart;
    }
    return nearestDistance;
  }

  function normalizeClaimedPath(path) {
    let twiceArea = 0;
    path.forEach((point, index) => {
      const next = path[(index + 1) % path.length];
      twiceArea += point.x * next.y - next.x * point.y;
    });
    return twiceArea < 0 ? [...path].reverse() : path;
  }

  function rebuildTerritoryVisualPath() {
    const nextPath = new Path2D();
    let ownedCells = 0;
    for (let y = 0; y < CAPTURE_ROWS; y += 1) {
      let x = 0;
      while (x < CAPTURE_COLS) {
        while (x < CAPTURE_COLS && territory[y * CAPTURE_COLS + x] !== 1) x += 1;
        const runStart = x;
        while (x < CAPTURE_COLS && territory[y * CAPTURE_COLS + x] === 1) x += 1;
        if (x === runStart) continue;
        ownedCells += x - runStart;
        nextPath.rect(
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
        if (index === 0) nextPath.moveTo(x, y);
        else nextPath.lineTo(x, y);
      });
      nextPath.closePath();
    });
    territoryVisualPath = nextPath;
    canvas.dataset.visualOwnedCells = String(ownedCells);
    canvas.dataset.ownedPercentSnapshot = String(percentOwned());
    canvas.dataset.ownershipRenderer = "capture-mask";
  }

  function rebuildRoseVisualPath() {
    const nextPath = new Path2D();
    let roseCells = 0;
    for (let y = 0; y < CAPTURE_ROWS; y += 1) {
      let x = 0;
      while (x < CAPTURE_COLS) {
        while (x < CAPTURE_COLS && blocked[y * CAPTURE_COLS + x] !== 3) x += 1;
        const runStart = x;
        while (x < CAPTURE_COLS && blocked[y * CAPTURE_COLS + x] === 3) x += 1;
        if (x === runStart) continue;
        roseCells += x - runStart;
        nextPath.rect(
          (runStart / CAPTURE_SCALE - 0.5) * CELL,
          (y / CAPTURE_SCALE - 0.5) * CELL,
          ((x - runStart) / CAPTURE_SCALE) * CELL,
          CELL / CAPTURE_SCALE + 0.35,
        );
      }
    }
    roseVisualPath = nextPath;
    canvas.dataset.roseExcludedCells = String(roseCells);
  }

  function pointIsBlocked(point) {
    if (point.x < 0.75 || point.x > COLS - 1.75 || point.y < 0.75 || point.y > ROWS - 1.75) return true;
    const cell = worldToCapture(point);
    return blocked[cell.y * CAPTURE_COLS + cell.x] !== 0;
  }

  function createSlimes(level) {
    const random = randomFor(level.seed + 1777);
    const preferred = [
      { x: 37, y: 20, vx: -0.72, vy: 0.24 }, { x: 21, y: 9, vx: 0.54, vy: 0.68 },
      { x: 45, y: 31, vx: -0.62, vy: -0.5 }, { x: 12, y: 29, vx: 0.72, vy: -0.36 },
      { x: 50, y: 17, vx: -0.74, vy: 0.3 },
    ];
    const next = [];
    for (let index = 0; index < (level.slimeCount || 0); index += 1) {
      let candidate = preferred[index % preferred.length];
      let attempts = 0;
      while ((pointIsBlocked(candidate) || Math.hypot(candidate.x - START_X, candidate.y - START_Y) < 6) && attempts < 300) {
        candidate = {
          x: 3 + random() * (COLS - 6), y: 3 + random() * (ROWS - 6),
          vx: (random() - 0.5) * 1.7, vy: (random() - 0.5) * 1.7,
        };
        attempts += 1;
      }
      const length = Math.max(0.2, Math.hypot(candidate.vx, candidate.vy));
      next.push({
        x: candidate.x, y: candidate.y,
        vx: candidate.vx / length * (0.72 + index * 0.07),
        vy: candidate.vy / length * (0.72 + index * 0.07),
        radius: 0.72 + (index % 2) * 0.08,
        phase: random() * Math.PI * 2,
      });
    }
    return next;
  }

  function updateSlimes(time) {
    const deltaSeconds = Math.max(0, Math.min(0.05, (time - lastSlimeTime) / 1000));
    lastSlimeTime = time;
    if (status !== "playing") return;
    for (const slime of slimes) {
      let nextX = slime.x + slime.vx * deltaSeconds;
      let nextY = slime.y + slime.vy * deltaSeconds;
      if (pointIsBlocked({ x: nextX, y: slime.y })) {
        slime.vx *= -1;
        nextX = slime.x + slime.vx * deltaSeconds;
      }
      if (pointIsBlocked({ x: slime.x, y: nextY })) {
        slime.vy *= -1;
        nextY = slime.y + slime.vy * deltaSeconds;
      }
      if (!pointIsBlocked({ x: nextX, y: nextY })) {
        slime.x = nextX;
        slime.y = nextY;
      } else {
        const turn = 0.45 + (slime.phase % 0.6);
        const vx = slime.vx;
        slime.vx = -slime.vy * turn;
        slime.vy = vx / turn;
      }
      if (Math.hypot(slime.x - player.x, slime.y - player.y) < slime.radius + 0.48) {
        crash("Chemical slime touched the tractor. Press R or choose Try again.");
        return;
      }
      if (trail.size && distanceToTrail(slime, trailPath, player) < slime.radius + TRAIL_COLLISION_RADIUS) {
        crash("Chemical slime dissolved the tractor's active trail. Press R or choose Try again.");
        return;
      }
    }
    canvas.dataset.slimePositions = slimes.map((slime) => `${slime.x.toFixed(2)},${slime.y.toFixed(2)}`).join(";");
  }

  function updateProgress() {
    const value = percentOwned();
    $("#percent-copy").textContent = `${value.toFixed(1)}%`;
    $("#progress-fill").style.width = `${Math.min(100, value / GOAL * 100)}%`;
    progress.setAttribute("aria-valuenow", String(Math.min(value, GOAL)));
    return value;
  }

  function announce(copy) {
    $("#announcement").textContent = copy;
  }

  function setStatus(next) {
    status = next;
    const label = { ready: "Ready", playing: "In field", paused: "Paused", crashed: "Tractor stopped", won: "Harvest complete" }[next];
    statusBadge.textContent = label;
    statusBadge.className = `status-badge status-${next}`;
    $("#pause-button").disabled = ["ready", "crashed", "won"].includes(next);
    $("#pause-button").textContent = next === "paused" ? "Resume" : "Pause";
  }

  function showOverlay(kicker, title, copy, button) {
    $("#overlay-kicker").textContent = kicker;
    $("#overlay-title").textContent = title;
    $("#overlay-copy").textContent = copy;
    const overlayButton = $("#overlay-button");
    overlayButton.textContent = button;
    overlayButton.className = "primary-button";
    $("#level-completion-message").hidden = true;
    $("#overlay-panel").classList.remove("completion-panel");
    overlay.classList.remove("completion-overlay");
    overlay.hidden = false;
    overlay.style.display = "grid";
  }

  function hideOverlay() {
    overlay.hidden = true;
    overlay.style.display = "none";
  }

  function resetLevel() {
    const level = levels[levelId - 1];
    grid = createGrid(level);
    const captureState = createCaptureState(grid, level);
    territory = captureState.territory;
    blocked = captureState.blocked;
    trail = new Set();
    trailPath = [];
    claimedRegions = [];
    rebuildRoseVisualPath();
    slimes = createSlimes(level);
    player = { x: START_X, y: START_Y };
    playerCell = worldToCapture(player);
    moving = false;
    heading = { x: 0, y: -1 };
    canvas.dataset.headingX = "0";
    canvas.dataset.headingY = "-1";
    canvas.dataset.lakeExcludedCells = String(captureState.lakeExcluded);
    canvas.dataset.lakeClaimedCells = String(captureState.lakeExcluded);
    canvas.dataset.roseExcludedCells = String(captureState.roseExcluded);
    canvas.dataset.levelId = String(level.id);
    canvas.dataset.landscape = level.landscape;
    canvas.dataset.rockCount = String(level.rocks);
    canvas.dataset.lakeCount = String(level.lakes.length);
    canvas.dataset.slimeCount = String(slimes.length);
    canvas.dataset.slimePositions = slimes.map((slime) => `${slime.x.toFixed(2)},${slime.y.toFixed(2)}`).join(";");
    canvas.dataset.claimedRegions = "0";
    canvas.dataset.claimWinding = "none";
    rebuildTerritoryVisualPath();
    pauseStartedAt = 0;
    camera = {
      x: Math.max(0, Math.min(COLS - VIEW_COLS, START_X + 0.5 - VIEW_COLS / 2)),
      y: Math.max(0, Math.min(ROWS - VIEW_ROWS, START_Y + 0.5 - VIEW_ROWS / 2)),
    };
    rotation = 0;
    lastFrameTime = performance.now();
    lastMovementTime = performance.now();
    lastSlimeTime = performance.now();
    setStatus("ready");
    $("#level-number").textContent = `Level ${level.id}`;
    $("#level-title").textContent = level.title;
    $("#crop-name").textContent = level.crop[0];
    showOverlay(`Level ${level.id}`, "Ready to cultivate?", "Use arrows or WASD, move your mouse over the field to steer freely, swipe, or tap a direction below.", "Start tractor");
    const startingPercent = updateProgress();
    canvas.dataset.startingOwnedPercent = String(startingPercent);
    announce(`Level ${level.id}. ${level.title}. Choose a direction or point on the field to begin.`);
    renderLevels();
    draw(performance.now());
  }

  function capture(endpoint) {
    const capturedPath = normalizeClaimedPath([...trailPath, { ...endpoint }]);
    if (capturedPath.length > 2) {
      claimedRegions.push(capturedPath);
      canvas.dataset.claimWinding = "clockwise";
    }
    trail.forEach((index) => { territory[index] = 1; });
    const outside = new Uint8Array(territory.length);
    const queue = new Int32Array(territory.length);
    let head = 0;
    let tail = 0;
    const enqueue = (x, y) => {
      const index = y * CAPTURE_COLS + x;
      if (territory[index] === 0 && blocked[index] === 0 && outside[index] === 0) {
        outside[index] = 1;
        queue[tail++] = index;
      }
    };
    for (let x = 0; x < CAPTURE_COLS; x += 1) { enqueue(x, 0); enqueue(x, CAPTURE_ROWS - 1); }
    for (let y = 1; y < CAPTURE_ROWS - 1; y += 1) { enqueue(0, y); enqueue(CAPTURE_COLS - 1, y); }
    if (levels[levelId - 1].fieldShape) {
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
      const index = queue[head++];
      const x = index % CAPTURE_COLS;
      const y = Math.floor(index / CAPTURE_COLS);
      if (x > 0) enqueue(x - 1, y);
      if (x < CAPTURE_COLS - 1) enqueue(x + 1, y);
      if (y > 0) enqueue(x, y - 1);
      if (y < CAPTURE_ROWS - 1) enqueue(x, y + 1);
    }
    territory.forEach((cell, index) => {
      if (cell === 0 && blocked[index] === 0 && outside[index] === 0) territory[index] = 1;
    });
    rebuildTerritoryVisualPath();
    trail.clear();
    trailPath = [];
    canvas.dataset.claimedRegions = String(claimedRegions.length);
    const value = updateProgress();
    if (value >= GOAL) win(value);
    else announce(`${value.toFixed(1)} percent claimed. Keep going.`);
  }

  function crash(message) {
    moving = false;
    setStatus("crashed");
    announce(message);
    showOverlay("Route interrupted", "Back to the barn.", message, "Try again");
  }

  function win(value) {
    setStatus("won");
    completed.add(levelId);
    localStorage.setItem(`fieldlines-progress-${tier}`, JSON.stringify([...completed]));
    renderLevels();
    announce(`Harvest complete. You claimed ${value.toFixed(1)} percent of the field.`);
    showOverlay("Level complete", "That field is yours.", `You claimed ${value.toFixed(1)} percent of the field.`, levelId < tierLimits[tier] ? "Play next level" : "Play again");
    $("#level-completion-message").hidden = false;
    $("#overlay-panel").classList.add("completion-panel");
    $("#overlay-button").className = "secondary-button";
    overlay.classList.add("completion-overlay");
  }

  function steer(vector) {
    if (["crashed", "won"].includes(status)) return;
    const length = Math.hypot(vector.x, vector.y);
    if (length < 0.001) return;
    heading = { x: vector.x / length, y: vector.y / length };
    canvas.dataset.headingX = heading.x.toFixed(3);
    canvas.dataset.headingY = heading.y.toFixed(3);
    if (status === "ready") {
      moving = true;
      const startedAt = performance.now();
      lastMovementTime = startedAt;
      lastFrameTime = startedAt;
      setStatus("playing");
      hideOverlay();
      announce("Tractor moving. Move your mouse anywhere over the field to steer freely.");
    }
  }

  function chooseDirection(next) {
    const [x, y] = vectors[next];
    steer({ x, y });
  }

  function advanceMovement(time) {
    if (status !== "playing" || !moving) {
      lastMovementTime = time;
      return;
    }
    const level = levels[levelId - 1];
    const previousTime = lastMovementTime || time;
    const deltaTime = Math.max(0, Math.min(50, time - previousTime));
    lastMovementTime = time;
    const distance = (1000 / level.moveMs) * SPEED_MULTIPLIER * (deltaTime / 1000);
    const steps = Math.max(1, Math.ceil(distance / 0.08));
    const stepDistance = distance / steps;

    for (let step = 0; step < steps; step += 1) {
      const current = player;
      const candidate = {
        x: current.x + heading.x * stepDistance,
        y: current.y + heading.y * stepDistance,
      };
      if (candidate.x < 0 || candidate.x > COLS - 1 || candidate.y < 0 || candidate.y > ROWS - 1) {
        crash("You reached the fence. Press R or choose Try again.");
        return;
      }

      if (isInsideLake(candidate)) {
        crash("The tractor drove into the lake. Press R or choose Try again.");
        return;
      }

      if (slimes.some((slime) => Math.hypot(candidate.x - slime.x, candidate.y - slime.y) < slime.radius + 0.48)) {
        crash("Chemical slime touched the tractor. Press R or choose Try again.");
        return;
      }

      const rockMinX = Math.max(0, Math.floor(candidate.x - 1));
      const rockMaxX = Math.min(COLS - 1, Math.ceil(candidate.x + 1));
      const rockMinY = Math.max(0, Math.floor(candidate.y - 1));
      const rockMaxY = Math.min(ROWS - 1, Math.ceil(candidate.y + 1));
      for (let rockY = rockMinY; rockY <= rockMaxY; rockY += 1) {
        for (let rockX = rockMinX; rockX <= rockMaxX; rockX += 1) {
          if (isRockCell(grid[rockY * COLS + rockX])
            && Math.hypot(candidate.x - rockX, candidate.y - rockY) < ROCK_COLLISION_RADIUS) {
            crash("The tractor hit a rock. Press R or choose Try again.");
            return;
          }
        }
      }

      if (trail.size && touchesOwnTrail(candidate, trailPath, current)) {
        crash("The tractor crossed its own furrow. Press R or choose Try again.");
        return;
      }

      const nextCell = worldToCapture(candidate);
      if (nextCell.x !== playerCell.x || nextCell.y !== playerCell.y) {
        const enteredCells = [];
        if (nextCell.x !== playerCell.x && nextCell.y !== playerCell.y) {
          enteredCells.push(
            Math.abs(heading.x) >= Math.abs(heading.y)
              ? { x: nextCell.x, y: playerCell.y }
              : { x: playerCell.x, y: nextCell.y },
          );
        }
        enteredCells.push(nextCell);

        for (const cell of enteredCells) {
          if (cell.x < 0 || cell.x >= CAPTURE_COLS || cell.y < 0 || cell.y >= CAPTURE_ROWS) {
            crash("You reached the fence. Press R or choose Try again.");
            return;
          }
          const index = cell.y * CAPTURE_COLS + cell.x;
          if (blocked[index] !== 0) {
            const message = blocked[index] === 2
              ? "The tractor drove into the lake. Press R or choose Try again."
              : blocked[index] === 3
                ? "The tractor drove into the rose beds. Press R or choose Try again."
                : "The tractor hit a rock. Press R or choose Try again.";
            crash(message);
            return;
          }
        }

        for (const cell of enteredCells) {
          const index = cell.y * CAPTURE_COLS + cell.x;
          if (territory[index] === 0) {
            if (trail.size === 0) trailPath = [{ ...current }];
            trail.add(index);
          } else if (territory[index] === 1 && trail.size) {
            capture(candidate);
          }
          playerCell = cell;
          if (status !== "playing") return;
        }
      }

      player = candidate;
      if (trail.size) {
        const lastPoint = trailPath[trailPath.length - 1];
        if (!lastPoint || Math.hypot(candidate.x - lastPoint.x, candidate.y - lastPoint.y) >= 0.12) {
          trailPath.push({ ...candidate });
        }
      }
    }
  }

  function togglePause() {
    if (status === "playing") {
      pauseStartedAt = performance.now();
      setStatus("paused");
      announce("Game paused.");
    } else if (status === "paused") {
      const resumedAt = performance.now();
      lastFrameTime = resumedAt;
      lastMovementTime = resumedAt;
      setStatus("playing");
      announce("Game resumed.");
    }
  }

  function drawRock(x, y, cellX, cellY, variant) {
    const rockImage = rockImages[variant];
    if (rockImage?.complete && rockImage.naturalWidth) {
      const variation = Math.abs((cellX * 73856093) ^ (cellY * 19349663));
      const scale = 0.92 + (variation % 5) * 0.025;
      const angle = ((variation % 9) - 4) * 0.035;
      const size = ROCK_RENDER_SIZE * scale;
      ctx.save();
      ctx.translate(x + CELL / 2, y + CELL / 2 + 1);
      ctx.rotate(angle);
      ctx.shadowColor = "oklch(0.12 0.025 70 / 0.46)";
      ctx.shadowBlur = 4;
      ctx.shadowOffsetY = 3;
      ctx.drawImage(rockImage, -size / 2, -size / 2, size, size);
      ctx.restore();
      return;
    }
    ctx.beginPath();
    ctx.moveTo(x + 5, y + 15); ctx.lineTo(x + 9, y + 6); ctx.lineTo(x + 19, y + 3);
    ctx.lineTo(x + 27, y + 10); ctx.lineTo(x + 29, y + 20); ctx.lineTo(x + 21, y + 28);
    ctx.lineTo(x + 10, y + 26); ctx.closePath();
    ctx.fillStyle = "oklch(0.43 0.025 65)"; ctx.fill();
    ctx.strokeStyle = "oklch(0.26 0.02 60)"; ctx.lineWidth = 2; ctx.stroke();
  }

  function drawCultivatedLayer(crop, firstX, lastX, firstY, lastY) {
    if (claimedRegions.length) {
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.strokeStyle = "oklch(0.39 0.105 51)";
      ctx.lineWidth = 18;
      claimedRegions.forEach((region) => {
        ctx.beginPath();
        region.forEach((point, index) => {
          const x = (point.x + 0.5 - camera.x) * CELL;
          const y = (point.y + 0.5 - camera.y) * CELL;
          if (index === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.closePath();
        ctx.stroke();
      });
      ctx.restore();
    }

    ctx.save();
    ctx.translate(-camera.x * CELL, -camera.y * CELL);
    ctx.clip(territoryVisualPath);
    ctx.translate(camera.x * CELL, camera.y * CELL);

    const useCornTexture = cultivatedCorn.complete && cultivatedCorn.naturalWidth;
    if (useCornTexture) {
      const textureCells = 8;
      const sourceWidth = cultivatedCorn.naturalWidth / textureCells;
      const sourceHeight = cultivatedCorn.naturalHeight / textureCells;
      for (let y = firstY; y <= lastY; y += 1) {
        for (let x = firstX; x <= lastX; x += 1) {
          ctx.drawImage(
            cultivatedCorn,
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
      ctx.fillStyle = crop[3];
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.strokeStyle = crop[4];
      ctx.globalAlpha = 0.34;
      ctx.lineWidth = 2;
      for (let x = firstX; x <= lastX; x += 1) {
        const px = (x - camera.x) * CELL;
        ctx.beginPath();
        ctx.moveTo(px + 8, 0); ctx.lineTo(px + 8, canvas.height);
        ctx.moveTo(px + 24, 0); ctx.lineTo(px + 24, canvas.height);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  function drawRoseTerrain(firstX, lastX, firstY, lastY) {
    if (!roseField.complete || !roseField.naturalWidth) return;
    ctx.save();
    ctx.translate(-camera.x * CELL, -camera.y * CELL);
    ctx.clip(roseVisualPath);
    ctx.translate(camera.x * CELL, camera.y * CELL);
    const tileCells = 4;
    const startX = Math.floor(firstX / tileCells) * tileCells;
    const startY = Math.floor(firstY / tileCells) * tileCells;
    for (let y = startY; y <= lastY; y += tileCells) {
      for (let x = startX; x <= lastX; x += tileCells) {
        ctx.drawImage(roseField, (x - camera.x) * CELL, (y - camera.y) * CELL, tileCells * CELL + 1, tileCells * CELL + 1);
      }
    }
    ctx.restore();
  }

  function drawLakes(time) {
    const level = levels[levelId - 1];
    (level.lakes || []).forEach((lake, lakeIndex) => {
    const centerX = (lake.x + 0.5 - camera.x) * CELL;
    const centerY = (lake.y + 0.5 - camera.y) * CELL;
    const radiusX = lake.radiusX * CELL;
    const radiusY = lake.radiusY * CELL;
    ctx.save();
    ctx.translate(centerX, centerY);
    ctx.rotate(lake.rotation || 0);
    ctx.shadowColor = "oklch(0.13 0.035 80 / 0.34)";
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 5;
    ctx.beginPath();
    ctx.ellipse(0, 0, radiusX + 11, radiusY + 11, 0, 0, Math.PI * 2);
    ctx.fillStyle = "oklch(0.31 0.055 77)";
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.beginPath();
    ctx.ellipse(0, 0, radiusX + 6, radiusY + 6, 0, 0, Math.PI * 2);
    ctx.fillStyle = "oklch(0.49 0.075 104)";
    ctx.fill();
    const waveTime = reducedMotion ? 0 : time / 1000;
    const highlightDrift = Math.sin(waveTime * 0.36) * radiusX * 0.025;
    const water = ctx.createRadialGradient(-radiusX * 0.34 + highlightDrift, -radiusY * 0.38, 3, 0, 0, radiusX * 1.05);
    water.addColorStop(0, "oklch(0.82 0.075 205)");
    water.addColorStop(0.38, "oklch(0.68 0.105 215)");
    water.addColorStop(0.76, "oklch(0.53 0.125 226)");
    water.addColorStop(1, "oklch(0.38 0.105 235)");
    ctx.beginPath();
    ctx.ellipse(0, 0, radiusX, radiusY, 0, 0, Math.PI * 2);
    ctx.fillStyle = water;
    ctx.fill();
    ctx.strokeStyle = "oklch(0.84 0.06 201 / 0.58)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, 0, radiusX - 2, radiusY - 2, 0, 0, Math.PI * 2);
    ctx.clip();
    const surfaceLight = ctx.createRadialGradient(-radiusX * 0.42, -radiusY * 0.48, 0, -radiusX * 0.42, -radiusY * 0.48, radiusX * 0.72);
    surfaceLight.addColorStop(0, "oklch(0.98 0.025 200 / 0.25)");
    surfaceLight.addColorStop(0.52, "oklch(0.92 0.04 205 / 0.08)");
    surfaceLight.addColorStop(1, "oklch(0.8 0.06 215 / 0)");
    ctx.fillStyle = surfaceLight;
    ctx.fillRect(-radiusX, -radiusY, radiusX * 2, radiusY * 2);
    ctx.strokeStyle = "oklch(0.96 0.035 201)";
    ctx.lineWidth = 1.35;
    ctx.lineCap = "round";
    for (let index = 0; index < 7; index += 1) {
      const phase = waveTime * 0.2 + index * 0.83 + lakeIndex * 0.61;
      const bandY = (-0.62 + index * 0.205) * radiusY
        + Math.sin(waveTime * 0.42 + index * 1.31) * radiusY * 0.025;
      const center = Math.sin(phase) * radiusX * 0.16;
      const halfWidth = radiusX * (0.18 + (index % 3) * 0.055);
      const lift = radiusY * (0.018 + (index % 2) * 0.008);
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
  }

  function drawSlimes(time) {
    slimes.forEach((slime) => {
      const x = (slime.x + 0.5 - camera.x) * CELL;
      const y = (slime.y + 0.5 - camera.y) * CELL;
      const wobble = reducedMotion ? 0 : Math.sin(time * 0.004 + slime.phase);
      const pulse = reducedMotion ? 0 : Math.sin(time * 0.0062 + slime.phase * 1.7);
      const size = slime.radius * CELL * 2.65;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(wobble * 0.075);
      ctx.scale(1 + wobble * 0.08, 1 - wobble * 0.055 + pulse * 0.025);
      ctx.shadowColor = "oklch(0.3 0.18 310 / 0.34)";
      ctx.shadowBlur = 12;
      ctx.shadowOffsetY = 5;
      if (chemicalSlime.complete && chemicalSlime.naturalWidth) {
        ctx.drawImage(chemicalSlime, -size / 2, -size / 2, size, size);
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
  }

  function draw(time) {
    const crop = levels[levelId - 1].crop;
    const visualPlayer = player;
    const deltaTime = Math.min(50, Math.max(0, time - lastFrameTime));
    lastFrameTime = time;
    const cameraTarget = {
      x: Math.max(0, Math.min(COLS - VIEW_COLS, visualPlayer.x + 0.5 - VIEW_COLS / 2)),
      y: Math.max(0, Math.min(ROWS - VIEW_ROWS, visualPlayer.y + 0.5 - VIEW_ROWS / 2)),
    };
    const cameraEase = reducedMotion || status === "ready" ? 1 : 1 - Math.exp(-deltaTime / 85);
    camera.x += (cameraTarget.x - camera.x) * cameraEase;
    camera.y += (cameraTarget.y - camera.y) * cameraEase;

    const wantedRotation = Math.atan2(heading.y, heading.x) + Math.PI / 2;
    const shortestTurn = Math.atan2(Math.sin(wantedRotation - rotation), Math.cos(wantedRotation - rotation));
    const rotationEase = reducedMotion ? 1 : 1 - Math.exp(-deltaTime / 60);
    rotation += shortestTurn * rotationEase;

    ctx.fillStyle = crop[1];
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const firstX = Math.max(0, Math.floor(camera.x) - 1);
    const lastX = Math.min(COLS - 1, Math.ceil(camera.x + VIEW_COLS) + 1);
    const firstY = Math.max(0, Math.floor(camera.y) - 1);
    const lastY = Math.min(ROWS - 1, Math.ceil(camera.y + VIEW_ROWS) + 1);
    for (let y = firstY; y <= lastY; y += 1) {
      for (let x = firstX; x <= lastX; x += 1) {
        const px = (x - camera.x) * CELL;
        const py = (y - camera.y) * CELL;
        const useUnclaimedTexture = unclaimedField.complete && unclaimedField.naturalWidth;
        if (useUnclaimedTexture) {
          const textureCells = 8;
          const sourceWidth = unclaimedField.naturalWidth / textureCells;
          const sourceHeight = unclaimedField.naturalHeight / textureCells;
          ctx.drawImage(
            unclaimedField,
            (x % textureCells) * sourceWidth,
            (y % textureCells) * sourceHeight,
            sourceWidth,
            sourceHeight,
            px,
            py,
            CELL + 0.75,
            CELL + 0.75,
          );
          ctx.strokeStyle = "oklch(0.34 0.09 137 / 0.36)";
        } else {
          ctx.strokeStyle = crop[2];
        }
        if (!useUnclaimedTexture) {
          ctx.globalAlpha = 0.34; ctx.lineWidth = 2; ctx.beginPath();
          ctx.moveTo(px + 8, py); ctx.lineTo(px + 8, py + CELL);
          ctx.moveTo(px + 24, py); ctx.lineTo(px + 24, py + CELL); ctx.stroke(); ctx.globalAlpha = 1;
        }
      }
    }

    drawCultivatedLayer(crop, firstX, lastX, firstY, lastY);
    drawRoseTerrain(firstX, lastX, firstY, lastY);
    drawLakes(status === "paused" ? pauseStartedAt : time);

    for (let y = firstY; y <= lastY; y += 1) {
      for (let x = firstX; x <= lastX; x += 1) {
        const cell = grid[y * COLS + x];
        if (isRockCell(cell)) drawRock((x - camera.x) * CELL, (y - camera.y) * CELL, x, y, cell - 2);
      }
    }

    if (trailPath.length) {
      const points = trail.size ? [...trailPath, visualPlayer] : trailPath;
      const screenPoints = points.map((trailPoint) => {
        return {
          x: (trailPoint.x + 0.5 - camera.x) * CELL,
          y: (trailPoint.y + 0.5 - camera.y) * CELL,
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

    drawSlimes(status === "paused" ? pauseStartedAt : time);

    ctx.strokeStyle = "oklch(0.22 0.06 145 / 0.55)";
    ctx.lineWidth = 6;
    ctx.strokeRect(-camera.x * CELL + 3, -camera.y * CELL + 3, COLS * CELL - 6, ROWS * CELL - 6);
    ctx.save();
    ctx.translate((visualPlayer.x + 0.5 - camera.x) * CELL, (visualPlayer.y + 0.5 - camera.y) * CELL);
    ctx.rotate(rotation);
    ctx.shadowColor = "oklch(0.12 0 0 / 0.38)"; ctx.shadowBlur = 4; ctx.shadowOffsetY = 3;
    if (tractor.complete) ctx.drawImage(tractor, -25, -35, 50, 70);
    else { ctx.fillStyle = "oklch(0.48 0.17 142)"; ctx.fillRect(-13, -20, 26, 40); }
    ctx.restore();
    if (status === "paused") { ctx.fillStyle = "oklch(0.1 0 0 / 0.54)"; ctx.fillRect(0, 0, canvas.width, canvas.height); }
  }

  function renderLevels() {
    const limit = tierLimits[tier];
    levelList.replaceChildren();
    levels.forEach((level) => {
      const locked = level.id > limit;
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.level = String(level.id);
      button.disabled = locked;
      button.className = `level-button${level.id === levelId ? " selected" : ""}${completed.has(level.id) ? " complete" : ""}`;
      button.innerHTML = `<span class="level-id">${level.id}</span><span class="level-meta"><strong>${level.title}</strong><small>${locked ? "Locked" : completed.has(level.id) ? "Complete" : level.crop[0]}</small></span><span class="level-state">${locked ? "🔒" : completed.has(level.id) ? "✓" : "→"}</span>`;
      button.addEventListener("click", () => { levelId = level.id; resetLevel(); });
      levelList.append(button);
    });
    $("#completion-count").textContent = `${completed.size}/${limit}`;
  }

  function selectTier(nextTier) {
    tier = nextTier;
    completed = new Set(JSON.parse(localStorage.getItem(`fieldlines-progress-${tier}`) || "[]"));
    document.querySelectorAll(".tier-button").forEach((button) => button.classList.toggle("active", button.dataset.tier === tier));
    if (levelId > tierLimits[tier]) levelId = 1;
    const copy = {
      anonymous: ["Guests can play the first 3 fields.", "Keep your harvest", "Create an account to save progress and open 7 more fields.", "Preview membership"],
      registered: ["Members can play all 10 fields.", "Full season unlocked", "All ten regenerative farming challenges are available.", "Replay level one"],
      subscriber: ["Subscribers can play the full season.", "", "", ""],
    }[tier];
    $("#access-summary").textContent = copy[0];
    $("#upgrade-title").textContent = copy[1];
    $("#upgrade-copy").textContent = copy[2];
    $("#upgrade-button").textContent = copy[3];
    $("#upgrade-note").hidden = tier !== "anonymous";
    resetLevel();
  }

  document.querySelectorAll(".tier-button").forEach((button) => button.addEventListener("click", () => selectTier(button.dataset.tier)));
  document.querySelectorAll("[data-direction]").forEach((button) => button.addEventListener("click", () => chooseDirection(button.dataset.direction)));
  $("#pause-button").addEventListener("click", togglePause);
  $("#restart-button").addEventListener("click", resetLevel);
  $("#upgrade-button").addEventListener("click", () => selectTier(tier === "anonymous" ? "registered" : "subscriber"));
  $("#overlay-button").addEventListener("click", () => {
    if (status === "crashed") resetLevel();
    else if (status === "won") {
      if (levelId < tierLimits[tier]) levelId += 1;
      resetLevel();
    } else chooseDirection("up");
  });

  function steerTowardPointer(event) {
    const bounds = canvas.getBoundingClientRect();
    const canvasX = ((event.clientX - bounds.left) / bounds.width) * canvas.width;
    const canvasY = ((event.clientY - bounds.top) / bounds.height) * canvas.height;
    const worldTarget = {
      x: canvasX / CELL + camera.x - 0.5,
      y: canvasY / CELL + camera.y - 0.5,
    };
    if (distanceToTrail(worldTarget, trailPath, player) <= TRAIL_POINTER_RADIUS) return;
    steer({ x: worldTarget.x - player.x, y: worldTarget.y - player.y });
  }

  canvas.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "touch") {
      canvas.setPointerCapture(event.pointerId);
      pointerStart = [event.clientX, event.clientY];
    } else {
      steerTowardPointer(event);
    }
  });
  $(".canvas-wrap").addEventListener("pointermove", (event) => {
    if (event.pointerType !== "touch" && status !== "ready") steerTowardPointer(event);
  });
  canvas.addEventListener("pointerup", (event) => {
    if (event.pointerType !== "touch") return;
    if (!pointerStart) return;
    const dx = event.clientX - pointerStart[0];
    const dy = event.clientY - pointerStart[1];
    pointerStart = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 16) return;
    chooseDirection(Math.abs(dx) > Math.abs(dy) ? dx > 0 ? "right" : "left" : dy > 0 ? "down" : "up");
  });
  canvas.addEventListener("pointercancel", () => {
    pointerStart = null;
  });
  window.addEventListener("keydown", (event) => {
    const keys = { ArrowUp: "up", w: "up", W: "up", ArrowDown: "down", s: "down", S: "down", ArrowLeft: "left", a: "left", A: "left", ArrowRight: "right", d: "right", D: "right" };
    if (keys[event.key]) { event.preventDefault(); chooseDirection(keys[event.key]); }
    else if (["p", "P", " "].includes(event.key)) { event.preventDefault(); togglePause(); }
    else if (["r", "R"].includes(event.key)) resetLevel();
  });
  const motionMedia = window.matchMedia("(prefers-reduced-motion: reduce)");
  motionMedia.addEventListener("change", (event) => { reducedMotion = event.matches; });
  tractor.addEventListener("load", () => draw(performance.now()));
  rockImages.forEach((image) => image.addEventListener("load", () => draw(performance.now())));
  cultivatedCorn.addEventListener("load", () => draw(performance.now()));
  unclaimedField.addEventListener("load", () => draw(performance.now()));

  function frame(time) {
    updateSlimes(time);
    advanceMovement(time);
    draw(time);
    requestAnimationFrame(frame);
  }

  selectTier("anonymous");
  requestAnimationFrame(frame);
})();
