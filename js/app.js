import { campaign, generateMaze } from "./levels.js";
import { MESSAGES, begin, createProgram, createRuntime, hasCommand, step } from "./engine.js";

const STORAGE_KEY = "labyrinth-save-v1";
const SPEED = [0.5, 0.75, 1, 1.5, 2];
const LABELS = {
  MOVE: "Вперед",
  TURN_LEFT: "Налево",
  TURN_RIGHT: "Направо",
  PAINT_RED: "В красный",
  PAINT_GREEN: "В зеленый",
  PAINT_BLUE: "В синий",
  CALL_F1: "F1",
  CALL_F2: "F2",
  CALL_F3: "F3",
};
const CONDITIONS = ["ANY", "RED", "GREEN", "BLUE"];
const CONDITION_LABEL = { ANY: "Любой", RED: "Красный", GREEN: "Зеленый", BLUE: "Синий" };
const LESSONS = [
  { title: "Вот лабиринт и стрелка", body: "Стрелку нельзя двигать мышкой. Вы собираете команды, а «Старт» ведёт её к флажку." },
  { title: "Заполните слоты", body: "Нажмите слот в F1, затем команду. Новая команда заменяет старую. Крестик или Delete удаляет слот. «Сброс» возвращает стрелку, «Очистить» стирает программу." },
  { title: "Цвет — это условие", body: "Серая точка значит «любой цвет». Цветная точка пропускает команду, если клетка другого цвета. «Покрасить» меняет клетку под стрелкой, и следующая команда уже видит новый цвет." },
  { title: "Функции F2 и F3", body: "Сама запускается только F1. F2 и F3 работают после вызова и затем возвращают выполнение назад. Пустая функция сразу возвращается. В стеке одновременно не больше 100 вызовов." },
];
const LESSON_KEY = "labyrinth-lesson-v1";
const ROTATION = { UP: -90, RIGHT: 0, DOWN: 90, LEFT: 180 };

const mazeEl = document.querySelector("#maze");
const functionsEl = document.querySelector("#functions");
const statusText = document.querySelector("#status-text");
const statusbar = document.querySelector("#statusbar");
const progressEl = document.querySelector("#progress");
const nextButton = document.querySelector("#next-level");
const speedInput = document.querySelector("#speed");
const speedValue = document.querySelector("#speed-value");

const state = load();
let runtime = createRuntime(currentLevel());
let timer = 0;
let menuEl = null;
let mazeBuiltFor = "";
let lessonIndex = 0;

buildEditor();
bindStaticControls();
render();
window.addEventListener("resize", () => placeCursor(false));

function currentLevel() {
  return state.randomLevel || campaign[state.levelIndex];
}

function load() {
  const fresh = {
    levelIndex: 0,
    randomLevel: null,
    program: createProgram(8),
    selected: null,
    speed: 3,
    cleared: [],
    programs: {},
  };
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (!saved) return fresh;
    fresh.levelIndex = Math.min(saved.levelIndex || 0, campaign.length - 1);
    fresh.cleared = Array.isArray(saved.cleared) ? saved.cleared : [];
    fresh.programs = saved.programs || {};
    fresh.speed = saved.speed || 3;
    fresh.program = fresh.programs[campaign[fresh.levelIndex].id] || createProgram(8);
  } catch {
    return fresh;
  }
  return fresh;
}

function save() {
  const level = currentLevel();
  if (!level.random) state.programs[level.id] = state.program;
  const payload = {
    levelIndex: state.levelIndex,
    cleared: state.cleared,
    programs: state.programs,
    speed: state.speed,
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    /* сохранение необязательно для игры */
  }
}

