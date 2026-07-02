const DURATIONS = { focus: 25 * 60, short: 5 * 60, long: 15 * 60 };
const RING_CIRCUMFERENCE = 2 * Math.PI * 100;
const STORAGE_KEY = "focusflow_state_v1";

let state = loadState();

let mode = "focus";
let secondsLeft = DURATIONS.focus;
let timerId = null;
let running = false;
let selectedTaskId = state.tasks.find(t => !t.done)?.id ?? null;

const timeDisplay = document.getElementById("timeDisplay");
const ringProgress = document.getElementById("ringProgress");
const startBtn = document.getElementById("startBtn");
const resetBtn = document.getElementById("resetBtn");
const skipBtn = document.getElementById("skipBtn");
const modeTabs = document.querySelectorAll(".mode-tab");
const taskForm = document.getElementById("taskForm");
const taskInput = document.getElementById("taskInput");
const taskList = document.getElementById("taskList");
const currentTaskLabel = document.getElementById("currentTaskLabel");
const streakValueEl = document.getElementById("streakValue");
const todayValueEl = document.getElementById("todayValue");
const celebrateEl = document.getElementById("celebrate");

ringProgress.style.strokeDasharray = RING_CIRCUMFERENCE;

function loadState() {
  const raw = localStorage.getItem(STORAGE_KEY);
  const today = todayKey();
  const defaults = { tasks: [], streak: 0, lastCompletedDay: null, completionsByDay: {} };
  if (!raw) return defaults;
  try {
    const parsed = JSON.parse(raw);
    return { ...defaults, ...parsed };
  } catch {
    return defaults;
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

function updateStreakDisplay() {
  streakValueEl.textContent = state.streak;
  todayValueEl.textContent = state.completionsByDay[todayKey()] || 0;
}

function recordCompletion() {
  const today = todayKey();
  state.completionsByDay[today] = (state.completionsByDay[today] || 0) + 1;

  if (state.lastCompletedDay !== today) {
    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    if (state.lastCompletedDay === yesterday) {
      state.streak += 1;
    } else {
      state.streak = 1;
    }
    state.lastCompletedDay = today;
  }
  saveState();
  updateStreakDisplay();
}

function formatTime(totalSeconds) {
  const m = Math.floor(totalSeconds / 60).toString().padStart(2, "0");
  const s = Math.floor(totalSeconds % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

function updateRing() {
  const total = DURATIONS[mode];
  const fraction = secondsLeft / total;
  ringProgress.style.strokeDashoffset = RING_CIRCUMFERENCE * (1 - fraction);
}

function render() {
  timeDisplay.textContent = formatTime(secondsLeft);
  updateRing();
  document.title = `${formatTime(secondsLeft)} · Focus Flow`;
}

function setMode(newMode, resetTime = true) {
  mode = newMode;
  document.body.classList.remove("mode-focus", "mode-short", "mode-long");
  document.body.classList.add(`mode-${mode}`);
  modeTabs.forEach(tab => tab.classList.toggle("active", tab.dataset.mode === newMode));
  if (resetTime) {
    pause();
    secondsLeft = DURATIONS[mode];
  }
  render();
}

function tick() {
  secondsLeft -= 1;
  render();
  if (secondsLeft <= 0) {
    completeSession();
  }
}

function start() {
  if (running) return;
  running = true;
  startBtn.textContent = "Pause";
  startBtn.classList.add("running");
  timerId = setInterval(tick, 1000);
}

function pause() {
  running = false;
  startBtn.textContent = "Start";
  startBtn.classList.remove("running");
  clearInterval(timerId);
}

function reset() {
  pause();
  secondsLeft = DURATIONS[mode];
  render();
}

function completeSession() {
  pause();
  playChime();

  if (mode === "focus") {
    recordCompletion();
    if (selectedTaskId) {
      const task = state.tasks.find(t => t.id === selectedTaskId);
      if (task) {
        task.pomodoros = (task.pomodoros || 0) + 1;
        saveState();
        renderTasks();
      }
    }
    launchConfetti();
    const nextMode = (state.completionsByDay[todayKey()] % 4 === 0) ? "long" : "short";
    setMode(nextMode);
  } else {
    setMode("focus");
  }
}

function skip() {
  pause();
  // Skipping doesn't earn credit toward a long break, so always drop to a short break.
  setMode(mode === "focus" ? "short" : "focus");
}

function playChime() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = freq;
      osc.type = "sine";
      gain.gain.setValueAtTime(0.001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.2, ctx.currentTime + i * 0.12 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.12 + 0.4);
      osc.connect(gain).connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.12);
      osc.stop(ctx.currentTime + i * 0.12 + 0.4);
    });
  } catch {
    /* audio unavailable, ignore */
  }
}

