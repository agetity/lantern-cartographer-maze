// The cartographer's map: parchment corridors ink themselves in as cells
// are explored, so the map visibly fills over a run. Unexplored maze stays
// dark; the exit, shards and player are marked once charted.

export function drawMinimap(ctx, canvas, state) {
  const { maze } = state;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#0b1526";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const pad = 8;
  const cell = Math.min((canvas.width - pad * 2) / maze.cols, (canvas.height - pad * 2) / maze.rows);
  const originX = (canvas.width - cell * maze.cols) / 2;
  const originY = (canvas.height - cell * maze.rows) / 2;
  const inset = Math.max(1, cell * 0.16);

  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const c = maze.cells[y][x];
      const fx = originX + x * cell;
      const fy = originY + y * cell;
      if (!c.explored) {
        ctx.fillStyle = "#14233d";
        ctx.fillRect(fx + 0.5, fy + 0.5, cell - 1, cell - 1);
        continue;
      }
      ctx.fillStyle = "#e9d6a4";
      ctx.fillRect(fx + inset, fy + inset, cell - inset * 2, cell - inset * 2);
      if (!c.walls.e) ctx.fillRect(fx + cell - inset, fy + inset, inset * 2, cell - inset * 2);
      if (!c.walls.s) ctx.fillRect(fx + inset, fy + cell - inset, cell - inset * 2, inset * 2);
      if (c.door) {
        ctx.fillStyle = "#9b5de5";
        ctx.fillRect(fx + inset, fy + inset, cell - inset * 2, cell - inset * 2);
      }
      if (c.item === "shard") dot(ctx, fx + cell / 2, fy + cell / 2, cell * 0.2, "#0e7c86");
      if (c.item === "key") dot(ctx, fx + cell / 2, fy + cell / 2, cell * 0.18, "#b97e10");
      if (c.item === "campfire") dot(ctx, fx + cell / 2, fy + cell / 2, cell * 0.18, "#e4572e");
    }
  }

  // Exit star is always charted: the way out is worth finding.
  const ex = originX + (maze.exit.x + 0.5) * cell;
  const ey = originY + (maze.exit.y + 0.5) * cell;
  drawStar(ctx, ex, ey, cell * 0.42, state.gateOpen ? "#2ee66b" : "#1d9e4b");

  const px = originX + (state.player.renderX + 0.5) * cell;
  const py = originY + (state.player.renderY + 0.5) * cell;
  ctx.strokeStyle = "#fff6e0";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(px, py, cell * 0.34, 0, Math.PI * 2);
  ctx.stroke();
  dot(ctx, px, py, cell * 0.24, "#e4572e");
}

function dot(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, Math.max(1.6, r), 0, Math.PI * 2);
  ctx.fill();
}

function drawStar(ctx, cx, cy, r, color) {
  ctx.fillStyle = color;
  ctx.strokeStyle = "#eafff0";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const radius = i % 2 === 0 ? r : r * 0.45;
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const x = cx + Math.cos(angle) * radius;
    const y = cy + Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

export function drawCompass(ctx, canvas, state) {
  const cx = canvas.width / 2;
  const cy = canvas.height / 2;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#10203a";
  ctx.strokeStyle = "#c9963c";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(cx, cy, cx - 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#93a9cf";
  ctx.font = "bold 11px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText("N", cx, 14);

  const dx = state.maze.exit.x - state.player.x;
  const dy = state.maze.exit.y - state.player.y;
  const angle = Math.atan2(dy, dx);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.fillStyle = state.gateOpen ? "#2ee66b" : "#8ef0b3";
  ctx.beginPath();
  ctx.moveTo(cx - 12, 0);
  ctx.lineTo(-6, -8);
  ctx.lineTo(-2, 0);
  ctx.lineTo(-6, 8);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = "#ffd98a";
  ctx.beginPath();
  ctx.arc(cx, cy, 4, 0, Math.PI * 2);
  ctx.fill();
}