function bindStaticControls() {
  document.querySelector("#start").addEventListener("click", startRun);
  document.querySelector("#pause").addEventListener("click", pauseRun);
  document.querySelector("#step").addEventListener("click", oneStep);
  document.querySelector("#reset").addEventListener("click", resetRun);
  document.querySelector("#clear-program").addEventListener("click", confirmClear);
  document.querySelector("#new-maze").addEventListener("click", confirmMaze);
  document.querySelector("#settings").addEventListener("click", (event) => openLevelMenu(event.currentTarget));
  document.querySelector("#how-to").addEventListener("click", () => openLesson(0));
  document.querySelector("#lesson-skip").addEventListener("click", closeLesson);
  document.querySelector("#lesson-next").addEventListener("click", nextLesson);
  document.querySelector("#paint-toggle").addEventListener("click", () => {
    const menu = document.querySelector("#paint-menu");
    menu.hidden = !menu.hidden;
  });
  nextButton.addEventListener("click", nextLevel);
  speedInput.addEventListener("input", () => {
    state.speed = Number(speedInput.value);
    speedValue.textContent = `${SPEED[state.speed - 1].toFixed(SPEED[state.speed - 1] < 1 && SPEED[state.speed - 1] !== 0.5 ? 2 : 1)}x`;
    save();
  });
  document.querySelectorAll("[data-command]").forEach((button) => {
    if (button.id === "paint-toggle") return;
    button.draggable = true;
    button.addEventListener("dragstart", (event) => {
      event.dataTransfer.setData("text/plain", button.dataset.command);
      event.dataTransfer.effectAllowed = "copy";
    });
    button.addEventListener("click", () => {
      applyCommand(button.dataset.command);
      document.querySelector("#paint-menu").hidden = true;
    });
  });
  document.querySelectorAll(".condition-option").forEach((button) => {
    button.addEventListener("click", () => {
      const target = state.selected || firstEmpty();
      state.selected = target;
      setCondition(target.fn, target.index, button.dataset.condition);
    });
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Backspace" || event.key === "Delete") {
      if (!state.selected || event.target instanceof HTMLInputElement) return;
      event.preventDefault();
      state.program[state.selected.fn][state.selected.index] = null;
      commitEdit();
      return;
    }
    if (event.code === "Space" && event.target.tagName !== "BUTTON" && event.target.tagName !== "INPUT") {
      event.preventDefault();
      if (runtime.status === "RUNNING") pauseRun();
      else startRun();
    }
  });
  document.addEventListener("click", (event) => {
    if (menuEl && !menuEl.contains(event.target) && !event.target.closest("#settings, #how-to, #new-maze, #clear-program")) closeMenu();
    if (!event.target.closest("#paint-toggle, #paint-menu")) document.querySelector("#paint-menu").hidden = true;
  });
  const tip = document.querySelector("#tip");
  document.addEventListener("mouseover", (event) => showTip(event.target.closest("[data-tip]"), event));
  document.addEventListener("mousemove", (event) => moveTip(event));
  document.addEventListener("mouseout", (event) => {
    if (event.target.closest("[data-tip]")) tip.hidden = true;
  });
  document.addEventListener("click", (event) => {
    const host = event.target.closest("[data-tip]");
    if (host && window.matchMedia("(hover: none)").matches) showTip(host, event);
  });
  if (!localStorage.getItem(LESSON_KEY)) openLesson(0);
}

function buildEditor() {
  functionsEl.replaceChildren();
  ["F1", "F2", "F3"].forEach((fn) => {
    const card = document.createElement("article");
    card.className = "function-card";
    card.dataset.fn = fn;
    const title = document.createElement("div");
    title.className = "function-title";
    title.innerHTML = fn === "F1"
      ? "<strong>F1</strong><span class=\"start-tag\" data-tip=\"Главная функция. Выполнение всегда начинается здесь.\">старт</span>"
      : `<strong data-tip=\"${fn === "F2" ? "Дополнительная функция. Сама не запускается: её нужно вызвать." : "Дополнительная функция. Сама не запускается: её нужно вызвать."}\">${fn}</strong>`;
    const clearFn = document.createElement("button");
    clearFn.className = "clear-fn";
    clearFn.type = "button";
    clearFn.textContent = "очистить";
    clearFn.dataset.tip = `Удалить все команды из ${fn}.`;
    clearFn.addEventListener("click", () => clearFunction(fn));
    title.append(clearFn);
    card.append(title);
    for (let index = 0; index < 8; index += 1) {
      const row = document.createElement("div");
      row.className = "slot";
      row.innerHTML = `<span class="slot-number">${index + 1}</span><div class="slot-content empty" data-fn="${fn}" data-index="${index}" data-tip="Слот ${index + 1} функции ${fn}. Нажмите, чтобы выбрать, затем выберите команду или условие."><span class="condition-dot"></span><span class="condition-label">Любой</span><span class="command-name">Добавить</span><button class="slot-clear" type="button" data-tip="Удалить команду из этого слота">×</button></div>`;
      const content = row.querySelector(".slot-content");
      content.querySelector(".slot-clear").addEventListener("click", (event) => {
        event.stopPropagation();
        state.program[fn][index] = null;
        state.selected = { fn, index };
        commitEdit();
      });
      content.addEventListener("click", () => {
        state.selected = { fn, index };
        renderEditor();
      });
      content.addEventListener("dblclick", (event) => {
        event.preventDefault();
        state.program[fn][index] = null;
        state.selected = { fn, index };
        commitEdit();
      });
      content.querySelector(".condition-dot").addEventListener("click", (event) => {
        event.stopPropagation();
        state.selected = { fn, index };
        cycleCondition(fn, index);
      });
      content.addEventListener("dragover", (event) => {
        event.preventDefault();
        content.classList.add("over");
      });
      content.addEventListener("dragleave", () => content.classList.remove("over"));
      content.addEventListener("drop", (event) => {
        event.preventDefault();
        content.classList.remove("over");
        const command = event.dataTransfer.getData("text/plain");
        if (!command) return;
        state.selected = { fn, index };
        placeCommand(fn, index, command);
      });
      card.append(row);
    }
    functionsEl.append(card);
  });
}