function launchConfetti() {
  const colors = ["#7c9eff", "#ff9a7c", "#7cffb8", "#ffe27c"];
  for (let i = 0; i < 60; i++) {
    const piece = document.createElement("div");
    piece.className = "confetti";
    piece.style.left = `${Math.random() * 100}%`;
    piece.style.background = colors[Math.floor(Math.random() * colors.length)];
    piece.style.animationDelay = `${Math.random() * 0.4}s`;
    piece.style.animationDuration = `${1.8 + Math.random() * 1}s`;
    celebrateEl.appendChild(piece);
    setTimeout(() => piece.remove(), 3000);
  }
}

modeTabs.forEach(tab => {
  tab.addEventListener("click", () => setMode(tab.dataset.mode));
});

startBtn.addEventListener("click", () => (running ? pause() : start()));
resetBtn.addEventListener("click", reset);
skipBtn.addEventListener("click", skip);

function renderTasks() {
  taskList.innerHTML = "";
  if (state.tasks.length === 0) {
    const empty = document.createElement("li");
    empty.className = "empty-state";
    empty.textContent = "No tasks yet — add one to focus on.";
    taskList.appendChild(empty);
  }
  state.tasks.forEach(task => {
    const li = document.createElement("li");
    li.className = "task-item" + (task.done ? " done" : "") + (task.id === selectedTaskId ? " selected" : "");
    li.innerHTML = `
      <span class="task-check">${task.done ? "&#10003;" : ""}</span>
      <span class="task-text">${escapeHtml(task.text)}</span>
      <span class="task-pomos">${task.pomodoros ? "🍅×" + task.pomodoros : ""}</span>
      <button class="task-delete" title="Delete">&times;</button>
    `;
    li.querySelector(".task-check").addEventListener("click", (e) => {
      e.stopPropagation();
      task.done = !task.done;
      saveState();
      renderTasks();
    });
    li.querySelector(".task-delete").addEventListener("click", (e) => {
      e.stopPropagation();
      state.tasks = state.tasks.filter(t => t.id !== task.id);
      if (selectedTaskId === task.id) selectedTaskId = null;
      saveState();
      renderTasks();
      updateCurrentTaskLabel();
    });
    li.addEventListener("click", () => {
      selectedTaskId = task.id;
      renderTasks();
      updateCurrentTaskLabel();
    });
    taskList.appendChild(li);
  });
}

function updateCurrentTaskLabel() {
  const task = state.tasks.find(t => t.id === selectedTaskId);
  currentTaskLabel.textContent = task ? `Focusing on: ${task.text}` : "No task selected";
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

taskForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const text = taskInput.value.trim();
  if (!text) return;
  const task = { id: Date.now().toString(), text, done: false, pomodoros: 0 };
  state.tasks.push(task);
  if (!selectedTaskId) selectedTaskId = task.id;
  saveState();
  taskInput.value = "";
  renderTasks();
  updateCurrentTaskLabel();
});

setMode("focus", true);
renderTasks();
updateCurrentTaskLabel();
updateStreakDisplay();
