SKYPORT LITE — SKYCHAT OWNER EDITION

Open index.html in Chrome. Keep the games folder beside index.html; the homepage loads each game when you select it.

The OWNER tag is shown after the Skyport username "mika" signs in and unlocks the existing Admin Panel. Other admin accounts retain the regular ADMIN tag. The Owner Panel adds Game Moderation controls to ban a username from one game or all games, remove bans, and kick a player from an active game. Other admin accounts retain the regular ADMIN tag and coin tools.

Settings > Key opens the separate SkyChat window. The access phrase is:

mikaisthebestintheworldbutjesusisevenbetter

The phrase opens SkyChat only; it does not grant admin or owner permissions. Because this is a downloadable client-side HTML app, the phrase is an app-level gate rather than strong security. Do not use it as an account password.

Owner moderation writes records to the shared gameModeration collection when the shared database is available. Bans are checked before a game loads and active games listen for kick notices. If the shared database is unavailable, moderation records only apply in that browser. For tamper-proof moderation, database security rules must restrict writes to the owner account; client-side checks alone can be bypassed.

SkyChat reuses Skyport's username-based friend system and peer-to-peer chat. Voice/video calls require internet access, HTTPS/secure browser context, and camera/microphone permissions. Both people must be signed in, friends, and online.

This edition contains eight separate game HTML files in games/.

Candy Clicker added: open Skyport and choose Candy Clicker on the homepage. It includes endless candy-funded upgrades and a Skyport Coins Upgrade Hall.


LEADERBOARDS
Each of the nine games now submits a best score to its own Skyport leaderboard. Open a game's details page or press the Leaderboard button in the game toolbar. Shared global rankings require Skyport's database connection; without it, the leaderboard falls back to scores saved in this browser. Scores are best-per-player records, not real-time match scores.
