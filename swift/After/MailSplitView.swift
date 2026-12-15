// MailSplitView.swift
// "After" for the mail example: standard containers do the adapting.
//
// - TabView + NavigationSplitView: on the outer display (compact width) this
//   collapses to one column; on the inner display (regular width) the list and
//   the message sit side by side, and the split adjusts its panes when the
//   device is partially folded. (Apple HIG: Designing for iPhone Duo)
// - Toolbar items use the system toolbar, so iPhone Duo can show them
//   vertically on the side of the display. Each item has a title AND a symbol,
//   because the system shows only an icon vertically and an icon plus title in
//   the overflow menu. (Apple: Preparing your app for iPhone Duo)
// - Frequently used actions get a higher visibility priority so they stay
//   out of the overflow menu longer.
//
// UNTESTED: API names and signatures come from Apple's documentation for the
// iOS 27.1 SDK, but this file has not been compiled. Needs Xcode 27.1.

import SwiftUI

struct MailRootView: View {
    var body: some View {
        TabView {
            Tab("Inbox", systemImage: "tray") { InboxSplitView() }
            Tab("Starred", systemImage: "star") { Text("Starred") }
            Tab("Account", systemImage: "person") { Text("Account") }
        }
    }
}

struct InboxSplitView: View {
    @State private var selection: Message?
    private let messages = Sample.messages

    var body: some View {
        NavigationSplitView {
            List(messages, selection: $selection) { message in
                NavigationLink(value: message) { MessageRow(message: message) }
            }
            .navigationTitle("Inbox")
            .toolbar {
                // Controls for the list stay with the list (HIG: "Locate
                // controls near the content they affect").
                ToolbarItem {
                    Button("Filter", systemImage: "line.3.horizontal.decrease") { }
                }
                ToolbarItem {
                    Button("Compose", systemImage: "square.and.pencil") { }
                }
                .visibilityPriority(.high)   // HIG: keep Compose visible first
            }
        } detail: {
            if let selection {
                MessageDetail(message: selection)
            } else {
                ContentUnavailableView("No message selected", systemImage: "envelope")
            }
        }
    }
}

struct MessageDetail: View {
    let message: Message

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 12) {
                Text(message.subject).font(.title2.bold())
                Text(message.from).foregroundStyle(.secondary)
                Text(message.body)
            }
            .padding()
            // Readable line length on the wide inner display, without fixed screen sizes.
            .frame(maxWidth: 640, alignment: .leading)
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .toolbar {
            ToolbarItem {
                Button("Reply", systemImage: "arrowshape.turn.up.left") { }
            }
            .visibilityPriority(.high)
            ToolbarItem {
                Button("Archive", systemImage: "archivebox") { }
            }
            ToolbarItem {
                Button("Delete", systemImage: "trash") { }
            }
            .visibilityPriority(.low)        // first to move into the overflow menu
        }
    }
}

struct MessageRow: View {
    let message: Message

    var body: some View {
        VStack(alignment: .leading, spacing: 2) {
            HStack {
                if message.unread {
                    Circle().fill(.tint).frame(width: 8, height: 8)
                        .accessibilityLabel("Unread")
                }
                Text(message.from).font(.headline)
            }
            Text(message.subject).lineLimit(1)
            Text(message.preview).foregroundStyle(.secondary).lineLimit(1)
        }
    }
}
