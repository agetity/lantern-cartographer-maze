// Lantern Cartographer — game state, movement, oil, shards, doors and the
// run timer. The maze, renderer, minimap, input and audio live in their own
// modules; this file is the conductor.

import { LEVELS, OIL_PER_STEP, CAMPFIRE_REFILL, LANTERN_OUT_TIME_PENALTY, SCORE_PER_SHARD, SCORE_PER_LEVEL } from "./levels.js";
import { generateMaze, findPath, bfsDistances, DIRECTIONS } from "./maze-generator.js";
import { drawBoard, pixelToCell } from "./renderer.js";
import { drawMinimap, drawCompass } from "./minimap.js";
import { attachInput } from "./input.js";
import { sounds, toggleMute, isMuted } from "./audio.js";

const board = document.getElementById("board");
const boardCtx = board.getContext("2d");
const minimapCtx = document.getElementById("minimap").getContext("2d");
const compassCanvas = document.getElementById("compass");
const compassCtx = compassCanvas.getContext("2d");
const overlay = document.getElementById("overlay");
const overlayTitle = document.getElementById("overlay-title");
const overlayText = document.getElementById("overlay-text");
const overlayStats = document.getElementById("overlay-stats");
const overlayButton = document.getElementById("overlay-button");
const toast = document.getElementById("toast");

const params = new URLSearchParams(location.search);
const STEP_MS = 105;

const state = {
  mode: "intro", // intro | playing | paused | levelclear | won
  levelIndex: 0,
  seed: Number(params.get("seed")) || 20261212,
  maze: null,
  layout: null,
  player: { x: 0, y: 0, renderX: 0, renderY: 0, facing: { x: 1, y: 0 }, moving: false },
  moveQueue: [],
  pathQueue: [],
  anim: null,
  shardsGot: 0,
  shardsTotal: 0,
  keys: 0,
  oil: 0,
  oilMax: 1,
  gateOpen: false,
  elapsed: 0,
  moves: 0,
  totalShards: 0,
  levelsCleared: 0,
  lanternRadius: 3.2,
  lastFrame: performance.now(),
  toastTimer: 0,
};

function level() {
  return LEVELS[state.levelIndex];
}

function loadLevel(index, keepRun) {
  state.levelIndex = index;
  const def = level();
  state.maze = generateMaze(def, state.seed + index * 7919);
  state.player.x = state.maze.start.x;
  state.player.y = state.maze.start.y;
  state.player.renderX = state.player.x;
  state.player.renderY = state.player.y;
  state.player.facing = { x: 1, y: 0 };
  state.player.moving = false;
  state.moveQueue = [];
  state.pathQueue = [];
  state.anim = null;
  state.shardsGot = 0;
  state.shardsTotal = def.shards;
  state.keys = 0;
  state.oil = def.oil;
  state.oilMax = def.oil;
  state.gateOpen = false;
  if (!keepRun) {
    state.elapsed = 0;
    state.moves = 0;
    state.totalShards = 0;
    state.levelsCleared = 0;
  }
  markExplored();
  updateHud();
}

function markExplored() {
  const { maze, player } = state;
  const radius = 2.6;
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      if (Math.hypot(x - player.x, y - player.y) <= radius) maze.cells[y][x].explored = true;
    }
  }
}

function chartedPercent() {
  const { maze } = state;
  let explored = 0;
  for (const row of maze.cells) for (const c of row) if (c.explored) explored++;
  return Math.round((explored / (maze.cols * maze.rows)) * 100);
}

function showToast(text) {
  toast.textContent = text;
  toast.classList.add("show");
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => toast.classList.remove("show"), 2400);
}

function showOverlay(title, text, stats, buttonLabel) {
  overlayTitle.textContent = title;
  overlayText.textContent = text;
  overlayStats.textContent = stats || "";
  overlayButton.textContent = buttonLabel;
  overlay.classList.remove("hidden");
}

function hideOverlay() {
  overlay.classList.add("hidden");
}

