import SwiftUI
import AppKit

struct ContentView: View {
    @ObservedObject var manager: BibleVerseManager
    @State private var copied = false

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            // Header
            HStack(spacing: 8) {
                Image(systemName: "book.closed.fill")
                    .foregroundColor(.accentColor)
                    .font(.system(size: 15))
                Text("Bible Verse")
                    .font(.headline)
                Spacer()
                Button(action: { NSApplication.shared.terminate(nil) }) {
                    Image(systemName: "xmark.circle.fill")
                        .foregroundColor(.secondary)
                        .font(.system(size: 14))
                }
                .buttonStyle(.plain)
                .help("Quit")
            }
            .padding(.horizontal, 16)
            .padding(.vertical, 12)

            Divider()

            // Verse text
            ScrollView {
                VStack(alignment: .leading, spacing: 10) {
                    Text("\u{201C}\(manager.currentVerse.text)\u{201D}")
                        .font(.system(size: 14))
                        .foregroundColor(.primary)
                        .fixedSize(horizontal: false, vertical: true)
                        .multilineTextAlignment(.leading)
                        .lineSpacing(3)

                    Text("— \(manager.currentVerse.reference)")
                        .font(.system(size: 13, weight: .medium))
                        .foregroundColor(.accentColor)
                        .italic()
                }
                .padding(16)
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            .frame(maxHeight: 220)

            Divider()

            // Controls
            HStack(spacing: 8) {
                Button(action: { manager.previousVerse() }) {
                    Label("Prev", systemImage: "chevron.left")
                        .font(.system(size: 12))
                }
                .buttonStyle(.bordered)

                Button(action: { manager.nextVerse() }) {
                    Label("Next", systemImage: "chevron.right")
                        .font(.system(size: 12))
                        .environment(\.layoutDirection, .rightToLeft)
                }
                .buttonStyle(.bordered)

                Spacer()

                Button(action: {
                    manager.setDailyVerse()
                }) {
                    Label("Today", systemImage: "calendar")
                        .font(.system(size: 12))
                }
                .buttonStyle(.bordered)
                .help("Jump to today's verse")

                Button(action: copyVerse) {
                    Label(copied ? "Copied!" : "Copy", systemImage: copied ? "checkmark" : "doc.on.doc")
                        .font(.system(size: 12))
                }
                .buttonStyle(.borderedProminent)
            }
            .padding(.horizontal, 12)
            .padding(.vertical, 10)
        }
        .frame(width: 340)
        .background(Color(NSColor.windowBackgroundColor))
    }

    private func copyVerse() {
        let text = "\u{201C}\(manager.currentVerse.text)\u{201D} \u{2014} \(manager.currentVerse.reference)"
        NSPasteboard.general.clearContents()
        NSPasteboard.general.setString(text, forType: .string)
        copied = true
        DispatchQueue.main.asyncAfter(deadline: .now() + 2) {
            copied = false
        }
    }
}
