// ChatComposerView.swift
// "After" for the chat example, folded like a laptop.
//
// An overlay ArrangementView with the composer as the primary view and the
// messages as the secondary view. Flat: the composer floats over the bottom of
// the conversation. Partially folded in portrait (like a laptop): Apple's docs
// say the secondary view goes to the top and the primary view to the bottom,
// so messages sit above the fold and the composer below it, under the thumbs.
// Limited to the vertical axis, because side by side (book fold) a composer
// next to the messages would be odd.
//
// UNTESTED: needs the iOS 27.1 SDK and Xcode 27.1.

import SwiftUI

struct ChatComposerView: View {
    @State private var draft = ""
    let messages: [String]

    var body: some View {
        ArrangementView {
            Composer(draft: $draft)
        } secondary: {
            ScrollView {
                LazyVStack(alignment: .leading, spacing: 8) {
                    ForEach(messages, id: \.self) { Text($0).padding(10).background(.quaternary, in: .rect(cornerRadius: 16)) }
                }
                .padding()
            }
            .defaultScrollAnchor(.bottom)
        }
        .arrangementViewStyle(.overlay.axes(.vertical))
    }
}

struct Composer: View {
    @Binding var draft: String

    var body: some View {
        HStack {
            TextField("Message", text: $draft)
                .textFieldStyle(.roundedBorder)
            Button("Send", systemImage: "paperplane.fill") { draft = "" }
                .labelStyle(.iconOnly)
                .disabled(draft.isEmpty)
        }
        .padding()
        .background(.bar)
    }
}
