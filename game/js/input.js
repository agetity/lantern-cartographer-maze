// Keyboard and mouse input. Keys queue single steps (holding a key keeps
// walking); a click asks main.js to pathfind to the clicked corridor cell.

const KEY_DIRECTIONS = {
  ArrowUp: { dx: 0, dy: -1 },
  ArrowDown: { dx: 0, dy: 1 },
  ArrowLeft: { dx: -1, dy: 0 },
  ArrowRight: { dx: 1, dy: 0 },
  w: { dx: 0, dy: -1 },
  s: { dx: 0, dy: 1 },
  a: { dx: -1, dy: 0 },
  d: { dx: 1, dy: 0 },
  W: { dx: 0, dy: -1 },
  S: { dx: 0, dy: 1 },
  A: { dx: -1, dy: 0 },
  D: { dx: 1, dy: 0 },
};

export function attachInput({ canvas, onStep, onCellClick, onAction }) {
  window.addEventListener("keydown", (event) => {
    const dir = KEY_DIRECTIONS[event.key];
    if (dir) {
      event.preventDefault();
      onStep(dir);
      return;
    }
    if (event.key === "p" || event.key === "P" || event.key === "Escape") onAction("pause");
    else if (event.key === "r" || event.key === "R") onAction("restart");
    else if (event.key === "m" || event.key === "M") onAction("mute");
    else if (event.key === " " || event.key === "Enter") onAction("confirm");
  });

  canvas.addEventListener("click", (event) => {
    const rect = canvas.getBoundingClientRect();
    const px = (event.clientX - rect.left) * (canvas.width / rect.width);
    const py = (event.clientY - rect.top) * (canvas.height / rect.height);
    onCellClick(px, py);
  });
}
