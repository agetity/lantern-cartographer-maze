// Seeded maze generation: recursive backtracker for the perfect maze, a
// braid pass that knocks out extra walls so loops reward route planning,
// then placement of shards, keys, doors and campfires on dead ends and
// far cells so the good stuff is worth the detour.

export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return function nextRandom() {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    return state / 4294967296;
  };
}

export const DIRECTIONS = [
  { name: "north", dx: 0, dy: -1, wall: "n", opposite: "s" },
  { name: "east", dx: 1, dy: 0, wall: "e", opposite: "w" },
  { name: "south", dx: 0, dy: 1, wall: "s", opposite: "n" },
  { name: "west", dx: -1, dy: 0, wall: "w", opposite: "e" },
];

function emptyCell(x, y) {
  return {
    x, y,
    walls: { n: true, e: true, s: true, w: true },
    visited: false,
    explored: false,
    item: null,
    door: false,
  };
}

export function generateMaze(level, seed) {
  const rng = makeRng(seed);
  const { cols, rows } = level;
  const cells = [];
  for (let y = 0; y < rows; y++) {
    const row = [];
    for (let x = 0; x < cols; x++) row.push(emptyCell(x, y));
    cells.push(row);
  }

  carvePerfectMaze(cells, cols, rows, rng);
  braidLoops(cells, cols, rows, level.braid, rng);

  const start = { x: 0, y: rows - 1 };
  const exit = { x: cols - 1, y: 0 };
  const distances = bfsDistances(cells, cols, rows, start, () => true);
  placeItems(cells, cols, rows, level, rng, start, exit, distances);

  return { cells, cols, rows, start, exit, seed };
}

function carvePerfectMaze(cells, cols, rows, rng) {
  const stack = [cells[rows - 1][0]];
  stack[0].visited = true;
  while (stack.length > 0) {
    const current = stack[stack.length - 1];
    const options = DIRECTIONS
      .map((dir) => ({ dir, next: cellAt(cells, cols, rows, current.x + dir.dx, current.y + dir.dy) }))
      .filter((option) => option.next && !option.next.visited);
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const { dir, next } = options[Math.floor(rng() * options.length)];
    current.walls[dir.wall] = false;
    next.walls[dir.opposite] = false;
    next.visited = true;
    stack.push(next);
  }
}

function braidLoops(cells, cols, rows, braidShare, rng) {
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const cell = cells[y][x];
      if (!isDeadEnd(cell) || rng() > braidShare) continue;
      const closed = DIRECTIONS.filter((dir) => {
        const next = cellAt(cells, cols, rows, x + dir.dx, y + dir.dy);
        return cell.walls[dir.wall] && next;
      });
      if (closed.length === 0) continue;
      const dir = closed[Math.floor(rng() * closed.length)];
      cell.walls[dir.wall] = false;
      cells[y + dir.dy][x + dir.dx].walls[dir.opposite] = false;
    }
  }
}

export function cellAt(cells, cols, rows, x, y) {
  if (x < 0 || y < 0 || x >= cols || y >= rows) return null;
  return cells[y][x];
}

export function isDeadEnd(cell) {
  return Object.values(cell.walls).filter(Boolean).length === 3;
}

export function openNeighbours(cells, cols, rows, cell, canEnter) {
  const result = [];
  for (const dir of DIRECTIONS) {
    if (cell.walls[dir.wall]) continue;
    const next = cellAt(cells, cols, rows, cell.x + dir.dx, cell.y + dir.dy);
    if (next && canEnter(next)) result.push({ dir, cell: next });
  }
  return result;
}

export function bfsDistances(cells, cols, rows, from, canEnter) {
  const dist = new Map();
  const key = (x, y) => y * cols + x;
  dist.set(key(from.x, from.y), 0);
  const queue = [cells[from.y][from.x]];
  while (queue.length > 0) {
    const cell = queue.shift();
    const d = dist.get(key(cell.x, cell.y));
    for (const { cell: next } of openNeighbours(cells, cols, rows, cell, canEnter)) {
      if (!dist.has(key(next.x, next.y))) {
        dist.set(key(next.x, next.y), d + 1);
        queue.push(next);
      }
    }
  }
  return { get: (x, y) => dist.get(key(x, y)) ?? Infinity, size: dist.size };
}

