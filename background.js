const STORAGE_PREFIX = "volumeBooster.";

chrome.tabs.onRemoved.addListener((tabId) => {
  chrome.storage.local.remove([
    `${STORAGE_PREFIX}volume.${tabId}`,
    `${STORAGE_PREFIX}enabled.${tabId}`,
  ]);
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === "GET_TAB_ID" && sender.tab?.id != null) {
    sendResponse({ tabId: sender.tab.id });
    return true;
  }
});
