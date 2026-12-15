# SwiftUI examples

**Status: untested.** These files were written on Windows, with no Mac, so none of
them has been compiled or run. The API names and signatures come from Apple's
documentation for the iOS 27.1 SDK (links in each file). Expect small fixes once
they're opened in Xcode 27.1 and run in the iPhone Duo simulator through Device Hub.

| File | Pattern | Apple source |
|---|---|---|
| `Before/LegacyInboxView.swift` | What not to do: `UIScreen.main`, idiom checks, fixed widths, hand-made bars, orientation checks | [Three steps to make your app shine on iPhone Duo](https://developer.apple.com/iphone-duo/prepare/) |
| `After/MailSplitView.swift` | `TabView` + `NavigationSplitView`, toolbar items with titles and symbols, visibility priority | [HIG: Designing for iPhone Duo](https://developer.apple.com/design/human-interface-guidelines/designing-for-iphone-duo) |
| `After/MapPlaceView.swift` | Overlay `ArrangementView`: card over map when flat, side by side when folded | [ArrangementView](https://developer.apple.com/documentation/swiftui/arrangementview) |
| `After/ChatComposerView.swift` | Overlay arrangement limited to the vertical axis: composer below the fold in laptop pose | [ArrangementView](https://developer.apple.com/documentation/swiftui/arrangementview) |
| `After/ProductGrid.swift` | Even column grid that splits around the fold using `reservedRegions(kind: .division)` | [ReservedRegion](https://developer.apple.com/documentation/swiftui/reservedregion) |
| `After/FloatingActionButton.swift` | Custom floating control that reads `toolbarVerticalEdge` and avoids occlusion regions | [toolbarVerticalEdge](https://developer.apple.com/documentation/swiftui/environmentvalues/toolbarverticaledge) |
| `After/Models.swift` | Sample data | |

## First things to do on a Mac

1. Open a new iOS app project in Xcode 27.1 and drop in the `After` files.
2. Build. Fix any signature mismatches (most likely around `ArrangementView` styles and toolbar modifiers).
3. Run in the iPhone Duo simulator via Device Hub, and try every pose: closed, open, folded like a book, open in portrait, folded like a laptop, and Split View.
4. Compare against the web mock-up in `../mockup/`, and record real screenshots to replace the drawn ones.