function firstEmpty() {
  for (const fn of ["F1", "F2", "F3"]) {
    const index = state.program[fn].findIndex((slot) => !slot || !slot.command);
    if (index >= 0) return { fn, index };
  }
  return { fn: "F1", index: 0 };
}

function applyCommand(commandId) {
  if (!commandId || commandId === "PAINT") return;
  const pinned = state.selected;
  const target = pinned || firstEmpty();
  const current = state.program[target.fn][target.index];
  state.program[target.fn][target.index] = { condition: current?.condition || "ANY", command: commandId };
  state.selected = pinned;
  commitEdit();
}

function clearFunction(fn) {
  state.program[fn] = Array.from({ length: 8 }, () => null);
  commitEdit();
}

function confirmClear() {
  if (!hasAnyCommand(state.program)) {
    clearAll();
    return;
  }
  openMenu(document.querySelector("#clear-program"), "<p>Удалить все команды? Поле и стрелка останутся на месте.</p><button type=\"button\" data-confirm=\"yes\">Удалить команды</button><button type=\"button\" data-confirm=\"no\">Оставить</button>", (event) => {
    if (event.target.dataset.confirm === "yes") clearAll();
    else closeMenu();
  });
}

function clearAll() {
  closeMenu();
  state.program = createProgram(8);
  state.selected = null;
  commitEdit();
}

function hasAnyCommand(program) {
  return ["F1", "F2", "F3"].some((fn) => hasCommand(program[fn]));
}

function placeCommand(fn, index, commandId) {
  state.selected = { fn, index };
  applyCommand(commandId);
}

function setCondition(fn, index, condition) {
  const current = state.program[fn][index];
  state.program[fn][index] = { condition, command: current?.command || null };
  commitEdit();
}

function cycleCondition(fn, index) {
  const current = state.program[fn][index];
  const condition = current?.condition || "ANY";
  const next = CONDITIONS[(CONDITIONS.indexOf(condition) + 1) % CONDITIONS.length];
  setCondition(fn, index, next);
}

function commitEdit() {
  stopAuto();
  runtime = createRuntime(currentLevel());
  save();
  render();
}

function startRun() {
  if (runtime.status === "SUCCESS" || runtime.status === "ERROR" || runtime.status === "RUNNING") return;
  if (runtime.status === "DONE") runtime = createRuntime(currentLevel());
  if (runtime.status === "IDLE" && !begin(runtime, state.program)) return;
  if (runtime.status === "PAUSED") {
    runtime.status = "RUNNING";
    if (!runtime.skipped) runtime.message = MESSAGES.running;
  }
  stopAuto();
  tick();
}

function pauseRun() {
  if (runtime.status !== "RUNNING") return;
  stopAuto();
  runtime.status = "PAUSED";
  runtime.message = "Пауза";
  render();
}

