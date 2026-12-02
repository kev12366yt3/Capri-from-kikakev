(() => {
  const $ = (id) => document.getElementById(id);
  const messages = $('messages');
  const input = $('commandInput');
  let voiceOn = false;
  let recognition = null;
  let macroTimer = null;
  let macroStopTimer = null;

  function addMessage(text, who = 'capri') {
    const div = document.createElement('div');
    div.className = `bubble ${who}`;
    const name = document.createElement('b');
    name.textContent = who === 'user' ? 'YOU / COMMAND' : 'CAPRI / RESPONSE';
    div.append(name, document.createTextNode(text));
    messages.appendChild(div);
    messages.scrollTop = messages.scrollHeight;
    if (who === 'capri' && voiceOn && 'speechSynthesis' in window) {
      speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 1.02;
      utterance.pitch = 1.1;
      speechSynthesis.speak(utterance);
    }
  }

  async function request(type, extra = {}) {
    const result = await chrome.runtime.sendMessage({ type, ...extra });
    if (!result?.ok) throw new Error(result?.error || 'The browser action did not complete.');
    return result;
  }

  async function refreshTab() {
    try {
      const result = await request('GET_ACTIVE_TAB');
      $('tabTitle').textContent = result.tab.title;
      $('tabUrl').textContent = result.tab.url || 'This tab has no normal website address.';
    } catch (error) {
      $('tabTitle').textContent = 'No connected tab';
      $('tabUrl').textContent = error.message;
    }
  }

  async function openUrl(raw) {
    let value = raw.trim();
    if (!value) return;
    if (!/^https?:\/\//i.test(value)) value = `https://${value}`;
    const url = new URL(value);
    if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Only normal websites can be opened.');
    const result = await request('OPEN_URL', { url: url.href });
    addMessage(result.message);
    await refreshTab();
  }

  async function searchWeb(query) {
    if (!query.trim()) return addMessage('Tell me what you want to search for.');
    await openUrl(`https://www.google.com/search?q=${encodeURIComponent(query.trim())}`);
  }

  async function sendKey(key) {
    const result = await request('SEND_KEY', { key });
    addMessage(result.message);
  }

  async function captureScreen() {
    const result = await request('CAPTURE_SCREEN');
    $('screenPreview').src = result.dataUrl;
    $('screenPreview').hidden = false;
    addMessage(`Screenshot captured from ${result.title}. It remains inside this panel.`);
  }

  async function pageInfo() {
    const result = await request('GET_PAGE_INFO');
    const info = result.info;
    $('pageInfo').textContent = [
      `TITLE: ${info.title || '(none)'}`,
      `URL: ${info.url || '(unavailable)'}`,
      `VIEWPORT: ${info.viewport || 'unknown'}`,
      `CANVASES: ${(info.canvases || []).length}`,
      `BUTTONS: ${info.buttons ?? 'unknown'} · LINKS: ${info.links ?? 'unknown'}`,
      ...(info.canvases || []).map(c => `Canvas ${c.number}: ${c.width}×${c.height} · ${c.visible ? 'visible' : 'hidden'}`),
      '', info.note || ''
    ].join('\n');
    addMessage('Page check complete. I found the visible page structure; I did not read form fields or typed content.');
  }

  function stopMacro(silent = false) {
    if (macroTimer) clearInterval(macroTimer);
    if (macroStopTimer) clearTimeout(macroStopTimer);
    macroTimer = null;
    macroStopTimer = null;
    $('startMacro').disabled = false;
    $('stopMacro').disabled = true;
    $('macroStatus').textContent = 'ASSIST OFF';
    if (!silent) addMessage('Repeat-key assist stopped.');
  }

  function startMacro() {
    if (macroTimer) return;
    const key = $('macroKey').value;
    const interval = Number($('macroInterval').value);
    const accepted = window.confirm(`Start repeating ${key} every ${interval} ms for up to 30 seconds on the active browser tab?`);
    if (!accepted) return;
    $('startMacro').disabled = true;
    $('stopMacro').disabled = false;
    $('macroStatus').textContent = `ASSIST ACTIVE · ${key.toUpperCase()} · MAX 30 SEC`;
    addMessage(`Repeat-key assist started: ${key} every ${interval} ms. Use STOP to end it early.`);
    sendKey(key).catch(error => addMessage(error.message));
    macroTimer = setInterval(() => sendKey(key).catch(error => { stopMacro(true); addMessage(error.message); }), interval);
    macroStopTimer = setTimeout(() => { stopMacro(true); addMessage('The 30-second repeat-key assist finished automatically.'); }, 30000);
  }

  function help() {
    addMessage('Commands:\n• open youtube / open example.com\n• search [words]\n• screenshot / capture screen\n• check page\n• press space / press up / press left / press w\n• scroll up / scroll down\n\nUse Repeat-Key Assist for a simple 30-second key macro. It is not game-understanding AI. This extension works only with the active browser tab and compatible websites.');
  }

  async function handleCommand(raw) {
    const cmd = raw.trim();
    if (!cmd) return;
    addMessage(cmd, 'user');
    const lower = cmd.toLowerCase();
    try {
      if (['help', 'commands', 'what can you do'].includes(lower)) return help();
      if (lower === 'screenshot' || lower === 'capture screen') return await captureScreen();
      if (lower === 'check page' || lower === 'inspect page') return await pageInfo();
      if (lower.startsWith('search ')) return await searchWeb(cmd.slice(7));
      if (lower.startsWith('google ')) return await searchWeb(cmd.slice(7));
      if (lower.startsWith('open ')) {
        const target = cmd.slice(5).trim();
        const known = { youtube: 'https://www.youtube.com', google: 'https://www.google.com', scratch: 'https://scratch.mit.edu', poki: 'https://poki.com', 'itch.io': 'https://itch.io/games', roblox: 'https://www.roblox.com' };
        if (known[target.toLowerCase()]) return await openUrl(known[target.toLowerCase()]);
        if (/^[\w-]+\.[a-z]{2,}(\/.*)?$/i.test(target) || /^https?:\/\//i.test(target)) return await openUrl(target);
        return await searchWeb(target);
      }
      if (lower.startsWith('press ')) {
        const requested = lower.slice(6).trim();
        const keyNames = { space: 'Space', up: 'ArrowUp', 'arrow up': 'ArrowUp', down: 'ArrowDown', 'arrow down': 'ArrowDown', left: 'ArrowLeft', 'arrow left': 'ArrowLeft', right: 'ArrowRight', 'arrow right': 'ArrowRight', w: 'W', a: 'A', s: 'S', d: 'D', e: 'E', f: 'F', enter: 'Enter' };
        const key = keyNames[requested];
        if (!key) return addMessage('I do not have that key enabled. Try space, up, down, left, right, W, A, S, D, E, F or Enter.');
        return await sendKey(key);
      }
      if (lower === 'scroll up' || lower === 'scroll down') {
        const result = await request('SCROLL_PAGE', { direction: lower.endsWith('up') ? 'up' : 'down' });
        return addMessage(result.message);
      }
      if (lower.includes('autopilot') || lower.includes('play for me')) return addMessage('I can run a simple repeat-key macro, but I cannot understand every game or make intelligent decisions. Choose a key in Repeat-Key Assist and press START.');
      if (lower.includes('hello') || lower === 'hi' || lower.includes('hey capri')) return addMessage('Hey, netrunner. Which tab are we working with?');
      addMessage('I do not have an AI model connected. Try “help”, “open youtube”, “search ...”, “screenshot”, “check page” or “press space”.');
    } catch (error) {
      addMessage(error.message || 'That browser action did not work.');
    }
  }

  $('commandForm').addEventListener('submit', event => {
    event.preventDefault();
    const value = input.value;
    input.value = '';
    handleCommand(value);
    input.focus();
  });
  $('refreshTab').addEventListener('click', refreshTab);
  $('captureBtn').addEventListener('click', () => captureScreen().catch(error => addMessage(error.message)));
  $('pageInfoBtn').addEventListener('click', () => pageInfo().catch(error => addMessage(error.message)));
  $('startMacro').addEventListener('click', startMacro);
  $('stopMacro').addEventListener('click', () => stopMacro());
  document.querySelectorAll('[data-key]').forEach(button => button.addEventListener('click', () => sendKey(button.dataset.key).catch(error => addMessage(error.message))));
  document.querySelectorAll('[data-url]').forEach(button => button.addEventListener('click', () => openUrl(button.dataset.url).catch(error => addMessage(error.message))));

  $('micBtn').addEventListener('click', () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) return addMessage('Speech input is not available in this browser. You can still type commands.');
    if (recognition) { recognition.stop(); recognition = null; $('micBtn').textContent = 'MIC'; return; }
    recognition = new SpeechRecognition();
    recognition.lang = 'en-AU';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    $('micBtn').textContent = 'LISTEN';
    recognition.onresult = event => handleCommand(event.results[0][0].transcript);
    recognition.onerror = () => addMessage('I could not hear that clearly. Try typing the command.');
    recognition.onend = () => { $('micBtn').textContent = 'MIC'; recognition = null; };
    recognition.start();
  });

  refreshTab();
  chrome.tabs.onActivated.addListener(refreshTab);
  chrome.tabs.onUpdated.addListener((_id, changeInfo) => { if (changeInfo.status === 'complete' || changeInfo.url) refreshTab(); });
  window.addEventListener('beforeunload', () => stopMacro(true));
})();
