const ALLOWED_KEYS = {
  Space: { key: " ", code: "Space" },
  ArrowUp: { key: "ArrowUp", code: "ArrowUp" },
  ArrowDown: { key: "ArrowDown", code: "ArrowDown" },
  ArrowLeft: { key: "ArrowLeft", code: "ArrowLeft" },
  ArrowRight: { key: "ArrowRight", code: "ArrowRight" },
  W: { key: "w", code: "KeyW" },
  A: { key: "a", code: "KeyA" },
  S: { key: "s", code: "KeyS" },
  D: { key: "d", code: "KeyD" },
  Enter: { key: "Enter", code: "Enter" },
  E: { key: "e", code: "KeyE" },
  F: { key: "f", code: "KeyF" }
};

chrome.runtime.onInstalled.addListener(() => {
  if (chrome.sidePanel?.setPanelBehavior) {
    chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});
  }
});

async function activeTab() {
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  if (!tab?.id) throw new Error("I could not find an active browser tab.");
  return tab;
}

function safeWebUrl(raw) {
  const url = new URL(raw);
  if (!['http:', 'https:'].includes(url.protocol)) throw new Error("Only normal http and https websites can be opened.");
  return url.href;
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  (async () => {
    switch (message?.type) {
      case "GET_ACTIVE_TAB": {
        const tab = await activeTab();
        return { ok: true, tab: { id: tab.id, title: tab.title || "Untitled tab", url: tab.url || "" } };
      }
      case "OPEN_URL": {
        const url = safeWebUrl(String(message.url || ""));
        await chrome.tabs.create({ url });
        return { ok: true, message: `Opening ${new URL(url).hostname}.` };
      }
      case "CAPTURE_SCREEN": {
        const tab = await activeTab();
        const dataUrl = await chrome.tabs.captureVisibleTab(tab.windowId, { format: "jpeg", quality: 70 });
        return { ok: true, dataUrl, title: tab.title || "Current tab" };
      }
      case "GET_PAGE_INFO": {
        const tab = await activeTab();
        const results = await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          func: () => ({
            title: document.title,
            url: location.href,
            viewport: `${innerWidth} × ${innerHeight}`,
            canvases: [...document.querySelectorAll('canvas')].slice(0, 8).map((c, i) => ({
              number: i + 1,
              width: c.width,
              height: c.height,
              visible: !!(c.getClientRects().length && getComputedStyle(c).visibility !== 'hidden')
            })),
            buttons: document.querySelectorAll('button,[role="button"]').length,
            links: document.querySelectorAll('a[href]').length,
            note: 'Only page structure is inspected. Form values and typed content are not collected.'
          })
        });
        return { ok: true, info: results?.[0]?.result || {} };
      }
      case "SEND_KEY": {
        const keyName = String(message.key || "");
        const keyInfo = ALLOWED_KEYS[keyName];
        if (!keyInfo) throw new Error("That key is not in Capri's allowed control list.");
        const tab = await activeTab();
        await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          args: [keyInfo],
          func: (k) => {
            const target = (document.activeElement && document.activeElement !== document.body)
              ? document.activeElement
              : (document.querySelector('canvas') || document.body || window);
            const opts = { key: k.key, code: k.code, bubbles: true, cancelable: true, composed: true };
            target.dispatchEvent(new KeyboardEvent('keydown', opts));
            window.dispatchEvent(new KeyboardEvent('keydown', opts));
            setTimeout(() => {
              target.dispatchEvent(new KeyboardEvent('keyup', opts));
              window.dispatchEvent(new KeyboardEvent('keyup', opts));
            }, 85);
          }
        });
        return { ok: true, message: `Sent ${keyName} to the active tab. Some games ignore simulated keyboard events.` };
      }
      case "SCROLL_PAGE": {
        const direction = message.direction === "up" ? -1 : 1;
        const tab = await activeTab();
        await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          args: [direction],
          func: (dir) => window.scrollBy({ top: dir * Math.max(250, innerHeight * 0.7), behavior: 'smooth' })
        });
        return { ok: true, message: `Scrolled ${direction < 0 ? 'up' : 'down'}.` };
      }
      default:
        throw new Error("Unknown Capri command.");
    }
  })().then(sendResponse).catch(error => sendResponse({ ok: false, error: error?.message || String(error) }));
  return true;
});
