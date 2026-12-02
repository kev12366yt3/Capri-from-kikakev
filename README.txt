CAPRI // BROWSER COMPANION — CHROME EXTENSION

WHAT IT DOES
- Opens websites and Google searches in new tabs.
- Reads basic structure of the active tab (title, URL, canvas sizes, button/link counts).
- Captures a screenshot of the visible active tab when you press CAPTURE SCREEN.
- Sends a limited set of keyboard events to the active tab.
- Runs a simple repeat-key macro for up to 30 seconds, with a confirmation prompt and a STOP button.
- Keeps screenshots local in the extension panel; there is no remote server or API key.

IMPORTANT LIMITS
- This is a browser extension, not a Windows/Mac/Linux desktop controller.
- It can only work with the active browser tab, not native PC games or other apps.
- Some websites and games ignore synthetic keyboard events. This is normal browser security behaviour.
- The repeat-key assist repeats one key; it is NOT an intelligent AI player and cannot understand every game.
- It does not bypass school filters, site restrictions, age limits, logins or permissions. If a website is blocked by the device or school, respect that restriction.
- Do not use the controls on websites where automation is not allowed.

INSTALL ON A PERSONAL CHROME BROWSER
1. Extract the ZIP file to a folder you can find again.
2. Open chrome://extensions in Chrome.
3. Turn on Developer mode (top-right).
4. Choose Load unpacked.
5. Select the extracted Capri_Chrome_Extension folder (the folder containing manifest.json).
6. Pin CAPRI if you want quick access. Click its toolbar icon to open the side panel.

If this is a school-managed Chromebook, extension installation or Developer mode may be disabled by the administrator. Do not try to bypass that; ask the school administrator or use a personal device where you have permission.

HOW TO TRY IT
1. Open a normal website or a browser game in Chrome.
2. Click the game area once if it needs focus.
3. Open the CAPRI side panel.
4. Try CHECK PAGE or CAPTURE SCREEN.
5. Use a single arrow/space control to test whether that game accepts simulated key events.
6. For a basic repeat-key macro, pick a key and interval, then press START 30s ASSIST. Stop it at any time.

PERMISSIONS
- activeTab: temporary access to the tab you are using when you invoke Capri.
- scripting: send the requested controls and inspect basic page structure in that active tab.
- tabs: open a new tab and identify the active tab.
- sidePanel: show Capri beside your page.
- storage: reserved for future settings; no personal data is currently saved.
