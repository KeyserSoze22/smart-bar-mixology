import UIKit
import Capacitor

// SwiftUI owns the window. Do not add scene(_:openURLContexts:) here: it would take URL
// delivery away from App.swift's .onOpenURL. Only things SwiftUI does not offer belong here.
class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    // A shortcut chosen from the app icon while the app is already running. Its type is an
    // address such as smartbar://list, which src/lib/shortcuts.ts checks.
    func windowScene(
        _ windowScene: UIWindowScene,
        performActionFor shortcutItem: UIApplicationShortcutItem,
        completionHandler: @escaping (Bool) -> Void
    ) {
        completionHandler(SceneDelegate.open(shortcutItem))
    }

    @discardableResult
    static func open(_ shortcutItem: UIApplicationShortcutItem) -> Bool {
        guard let url = URL(string: shortcutItem.type) else { return false }
        SceneDelegateProxy.shared.handle(openURL: url)
        return true
    }
}