function oneStep() {
  if (runtime.status === "SUCCESS" || runtime.status === "ERROR") return;
  stopAuto();
  if (runtime.status === "DONE") runtime = createRuntime(currentLevel());
  if (runtime.status === "IDLE" && !begin(runtime, state.program)) return;
  if (runtime.status === "PAUSED") runtime.status = "RUNNING";
  step(runtime, state.program);
  if (runtime.status === "RUNNING") {
    runtime.status = "PAUSED";
    if (!runtime.skipped) runtime.message = "Пауза";
  }
  if (runtime.status === "SUCCESS") markCleared();
  render();
}

function resetRun() {
  stopAuto();
  runtime = createRuntime(currentLevel());
  render();
}

function tick() {
  step(runtime, state.program);
  if (runtime.status === "SUCCESS") markCleared();
  render();
  if (runtime.status === "RUNNING") timer = window.setTimeout(tick, Math.round(520 / SPEED[state.speed - 1]));
}

function stopAuto() {
  window.clearTimeout(timer);
  timer = 0;
}

function markCleared() {
  const level = currentLevel();
  if (level.random || state.cleared.includes(level.id)) return;
  state.cleared.push(level.id);
  save();
}

function confirmMaze() {
  if (!hasAnyCommand(state.program)) {
    spawnMaze();
    return;
  }
  openMenu(document.querySelector("#new-maze"), "<p>Новое поле уберёт команды с экрана. Пройденные уровни сохранятся.</p><button type=\"button\" data-confirm=\"yes\">Создать поле</button><button type=\"button\" data-confirm=\"no\">Оставить</button>", (event) => {
    if (event.target.dataset.confirm === "yes") spawnMaze();
    else closeMenu();
  });
}

function spawnMaze() {
  stopAuto();
  closeMenu();
  const level = currentLevel();
  if (!level.random) state.programs[level.id] = state.program;
  state.randomLevel = generateMaze();
  state.program = createProgram(8);
  state.selected = null;
  runtime = createRuntime(state.randomLevel);
  mazeBuiltFor = "";
  render();
}

function nextLevel() {
  stopAuto();
  if (state.randomLevel) {
    spawnMaze();
    return;
  }
  if (state.levelIndex < campaign.length - 1) {
    openLevel(state.levelIndex + 1, true);
    return;
  }
  runtime.message = "Все уровни пройдены";
  render();
}

function openLevel(index, force = false) {
  if (!force && !isUnlocked(index)) return;
  stopAuto();
  closeMenu();
  state.randomLevel = null;
  state.levelIndex = index;
  state.program = normalizeProgram(state.programs[campaign[index].id]);
  state.selected = null;
  runtime = createRuntime(campaign[index]);
  mazeBuiltFor = "";
  save();
  render();
}

function isUnlocked(index) {
  return index === 0 || state.cleared.includes(campaign[index - 1].id);
}

function normalizeProgram(program) {
  const blank = createProgram(8);
  if (!program) return blank;
  ["F1", "F2", "F3"].forEach((fn) => {
    for (let index = 0; index < 8; index += 1) blank[fn][index] = program[fn]?.[index] || null;
  });
  return blank;
}

function render() {
  const level = currentLevel();
  document.querySelector("#level-name").textContent = level.name;
  document.querySelector("#level-subtitle").textContent = level.subtitle;
  speedInput.value = String(state.speed);
  const multiplier = SPEED[state.speed - 1];
  speedValue.textContent = `${multiplier.toFixed(multiplier < 1 && multiplier !== 0.5 ? 2 : 1)}x`;
  renderMaze(level);
  renderEditor();
  const kicker = { IDLE: "Готов", RUNNING: "Идёт", PAUSED: "Пауза", SUCCESS: "Финиш", ERROR: "Ошибка", DONE: "Стоп" };
  document.querySelector("#status-kicker").textContent = kicker[runtime.status] || "Готов";
  statusText.textContent = runtime.warning && runtime.status !== "ERROR" && runtime.status !== "SUCCESS"
    ? `${runtime.message} ${runtime.warning}`
    : runtime.message;
  document.querySelector("#steps").textContent = `${runtime.steps} / 500`;
  document.querySelector("#current-fn").textContent = runtime.highlight?.fn || runtime.stack.at(-1)?.fn || "F1";
  document.querySelector("#cursor-pos").textContent = `${runtime.cursor.c + 1}, ${runtime.cursor.r + 1}`;
  statusbar.classList.toggle("success", runtime.status === "SUCCESS");
  statusbar.classList.toggle("error", runtime.status === "ERROR");
  statusbar.classList.toggle("warn", Boolean(runtime.warning) && runtime.status !== "ERROR" && runtime.status !== "SUCCESS");
  const campaignDone = !level.random && state.levelIndex === campaign.length - 1 && runtime.status === "SUCCESS";
  nextButton.hidden = runtime.status !== "SUCCESS" || campaignDone;
  nextButton.textContent = level.random ? "Ещё лабиринт" : "Следующий уровень";
  progressEl.textContent = `${state.cleared.length} / ${campaign.length}`;
  const runnable = hasCommand(state.program.F1);
  document.querySelector("#start").disabled = !runnable || runtime.status === "RUNNING" || runtime.status === "SUCCESS" || runtime.status === "ERROR";
  document.querySelector("#pause").disabled = runtime.status !== "RUNNING";
  document.querySelector("#step").disabled = !runnable || runtime.status === "SUCCESS" || runtime.status === "ERROR";
}

