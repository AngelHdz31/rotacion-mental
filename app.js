// Protocolo estandarizado basado en Cooper & Shepard (1973)
// 6 caracteres alfanuméricos asimétricos × 6 ángulos × 2 estados (normal/espejo) = 72 ensayos exactos
const CHARACTERS = ["R", "J", "G", "2", "5", "7"];
const ANGLES = [0, 60, 120, 180, 240, 300];
const REPETITIONS_PER_CELL = 1; // 1 repetición = 72 ensayos (~3 min); 2 repeticiones = 144 ensayos
const FIXATION_MS = 500;
const INTER_TRIAL_MS = 400;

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
let practiceCount = 0;
let experimentalCount = 0;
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

// Bloque de práctica balanceado: 6 ángulos × 2 estados = 12 ensayos
function buildPracticeTrials() {
  const list = [];
  ANGLES.forEach((angle, idx) => {
    [false, true].forEach((isMirrored, stateIdx) => {
      const char = CHARACTERS[(idx + stateIdx) % CHARACTERS.length];
      list.push({
        phase: "practice",
        character: char,
        angle,
        angularDistance: Math.min(angle, 360 - angle),
        isMirrored,
        expectedKey: isMirrored ? "j" : "f"
      });
    });
  });
  return shuffle(list);
}

// Bloque experimental factorial completo: 6 caracteres × 6 ángulos × 2 estados = 72 ensayos
function buildExperimentalTrials() {
  const list = [];
  for (let rep = 0; rep < REPETITIONS_PER_CELL; rep++) {
    for (const character of CHARACTERS) {
      for (const angle of ANGLES) {
        for (const isMirrored of [false, true]) {
          list.push({
            phase: "main",
            character,
            angle,
            angularDistance: Math.min(angle, 360 - angle),
            isMirrored,
            expectedKey: isMirrored ? "j" : "f"
          });
        }
      }
    }
  }
  return shuffle(list);
}

function startExperiment() {
  participantId = (participantInput.value || "P01").trim();
  results = [];
  currentIndex = 0;

  const practice = buildPracticeTrials();
  const main = buildExperimentalTrials();
  practiceCount = practice.length;
  experimentalCount = main.length;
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

  if (trial.phase === "practice") {
    phaseLabel.textContent = "Fase de Práctica (con retroalimentación)";
    progressLabel.textContent = `Práctica ${currentIndex + 1} / ${practiceCount}`;
  } else {
    const expIdx = currentIndex - practiceCount + 1;
    phaseLabel.textContent = "Fase Experimental";
    progressLabel.textContent = `Ensayo ${expIdx} / ${experimentalCount}`;
  }

  stimulusEl.classList.add("hidden");
  feedbackEl.classList.add("hidden");
  fixationEl.classList.remove("hidden");

  setTimeout(() => {
    fixationEl.classList.add("hidden");
    stimulusEl.textContent = trial.character;

    // En CSS las transformaciones se aplican de derecha a izquierda:
    // primero reflejamos horizontalmente (scaleX) y luego rotamos (rotate)
    const scaleX = trial.isMirrored ? -1 : 1;
    stimulusEl.style.transform = `rotate(${trial.angle}deg) scaleX(${scaleX})`;
    stimulusEl.classList.remove("hidden");

    trialStartTime = performance.now();
    awaitingResponse = true;
  }, FIXATION_MS);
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
      trial_number: currentIndex - practiceCount + 1,
      character: trial.character,
      angle: trial.angle,
      angular_distance: trial.angularDistance,
      is_mirrored: trial.isMirrored ? 1 : 0,
      expected_key: trial.expectedKey.toUpperCase(),
      response_key: key.toUpperCase(),
      input_mode: inputMode,
      correct: isCorrect ? 1 : 0,
      rt_ms: rtMs
    });
  }

  stimulusEl.classList.add("hidden");

  // Solo mostramos retroalimentación durante la práctica (protocolo estándar)
  if (trial.phase === "practice") {
    feedbackEl.textContent = isCorrect ? "Correcto" : "Incorrecto";
    feedbackEl.className = `feedback ${isCorrect ? "correct" : "incorrect"}`;
    feedbackEl.classList.remove("hidden");
  }

  currentIndex++;
  setTimeout(runTrial, INTER_TRIAL_MS);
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

  summaryText.textContent = `Participante ${participantId}: ${results.length} ensayos experimentales registrados con ${accuracy}% de precisión.`;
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