import AppKit
import Carbon.HIToolbox

/// One global shortcut, ⌃⌥⌘L, to take a screenshot now from anywhere (L for Loompa).
/// Carbon hot keys need no Accessibility permission.
@MainActor
enum Hotkey {
    static let label = "⌃⌥⌘L"
    static let key = "l"
    static let modifiers: NSEvent.ModifierFlags = [.control, .option, .command]
    static var action: (() -> Void)?
    private static var ref: EventHotKeyRef?

    static func register() {
        var spec = EventTypeSpec(eventClass: OSType(kEventClassKeyboard), eventKind: UInt32(kEventHotKeyPressed))
        InstallEventHandler(GetApplicationEventTarget(), { _, _, _ in
            Task { @MainActor in Hotkey.action?() }
            return noErr
        }, 1, &spec, nil, nil)
        let id = EventHotKeyID(signature: OSType(0x4C4D_5041), id: 1) // 'LMPA'
        let status = RegisterEventHotKey(UInt32(kVK_ANSI_L), UInt32(controlKey | optionKey | cmdKey), id,
                                         GetApplicationEventTarget(), 0, &ref)
        if status == noErr { log.info("hotkey \(label, privacy: .public) registered") } else { log.error("hotkey not registered: \(status)") }
    }
}