function renderMaze(level) {
  if (mazeBuiltFor !== level.id) {
    mazeBuiltFor = level.id;
    const columns = level.grid[0].length;
    mazeEl.style.gridTemplateColumns = `repeat(${columns}, minmax(0, 1fr))`;
    mazeEl.replaceChildren();
    level.grid.forEach((row, r) => row.forEach((_, c) => {
      const cell = document.createElement("div");
      cell.dataset.pos = `${r},${c}`;
      mazeEl.append(cell);
    }));
    const robot = document.createElement("div");
    robot.className = "robot";
    robot.textContent = "➤";
    robot.setAttribute("aria-hidden", "true");
    mazeEl.append(robot);
  }
  mazeEl.querySelectorAll(".cell, [data-pos]").forEach((node) => {
    if (!node.dataset.pos) return;
    const [r, c] = node.dataset.pos.split(",").map(Number);
    const cell = runtime.grid[r][c];
    node.className = "cell";
    if (cell.kind === "WALL") node.classList.add("wall");
    if (cell.kind === "FINISH") node.classList.add("finish");
    if (cell.color) node.classList.add(cell.color.toLowerCase());
    if (r === runtime.cursor.r && c === runtime.cursor.c && cell.kind !== "WALL") node.classList.add("here");
    if (runtime.painted && runtime.painted.r === r && runtime.painted.c === c) node.classList.add("flash");
    node.textContent = cell.kind === "FINISH" ? "⚑" : "";
  });
  runtime.painted = null;
  mazeEl.classList.toggle("won", runtime.status === "SUCCESS");
  placeCursor(runtime.status === "RUNNING" || runtime.status === "PAUSED");
}

function placeCursor(animate) {
  const robot = mazeEl.querySelector(".robot");
  const cell = mazeEl.querySelector(`[data-pos="${runtime.cursor.r},${runtime.cursor.c}"]`);
  if (!robot || !cell) return;
  const gridRect = mazeEl.getBoundingClientRect();
  const cellRect = cell.getBoundingClientRect();
  if (!animate) robot.style.transition = "none";
  robot.style.width = `${cellRect.width}px`;
  robot.style.height = `${cellRect.height}px`;
  robot.style.setProperty("--x", `${cellRect.left - gridRect.left}px`);
  robot.style.setProperty("--y", `${cellRect.top - gridRect.top}px`);
  robot.style.setProperty("--rot", `${ROTATION[runtime.cursor.dir]}deg`);
  if (!animate) {
    robot.getBoundingClientRect();
    robot.style.transition = "";
  }
  if (runtime.shake) {
    robot.classList.remove("shake");
    robot.getBoundingClientRect();
    robot.classList.add("shake");
    runtime.shake = false;
  }
}

