// MapPlaceView.swift
// "After" for the maps example: an overlay ArrangementView.
//
// Apple's ArrangementView docs: with the overlay style, the primary view sits
// on top of the secondary view when the display is flat. When iPhone Duo is
// partially folded, the secondary view moves to the leading side (landscape)
// or the top (portrait) and the primary view to the trailing side or bottom.
// That is exactly "map behind, place card on top; map on one half, card on
// the other half when folded".
//
// Apple: keep navigation containers outside an arrangement view, and don't put
// an arrangement view inside a list, scroll view or split view.
//
// UNTESTED: needs the iOS 27.1 SDK and Xcode 27.1.

import SwiftUI
import MapKit

struct MapPlaceView: View {
    var body: some View {
        ArrangementView {
            PlaceCard()                 // primary: in front when flat
        } secondary: {
            Map()                       // secondary: behind when flat
                .ignoresSafeArea()      // full-bleed background can go behind bars
        }
        .arrangementViewStyle(.overlay)
        .toolbar {
            ToolbarItem { Button("Search", systemImage: "magnifyingglass") { } }
                .visibilityPriority(.high)
            ToolbarItem { Button("Map style", systemImage: "square.2.layers.3d") { } }
            ToolbarItem { Button("My location", systemImage: "location") { } }
        }
    }
}

struct PlaceCard: View {
    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("Corniche Park").font(.title2.bold())
            Text("Park · 1.2 km · Open until 11 PM").foregroundStyle(.secondary)
            HStack {
                Button("12 min walk", systemImage: "figure.walk") { }
                    .buttonStyle(.borderedProminent)
                Button("Save", systemImage: "bookmark") { }
                    .buttonStyle(.bordered)
            }
        }
        .padding()
        .frame(maxWidth: 480)
        .background(.regularMaterial, in: .rect(cornerRadius: 24))
        .padding()
    }
}
