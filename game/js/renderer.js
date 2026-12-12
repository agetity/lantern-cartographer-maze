// Board renderer: slate walls carved into parchment corridors, a warm
// lantern glow that reveals the maze around the cartographer, fog over
// uncharted cells, and big readable icons for shards, keys, doors,
// campfires and the exit gate.

export function layoutFor(maze, canvas) {
  const pad = 18;
  const cell = Math.floor(Math.min((canvas.width - pad * 2) / maze.cols, (canvas.height - pad * 2) / maze.rows));
  const width = cell * maze.cols;
  const height = cell * maze.rows;
  return {
    cell,
    originX: Math.round((canvas.width - width) / 2),
    originY: Math.round((canvas.height - height) / 2),
    width,
    height,
  };
}

export function cellCenter(layout, x, y) {
  return {
    px: layout.originX + (x + 0.5) * layout.cell,
    py: layout.originY + (y + 0.5) * layout.cell,
  };
}

export function pixelToCell(layout, maze, px, py) {
  const x = Math.floor((px - layout.originX) / layout.cell);
  const y = Math.floor((py - layout.originY) / layout.cell);
  if (x < 0 || y < 0 || x >= maze.cols || y >= maze.rows) return null;
  return { x, y };
}

const COLORS = {
  wall: "#2c4468",
  wallTop: "#3d5c8a",
  wallShadow: "#1b2c47",
  floorA: "#e9d6a4",
  floorB: "#e2cb92",
  fog: "rgba(7, 12, 24, 0.78)",
  exploredDim: "rgba(10, 16, 30, 0.28)",
};

export function drawBoard(ctx, canvas, state, nowMs) {
  const { maze } = state;
  const layout = layoutFor(maze, canvas);
  state.layout = layout;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const backdrop = ctx.createLinearGradient(0, 0, 0, canvas.height);
  backdrop.addColorStop(0, "#13233e");
  backdrop.addColorStop(1, "#0c1729");
  ctx.fillStyle = backdrop;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  drawWallsAndFloors(ctx, maze, layout);
  drawStartFlag(ctx, maze, layout);
  drawItems(ctx, maze, layout, nowMs);
  drawQueuedPath(ctx, layout, state.pathQueue);
  drawFogAndLantern(ctx, canvas, maze, layout, state, nowMs);
  // The exit gate glows through the fog: the way out is always findable.
  drawExitGate(ctx, maze, layout, state.gateOpen, nowMs);
  drawCartographer(ctx, layout, state, nowMs);
}

function drawWallsAndFloors(ctx, maze, layout) {
  const { cell, originX, originY } = layout;
  const inset = Math.max(3, Math.round(cell * 0.17));

  ctx.fillStyle = COLORS.wallShadow;
  ctx.fillRect(originX - 6, originY - 6, layout.width + 12, layout.height + 12);
  ctx.fillStyle = COLORS.wall;
  ctx.fillRect(originX, originY, layout.width, layout.height);

  // Stone courses on the walls so corridors read as carved, not flat.
  ctx.strokeStyle = "rgba(255,255,255,0.05)";
  ctx.lineWidth = 1;
  for (let y = 0; y <= maze.rows; y++) {
    ctx.beginPath();
    ctx.moveTo(originX, originY + y * cell);
    ctx.lineTo(originX + layout.width, originY + y * cell);
    ctx.stroke();
  }

  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const c = maze.cells[y][x];
      ctx.fillStyle = (x + y) % 2 === 0 ? COLORS.floorA : COLORS.floorB;
      const fx = originX + x * cell + inset;
      const fy = originY + y * cell + inset;
      const fw = cell - inset * 2;
      ctx.fillRect(fx, fy, fw, fw);
      if (!c.walls.e && x + 1 < maze.cols) ctx.fillRect(fx + fw, fy, inset * 2, fw);
      if (!c.walls.s && y + 1 < maze.rows) ctx.fillRect(fx, fy + fw, fw, inset * 2);
    }
  }

  // Lit top edge on every wall segment facing a corridor.
  ctx.strokeStyle = COLORS.wallTop;
  ctx.lineWidth = Math.max(2, cell * 0.07);
  ctx.lineCap = "round";
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const c = maze.cells[y][x];
      const x0 = originX + x * cell;
      const y0 = originY + y * cell;
      if (c.walls.n) line(ctx, x0 + 2, y0 + inset * 0.55, x0 + cell - 2, y0 + inset * 0.55);
      if (c.walls.w) line(ctx, x0 + inset * 0.55, y0 + 2, x0 + inset * 0.55, y0 + cell - 2);
    }
  }
}

