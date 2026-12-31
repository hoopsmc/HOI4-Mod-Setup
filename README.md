<p align="center">
  <img src="docs/images/app-icon.png" width="96" height="96" alt="HOI4 Agentic Setup">
</p>

<h1 align="center">HOI4 Agentic Setup</h1>

<p align="center">
  Prepare a new or existing <em>Hearts of Iron IV</em> mod for AI-assisted development.
</p>

<p align="center">
  <a href="https://hoi4factory.app"><img src="https://hoi4factory.app/img/workshop/cards/website.gif" width="100%" alt="HOI4 Factory website"></a>
  <a href="https://docs.hoi4factory.app/hoi4-agentic-setup/"><img src="https://hoi4factory.app/img/workshop/cards/docs.gif" width="100%" alt="Documentation"></a>
  <a href="https://discord.gg/rAXesGcT2t"><img src="https://hoi4factory.app/img/workshop/cards/discord.gif" width="100%" alt="HOI4 Factory Discord"></a>
  <a href="https://www.youtube.com/@ChaosRedux"><img src="https://hoi4factory.app/img/workshop/cards/youtube.gif" width="100%" alt="Chaos Redux on YouTube"></a>
</p>

<p align="center">
  <a href="https://github.com/hoopsmc/HOI4-Mod-Setup/releases/latest"><img alt="Download" src="https://img.shields.io/github/v/release/hoopsmc/HOI4-Mod-Setup?label=Download&logo=github&color=2ea44f"></a>
  <a href="https://steamcommunity.com/sharedfiles/filedetails/?id=3864302265"><img alt="Steam Workshop" src="https://img.shields.io/badge/Steam-Workshop-1b2838?logo=steam&logoColor=white"></a>
  <a href="https://ko-fi.com/hoopsmccann"><img alt="Ko-fi" src="https://img.shields.io/badge/Ko--fi-Support%20the%20Project-ff5e5b?logo=kofi&logoColor=white"></a>
  <a href="https://github.com/hoopsmc/HOI4-Mod-Setup/issues"><img alt="Issues" src="https://img.shields.io/badge/Bugs%20%26%20Ideas-Issues-24292f?logo=github&logoColor=white"></a>
</p>

