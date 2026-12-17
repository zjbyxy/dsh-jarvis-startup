# J.A.R.V.I.S. startup for DeepSeek Harness

A DeepSeek Harness client plugin that plays a J.A.R.V.I.S.-style boot sequence over the workspace. It starts with the reactor, flies through white light into a draggable particle nebula, automatically tours eight briefing panels, then waits for **ENTER WORKSPACE** before showing the armor HUD and returning focus to the real composer.

![Reactor ignition](assets/screenshots/01-reactor-sir.png)

## Install

From DeepSeek Harness, open **Plugins → Plugin market**, search for **J.A.R.V.I.S. startup** (package `dsh-jarvis-startup`), then install and enable it. The community market entry is submitted through the [awesome-dsh-plugin](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin) directory.

Requires DeepSeek Harness `^0.3.0-rc.3` (tested on `0.3.0-rc.3`).

### Direct install from GitHub (available before the catalog entry is live)

- Prebuilt package: [dsh-jarvis-startup-1.2.0.tgz](https://github.com/zjbyxy/dsh-jarvis-startup/releases/download/v1.2.0/dsh-jarvis-startup-1.2.0.tgz)
- Portable Windows bundle: [JARVIS-Startup-1.2.0-Portable-Windows.zip](https://github.com/zjbyxy/dsh-jarvis-startup/releases/download/v1.2.0/JARVIS-Startup-1.2.0-Portable-Windows.zip) — includes the tgz, an install script that invokes the installed Harness CLI, and Chinese setup notes.
- Easiest in-app route: open **Plugins → Add plugin**, then enter an absolute path to the downloaded tgz or the Release URL above.
- CLI route (PowerShell, after fully quitting Harness):

```powershell
& "<DeepSeek Harness install dir>\resources\runtime\cli\bin\dsh.cmd" plugin --profile desktop add "C:\path\to\dsh-jarvis-startup-1.2.0.tgz"
```

This route was verified in a fresh empty DSH profile by installing from the public Release URL. Moving to a new computer only needs DeepSeek Harness and this package; no chats, profile files or credentials need to be copied.

## Open and replay

- The sequence plays automatically when a Harness conversation page loads.
- Its only controls are inside **Plugins → Installed → J.A.R.V.I.S. startup**. Use **每次打开 Harness 时播放** to toggle auto-play and **重新播放开场** to replay. There is no floating button on the workbench.
- `Ctrl+Alt+J` replays; `Esc` or the in-animation **跳过 · Esc** exits.
- While the animation is active its **返回工作台** action is always available.

## Sequence

1. Arc reactor ignition says **“Sir.”** (先生), then white-light travel into the nebula and **“I'm here.”**
2. **The eight briefings play automatically in order**, each fully voiced and highlighted: Stark Industries → Arc Reactor → Thermal Telemetry → Startup Log → Proximity Radar → Heading → Communications → Workspace Link.
3. **ENTER WORKSPACE stays hidden and locked during the tour.** It fades in only after the eighth briefing and waits for a click.
4. The click plays the DeepSeek Harness handoff line, then the armor HUD fades to the real Harness composer. After the tour you may still click any panel to replay that briefing.
5. The workspace link panel, HUD labels and handoff voice all refer to **DeepSeek Harness**.

A complete run to ENTER WORKSPACE takes about one minute because all eight full briefings are voiced.

| Auto briefing | Waiting at the entry screen | Armor HUD |
| --- | --- | --- |
| ![](assets/screenshots/02-auto-briefing-first.png) | ![](assets/screenshots/03-entry-workspace.png) | ![](assets/screenshots/04-hud.png) |

## Privacy and footprint

- **Offline:** the GPU scenes, particle nebula, UI, fonts and every WAV narration file are bundled. The page makes no network requests and reads no chat data.
- The only persistent setting is `jarvis-harness-enabled` in the current Harness origin's `localStorage`.
- The plugin injects an early black curtain into the index HTML until the client mounts, then uses a same-origin `<iframe srcdoc>` for the self-contained visual stage. It does not modify the DSH installation, conversations, credentials or other plugins.
- Disabling/uninstalling the bundle disposes the overlay, iframe, timers, key listeners and injected style. Its plugin-page controls disappear with it.

## Compatibility and verification

- Adapted to DeepSeek Harness **0.3.0-rc.3** (`engines.dsh: ^0.3.0-rc.3`).
- Playwright interaction tests cover: “Sir.”/先生 subtitle and male voice asset; strict automatic order 0→7 with no clicks; the locked ENTER prompt; manual replay after the tour; HUD handoff and composer focus; auto-play preference.
- Verified in the real desktop Harness: plugin loads, auto-play starts after reload, the eight stages advance, HUD hands back to the workspace, and the plugin page hosts the controls.
- Original Codex launcher and its 4K render deliverables are separate and untouched.

## How it works

- `lib/index.js` — Host half: optional index curtain injection.
- `lib/client.js` — prebuilt client module for `window.__ModuleLoader__.load`; no build needed to install.
- `source/client-runtime.js` — overlay lifecycle, text-entry readiness/focus, preferences, and the `plugins.bundle.config` slot rendered on this bundle's plugin page.
- `source/assets/` — Three.js nebula shape/renderer, React-free DOM/CSS stage, WebGL graphics, Blender-rendered PNG layers, WAV narration and deterministic timeline.
- `source/build.py` — rebuilds the single-file client bundle (Python stdlib only); `npm pack` builds the `.tgz`.

Narration is synthesized with the standard British male voice `en-GB-RyanNeural` through Edge TTS. Telemetry and armor readings are decorative demo data. Three.js is distributed under its MIT license in `THREE-LICENSE.txt`; the project itself is MIT licensed (see `LICENSE`).
