const MAX_VOLUME = 600;
const MIN_VOLUME = 10;
const STORAGE_PREFIX = "volumeBooster.";

const slider = document.getElementById("slider");
const displayEl = document.getElementById("display");
const toggleBtn = document.getElementById("toggle");
const statusMsg = document.getElementById("status-msg");

let currentTabId = null;
let currentEnabled = true;
let isAvailable = false;
let debounceTimer = null;

// --- UI helpers ---
function updateDisplay(value) {
  displayEl.textContent = value;
}

function updateSliderTrack(value) {
  slider.style.setProperty("--val", (value / MAX_VOLUME) * 100 + "%");
}

function updatePresets(value) {
  document.querySelectorAll(".presets button").forEach((btn) => {
    btn.classList.toggle("active", Number(btn.dataset.v) === Number(value));
  });
}

function updateToggleUI(enabled) {
  toggleBtn.classList.toggle("on", enabled);
  toggleBtn.setAttribute("aria-pressed", String(enabled));
  slider.disabled = !enabled;
  document.querySelectorAll(".presets button").forEach((btn) => {
    btn.disabled = !enabled;
  });
}

// --- Send state to content script ---
function sendState(volume, enabled) {
  if (!currentTabId || !isAvailable) return;
  chrome.tabs.sendMessage(
    currentTabId,
    { type: "SET_STATE", volume, enabled },
    () => { void chrome.runtime.lastError; }
  );
}

// --- Slider ---
slider.addEventListener("input", () => {
  const value = Number(slider.value);
  updateDisplay(value);
  updateSliderTrack(value);
  updatePresets(value);
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    chrome.storage.local.set({ [`${STORAGE_PREFIX}volume.${currentTabId}`]: value });
    sendState(value, currentEnabled);
  }, 80);
});

// --- Toggle ---
toggleBtn.addEventListener("click", () => {
  currentEnabled = !currentEnabled;
  updateToggleUI(currentEnabled);
  chrome.storage.local.set({ [`${STORAGE_PREFIX}enabled.${currentTabId}`]: currentEnabled });
  sendState(Number(slider.value), currentEnabled);
});

// --- Presets ---
document.querySelectorAll(".presets button").forEach((btn) => {
  btn.addEventListener("click", () => {
    const value = Number(btn.dataset.v);
    slider.value = value;
    updateDisplay(value);
    updateSliderTrack(value);
    updatePresets(value);
    chrome.storage.local.set({ [`${STORAGE_PREFIX}volume.${currentTabId}`]: value });
    sendState(value, currentEnabled);
  });
});

function showUnavailable() {
  isAvailable = false;
  statusMsg.textContent = "Não disponível nesta página.";
  statusMsg.className = "status-msg unavailable";
  slider.disabled = true;
  toggleBtn.disabled = true;
  document.querySelectorAll(".presets button").forEach((btn) => { btn.disabled = true; });
}

// --- Init ---
chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
  const tab = tabs[0];
  if (!tab?.id) return;
  currentTabId = tab.id;

  // Skip pages where content scripts never run (chrome://, about:, etc.)
  const url = tab.url ?? "";
  if (!url.startsWith("http://") && !url.startsWith("https://")) {
    showUnavailable();
    return;
  }

  // Ping content script to check availability and get current state
  chrome.tabs.sendMessage(tab.id, { type: "GET_STATUS" }, (response) => {
    if (chrome.runtime.lastError || !response?.available) {
      showUnavailable();
      return;
    }

    isAvailable = true;
    const total = response.detectedCount ?? response.boostedCount ?? 0;
    if (total === 0) {
      statusMsg.textContent = "Nenhum elemento de áudio detectado.";
      statusMsg.className = "status-msg warn";
    } else {
      const s = total === 1 ? "elemento" : "elementos";
      statusMsg.textContent = `${total} ${s} detectado${total === 1 ? "" : "s"}.`;
      statusMsg.className = "status-msg ok";
    }

    // Read saved volume and enabled state for this tab — update UI only, no sendMessage
    chrome.storage.local.get(
      [`${STORAGE_PREFIX}volume.${currentTabId}`, `${STORAGE_PREFIX}enabled.${currentTabId}`],
      (result) => {
        const savedVol = result[`${STORAGE_PREFIX}volume.${currentTabId}`];
        const savedEn = result[`${STORAGE_PREFIX}enabled.${currentTabId}`];
        const v = savedVol !== undefined ? savedVol : 100;
        currentEnabled = savedEn !== undefined ? Boolean(savedEn) : true;

        slider.value = v;
        updateDisplay(v);
        updateSliderTrack(v);
        updatePresets(v);
        updateToggleUI(currentEnabled);
      }
    );
  });
});
