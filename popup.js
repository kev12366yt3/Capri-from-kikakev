const statusEl = document.getElementById('status');
const setStatus = (message) => { statusEl.textContent = message; };

// Open CAPRI's own game in a separate Chrome popup window.
document.getElementById('openGame').addEventListener('click', async () => {
  try {
    await chrome.windows.create({
      url: chrome.runtime.getURL('game.html'),
      type: 'popup',
      width: 1050,
      height: 760,
      focused: true
    });
    setStatus('CAPRI GAME WINDOW OPENED.');
  } catch (error) {
    setStatus('Could not open game window: ' + error.message);
  }
});

// Quick links open in a new tab.
document.querySelectorAll('[data-url]').forEach((button) => {
  button.addEventListener('click', async () => {
    try {
      await chrome.tabs.create({ url: button.dataset.url, active: true });
      setStatus('OPENING ' + new URL(button.dataset.url).hostname.toUpperCase());
    } catch (error) {
      setStatus('Could not open site: ' + error.message);
    }
  });
});

// Custom launcher deliberately allows only normal web URLs.
document.getElementById('urlForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const raw = document.getElementById('urlInput').value.trim();
  if (!raw) return setStatus('ENTER A WEBSITE ADDRESS FIRST.');
  let parsed;
  try {
    parsed = new URL(/^https?:\/\//i.test(raw) ? raw : 'https://' + raw);
  } catch {
    return setStatus('THAT DOES NOT LOOK LIKE A VALID WEB ADDRESS.');
  }
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    return setStatus('ONLY HTTP AND HTTPS WEBSITE LINKS ARE ALLOWED.');
  }
  try {
    await chrome.tabs.create({ url: parsed.href, active: true });
    setStatus('OPENING ' + parsed.hostname.toUpperCase());
  } catch (error) {
    setStatus('Could not open site: ' + error.message);
  }
});

// A single synthetic key tap. Many browser games accept this; some deliberately
// ignore synthetic events or require trusted physical input.
async function tapKey(key) {
  try {
    const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    if (!tab?.id || !/^https?:/.test(tab.url || '')) {
      return setStatus('OPEN A NORMAL WEBSITE OR WEB GAME TAB FIRST.');
    }
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      args: [key],
      func: (pressedKey) => {
        const keyMap = {
          ' ': { key: ' ', code: 'Space', keyCode: 32, which: 32 },
          ArrowUp: { key: 'ArrowUp', code: 'ArrowUp', keyCode: 38, which: 38 },
          ArrowDown: { key: 'ArrowDown', code: 'ArrowDown', keyCode: 40, which: 40 },
          ArrowLeft: { key: 'ArrowLeft', code: 'ArrowLeft', keyCode: 37, which: 37 },
          ArrowRight: { key: 'ArrowRight', code: 'ArrowRight', keyCode: 39, which: 39 }
        };
        const mapped = keyMap[pressedKey];
        if (!mapped) return false;
        const target = document.activeElement && document.activeElement !== document.body
          ? document.activeElement : document;
        const options = { ...mapped, bubbles: true, cancelable: true, composed: true };
        window.dispatchEvent(new KeyboardEvent('keydown', options));
        document.dispatchEvent(new KeyboardEvent('keydown', options));
        target.dispatchEvent(new KeyboardEvent('keydown', options));
        setTimeout(() => {
          window.dispatchEvent(new KeyboardEvent('keyup', options));
          document.dispatchEvent(new KeyboardEvent('keyup', options));
          target.dispatchEvent(new KeyboardEvent('keyup', options));
        }, 90);
        return true;
      }
    });
    setStatus('SENT ' + (key === ' ' ? 'SPACE' : key.toUpperCase()) + ' TO ACTIVE TAB.');
  } catch (error) {
    setStatus('THIS TAB BLOCKED INPUT OR PERMISSION. ' + error.message);
  }
}

document.querySelectorAll('[data-key]').forEach((button) => {
  button.addEventListener('click', () => tapKey(button.dataset.key));
});
