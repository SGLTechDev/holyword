import Cocoa
import SwiftUI

class StatusBarController {
    private let statusBar = NSStatusBar.system
    private var statusItem: NSStatusItem
    private var popover: NSPopover
    private var eventMonitor: Any?
    let manager: BibleVerseManager

    init() {
        manager = BibleVerseManager()
        statusItem = statusBar.statusItem(withLength: NSStatusItem.squareLength)
        popover = NSPopover()

        setupButton()
        setupPopover()
        setupEventMonitor()
    }

    private func setupButton() {
        guard let button = statusItem.button else { return }
        button.image = NSImage(systemSymbolName: "book.closed.fill", accessibilityDescription: "Bible Verse")
        button.action = #selector(handleClick)
        button.target = self
        button.sendAction(on: [.leftMouseUp])
    }

    private func setupPopover() {
        popover.contentSize = NSSize(width: 340, height: 320)
        popover.behavior = .transient
        popover.animates = true
        popover.contentViewController = NSHostingController(
            rootView: ContentView(manager: manager)
        )
    }

    private func setupEventMonitor() {
        eventMonitor = NSEvent.addGlobalMonitorForEvents(matching: [.leftMouseDown, .rightMouseDown]) { [weak self] _ in
            guard let self, self.popover.isShown else { return }
            self.popover.performClose(nil)
        }
    }

    @objc private func handleClick() {
        if popover.isShown {
            popover.performClose(nil)
        } else if let button = statusItem.button {
            popover.show(relativeTo: button.bounds, of: button, preferredEdge: .minY)
            popover.contentViewController?.view.window?.makeKey()
        }
    }

    deinit {
        if let monitor = eventMonitor {
            NSEvent.removeMonitor(monitor)
        }
    }
}
