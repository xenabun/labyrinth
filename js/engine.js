const DIRS = ["UP", "RIGHT", "DOWN", "LEFT"];

const DELTA = {
  UP: [-1, 0],
  RIGHT: [0, 1],
  DOWN: [1, 0],
  LEFT: [0, -1],
};

const CALLS = {
  CALL_F1: "F1",
  CALL_F2: "F2",
  CALL_F3: "F3",
};

const PAINTS = {
  PAINT_RED: "RED",
  PAINT_GREEN: "GREEN",
  PAINT_BLUE: "BLUE",
};

export const LIMITS = { steps: 500, depth: 100 };

export const MESSAGES = {
  idle: "Программа ожидает запуска. Заполните слоты F1 и нажмите «Старт».",
  running: "Выполнение",
  skipped: "Условие не совпало. Команда пропущена.",
  blocked: "Путь заблокирован",
  steps: "Превышен лимит операций: возможно, программа зациклилась.",
  depth: "Превышен лимит вызовов: одновременно открыто 100 функций.",
  done: "Программа завершилась, финиш не достигнут.",
  success: "Финиш. Оставшиеся команды не выполняются.",
};

const PAINT_NAMES = { RED: "красный", GREEN: "зеленый", BLUE: "синий" };
const CONDITION_NAMES = { ANY: "любой", RED: "красный", GREEN: "зеленый", BLUE: "синий" };

export function createProgram(slotCount = 8) {
  const row = () => Array.from({ length: slotCount }, () => null);
  return { F1: row(), F2: row(), F3: row() };
}

export function cloneGrid(grid) {
  return grid.map((row) => row.map((cell) => ({ ...cell })));
}

export function createRuntime(level) {
  return {
    grid: cloneGrid(level.grid),
    cursor: { ...level.start },
    stack: [],
    steps: 0,
    status: "IDLE",
    message: MESSAGES.idle,
    highlight: null,
    errorSlot: null,
    skipped: false,
    shake: false,
    done: [],
    painted: null,
    warning: "",
  };
}

export function hasCommand(slots) {
  return slots.some((slot) => slot && slot.command);
}

export function begin(runtime, program) {
  if (!hasCommand(program.F1)) return false;
  runtime.stack = [{ fn: "F1", ip: 0 }];
  runtime.steps = 0;
  runtime.status = "RUNNING";
  runtime.message = MESSAGES.running;
  runtime.highlight = null;
  runtime.errorSlot = null;
  runtime.skipped = false;
  runtime.shake = false;
  runtime.done = [];
  runtime.painted = null;
  runtime.warning = "";
  return true;
}

function noteLimit(runtime) {
  runtime.warning = runtime.steps >= 400 && runtime.status === "RUNNING"
    ? "До лимита шагов осталось мало. Проверьте, не зациклилась ли программа."
    : "";
}

function turn(dir, command) {
  const index = DIRS.indexOf(dir);
  const next = command === "TURN_LEFT" ? index + 3 : index + 1;
  return DIRS[next % 4];
}

export function step(runtime, program) {
  if (runtime.status === "SUCCESS" || runtime.status === "ERROR" || runtime.status === "DONE" || runtime.status === "IDLE") {
    return runtime;
  }

  runtime.shake = false;
  let guard = 0;

  while (guard++ < 10000) {
    if (runtime.stack.length === 0) {
      runtime.status = "DONE";
      runtime.message = MESSAGES.done;
      runtime.highlight = null;
      runtime.skipped = false;
      return runtime;
    }

    const frame = runtime.stack[runtime.stack.length - 1];
    const slots = program[frame.fn];
    if (frame.ip >= slots.length) {
      runtime.stack.pop();
      continue;
    }

    const index = frame.ip;
    const slot = slots[index];
    frame.ip += 1;
    if (!slot || !slot.command) continue;

    runtime.highlight = { fn: frame.fn, index };
    runtime.errorSlot = null;

    if (runtime.steps >= LIMITS.steps) {
      runtime.status = "ERROR";
      runtime.message = MESSAGES.steps;
      runtime.errorSlot = runtime.highlight;
      runtime.skipped = false;
      return runtime;
    }

    runtime.steps += 1;
    const cell = runtime.grid[runtime.cursor.r][runtime.cursor.c];
    const matches = slot.condition === "ANY" || slot.condition === cell.color;
    if (!matches) {
      runtime.skipped = true;
      runtime.message = `Условие «${CONDITION_NAMES[slot.condition]}» не совпало. Команда пропущена.`;
      noteLimit(runtime);
      return runtime;
    }

    runtime.skipped = false;
    runtime.done.push(`${frame.fn}:${index}`);
    const call = CALLS[slot.command];
    if (call) {
      if (!hasCommand(program[call])) {
        runtime.message = `Функция ${call} пуста. Возврат к следующей команде.`;
        noteLimit(runtime);
        return runtime;
      }
      if (runtime.stack.length >= LIMITS.depth) {
        runtime.status = "ERROR";
        runtime.message = MESSAGES.depth;
        runtime.errorSlot = runtime.highlight;
        return runtime;
      }
      runtime.stack.push({ fn: call, ip: 0 });
      runtime.message = `Вызвана функция ${call}.`;
      noteLimit(runtime);
      return runtime;
    }

    if (slot.command === "TURN_LEFT" || slot.command === "TURN_RIGHT") {
      runtime.cursor.dir = turn(runtime.cursor.dir, slot.command);
      runtime.message = slot.command === "TURN_LEFT" ? "Курсор повернул налево." : "Курсор повернул направо.";
      noteLimit(runtime);
      return runtime;
    }

    if (PAINTS[slot.command]) {
      cell.color = PAINTS[slot.command];
      runtime.painted = { r: runtime.cursor.r, c: runtime.cursor.c };
      runtime.message = `Клетка окрашена в ${PAINT_NAMES[cell.color]} цвет.`;
      noteLimit(runtime);
      return runtime;
    }

    const [dr, dc] = DELTA[runtime.cursor.dir];
    const nr = runtime.cursor.r + dr;
    const nc = runtime.cursor.c + dc;
    const inside = nr >= 0 && nc >= 0 && nr < runtime.grid.length && nc < runtime.grid[0].length;
    if (!inside || runtime.grid[nr][nc].kind === "WALL") {
      runtime.status = "ERROR";
      runtime.message = inside
        ? "Путь заблокирован. Курсор столкнулся со стеной."
        : "Путь заблокирован. Следующая клетка за границей поля.";
      runtime.errorSlot = runtime.highlight;
      runtime.shake = true;
      return runtime;
    }

    runtime.cursor.r = nr;
    runtime.cursor.c = nc;
    runtime.message = "Курсор шагнул вперёд.";
    if (runtime.grid[nr][nc].kind === "FINISH") {
      runtime.status = "SUCCESS";
      runtime.message = MESSAGES.success;
    }
    noteLimit(runtime);
    return runtime;
  }

  return runtime;
}