function formatTime(seconds) {
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

function updateHud() {
  document.getElementById("hud-time").textContent = formatTime(state.elapsed);
  document.getElementById("hud-moves").textContent = String(state.moves);
  document.getElementById("hud-level").textContent = `${state.levelIndex + 1} / ${LEVELS.length}`;
  document.getElementById("hud-shards").textContent = `${state.shardsGot} / ${state.shardsTotal}`;
  document.getElementById("hud-keys").textContent = String(state.keys);
  document.getElementById("map-percent").textContent = `${chartedPercent()}% charted`;
  const oilShare = Math.max(0, state.oil / state.oilMax);
  const fill = document.getElementById("oil-fill");
  fill.style.width = `${Math.round(oilShare * 100)}%`;
  fill.classList.toggle("low", oilShare < 0.25);
  document.getElementById("oil-value").textContent = `${state.oil} steps`;
  document.getElementById("compass-detail").textContent = state.gateOpen
    ? "Open — run for the green gate!"
    : `Locked — ${state.shardsTotal - state.shardsGot} sun shard(s) still hidden`;
  document.getElementById("seed-value").textContent = String(state.seed);
}

function canEnter(cell) {
  return !cell.door || state.keys > 0;
}

// One logical step. Returns true when the cartographer actually moved.
// Used by the animation loop and by the demo staging below.
function applyStep(dir, quiet) {
  const { maze, player } = state;
  const here = maze.cells[player.y][player.x];
  const wallName = DIRECTIONS.find((d) => d.dx === dir.dx && d.dy === dir.dy).wall;
  player.facing = { x: dir.dx, y: dir.dy };
  if (here.walls[wallName]) {
    if (!quiet) sounds.bump();
    return false;
  }
  const nx = player.x + dir.dx;
  const ny = player.y + dir.dy;
  const target = maze.cells[ny][nx];
  if (target.door) {
    if (state.keys <= 0) {
      if (!quiet) {
        sounds.locked();
        showToast("Locked violet door — find a brass key first.");
      }
      state.moveQueue = [];
      state.pathQueue = [];
      return false;
    }
    state.keys--;
    target.door = false;
    if (!quiet) {
      sounds.door();
      showToast("The brass key turns. The violet door swings open.");
    }
  }
  player.x = nx;
  player.y = ny;
  state.moves++;
  state.oil = Math.max(0, state.oil - OIL_PER_STEP);
  markExplored();
  collectHere(quiet);
  if (!quiet) sounds.step();
  updateHud();
  return true;
}

function collectHere(quiet) {
  const { maze, player } = state;
  const cell = maze.cells[player.y][player.x];
  if (cell.item === "shard") {
    cell.item = null;
    state.shardsGot++;
    state.totalShards++;
    if (!quiet) sounds.shard();
    if (state.shardsGot >= state.shardsTotal) {
      state.gateOpen = true;
      if (!quiet) {
        sounds.gateOpen();
        showToast("Every sun shard found — the exit gate is open!");
      }
    } else if (!quiet) {
      showToast(`Sun shard ${state.shardsGot} of ${state.shardsTotal} charted.`);
    }
  } else if (cell.item === "key") {
    cell.item = null;
    state.keys++;
    if (!quiet) {
      sounds.key();
      showToast("Brass key pocketed. Violet doors beware.");
    }
  } else if (cell.item === "campfire") {
    cell.item = null;
    state.oil = Math.min(state.oilMax, state.oil + CAMPFIRE_REFILL);
    if (!quiet) {
      sounds.campfire();
      showToast(`Campfire warmth: +${CAMPFIRE_REFILL} lantern oil.`);
    }
  }
  if (player.x === maze.exit.x && player.y === maze.exit.y) {
    if (state.gateOpen) finishLevel(quiet);
    else if (!quiet) {
      sounds.locked();
      showToast("The exit gate is sealed. The sun shards are its key.");
    }
  } else if (state.oil <= 0) {
    lanternOut(quiet);
  }
}

function lanternOut(quiet) {
  state.elapsed += LANTERN_OUT_TIME_PENALTY;
  state.oil = Math.floor(state.oilMax / 2);
  state.player.x = state.maze.start.x;
  state.player.y = state.maze.start.y;
  state.player.renderX = state.player.x;
  state.player.renderY = state.player.y;
  state.moveQueue = [];
  state.pathQueue = [];
  state.anim = null;
  markExplored();
  if (!quiet) {
    sounds.lanternOut();
    showToast(`The lantern died. You wake at the start, +${LANTERN_OUT_TIME_PENALTY}s, half oil.`);
  }
  updateHud();
}

function showWinOverlay() {
  const score = Math.max(
    0,
    state.totalShards * SCORE_PER_SHARD +
      state.levelsCleared * SCORE_PER_LEVEL +
      state.oil * 2 -
      state.moves,
  );
  showOverlay(
    "The map is complete!",
    "Every corridor charted, every gate opened. The Lantern Cartographer walks out into dawn.",
    `Time ${formatTime(state.elapsed)}   ·   Moves ${state.moves}\nSun shards ${state.totalShards}   ·   Oil to spare ${state.oil}\nScore ${score}`,
    "Map a new maze",
  );
}

function finishLevel(quiet) {
  state.levelsCleared++;
  state.moveQueue = [];
  state.pathQueue = [];
  if (state.levelIndex >= LEVELS.length - 1) {
    state.mode = "won";
    if (!quiet) sounds.win();
    showWinOverlay();
  } else {
    state.mode = "levelclear";
    if (!quiet) sounds.levelClear();
    const next = LEVELS[state.levelIndex + 1];
    showOverlay(
      `${level().name} — escaped!`,
      `Next: ${next.name}. ${next.blurb}`,
      `Time so far ${formatTime(state.elapsed)}   ·   Moves ${state.moves}`,
      `Enter level ${state.levelIndex + 2}`,
    );
  }
  updateHud();
}

function queueStep(dir) {
  if (state.mode !== "playing") return;
  if (state.moveQueue.length > 24) return;
  state.moveQueue.push(dir);
  state.pathQueue = [];
}

function pathfindTo(cell) {
  if (state.mode !== "playing" || !cell) return;
  const path = findPath(state.maze.cells, state.maze.cols, state.maze.rows, state.player, cell, canEnter);
  if (!path || path.length === 0) {
    showToast("No charted route there — a wall or locked door bars the way.");
    return;
  }
  state.pathQueue = path;
  state.moveQueue = path.map((step, i) => {
    const from = i === 0 ? state.player : path[i - 1];
    return { dx: step.x - from.x, dy: step.y - from.y };
  });
}

function handleAction(action) {
  if (action === "pause") {
    if (state.mode === "playing") {
      state.mode = "paused";
      showOverlay("Paused", "The lantern waits. The maze is patient.", "", "Keep mapping");
    } else if (state.mode === "paused") {
      state.mode = "playing";
      hideOverlay();
    }
  } else if (action === "restart") {
    loadLevel(state.levelIndex, true);
    state.mode = "playing";
    hideOverlay();
    showToast(`${level().name} redrawn. Oil and shards restored.`);
  } else if (action === "mute") {
    const muted = toggleMute();
    document.getElementById("btn-mute").textContent = muted ? "Sound: off (M)" : "Sound: on (M)";
  } else if (action === "confirm") {
    overlayButton.click();
  }
}

overlayButton.addEventListener("click", () => {
  if (state.mode === "intro" || state.mode === "paused") {
    state.mode = "playing";
    hideOverlay();
  } else if (state.mode === "levelclear") {
    loadLevel(state.levelIndex + 1, true);
    state.mode = "playing";
    hideOverlay();
    showToast(`${level().name}: ${level().blurb}`);
  } else if (state.mode === "won") {
    state.seed = Math.floor(Math.random() * 900000000) + 1000;
    loadLevel(0, false);
    state.mode = "playing";
    hideOverlay();
  }
});

document.getElementById("btn-restart").addEventListener("click", () => handleAction("restart"));
document.getElementById("btn-mute").addEventListener("click", () => handleAction("mute"));
document.getElementById("btn-new-seed").addEventListener("click", () => {
  state.seed = Math.floor(Math.random() * 900000000) + 1000;
  loadLevel(0, false);
  state.mode = "playing";
  hideOverlay();
  showToast(`Fresh maze, seed ${state.seed}.`);
});

attachInput({
  canvas: board,
  onStep: queueStep,
  onCellClick: (px, py) => {
    if (state.layout) pathfindTo(pixelToCell(state.layout, state.maze, px, py));
  },
  onAction: handleAction,
});

function updateMovement(nowMs) {
  const player = state.player;
  if (state.anim) {
    const t = Math.min(1, (nowMs - state.anim.startedAt) / STEP_MS);
    player.renderX = state.anim.fromX + (state.anim.toX - state.anim.fromX) * t;
    player.renderY = state.anim.fromY + (state.anim.toY - state.anim.fromY) * t;
    player.moving = true;
    if (t >= 1) {
      state.anim = null;
      player.moving = false;
    }
    return;
  }
  if (state.mode !== "playing" || state.moveQueue.length === 0) return;
  const dir = state.moveQueue.shift();
  if (state.pathQueue.length > 0) state.pathQueue.shift();
  const fromX = player.x;
  const fromY = player.y;
  if (applyStep(dir, false)) {
    state.anim = { fromX, fromY, toX: player.x, toY: player.y, startedAt: nowMs };
  } else {
    state.moveQueue = [];
    state.pathQueue = [];
  }
}

function frame(nowMs) {
  const dt = Math.min(0.1, (nowMs - state.lastFrame) / 1000);
  state.lastFrame = nowMs;
  if (state.mode === "playing") {
    state.elapsed += dt;
    if (Math.floor(state.elapsed) !== Math.floor(state.elapsed - dt)) updateHud();
  }
  state.lanternRadius = state.oil / state.oilMax > 0.25 ? 3.2 : state.oil > 0 ? 2.3 : 1.5;
  updateMovement(nowMs);
  drawBoard(boardCtx, board, state, nowMs);
  drawMinimap(minimapCtx, minimapCtx.canvas, state);
  drawCompass(compassCtx, compassCanvas, state);
  requestAnimationFrame(frame);
}

// ---- Demo staging (?shot=cover|door|level3|finish) -----------------------
// Plays real routes through the same applyStep rules, fast and silently, so
// screenshots show genuine mid-run states: explored map, spent oil, counted
// moves. Nothing here is reachable in normal play.

function walkRouteTo(target, maxSteps) {
  let steps = 0;
  while (steps < maxSteps) {
    if (state.player.x === target.x && state.player.y === target.y) break;
    const path = findPath(state.maze.cells, state.maze.cols, state.maze.rows, state.player, target, canEnter);
    if (!path || path.length === 0) break;
    const next = path[0];
    const moved = applyStep({ dx: next.x - state.player.x, dy: next.y - state.player.y }, true);
    if (!moved) break;
    steps++;
  }
  state.player.renderX = state.player.x;
  state.player.renderY = state.player.y;
  return steps;
}

function nearestItem(itemName) {
  const dist = bfsDistances(state.maze.cells, state.maze.cols, state.maze.rows, state.player, canEnter);
  let best = null;
  let bestDist = Infinity;
  for (const row of state.maze.cells) {
    for (const c of row) {
      if (c.item !== itemName) continue;
      const d = dist.get(c.x, c.y);
      if (d < bestDist) {
        bestDist = d;
        best = c;
      }
    }
  }
  return best;
}

function stageShot(name) {
  if (name === "cover") {
    loadLevel(1, false);
    const key = nearestItem("key");
    if (key) walkRouteTo(key, 200);
    const shard = nearestItem("shard");
    if (shard) walkRouteTo(shard, 200);
    const nextShard = nearestItem("shard");
    if (nextShard) walkRouteTo(nextShard, 16);
    state.elapsed = state.moves * 1.35;
  } else if (name === "door") {
    loadLevel(1, false);
    const key = nearestItem("key");
    if (key) walkRouteTo(key, 200);
    let doorCell = null;
    for (const row of state.maze.cells) for (const c of row) if (c.door) doorCell = c;
    if (doorCell) {
      // Stand beside the violet door, key in hand, gate still locked.
      const dist = bfsDistances(state.maze.cells, state.maze.cols, state.maze.rows, state.player, () => true);
      const neighbours = DIRECTIONS
        .map((d) => state.maze.cells[doorCell.y + d.dy]?.[doorCell.x + d.dx])
        .filter(Boolean)
        .sort((a, b) => dist.get(a.x, a.y) - dist.get(b.x, b.y));
      if (neighbours[0]) walkRouteTo(neighbours[0], 200);
      state.player.facing = {
        x: Math.sign(doorCell.x - state.player.x),
        y: Math.sign(doorCell.y - state.player.y),
      };
    }
    state.elapsed = state.moves * 1.3;
  } else if (name === "level3") {
    loadLevel(2, false);
    for (let i = 0; i < 2; i++) {
      const shard = nearestItem("shard");
      if (shard) walkRouteTo(shard, 300);
    }
    const fire = nearestItem("campfire");
    if (fire) walkRouteTo(fire, 10);
    state.elapsed = state.moves * 1.45;
  } else if (name === "finish") {
    loadLevel(0, false);
    for (let lvl = 0; lvl < LEVELS.length; lvl++) {
      if (lvl > 0) loadLevel(lvl, true);
      for (let guard = 0; guard < 40 && !state.gateOpen; guard++) {
        const shard = nearestItem("shard");
        if (shard && walkRouteTo(shard, 400) > 0) continue;
        const key = nearestItem("key");
        if (key && walkRouteTo(key, 400) > 0) continue;
        break;
      }
      walkRouteTo(state.maze.exit, 400);
    }
    state.elapsed = state.moves * 1.25;
    if (state.mode !== "won") finishLevel(true);
    else showWinOverlay();
    updateHud();
    return;
  } else {
    return;
  }
  state.mode = "playing";
  hideOverlay();
  updateHud();
}

loadLevel(0, false);
showOverlay(
  "Lantern Cartographer",
  `${LEVELS[0].name}. ${LEVELS[0].blurb} Walk with WASD or click a corridor to pathfind. ` +
    "Your map inks in as you explore — wrong turns burn lantern oil.",
  "",
  "Start mapping",
);
const shot = params.get("shot");
if (shot) stageShot(shot);
requestAnimationFrame(frame);
