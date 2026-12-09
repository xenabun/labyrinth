function cell(kind, color = null) {
  return { kind, color };
}

export function makeLevel({ id, name, subtitle, rows, start }) {
  let origin = start;
  const grid = rows.map((row, r) => [...row].map((ch, c) => {
    if (ch === "#") return cell("WALL");
    if (ch === "S") {
      origin = { r, c, dir: start.dir };
      return cell("PATH");
    }
    if (ch === "F") return cell("FINISH");
    if (ch === "R") return cell("PATH", "RED");
    if (ch === "G") return cell("PATH", "GREEN");
    if (ch === "B") return cell("PATH", "BLUE");
    return cell("PATH");
  }));
  return { id, name, subtitle, slots: 8, grid, start: origin };
}

export const campaign = [
  makeLevel({
    id: "level-1",
    name: "Уровень 1",
    subtitle: "Простой старт",
    start: { r: 4, c: 1, dir: "RIGHT" },
    rows: [
      "########",
      "#..#R..#",
      "#.G..###",
      "#.####.#",
      "......B#",
      "#.####.#",
      "#...##.#",
      "##R..#F#",
    ],
  }),
  makeLevel({
    id: "level-2",
    name: "Уровень 2",
    subtitle: "Цветные клетки",
    start: { r: 1, c: 1, dir: "RIGHT" },
    rows: [
      "########",
      "#SR.G###",
      "####.###",
      "####B###",
      "####F###",
      "########",
      "########",
      "########",
    ],
  }),
  makeLevel({
    id: "level-3",
    name: "Уровень 3",
    subtitle: "Условия",
    start: { r: 1, c: 1, dir: "RIGHT" },
    rows: [
      "########",
      "#S..R###",
      "####.###",
      "####.###",
      "####F###",
      "########",
      "########",
      "########",
    ],
  }),
  makeLevel({
    id: "level-4",
    name: "Уровень 4",
    subtitle: "Покраска",
    start: { r: 1, c: 1, dir: "RIGHT" },
    rows: [
      "########",
      "#S...###",
      "####.###",
      "####F###",
      "########",
      "########",
      "########",
      "########",
    ],
  }),
  makeLevel({
    id: "level-5",
    name: "Уровень 5",
    subtitle: "Вызовы функций",
    start: { r: 1, c: 1, dir: "RIGHT" },
    rows: [
      "########",
      "#S...###",
      "####.###",
      "####.###",
      "#F...###",
      "########",
      "########",
      "########",
    ],
  }),
  makeLevel({
    id: "level-6",
    name: "Уровень 6",
    subtitle: "Вложенные вызовы",
    start: { r: 1, c: 1, dir: "RIGHT" },
    rows: [
      "########",
      "#S..####",
      "###.####",
      "#F..####",
      "########",
      "########",
      "########",
      "########",
    ],
  }),
  makeLevel({
    id: "level-7",
    name: "Уровень 7",
    subtitle: "Снова та же функция",
    start: { r: 1, c: 1, dir: "RIGHT" },
    rows: [
      "########",
      "#S....##",
      "#####.##",
      "#####.##",
      "#####F##",
      "########",
      "########",
      "########",
    ],
  }),
  makeLevel({
    id: "level-8",
    name: "Уровень 8",
    subtitle: "Всё вместе",
    start: { r: 3, c: 1, dir: "RIGHT" },
    rows: [
      "########",
      "########",
      "########",
      "#S....##",
      "#####.##",
      "#####F##",
      "########",
      "########",
    ],
  }),
];

function neighbors(grid, r, c) {
  return [[-1, 0], [1, 0], [0, -1], [0, 1]]
    .map(([dr, dc]) => [r + dr, c + dc])
    .filter(([nr, nc]) => grid[nr] && grid[nr][nc] && grid[nr][nc].kind !== "WALL");
}

export function generateMaze(random = Math.random) {
  const size = 8;
  const grid = Array.from({ length: size }, () => Array.from({ length: size }, () => cell("WALL")));
  const seen = new Set(["1,1"]);
  const stack = [[1, 1]];
  grid[1][1] = cell("PATH");
  const jumps = [[-2, 0], [2, 0], [0, -2], [0, 2]];

  while (stack.length) {
    const [r, c] = stack[stack.length - 1];
    const options = jumps.filter(([dr, dc]) => {
      const nr = r + dr;
      const nc = c + dc;
      return nr > 0 && nc > 0 && nr < size - 1 && nc < size - 1 && !seen.has(`${nr},${nc}`);
    });
    if (!options.length) {
      stack.pop();
      continue;
    }
    const [dr, dc] = options[Math.floor(random() * options.length)];
    grid[r + dr / 2][c + dc / 2] = cell("PATH");
    grid[r + dr][c + dc] = cell("PATH");
    seen.add(`${r + dr},${c + dc}`);
    stack.push([r + dr, c + dc]);
  }

  let far = farthestCell(grid, 1, 1);
  if (far.r === 1 && far.c === 1) far = { r: 1, c: 3 };
  grid[far.r][far.c] = cell("FINISH");

  const paths = [];
  grid.forEach((row, r) => row.forEach((item, c) => {
    if (item.kind === "PATH") paths.push([r, c]);
  }));
  ["RED", "GREEN", "BLUE"].forEach((color) => {
    if (!paths.length) return;
    const [r, c] = paths.splice(Math.floor(random() * paths.length), 1)[0];
    grid[r][c].color = color;
  });

  const open = neighbors(grid, 1, 1)[0];
  let dir = "RIGHT";
  if (open) {
    if (open[0] < 1) dir = "UP";
    else if (open[0] > 1) dir = "DOWN";
    else if (open[1] < 1) dir = "LEFT";
  }

  return {
    id: `random-${Date.now()}`,
    name: "Случайный",
    subtitle: "Свободное испытание",
    slots: 8,
    grid,
    start: { r: 1, c: 1, dir },
    random: true,
  };
}

function farthestCell(grid, sr, sc) {
  const queue = [[sr, sc]];
  const seen = new Set([`${sr},${sc}`]);
  let last = { r: sr, c: sc };
  while (queue.length) {
    const [r, c] = queue.shift();
    last = { r, c };
    neighbors(grid, r, c).forEach(([nr, nc]) => {
      const id = `${nr},${nc}`;
      if (seen.has(id)) return;
      seen.add(id);
      queue.push([nr, nc]);
    });
  }
  return last;
}