export function findPath(cells, cols, rows, from, to, canEnter) {
  const key = (x, y) => y * cols + x;
  const cameFrom = new Map();
  const seen = new Set([key(from.x, from.y)]);
  const queue = [cells[from.y][from.x]];
  while (queue.length > 0) {
    const cell = queue.shift();
    if (cell.x === to.x && cell.y === to.y) {
      const path = [];
      let cursor = cell;
      while (cursor && !(cursor.x === from.x && cursor.y === from.y)) {
        path.unshift({ x: cursor.x, y: cursor.y });
        cursor = cameFrom.get(key(cursor.x, cursor.y));
      }
      return path;
    }
    for (const { cell: next } of openNeighbours(cells, cols, rows, cell, canEnter)) {
      if (!seen.has(key(next.x, next.y))) {
        seen.add(key(next.x, next.y));
        cameFrom.set(key(next.x, next.y), cell);
        queue.push(next);
      }
    }
  }
  return null;
}

function placeItems(cells, cols, rows, level, rng, start, exit, distances) {
  const taken = new Set([start.y * cols + start.x, exit.y * cols + exit.x]);
  const all = [];
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) all.push(cells[y][x]);

  const farCells = all
    .filter((cell) => !taken.has(cell.y * cols + cell.x))
    .sort((a, b) => distances.get(b.x, b.y) - distances.get(a.x, a.y));
  const deadEnds = farCells.filter(isDeadEnd);
  const shuffled = [...farCells].sort(() => rng() - 0.5);

  const claim = (cell, item) => {
    cell.item = item;
    taken.add(cell.y * cols + cell.x);
  };
  const pickFrom = (pool, minDistance) => {
    for (const cell of pool) {
      if (taken.has(cell.y * cols + cell.x)) continue;
      if (distances.get(cell.x, cell.y) < minDistance) continue;
      return cell;
    }
    return null;
  };

  // Shards hide in dead ends spread across the maze: worth finding and
  // costly to reach, but never all clustered at the far end of one route.
  const shardPool = [...deadEnds]
    .filter((cell) => distances.get(cell.x, cell.y) >= cols + rows - 6)
    .sort(() => rng() - 0.5);
  const shardCells = [];
  for (let i = 0; i < level.shards; i++) {
    let cell = shardPool.find(
      (c) =>
        !taken.has(c.y * cols + c.x) &&
        shardCells.every((s) => Math.abs(s.x - c.x) + Math.abs(s.y - c.y) >= 6),
    );
    if (!cell) cell = pickFrom(deadEnds, 6) || pickFrom(farCells, 4) || pickFrom(shuffled, 0);
    if (cell) {
      claim(cell, "shard");
      shardCells.push(cell);
    }
  }
  // Keys sit mid-maze so a door shortcut is earned, not given.
  for (let i = 0; i < level.keys; i++) {
    const cell = pickFrom(shuffled, 5) || pickFrom(farCells, 0);
    if (cell) claim(cell, "key");
  }
  // Campfires spread out: rescue points on long routes.
  for (let i = 0; i < level.campfires; i++) {
    const cell = pickFrom(shuffled, 7) || pickFrom(farCells, 0);
    if (cell) claim(cell, "campfire");
  }
  // Doors block corridor cells (degree 2+) away from the start. A door cell
  // can be entered only with a key, which the door then consumes.
  let doorsPlaced = 0;
  for (const cell of shuffled) {
    if (doorsPlaced >= level.doors) break;
    if (taken.has(cell.y * cols + cell.x)) continue;
    if (distances.get(cell.x, cell.y) < 8) continue;
    const degree = Object.values(cell.walls).filter((w) => !w).length;
    if (degree < 2) continue;
    // Never seal the maze: with this door shut, exit and shards stay reachable.
    cell.door = true;
    const reachable = bfsDistances(cells, cols, rows, start, (c) => !c.door);
    const exitOk = reachable.get(exit.x, exit.y) < Infinity;
    const shardsOk = all.every(
      (c) => c.item !== "shard" || reachable.get(c.x, c.y) < Infinity,
    );
    if (exitOk && shardsOk) {
      taken.add(cell.y * cols + cell.x);
      doorsPlaced++;
    } else {
      cell.door = false;
    }
  }
}