function renderEditor() {
  const hint = document.querySelector("#editor-hint");
  hint.textContent = state.selected
    ? `Выбран слот ${state.selected.index + 1} в ${state.selected.fn}. Следующая команда запишется сюда.`
    : "Нажмите слот, затем команду. Без выбора команда попадёт в первый пустой слот.";
  document.querySelectorAll(".function-card").forEach((card) => {
    card.classList.toggle("running", card.dataset.fn === runtime.highlight?.fn);
    card.classList.toggle("editing", card.dataset.fn === state.selected?.fn);
  });
  document.querySelectorAll(".slot-content").forEach((node) => {
    const fn = node.dataset.fn;
    const index = Number(node.dataset.index);
    const slot = state.program[fn][index];
    const dot = node.querySelector(".condition-dot");
    dot.className = "condition-dot";
    const condition = slot?.condition || "ANY";
    if (condition !== "ANY") dot.classList.add(condition.toLowerCase());
    node.querySelector(".condition-label").textContent = CONDITION_LABEL[condition];
    node.classList.toggle("empty", !slot?.command);
    node.querySelector(".command-name").textContent = slot?.command ? LABELS[slot.command] : "Добавить";
    const selected = state.selected?.fn === fn && state.selected?.index === index;
    const current = runtime.highlight?.fn === fn && runtime.highlight?.index === index;
    const bad = runtime.errorSlot?.fn === fn && runtime.errorSlot?.index === index;
    const done = runtime.done?.includes(`${fn}:${index}`);
    node.classList.toggle("selected", selected);
    node.classList.toggle("current", Boolean(current) && !bad);
    node.classList.toggle("skipped", Boolean(current) && runtime.skipped && !bad);
    node.classList.toggle("bad", Boolean(bad));
    node.classList.toggle("done", Boolean(done) && !current && !bad);
  });
  const selectedSlot = state.selected ? state.program[state.selected.fn][state.selected.index] : null;
  document.querySelectorAll(".condition-option").forEach((button) => {
    button.classList.toggle("is-on", selectedSlot?.condition === button.dataset.condition);
  });
}

function openLevelMenu(anchor) {
  const buttons = campaign.map((level, index) => {
    const mark = state.cleared.includes(level.id) ? "✓ " : "";
    const locked = isUnlocked(index) ? "" : " disabled";
    const current = !state.randomLevel && index === state.levelIndex ? " aria-current=\"true\"" : "";
    return `<button type="button" data-level="${index}"${locked}${current}>${mark}${level.name}. ${level.subtitle}</button>`;
  }).join("");
  openMenu(anchor, buttons, (event) => {
    const button = event.target.closest("[data-level]");
    if (!button || button.disabled) return;
    openLevel(Number(button.dataset.level));
  });
}

function openLesson(index) {
  lessonIndex = index;
  const lesson = LESSONS[index];
  document.querySelector("#lesson").hidden = false;
  document.querySelector("#lesson-kicker").textContent = `${index + 1} из ${LESSONS.length}`;
  document.querySelector("#lesson-title").textContent = lesson.title;
  document.querySelector("#lesson-body").textContent = lesson.body;
  document.querySelector("#lesson-next").textContent = index === LESSONS.length - 1 ? "Понятно" : "Далее";
}

function nextLesson() {
  if (lessonIndex >= LESSONS.length - 1) closeLesson();
  else openLesson(lessonIndex + 1);
}

function closeLesson() {
  document.querySelector("#lesson").hidden = true;
  try { localStorage.setItem(LESSON_KEY, "1"); } catch { /* необязательно */ }
}

function showTip(host, event) {
  const tip = document.querySelector("#tip");
  if (!host) {
    tip.hidden = true;
    return;
  }
  tip.textContent = host.dataset.tip;
  tip.hidden = false;
  moveTip(event);
}

function moveTip(event) {
  const tip = document.querySelector("#tip");
  if (tip.hidden || !event) return;
  const x = Math.min(event.clientX + 14, window.innerWidth - tip.offsetWidth - 8);
  const y = Math.min(event.clientY + 18, window.innerHeight - tip.offsetHeight - 8);
  tip.style.left = `${Math.max(8, x)}px`;
  tip.style.top = `${Math.max(8, y)}px`;
}

function openMenu(anchor, html, onClick) {
  closeMenu();
  menuEl = document.createElement("div");
  menuEl.className = "menu";
  menuEl.innerHTML = html;
  document.body.append(menuEl);
  const rect = anchor.getBoundingClientRect();
  menuEl.style.top = `${rect.bottom + 8}px`;
  menuEl.style.left = `${Math.min(rect.left, window.innerWidth - menuEl.offsetWidth - 12)}px`;
  if (onClick) menuEl.addEventListener("click", onClick);
}

function closeMenu() {
  menuEl?.remove();
  menuEl = null;
}
