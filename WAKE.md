# Wake

Kit home: `~/Documents/FieldKit`

## Open dashboard with no project

```text
open dashboard
```

```bash
node ~/Documents/FieldKit/open-dashboard.mjs --unattached
```

Mac: double-click `FieldKit.app` or `FieldKit.command`
Windows: double-click `FieldKit.exe` or `FieldKit.bat`

No project attach is required. Overview says no project is attached. Skills still lists core kit skills and the full Awesome Skills library.

## Attach

```text
wake up
```

Stay in the current chat. The agent reads open tabs, current files, git changes, and work already done. Then it writes a summary and opens the dashboard.

## QA

```text
wake up QA
```

```text
make a apk release build and wake up the QA agent
```

The APK phrase still works for Flutter. Other projects use the matching build command from `core/detect-project.sh`.

QA also refreshes Archify unless the message contains `skip_archify: true`.

## Screen QA

```text
wake up the agent and QA this screen and its widgets (FILE) (WHAT_TO_QA)
```

## Review

```text
review my changes
```

Use this platform's reviewer. If the platform has none, run `review/run-local.sh`.

## Hard rules

- Never edit product app source for QA or Archify
- Write kit data under `~/Documents/FieldKit/projects/<name>/`
- Open the dashboard when wake, QA, review, or Archify finishes
