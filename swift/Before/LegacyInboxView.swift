// LegacyInboxView.swift
// "Before": patterns that make an iPhone app look wrong on iPhone Duo.
// Each one is on Apple's list of things to fix:
// https://developer.apple.com/iphone-duo/prepare/
//
// UNTESTED: written on Windows without Xcode. Kept here on purpose as the
// "what not to do" example, and as test input for tools/duo_lint.py.

import SwiftUI
import UIKit

struct LegacyInboxView: View {
    let messages: [Message]

    // Problem 1: sizing from the main screen. On a device with two displays
    // UIScreen.main is ambiguous, and Apple says it will be deprecated.
    let screenWidth = UIScreen.main.bounds.width

    var body: some View {
        VStack(spacing: 0) {
            // Problem 2: a hand-made top bar. The system can't move it to the
            // side of the display, so it eats height on the short outer display.
            HStack {
                Text("Inbox").font(.largeTitle.bold())
                Spacer()
                Button { } label: { Image(systemName: "square.and.pencil") }
            }
            .padding()

            // Problem 3: choosing the layout from the device type. On iPhone Duo
            // an iPhone app can have regular width, so this never shows two columns.
            if UIDevice.current.userInterfaceIdiom == .pad {
                Text("Two-column layout")
            } else {
                List(messages) { MessageRow(message: $0) }
                    // Problem 4: a fixed phone width leaves empty space when open.
                    .frame(width: 390)
            }

            // Problem 5: a custom tab bar instead of TabView.
            HStack {
                ForEach(["tray", "star", "person"], id: \.self) { name in
                    Image(systemName: name).frame(maxWidth: .infinity)
                }
            }
            .frame(height: 49)
        }
        .onAppear {
            // Problem 6: layout decisions from orientation.
            if UIDevice.current.orientation.isLandscape {
                print("landscape layout")
            }
            // Problem 7: checking for one exact screen height.
            if UIScreen.main.bounds.height == 844 {
                print("iPhone 14 layout")
            }
        }
    }
}