Use the **[desktop app](#desktop-app-recommended)** to install, update and repair your tools. The **[web edition](#web-edition-lightweight)** prepares a ZIP without installing software.

Choose the skills, tools and offline wiki your mod needs. Setup prepares project instructions for Claude Code, Codex, Cursor and [other coding clients](docs/36_coding_environment_catalog.md).

<p align="center">
  <a href="https://hoi4factory.app/blog/hoi4-agentic-setup/parts.mp4"><img width="49%" src="https://hoi4factory.app/img/workshop/parts.gif" alt="Selecting Super Events and adding a second coding client in the web edition"></a>
  <a href="https://hoi4factory.app/setup/"><img width="49%" src="https://hoi4factory.app/img/workshop/install.gif" alt="Downloading the selected files in the browser"></a>
</p>

The web edition lets you add Super Events and choose a second coding client before downloading the ZIP. The clips shorten waits and highlight the pointer.

## Desktop app (recommended)

<p align="center">
  <a href="https://hoi4factory.app/downloads"><img src="https://hoi4factory.app/img/workshop/cards/download.gif" width="100%" alt="Download HOI4 Agentic Setup for Windows, macOS or Linux"></a>
</p>

- Windows: [`.exe` installer](https://github.com/hoopsmc/HOI4-Mod-Setup/releases/latest/download/HOI4-Mod-Setup-windows-x64-setup.exe)
- Mac: [Apple silicon `.dmg`](https://github.com/hoopsmc/HOI4-Mod-Setup/releases/latest/download/HOI4-Mod-Setup-macos-arm64.dmg) · [Intel `.dmg`](https://github.com/hoopsmc/HOI4-Mod-Setup/releases/latest/download/HOI4-Mod-Setup-macos-x64.dmg) ([HOI4 Agent Tools](https://github.com/hoopsmc/hoi4-agent-tools) and the 3D workflow need Apple silicon)
- Linux: [AppImage](https://github.com/hoopsmc/HOI4-Mod-Setup/releases/latest/download/HOI4-Mod-Setup-linux-x64.AppImage) or [Debian package](https://github.com/hoopsmc/HOI4-Mod-Setup/releases/latest/download/HOI4-Mod-Setup-linux-x64.deb) ([Linux guide](docs/LINUX.md))

> [!IMPORTANT]
> **Before the first run**, you need a coding client, such as Claude Code or Codex, signed in to its own
> account. Setup and the tools are free, but most clients need a paid plan or API credit with their vendor.
>
> If Git, Python or Node.js is missing, Setup lists it in
> the review and installs it first. On a Mac, Apple's own window opens for that. On Linux, your system asks
> for your password. The 3D models workflow needs Python 3.11, 3.12 or 3.13.
>
> The [requirements](docs/USER_GUIDE.md#requirements) list the details.

> [!NOTE]
> **Windows or macOS shows a warning the first time?** The builds are free and not signed with a paid
> certificate, so this is expected. On Windows click **More info**, then **Run anyway**. On macOS open
> **System Settings**, **Privacy & Security**, and click **Open Anyway**. The
> [step-by-step guide](docs/RUN_ANYWAY.md) has the details, and the
> [release notes](https://github.com/hoopsmc/HOI4-Mod-Setup/releases/latest) list the signing details.

Choose **Create new mod** or **Import existing mod**. Pick a setup assistant and model to suggest project details and components. The free assistant needs no account. You can also use your own provider or a local model. Your coding client for later work is a separate choice.

Review the changes before Setup writes them. You can also select the [ChatGPT project-sources packager](docs/33_chatgpt_source_packaging.md) to export project files yourself.

<p align="center">
  <img src="docs/screenshots/04-components.png" width="720" alt="The Components step: the recommended parts are ticked, and each part shows its file count and size">
</p>

After setup, the kit's [first-run guide](https://github.com/hoopsmc/Agentic-HOI4-Modding/blob/main/docs/first-run.md)
shows how to check that your agent works.

> [!TIP]
> The app looks for a new version each time it starts and tells you when one is out. Choose **Update now** to install it (the app restarts) or **Later**. It never updates while an install or repair is running.

<p align="center">
  <a href="https://www.youtube.com/watch?v=qdFbLO92dQI"><img src="docs/images/setup-app-demo-thumbnail.png" alt="Watch the HOI4 Agentic Setup video: One App, All HOI4 Tools"></a>
</p>

### Desktop support

| Platform | Components available through Setup |
| --- | --- |
| Windows x64 and Apple silicon Macs | Kit, [Imagegen](https://github.com/hoopsmc/hoi4-imagegen-mcp), [Agent Tools](https://github.com/hoopsmc/hoi4-agent-tools), 3D models and experimental [Live Tools](https://github.com/hoopsmc/HOI4-Live-Tools) |
| Intel Macs | Kit, [Imagegen](https://github.com/hoopsmc/hoi4-imagegen-mcp) and experimental [Live Tools](https://github.com/hoopsmc/HOI4-Live-Tools) |
| Linux x64 | Kit, [Imagegen](https://github.com/hoopsmc/hoi4-imagegen-mcp), [Agent Tools](https://github.com/hoopsmc/hoi4-agent-tools) and 3D models |

On Linux, install the [native Live Tools reader](https://github.com/hoopsmc/HOI4-Live-Tools) separately. You can still install the rest of the kit through Setup.

## Web edition (lightweight)

[Open the web edition](https://hoi4factory.app/setup/) to create a mod or drop in an existing folder. Review the changes and download a ZIP. For existing mods, the default ZIP contains just the new and changed files. Unpack it over a **copy** of your mod or request a full export.

The browser provides instructions for installing [Agent Tools](https://github.com/hoopsmc/hoi4-agent-tools) and [Imagegen](https://github.com/hoopsmc/hoi4-imagegen-mcp) yourself. Git setup, [Live Tools](https://github.com/hoopsmc/HOI4-Live-Tools), the 3D workflow and Claude and Codex account sign-in require the desktop app.

<p align="center">
  <img src="docs/screenshots/18-web-edition.png" width="720" alt="The web edition's first step: create a new mod or import an existing one">
</p>

## Existing mods

Importing only reads the folder. A valid `descriptor.mod`, `thumbnail.png` and `README.md` and all mod
content are kept as they are. A later update asks only about files you edited that the new version also
changed, and an interrupted install can be undone. To [undo a finished setup or update](docs/USER_GUIDE.md#undo-a-finished-setup-or-update),
use Git or remove the components. Details in the [user guide](docs/USER_GUIDE.md#existing-mods-import-reimport-update).

## HOI4 Factory tools

| Tool | What it does | How to get it |
| --- | --- | --- |
| [HOI4 Agentic Setup](https://github.com/hoopsmc/HOI4-Mod-Setup) | Prepares a new or existing mod for AI agents, installs the tools and keeps them updated. | [Desktop app](https://hoi4factory.app/downloads) or [browser ZIP export](https://hoi4factory.app/setup/) |
| [Agentic HOI4 Modding](https://github.com/hoopsmc/Agentic-HOI4-Modding) | Teaches a coding agent to plan, build and test a whole mod, with skills, specialist agents, an offline wiki and checks. | [Desktop](https://hoi4factory.app/downloads) or [browser Setup](https://hoi4factory.app/setup/) |
| [HOI4 Agent Tools](https://github.com/hoopsmc/hoi4-agent-tools) | Looks up script, finds errors, edits and draws maps, focus trees, technologies, windows and events, and tests mechanics. | [Desktop Setup](https://hoi4factory.app/downloads) |
| [HOI4 Imagegen](https://github.com/hoopsmc/hoi4-imagegen-mcp) | Makes all the art of a mod: icons, portraits, flags, event pictures, unit counters, buildings, interface skins and animated sprites. | [Desktop Setup](https://hoi4factory.app/downloads) |
| [HOI4 ComfyUI Portrait Workflow](https://github.com/hoopsmc/comfyui-hoi4-portraits) | Makes painted leader portraits from photos or descriptions, restores old photos and exports single pictures or whole folders. | [Desktop Setup](https://hoi4factory.app/downloads) with ComfyUI or RunPod |
| [HOI4 Blender Tools](https://github.com/hoopsmc/hoi4-blender-tools) | Opens, edits, checks, previews and exports the game’s 3D models and animations. | [Desktop Setup](https://hoi4factory.app/downloads)’s 3D workflow or separate add-on |
| [HOI4 Live Tools](https://github.com/hoopsmc/HOI4-Live-Tools) | Lets an agent use the running game: test a mod, read the campaign, give orders like a player and play whole campaigns. | [Desktop Setup](https://hoi4factory.app/downloads) on Windows and macOS. Separate Linux reader |
| [HOI4 Script Extender](https://github.com/hoopsmc/hoi4-script-extender) | Gives mods abilities the game’s own script does not have: new moments to react to, map changes, light and weather, camera scenes, windows and rules. | [Downloads and supported platforms](https://github.com/hoopsmc/hoi4-script-extender/releases/latest) |
| [HOI4 Engine Accelerator](https://github.com/hoopsmc/hoi4-engine-accelerator) | Explores a faster game simulation for test campaigns with the same outcome. | Experimental, no release yet |
| [ChaosX Bot](https://github.com/hoopsmc/chaosx-discord-bot) | Answers questions about Chaos Redux and Factory tools in Discord. | Separate Discord bot |

[Desktop Setup](https://hoi4factory.app/downloads) checks the files you select and registers compatible tools with your client. The [Setup wiki](https://hoi4factory.app/wiki/tools/setup) covers installation and the [Factory wiki](https://hoi4factory.app/wiki/tools) explains the individual tools.

For [optional workflows](docs/USER_GUIDE.md#add-optional-workflows), you can run ComfyUI locally or on [RunPod](https://runpod.io/?ref=9t44ghaf). The 3D workflow includes Blender, mesh tools and an optional humanoid motion library. It supports [Tripo](https://studio.tripo3d.ai/?utm_source=creator_invite&utm_medium=linkcopy&utm_campaign=referral_landing_page&invite_code=WZ7AIS&uid=2251799817726814) and [Meshy](https://www.meshy.ai/?utm_source=meshy&utm_medium=referral-program&utm_content=PDYWQV&share_type=invite-friends). These three service links are referral links.

## Learn more

HOI4 Agentic Setup was formerly called HOI4 Mod Setup. Installers and existing links retain that name.

- [Quick start with screenshots](docs/QUICKSTART.md) and the [full user guide](docs/USER_GUIDE.md)
- [Troubleshooting](docs/TROUBLESHOOTING.md): sign-in, setup source, MCP, interrupted installs
- [Contributing](CONTRIBUTING.md), [development setup](DEVELOPMENT.md), [releasing](RELEASING.md), [security](SECURITY.md)

## Privacy

No telemetry. Provider keys stay in Windows Credential Manager, macOS Keychain, or
Linux Secret Service (desktop) or in the open tab's memory (web), and secret values
are never written into your mod. The web edition lists every network request it
makes under **Network requests**.

> [!NOTE]
> The setup assistant sends your description to the AI provider you pick. For an existing mod it also
> sends a scan summary with short excerpts, plus any documents you attach. The free model, the default
> in both editions, goes through a relay to a free model at Cloudflare or OpenRouter, and free models may keep what you send. Pick
> **Local model** to keep everything on your computer.

## License

Apache License 2.0. See [LICENSE](LICENSE).
