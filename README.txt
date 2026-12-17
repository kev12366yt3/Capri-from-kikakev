SKYPORT

This repository is ready for static hosting on GitHub Pages. Open index.html
to use the homepage. All ten games are separate HTML files inside the
games/ folder:

- games/sky-battle.html
- games/aura-farm.html
- games/nextbot-maze.html
- games/motorbike-tag.html
- games/dragonfall.html
- games/jupiter-2011.html
- games/territorial-conquest.html
- games/goku-vs-jiren.html
- games/candy-clicker.html
- games/mae-hulkbuster.html

GITHUB PAGES
1. Push this repository to GitHub.
2. Open the repository on GitHub.
3. Open Settings, then Pages.
4. Under "Build and deployment", select Source: Deploy from a branch.
5. Choose branch: main and folder: /(root).
6. Save and wait for GitHub to publish the site.

A ZIP file is not required. GitHub Pages serves index.html and the games/
folder directly. Relative game paths are case-sensitive.

FEATURES
- Ten games remain available on the homepage.
- Settings, Owner tag, Admin Panel, SkyChat key entry and Mobile Friendly
  mode remain available.
- Sky Coins, unlimited upgrade halls, Candy Clicker and MAE Hulkbuster upgrades,
  round rewards and game leaderboards use browser storage unless a shared
  database is configured.
- Browser rooms and PeerJS are supported for peer-to-peer play. Voice and
  video require HTTPS, internet access and camera/microphone permission.
- Message sound alerts ask on first visit and can be changed anytime in
  Settings.
- Accepted friends can receive queued text messages. A configured shared
  database delivers them when the recipient returns; otherwise the sender's
  browser keeps an outbox and delivers when both friends are online. File
  attachments and game invites still require both friends online.

BACKEND LIMITATIONS
GitHub Pages is static. It cannot provide secure accounts, server-side
owner/admin authorization, private moderation, trusted coin balances,
shared leaderboards or authoritative multiplayer.

For production, a server/database and authentication service are required.
The static admin password and SkyChat access phrase in this code are app
level gates only. They are public to anyone who downloads the HTML and must
not be used as passwords or treated as secure authorization. Configure
server-side rules and authenticated APIs before granting real owner, admin,
coin, ban or kick privileges.

OWNER ACCESS BACKEND
Run the secure Node server with: npm start
This starts Skyport and automatically opens the OWNER ACCESS screen at
http://localhost:4173/#owner-access.

The OWNER code is verified only by server.js. Set OWNER_ACCESS_CODE in the
server environment for deployment instead of relying on the local fallback.
For example:
  OWNER_ACCESS_CODE='replace-with-a-private-code' npm start

The backend creates data/skyport.json, uses HttpOnly/SameSite session cookies,
stores roles against authenticated account IDs, and rejects OWNER-only API
actions without an OWNER session. GitHub Pages alone cannot enforce these
permissions; deploy server.js on a Node-compatible host for real security.
