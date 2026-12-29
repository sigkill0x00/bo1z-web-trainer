# BO1Z web trainer

A userscript for the BO1 Zombies web port at `https://vel.gg/bsz`. It finds your points, ammo and health in the game's memory and changes them, using hotkeys. It's meant for solo games only.

Version 1.5 is a modified build of [hamshub/bo1z-web-trainer](https://github.com/hamshub/bo1z-web-trainer).

## Install

1. Install a userscript manager:
   - **Chromium browsers (Brave, Chrome, Edge):** ScriptCat or Tampermonkey.
   - **Firefox:** Violentmonkey or Tampermonkey.
2. On Chromium, open the extension's **Details** page (`brave://extensions`, `chrome://extensions` or `edge://extensions`) and turn on **Allow User Scripts**. On browser engines older than 138, turn on **Developer mode** instead. Then restart the browser.
3. Click **[Install the script](https://github.com/sigkill0x00/bo1z-web-trainer/raw/main/bo1z-trainer.user.js)**, then confirm in the manager's install page.
4. Disable any older copy of the trainer.
5. Open `https://vel.gg/bsz`. A `[trainer] ready` box in the bottom-left corner means it's active.

The manager checks this repository for new versions automatically.

![Map select screen with the trainer's status box in the bottom-left corner](menu.png)

Load the page first and then pick a map. The script has to be running before the game engine loads.

## Hotkeys

| Key | What it does |
|---|---|
| **Alt+P** | Searches or narrows your points. Leave blank to start over. |
| **Alt+O** | Sets points (500,000 by default) |
| **Alt+U** | Searches or narrows ammo. Leave blank to start over. |
| **Alt+Y** | Ammo freeze on/off |
| **Alt+H** | Health search: press at full health |
| **Alt+J** | Health search: press right after taking damage |
| **Alt+M** | Sets max health (100 by default) and restarts the health search |
| **Alt+G** | God mode on/off |
| **Alt+X** | Resets all searches and turns off freezes |
| **Alt+I** | Shows or hides the in-game help |

The status box shows the remaining matches as `pts:`, `ammo:` and `hp:`. Setting and freezing only work with 16 or fewer matches, because writing to many addresses could crash the game.

![In game with the points edited and god mode on](ingame.png)

## Points and ammo

1. Press **Alt+P** (points) or **Alt+U** (ammo) and enter the number shown on the HUD.
2. Change the value in game, then search again with the new number.
3. Repeat until 16 or fewer matches remain.
4. Press **Alt+O** to set points, or **Alt+Y** to freeze ammo.

The HUD may show clip and reserve ammo separately. Search for one of them at a time.

## Health and god mode

1. At full health, press **Alt+H**. The first search can take a moment.
2. Get hit and press **Alt+J** right away.
3. Wait until you've fully regenerated and press **Alt+H** again.
4. Repeat steps 2–3 until `hp:` is 16 or fewer, then press **Alt+G**.

If your max health changes (for example with Juggernog), press **Alt+M**, enter the new value and search again.

> **This is not full invincibility.** The script restores health every 20 ms, but heavy damage between two restores can still down you.

## Troubleshooting

- **The script doesn't run:** check that **Allow User Scripts** is on, the script is enabled, and the address starts with `https://vel.gg/bsz`.
- **"No game memory captured":** reload the page. If it keeps happening, the game may create its memory somewhere this script can't reach, such as a Web Worker.
- **A search ends with 0 matches:** the value changed, or the game stores it in a format the scanner doesn't read. The search resets automatically.
- **Things stop working after a restart or map change:** press **Alt+X** and search again.