function line(ctx, x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function drawStartFlag(ctx, maze, layout) {
  const { px, py } = cellCenter(layout, maze.start.x, maze.start.y);
  const s = layout.cell;
  ctx.strokeStyle = "#7a4a21";
  ctx.lineWidth = Math.max(2, s * 0.07);
  line(ctx, px - s * 0.18, py + s * 0.3, px - s * 0.18, py - s * 0.32);
  ctx.fillStyle = "#e4572e";
  ctx.beginPath();
  ctx.moveTo(px - s * 0.18, py - s * 0.32);
  ctx.lineTo(px + s * 0.26, py - s * 0.2);
  ctx.lineTo(px - s * 0.18, py - s * 0.08);
  ctx.closePath();
  ctx.fill();
}

function drawExitGate(ctx, maze, layout, gateOpen, nowMs) {
  const { px, py } = cellCenter(layout, maze.exit.x, maze.exit.y);
  const s = layout.cell;
  const pulse = 0.5 + 0.5 * Math.sin(nowMs / 320);

  const glow = ctx.createRadialGradient(px, py, 2, px, py, s * 1.15);
  glow.addColorStop(0, gateOpen ? `rgba(46,230,107,${0.5 + pulse * 0.3})` : "rgba(46,230,107,0.22)");
  glow.addColorStop(1, "rgba(46,230,107,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(px - s * 1.2, py - s * 1.2, s * 2.4, s * 2.4);

  // Stone arch.
  ctx.fillStyle = gateOpen ? "#1d7a43" : "#14532d";
  ctx.beginPath();
  ctx.moveTo(px - s * 0.34, py + s * 0.36);
  ctx.lineTo(px - s * 0.34, py - s * 0.1);
  ctx.quadraticCurveTo(px, py - s * 0.52, px + s * 0.34, py - s * 0.1);
  ctx.lineTo(px + s * 0.34, py + s * 0.36);
  ctx.lineTo(px + s * 0.2, py + s * 0.36);
  ctx.lineTo(px + s * 0.2, py - s * 0.08);
  ctx.quadraticCurveTo(px, py - s * 0.34, px - s * 0.2, py - s * 0.08);
  ctx.lineTo(px - s * 0.2, py + s * 0.36);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = gateOpen ? "#8ef0b3" : "#2ee66b";
  ctx.lineWidth = Math.max(2, s * 0.06);
  ctx.stroke();

  if (gateOpen) {
    ctx.fillStyle = `rgba(220,255,230,${0.65 + pulse * 0.35})`;
    ctx.beginPath();
    ctx.ellipse(px, py + s * 0.05, s * 0.15, s * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Padlock on the sealed gate.
    ctx.strokeStyle = "#ffd98a";
    ctx.lineWidth = Math.max(2.5, s * 0.09);
    ctx.beginPath();
    ctx.arc(px, py - s * 0.02, s * 0.13, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = "#f0a83e";
    roundRect(ctx, px - s * 0.17, py - s * 0.02, s * 0.34, s * 0.3, s * 0.06);
    ctx.fill();
    ctx.fillStyle = "#241503";
    ctx.beginPath();
    ctx.arc(px, py + s * 0.1, s * 0.055, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawItems(ctx, maze, layout, nowMs) {
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const c = maze.cells[y][x];
      if (c.door) drawDoor(ctx, layout, x, y);
      if (!c.item) continue;
      if (c.item === "shard") drawShard(ctx, layout, x, y, nowMs);
      else if (c.item === "key") drawKey(ctx, layout, x, y, nowMs);
      else if (c.item === "campfire") drawCampfire(ctx, layout, x, y, nowMs);
    }
  }
}

function drawShard(ctx, layout, x, y, nowMs) {
  const { px, py } = cellCenter(layout, x, y);
  const s = layout.cell;
  const bob = Math.sin(nowMs / 380 + x * 1.7 + y) * s * 0.05;
  const glow = ctx.createRadialGradient(px, py + bob, 1, px, py + bob, s * 0.62);
  glow.addColorStop(0, "rgba(55,224,216,0.75)");
  glow.addColorStop(1, "rgba(55,224,216,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(px - s * 0.65, py - s * 0.65 + bob, s * 1.3, s * 1.3);
  ctx.fillStyle = "#37e0d8";
  ctx.strokeStyle = "#e6fffc";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(px, py - s * 0.34 + bob);
  ctx.lineTo(px + s * 0.2, py + bob);
  ctx.lineTo(px, py + s * 0.34 + bob);
  ctx.lineTo(px - s * 0.2, py + bob);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function drawKey(ctx, layout, x, y, nowMs) {
  const { px, py } = cellCenter(layout, x, y);
  const s = layout.cell;
  const bob = Math.sin(nowMs / 420 + x + y * 2.1) * s * 0.045;
  ctx.strokeStyle = "#b97e10";
  ctx.lineWidth = Math.max(3, s * 0.11);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(px - s * 0.14, py - s * 0.1 + bob, s * 0.16, 0, Math.PI * 2);
  ctx.stroke();
  line(ctx, px - s * 0.03, py + bob, px + s * 0.3, py + s * 0.26 + bob);
  line(ctx, px + s * 0.18, py + s * 0.15 + bob, px + s * 0.3, py + s * 0.04 + bob);
  ctx.strokeStyle = "#ffcf4d";
  ctx.lineWidth = Math.max(1.6, s * 0.055);
  ctx.beginPath();
  ctx.arc(px - s * 0.14, py - s * 0.1 + bob, s * 0.16, 0, Math.PI * 2);
  ctx.stroke();
}

function drawDoor(ctx, layout, x, y) {
  const { px, py } = cellCenter(layout, x, y);
  const s = layout.cell;
  ctx.fillStyle = "#6d28b8";
  roundRect(ctx, px - s * 0.36, py - s * 0.4, s * 0.72, s * 0.8, s * 0.1);
  ctx.fill();
  ctx.strokeStyle = "#c79bff";
  ctx.lineWidth = Math.max(2, s * 0.06);
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,0.35)";
  ctx.lineWidth = 1.5;
  line(ctx, px - s * 0.12, py - s * 0.38, px - s * 0.12, py + s * 0.38);
  line(ctx, px + s * 0.12, py - s * 0.38, px + s * 0.12, py + s * 0.38);
  ctx.fillStyle = "#ffd98a";
  ctx.beginPath();
  ctx.arc(px, py - s * 0.05, s * 0.09, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(px - s * 0.035, py - s * 0.05, s * 0.07, s * 0.18);
}

function drawCampfire(ctx, layout, x, y, nowMs) {
  const { px, py } = cellCenter(layout, x, y);
  const s = layout.cell;
  const flicker = 0.85 + 0.15 * Math.sin(nowMs / 90 + x * 3 + y * 5);
  const glow = ctx.createRadialGradient(px, py, 1, px, py, s * 0.85);
  glow.addColorStop(0, "rgba(240,118,46,0.65)");
  glow.addColorStop(1, "rgba(240,118,46,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(px - s * 0.9, py - s * 0.9, s * 1.8, s * 1.8);
  ctx.strokeStyle = "#7a4a21";
  ctx.lineWidth = Math.max(3, s * 0.1);
  ctx.lineCap = "round";
  line(ctx, px - s * 0.28, py + s * 0.3, px + s * 0.28, py + s * 0.18);
  line(ctx, px + s * 0.28, py + s * 0.3, px - s * 0.28, py + s * 0.18);
  const flame = (w, h, color) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(px - w, py + s * 0.24);
    ctx.quadraticCurveTo(px - w * 0.4, py - h * 0.4, px, py - h * flicker);
    ctx.quadraticCurveTo(px + w * 0.4, py - h * 0.4, px + w, py + s * 0.24);
    ctx.quadraticCurveTo(px, py + s * 0.36, px - w, py + s * 0.24);
    ctx.fill();
  };
  flame(s * 0.24, s * 0.52, "#f0762e");
  flame(s * 0.14, s * 0.36, "#ffb84f");
  flame(s * 0.07, s * 0.2, "#fff3c4");
}

function drawQueuedPath(ctx, layout, pathQueue) {
  if (!pathQueue || pathQueue.length === 0) return;
  ctx.fillStyle = "rgba(255, 217, 138, 0.85)";
  for (const step of pathQueue) {
    const { px, py } = cellCenter(layout, step.x, step.y);
    ctx.beginPath();
    ctx.arc(px, py, Math.max(2.5, layout.cell * 0.09), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawFogAndLantern(ctx, canvas, maze, layout, state, nowMs) {
  const { cell, originX, originY } = layout;
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const c = maze.cells[y][x];
      const dist = Math.hypot(x - state.player.x, y - state.player.y);
      if (!c.explored) ctx.fillStyle = COLORS.fog;
      else if (dist > state.lanternRadius) ctx.fillStyle = COLORS.exploredDim;
      else continue;
      ctx.fillRect(originX + x * cell, originY + y * cell, cell, cell);
    }
  }

  const { px, py } = cellCenter(layout, state.player.renderX, state.player.renderY);
  const flicker = 1 + 0.03 * Math.sin(nowMs / 110) + 0.02 * Math.sin(nowMs / 47);
  const radius = cell * (state.lanternRadius + 0.9) * flicker;
  const glow = ctx.createRadialGradient(px, py, cell * 0.2, px, py, radius);
  glow.addColorStop(0, "rgba(255, 196, 92, 0.34)");
  glow.addColorStop(0.55, "rgba(255, 170, 60, 0.16)");
  glow.addColorStop(1, "rgba(255, 170, 60, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
}

function drawCartographer(ctx, layout, state, nowMs) {
  const { px, py } = cellCenter(layout, state.player.renderX, state.player.renderY);
  const s = layout.cell;
  const bob = state.player.moving ? Math.abs(Math.sin(nowMs / 70)) * s * 0.05 : 0;

  ctx.fillStyle = "rgba(0,0,0,0.3)";
  ctx.beginPath();
  ctx.ellipse(px, py + s * 0.34, s * 0.26, s * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cloak.
  ctx.fillStyle = "#e4572e";
  ctx.beginPath();
  ctx.moveTo(px, py - s * 0.34 - bob);
  ctx.quadraticCurveTo(px + s * 0.3, py - s * 0.05 - bob, px + s * 0.26, py + s * 0.34);
  ctx.quadraticCurveTo(px, py + s * 0.22, px - s * 0.26, py + s * 0.34);
  ctx.quadraticCurveTo(px - s * 0.3, py - s * 0.05 - bob, px, py - s * 0.34 - bob);
  ctx.fill();
  ctx.strokeStyle = "#93350f";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Hood and face.
  ctx.fillStyle = "#c7431f";
  ctx.beginPath();
  ctx.arc(px, py - s * 0.18 - bob, s * 0.21, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#f6c99b";
  ctx.beginPath();
  ctx.arc(px + state.player.facing.x * s * 0.05, py - s * 0.14 - bob, s * 0.13, 0, Math.PI * 2);
  ctx.fill();

  // Lantern held toward facing.
  const lx = px + state.player.facing.x * s * 0.34 + s * 0.16;
  const ly = py + state.player.facing.y * s * 0.2 + s * 0.08 - bob;
  const glow = ctx.createRadialGradient(lx, ly, 1, lx, ly, s * 0.5);
  glow.addColorStop(0, "rgba(255,220,140,0.95)");
  glow.addColorStop(1, "rgba(255,220,140,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(lx - s * 0.5, ly - s * 0.5, s, s);
  ctx.fillStyle = "#3a2a12";
  roundRect(ctx, lx - s * 0.09, ly - s * 0.13, s * 0.18, s * 0.26, s * 0.04);
  ctx.fill();
  ctx.fillStyle = "#ffe9a8";
  roundRect(ctx, lx - s * 0.055, ly - s * 0.08, s * 0.11, s * 0.16, s * 0.03);
  ctx.fill();
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
