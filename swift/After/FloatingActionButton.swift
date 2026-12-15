// FloatingActionButton.swift
// "After" for a custom floating control.
//
// System bars avoid the camera and the fold on their own; a custom floating
// button does not. Two checks from Apple's iPhone Duo APIs:
// 1. toolbarVerticalEdge tells which side the system puts the vertical bar on
//    (nil where there is no vertical bar), so the button goes on the other side
//    and doesn't sit on top of the system controls.
// 2. reservedRegions(kind: .occlusion) gives the camera areas that overlap this
//    view; the button is nudged clear of any that overlap its corner.
//
// UNTESTED: needs the iOS 27.1 SDK and Xcode 27.1.

import SwiftUI

struct FloatingActionButton: View {
    @Environment(\.toolbarVerticalEdge) private var barEdge
    let action: () -> Void
    private let size: CGFloat = 56
    private let margin: CGFloat = 20

    var body: some View {
        GeometryReader { proxy in
            // Opposite side from the system's vertical bar, trailing by default.
            let leading = barEdge == .trailing
            let corner = CGRect(
                x: leading ? margin : proxy.size.width - margin - size,
                y: proxy.size.height - margin - size,
                width: size, height: size)
            // Move up past any occlusion (camera) region overlapping that corner.
            let lift = proxy.reservedRegions(kind: .occlusion)
                .filter { $0.frame.intersects(corner) }
                .map { corner.maxY - $0.frame.minY }
                .max() ?? 0

            Button(action: action) {
                Label("New", systemImage: "plus")
                    .labelStyle(.iconOnly)
                    .font(.title2.bold())
                    .frame(width: size, height: size)
            }
            .buttonStyle(.borderedProminent)
            .clipShape(.circle)
            .position(x: corner.midX, y: corner.midY - lift)
        }
    }
}
