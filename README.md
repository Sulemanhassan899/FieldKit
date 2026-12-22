<p align="center">
  <img src="assets/logo.png" alt="FieldKit logo" width="160" />
</p>

# FieldKit

FieldKit is a personal AI agent kit for any project, any language, and any coding tool. Install it once, connect it to a project, and say `wake up`. The agent reads your current work, writes a summary, and opens the dashboard.

**Kit home:** `~/Documents/FieldKit`  
**Dashboard:** [http://127.0.0.1:8765/live-guide/](http://127.0.0.1:8765/live-guide/)  
**Repository:** https://github.com/Sulemanhassan899/FieldKit

## Table of Contents

- [Quick start](#quick-start)
- [Requirements](#requirements)
- [Install FieldKit](#install-fieldkit)
  - [1. Clone the repository](#1-clone-the-repository)
  - [2. Install adapters](#2-install-adapters)
  - [3. Open the dashboard](#3-open-the-dashboard)
  - [4. Connect a project](#4-connect-a-project)
  - [5. Read the summary](#5-read-the-summary)
- [Dashboard launchers](#dashboard-launchers)
- [Daily commands](#daily-commands)
- [What the dashboard shows](#what-the-dashboard-shows)
- [No project attached](#no-project-attached)
- [What is next?](#what-is-next)
- [Development](#development)
- [Safety](#safety)

## Quick start

Clone, install, open a project, say `wake up`. Stay in the current chat.

## Requirements

You need:

- Git
- Node.js 18 or newer
- Python 3
- Cursor, or another coding agent that can read the adapter files

Optional:

- GitHub CLI (`gh`) for GitHub commands on the dashboard

Check the tools:

```bash
git --version
node --version
python3 --version
```

On Windows use `python --version` if `python3` is not on PATH.

## Install FieldKit

### 1. Clone the repository

```bash
git clone https://github.com/Sulemanhassan899/FieldKit.git ~/Documents/FieldKit
cd ~/Documents/FieldKit
```

Windows PowerShell:

```powershell
git clone https://github.com/Sulemanhassan899/FieldKit.git $HOME\Documents\FieldKit
cd $HOME\Documents\FieldKit
```

### 2. Install adapters

Mac / Linux:

```bash
bash ~/Documents/FieldKit/install.sh
```

Windows:

```powershell
bash $HOME\Documents\FieldKit\install.sh
```

This copies the wake rules and core skills into Cursor. Stay in the current chat after install. Do not reload. Do not start a new chat.

### 3. Open the dashboard

The dashboard can open with no project attached.

Mac: double-click `FieldKit.app` or `FieldKit.command`  
Windows: double-click `FieldKit.exe` or `FieldKit.bat`

Or run:

```bash
node ~/Documents/FieldKit/open-dashboard.mjs --unattached
```

Then open [http://127.0.0.1:8765/live-guide/](http://127.0.0.1:8765/live-guide/).

### 4. Connect a project

1. Open your project folder in Cursor.
2. Stay in the current chat. Keep your open tabs.
3. Say:

```text
wake up
```

The agent attaches FieldKit to that project, reads open tabs, git changes, and work already done, then opens the dashboard for that project.

You can also attach from the command line:

```bash
bash ~/Documents/FieldKit/core/attach.sh "/path/to/your/project"
```

Windows:

```powershell
bash $HOME\Documents\FieldKit\core\attach.sh "C:\path\to\your\project"
```

### 5. Read the summary

Open the Overview tab. It shows:

- project summary
- last GitHub push
- security status
- GitHub command buttons
- work summary and next step

## Dashboard launchers

| File | System | What it does |
|---|---|---|
| `FieldKit.app` | Mac | Opens the dashboard. Uses the FieldKit icon. |
| `FieldKit.command` | Mac | Same launcher, double-click in Finder. |
| `FieldKit.exe` | Windows | Opens the dashboard. Uses the FieldKit icon. |
| `FieldKit.bat` | Windows | Same launcher, double-click in Explorer. |
| `open-dashboard.mjs` | Mac and Windows | Node launcher used by the files above. |

Node.js must be installed. The launchers do not replace Node.

## Daily commands

Say these in the current chat:

| Say this | What it does |
|---|---|
| `open dashboard` | Opens the dashboard. Works with no project attached. |
| `wake up` | Attaches the open project and opens the dashboard. |
| `wake up QA` | Runs QA for the attached project. |
| `make a apk release build and wake up the QA agent` | Flutter release build, then QA. |
| `wake up the agent and QA this screen and its widgets (FILE) (WHAT_TO_QA)` | QA one screen. |
| `Make the archify of this project` | Builds architecture maps. |
| `review my changes` | Reviews the current diff. |
| `scan security` | Runs the security scan. |
| `doctor` | Checks if the project can run, test, and ship. |
| `read the task memory and continue` | Continues from `TASK.md`. |

Command line:

```bash
# Attach
bash ~/Documents/FieldKit/core/attach.sh .

# Doctor
bash ~/Documents/FieldKit/core/doctor.sh .

# Kit self-check
bash ~/Documents/FieldKit/tests/run.sh

# Dashboard with no project
node ~/Documents/FieldKit/open-dashboard.mjs --unattached
```

## What the dashboard shows

The dashboard has 8 tabs:

1. **Overview** — project summary, last GitHub push, security, GitHub buttons, work summary
2. **Current system** — architecture
3. **QA Agent** — runs, Excel reports, scenarios
4. **Review** — review findings
5. **Security** — scan findings, secret values stay hidden
6. **Skills** — core kit skills, active project skills, agent commands, GitHub commands, and the Awesome Skills library by category
7. **GitHub** — branch, status, and command buttons
8. **Release** — run, test, and build commands

GitHub buttons ask for the details that command needs, then ask you to confirm before anything is changed.

## No project attached

The dashboard still opens. Overview says no project is attached. Skills still lists core kit skills and the full library. GitHub repo actions wait until you say `wake up` in a project.

## What is next?

- Open a project and say `wake up`
- Read Overview
- Ask the agent to plan, fix, test, review, or ship
- Approve commit, push, merge, publish, and secrets when asked

## Development

```bash
git clone https://github.com/Sulemanhassan899/FieldKit.git ~/Documents/FieldKit
cd ~/Documents/FieldKit
bash ./install.sh
bash ./tests/run.sh
node ./open-dashboard.mjs --unattached
```

Kit layout:

- `core/` — detect, attach, doctor, dashboard builders
- `dashboard/` — Live Guide UI and server
- `skills/` — core FieldKit skills
- `library/` — Awesome Skills library
- `qa/` — QA tools
- `archify/` — architecture maps
- `review/` — reviewer router
- `security/` — security scan
- `github/` — GitHub command runner
- `adapters/` — Cursor, Claude, Codex, Gemini, CLI
- `assets/` — logo and icons

## Safety

- QA and Archify never edit product app source
- Pass needs proof
- Drafts wait for promote
- Secrets stay local
- High-risk skills stay blocked until you say yes
- You approve commit, push, merge, publish, and secrets
