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

In the web app, **Connect a Mac** makes a device token and opens `loompa://pair?server=…&token=…`;
the app asks before connecting, checks the token with `GET /api/device`, then starts. Or use the
menu's **Connect to Server…** and paste the server address and token. **Disconnect** in the web
app revokes the token; the app notices on its next upload (401) and stops.

## What it does

| File | What |
| --- | --- |
| `Watcher.swift` | The loop: timer, skip rules, capture → queue → send, pairing, pause. |
| `Capturer.swift` | ScreenCaptureKit screenshot of every display (longest edge 1920 px, JPEG q0.6), front app and window title; idle/lock checks. |
| `Uploader.swift` | On-disk queue (`~/Library/Application Support/Loompa/Queue`, max 1000) and the HTTP API. |
| `Menu.swift` | Menu-bar eye and its menu; connect/disconnect dialogs. |
| `Settings.swift` | UserDefaults, and the device token in a 0600 file (not the Keychain: no prompt per rebuild). |

No screenshot when: paused, not connected, no Screen Recording permission, display asleep, screen
locked, or no keyboard/mouse input for 5 minutes. Password managers (1Password, Bitwarden,
Keychain Access, Passwords) are cut out of the image and their window titles aren't sent.

Settings without UI yet: `defaults write io.bagels.loompa idleMinutes -int 10`, `maxEdge -int 2560`,
`excludedBundles -array com.example.app …`. `testHooks -bool YES` enables `open loompa://capture`.

Logs: `/usr/bin/log stream --info --predicate 'subsystem == "io.bagels.loompa"'`.
