const STORAGE_PREFIX = "volumeBooster.";
const MIN_VOLUME = 10;
const MAX_VOLUME = 600;

let tabId = null;
let currentVolume = 100;
let currentEnabled = true;

let sharedCtx = null;
const elementMap = new Map();
let pendingBoosts = [];

function currentGainValue() {
  if (!currentEnabled) return 1;
  const v = Math.max(MIN_VOLUME, Math.min(MAX_VOLUME, Number(currentVolume)));
  return isNaN(v) ? 1 : v / 100;
}

function connectElement(el) {
  if (elementMap.has(el)) return;
  try {
    const source = sharedCtx.createMediaElementSource(el);
    const gainNode = sharedCtx.createGain();
    source.connect(gainNode);
    gainNode.connect(sharedCtx.destination);
    gainNode.gain.value = currentGainValue();
    elementMap.set(el, gainNode);
  } catch (e) {
    if (e.name !== "InvalidStateError") {
      console.warn("[VolumeBooster]", e.name, e.message);
    }
  }
}

function boostElement(el) {
  if (elementMap.has(el)) return;
  if (!sharedCtx) {
    if (!pendingBoosts.includes(el)) pendingBoosts.push(el);
    return;
  }
  connectElement(el);
}

function applyGainToAll() {
  const gain = currentGainValue();
  elementMap.forEach((gainNode) => { gainNode.gain.value = gain; });
}

function applyToAll() {
  document.querySelectorAll("audio, video").forEach(boostElement);
}

function removeResumeListeners() {
  ["click", "keydown", "touchstart"].forEach((evt) => {
    document.removeEventListener(evt, onUserGesture, true);
  });
}

function onUserGesture() {
  if (!sharedCtx) {
    sharedCtx = new AudioContext();
  }
  if (sharedCtx.state === "suspended") {
    sharedCtx.resume().then(() => {
      if (sharedCtx.state === "running") removeResumeListeners();
    });
  } else {
    removeResumeListeners();
  }
  const toConnect = pendingBoosts.splice(0);
  toConnect.forEach(connectElement);
}

["click", "keydown", "touchstart"].forEach((evt) => {
  document.addEventListener(evt, onUserGesture, { capture: true });
});

window.addEventListener("beforeunload", () => {
  sharedCtx?.close();
});

let pendingNodes = [];
let observerTimer = null;

const observer = new MutationObserver((mutations) => {
  for (const mutation of mutations) {
    for (const node of mutation.addedNodes) {
      if (node.nodeType === 1) pendingNodes.push(node);
    }
  }
  clearTimeout(observerTimer);
  observerTimer = setTimeout(() => {
    for (const node of pendingNodes) {
      if (node.matches?.("audio, video")) boostElement(node);
      node.querySelectorAll?.("audio, video").forEach(boostElement);
    }
    pendingNodes = [];
  }, 150);
});

observer.observe(document.body || document.documentElement, {
  childList: true,
  subtree: true,
});

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg.type === "SET_STATE") {
    const v = Number(msg.volume);
    currentVolume = isNaN(v) ? currentVolume : Math.max(MIN_VOLUME, Math.min(MAX_VOLUME, v));
    currentEnabled = Boolean(msg.enabled);
    applyGainToAll();
    if (sharedCtx?.state === "suspended") sharedCtx.resume();
    sendResponse({ ok: true });
    return true;
  }
  if (msg.type === "GET_STATUS") {
    sendResponse({
      available: true,
      detectedCount: elementMap.size + pendingBoosts.length,
      boostedCount: elementMap.size,
      enabled: currentEnabled,
      volume: currentVolume,
    });
    return true;
  }
});

chrome.runtime.sendMessage({ type: "GET_TAB_ID" }, (response) => {
  if (chrome.runtime.lastError || !response?.tabId) return;
  tabId = response.tabId;
  chrome.storage.local.get(
    [`${STORAGE_PREFIX}volume.${tabId}`, `${STORAGE_PREFIX}enabled.${tabId}`],
    (result) => {
      const savedVol = result[`${STORAGE_PREFIX}volume.${tabId}`];
      const savedEn  = result[`${STORAGE_PREFIX}enabled.${tabId}`];
      if (savedVol !== undefined) {
        currentVolume = Math.max(MIN_VOLUME, Math.min(MAX_VOLUME, Number(savedVol)));
      }
      if (savedEn !== undefined) {
        currentEnabled = Boolean(savedEn);
      }
      applyToAll();
    }
  );
});
