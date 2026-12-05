# Loompa for Mac

Menu-bar app that takes a screenshot of each display every few minutes while you're at the Mac
and sends it to the loompa web app (`POST /api/captures`). Native Swift (SwiftPM, AppKit,
ScreenCaptureKit), macOS 15+. Structure borrowed from bagels-io/spool-mac.

## Build

```sh
./build.sh            # dist/Loompa.app
./build.sh install    # replace /Applications/Loompa.app and open it
```

Signs with `SIGN_ID`, else a local self-signed identity ("Loompa Local Signing", then "Kyo Local
Signing"), else ad-hoc. A stable identity keeps the Screen Recording grant across rebuilds.
Build on the Mac only (no Xcode on bagels-dev).

## Connect

In the web app (loompa.bagels.io/app), **Connect a Mac** makes a code and opens
`loompa://pair?server=…&token=…`; the app asks before connecting, checks the code with
`GET /api/device`, then starts. Or paste the code into the menu's **Connect to Loompa…** dialog
(one field; it finds the `lmp_…` code in whatever is pasted, even a whole pair link).
**Disconnect** in the web app revokes the code; the app notices on its next upload (401) and stops.

The server is `https://loompa.bagels.io` for everyone. For a dev server:
`defaults write io.bagels.loompa server http://localhost:3292` (`defaults delete io.bagels.loompa server` to undo).

## Release

`./build.sh release` makes a universal `dist/Loompa.zip`; upload it to a GitHub release under
exactly that name (the landing page links to `releases/latest/download/Loompa.zip`). The app isn't
notarized: on macOS 15+ people open it once, then allow it in System Settings → Privacy & Security
→ Open Anyway.

## What it does

| File | What |
| --- | --- |
| `Watcher.swift` | The loop: timer, skip rules, capture → queue → send, pairing, pause. |
| `Capturer.swift` | ScreenCaptureKit screenshot of every display (longest edge 1920 px, JPEG q0.6), front app and window title; idle/lock checks. |
| `Uploader.swift` | On-disk queue (`~/Library/Application Support/Loompa/Queue`, max 1000) and the HTTP API. |
| `Menu.swift` | Menu bar icon and its short menu (Pause, Take Screenshot, interval, Open Loompa, Disconnect, Quit); Connect dialog. Opens at login once connected. |
| `Hotkey.swift` | ⌃⌥⌘L from anywhere: take a screenshot now, even while paused (Carbon hot key, no Accessibility permission). |
| `Flash.swift` | The white camera flash over every screen when a screenshot is taken by hand. |
| `Settings.swift` | UserDefaults, and the device token in a 0600 file (not the Keychain: no prompt per rebuild). |

No screenshot when: paused, not connected, no Screen Recording permission, display asleep, screen
locked, or no keyboard/mouse input for 5 minutes. Password managers (1Password, Bitwarden,
Keychain Access, Passwords) are cut out of the image and their window titles aren't sent.

Settings without UI yet: `defaults write io.bagels.loompa idleMinutes -int 10`, `maxEdge -int 2560`,
`excludedBundles -array com.example.app …`. `testHooks -bool YES` enables `open loompa://capture`
(the same as ⌃⌥⌘L).

Logs: `/usr/bin/log stream --info --predicate 'subsystem == "io.bagels.loompa"'`.
