// Configuración del experimento
const LETTERS = ["R", "F", "G"];
const ANGLES = [0, 45, 90, 135, 180];
const PRACTICE_TRIALS = 10;
const EXPERIMENTAL_TRIALS = 60;

const screenStart = document.getElementById("screen-start");
const screenExperiment = document.getElementById("screen-experiment");
const screenEnd = document.getElementById("screen-end");

const participantInput = document.getElementById("participant-id");
const btnStart = document.getElementById("btn-start");
const btnNormal = document.getElementById("btn-normal");
const btnMirror = document.getElementById("btn-mirror");
const btnDownload = document.getElementById("btn-download");
const btnRestart = document.getElementById("btn-restart");

const phaseLabel = document.getElementById("phase-label");
const progressLabel = document.getElementById("progress-label");
const fixationEl = document.getElementById("fixation");
const stimulusEl = document.getElementById("stimulus");
const feedbackEl = document.getElementById("feedback");
const summaryText = document.getElementById("summary-text");

let participantId = "P01";
let trials = [];
let currentIndex = 0;
let trialStartTime = 0;
let awaitingResponse = false;
let results = [];

function shuffle(array) {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function buildTrials(count, phase) {
  const list = [];
  for (let i = 0; i < count; i++) {
    const letter = LETTERS[Math.floor(Math.random() * LETTERS.length)];
    const angle = ANGLES[Math.floor(Math.random() * ANGLES.length)];
    const isMirrored = Math.random() < 0.5;
    list.push({
      phase,
      letter,
      angle,
      isMirrored,
      expectedKey: isMirrored ? "j" : "f"
    });
  }
  return shuffle(list);
}

function startExperiment() {
  participantId = (participantInput.value || "P01").trim();
  results = [];
  currentIndex = 0;

  const practice = buildTrials(PRACTICE_TRIALS, "practice");
  const main = buildTrials(EXPERIMENTAL_TRIALS, "main");
  trials = [...practice, ...main];

  screenStart.classList.add("hidden");
  screenEnd.classList.add("hidden");
  screenExperiment.classList.remove("hidden");

  runTrial();
}

function runTrial() {
  if (currentIndex >= trials.length) {
    finishExperiment();
    return;
  }

  const trial = trials[currentIndex];
  awaitingResponse = false;

  phaseLabel.textContent = trial.phase === "practice" ? "Fase de Práctica" : "Fase Experimental";
  progressLabel.textContent = `Ensayo ${currentIndex + 1} / ${trials.length}`;

  stimulusEl.classList.add("hidden");
  feedbackEl.classList.add("hidden");
  fixationEl.classList.remove("hidden");

  setTimeout(() => {
    fixationEl.classList.add("hidden");
    stimulusEl.textContent = trial.letter;

    const scaleX = trial.isMirrored ? -1 : 1;
    stimulusEl.style.transform = `scaleX(${scaleX}) rotate(${trial.angle}deg)`;
    stimulusEl.classList.remove("hidden");

    trialStartTime = performance.now();
    awaitingResponse = true;
  }, 500);
}

function submitResponse(key, inputMode) {
  if (!awaitingResponse) return;
  if (key !== "f" && key !== "j") return;

  const rtMs = Math.round(performance.now() - trialStartTime);
  awaitingResponse = false;

  const trial = trials[currentIndex];
  const isCorrect = key === trial.expectedKey;

  if (trial.phase === "main") {
    results.push({
      participant_id: participantId,
      trial_number: currentIndex - PRACTICE_TRIALS + 1,
      letter: trial.letter,
      angle: trial.angle,
      is_mirrored: trial.isMirrored ? 1 : 0,
      expected_key: trial.expectedKey.toUpperCase(),
      response_key: key.toUpperCase(),
      input_mode: inputMode,
      correct: isCorrect ? 1 : 0,
      rt_ms: rtMs
    });
  }

  stimulusEl.classList.add("hidden");
  feedbackEl.textContent = isCorrect ? "Correcto" : "Incorrecto";
  feedbackEl.className = `feedback ${isCorrect ? "correct" : "incorrect"}`;
  feedbackEl.classList.remove("hidden");

  currentIndex++;
  setTimeout(runTrial, 400);
}

function handleKeyPress(e) {
  if (!awaitingResponse) return;
  const key = e.key.toLowerCase();
  if (key === "f" || key === "j") {
    submitResponse(key, "keyboard");
  }
}

function finishExperiment() {
  screenExperiment.classList.add("hidden");
  screenEnd.classList.remove("hidden");

  const correctCount = results.filter((r) => r.correct === 1).length;
  const accuracy = results.length ? ((correctCount / results.length) * 100).toFixed(1) : 0;

  summaryText.textContent = `Participante ${participantId}: ${results.length} ensayos registrados con ${accuracy}% de precisión.`;
}

function downloadCSV() {
  if (!results.length) return;
  const headers = Object.keys(results[0]);
  const rows = results.map((row) => headers.map((h) => row[h]).join(","));
  const csvContent = [headers.join(","), ...rows].join("\n");

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `rotacion_mental_${participantId}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

btnStart.addEventListener("click", startExperiment);
btnNormal.addEventListener("click", () => submitResponse("f", "button"));
btnMirror.addEventListener("click", () => submitResponse("j", "button"));
btnDownload.addEventListener("click", downloadCSV);
btnRestart.addEventListener("click", () => {
  screenEnd.classList.add("hidden");
  screenStart.classList.remove("hidden");
});
window.addEventListener("keydown", handleKeyPress);