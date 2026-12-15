<div align="center">

# Creaseless

**Apps that feel at home on both of iPhone Duo's displays and across its fold.**

A layout lab, SwiftUI patterns and a code checker for developers adapting their apps to iPhone Duo.

<br>

<img src="docs/images/demo.gif" alt="Creaseless demo: a mail app open and then folded like a book, before and after adapting, followed by a maps app moving its place card beside the map as the device folds." width="100%">

<br>

[Watch the demo](videos/demo.mp4) &nbsp;&nbsp;·&nbsp;&nbsp; [Watch the pitch](videos/pitch.mp4) &nbsp;&nbsp;·&nbsp;&nbsp; [Try the layout lab](#layout-lab)

<sub>An independent project. Not affiliated with or endorsed by Apple.</sub>

</div>

<br>

## The idea

iPhone Duo gives an app two very different spaces: a 5.4‑inch outer display for quick, one‑handed use, and a 7.6‑inch inner display that opens like a book or a laptop. Apple has already shipped what developers need to use them well. The iOS 27.1 SDK puts apps edge to edge and moves toolbars and tab bars to the side, and SwiftUI and UIKit have new APIs that know where the fold and the cameras are.

What's missing is adoption. On 4 December 2026, Apple's Greg Joswiak said more than 400,000 apps are optimised for iPhone Duo, which [Gizmodo][gizmodo] reported as under 20% of the App Store. The rest open as a phone‑sized window in the middle of the big screen, with text running through the fold.

Creaseless closes that gap from the developer's side. It **shows** what an adapted app looks like in every pose, **explains** each choice with a link to Apple's guidance, and **finds** the lines in your own code that hold an app back.

## Who it's for

Creaseless is a pitch to the people who build for Apple's platforms.

- **iOS developers and designers** deciding how their app should behave when the device opens, folds and closes, who want to see it before they write it.
- **Teams with a large existing codebase**, who need a quick way to find the screen‑size, orientation and device checks that break on a device with two displays.
- **Apple's developer community**, as a concrete, open example of the iPhone Duo guidelines in practice. It's also the start of a planned entry for Apple's Swift Student Challenge 2027, which takes submissions from 8 to 28 February 2027.

## What's inside

| | | |
|---|---|---|
| **Layout lab** | Four made‑up apps (mail, chat, maps and a shopping feed) in five poses, side by side before and after adapting, with the fold animated and Apple's reserved regions drawn on. | [`mockup/`](mockup/) |
| **duo-lint** | A small checker that flags the code patterns Apple asks developers to change, such as `UIScreen.main`, orientation checks and fixed iPhone widths. Runs anywhere Python does. | [`tools/duo_lint.py`](tools/duo_lint.py) |
| **SwiftUI patterns** | One "before" file and six "after" files built on `NavigationSplitView`, `ArrangementView`, `ReservedRegion` and `toolbarVerticalEdge`. | [`swift/`](swift/) |
| **Videos** | A 65‑second demo and a 71‑second pitch, captioned, drawn from the same code as the lab. | [`videos/`](videos/) |

<br>

<p align="center">
  <img src="docs/images/mail-book.png" alt="Mail folded like a book. Not adapted, the phone-sized list runs through the fold. Adapted, the inbox and the open email sit on either side of it." width="100%">
</p>

## Layout lab

Download or clone the repository and open `mockup/index.html` in any browser. It runs offline and needs no install.

Choose an **app**, a **pose** (closed, open, folded like a book, open in portrait, folded like a laptop) and a **view** (before, after, or both). Turn on **Show reserved regions** to see the outer camera, the inner camera and the folding region, and press **Play the fold** to watch the layout respond.

Every layout comes with short notes. Each one links to the Apple page it follows, or says plainly when the layout is our own proposal.

Keyboard: arrow keys change app and pose, <kbd>B</kbd> switches before and after, <kbd>R</kbd> shows regions, <kbd>F</kbd> plays the fold.

<p align="center">
  <img src="docs/images/shop-book.png" alt="A shopping grid folded like a book. Adapted, four even columns split cleanly so no product card sits in the fold." width="100%">
</p>

## duo-lint

Needs Python 3.8 or later and nothing else.

```sh
python tools/duo_lint.py path/to/YourApp
```

On the included "before" example, `python tools/duo_lint.py swift/Before` prints:

```text
swift/Before/LegacyInboxView.swift:17:23: error DUO001 UIScreen.main is ambiguous on a device with two displays.
swift/Before/LegacyInboxView.swift:32:33: warning DUO003 Layout chosen by device idiom. An iPhone app can have regular width on iPhone Duo.
swift/Before/LegacyInboxView.swift:37:21: warning DUO006 Fixed width that matches an iPhone screen width.
swift/Before/LegacyInboxView.swift:50:16: error DUO002 Layout decided from orientation. On the inner display the system doesn't honour your supported orientations.
swift/Before/LegacyInboxView.swift:54:16: error DUO001 UIScreen.main is ambiguous on a device with two displays.
swift/Before/LegacyInboxView.swift:54:30: error DUO004 Check for one exact screen size.
4 errors, 2 warnings, 0 notes
```

<details>
<summary>All rules</summary>

| Rule | What it flags |
|---|---|
| DUO001 | `UIScreen.main` |
| DUO002 | Layout decided from device or interface orientation |
| DUO003 | Layout chosen by `userInterfaceIdiom` |
| DUO004 | Comparing bounds to one exact screen size |
| DUO005 | Windows created with `UIWindow(frame:)` |
| DUO006 | Fixed frame widths that match an iPhone screen |
| DUO007 | Hand‑made `UIToolbar`, `UITabBar` or `UINavigationBar` |
| DUO008 | Media set to fill, which can crop on the wider display |
| DUO009 | A stored `UIScreen`, when the app can move between displays |
| DUO010 | Treating regular width as "this is an iPad" |
| DUO011 | `UIRequiresFullScreen` in Info.plist, since the app still resizes |

</details>

Use `--json` for machine‑readable output, `--fail-on error|warning|never` in CI, and `// duo-lint: ignore` at the end of a line to silence it. The rules match text patterns rather than parsing Swift, so a finding means "look here", not "this is wrong". Run the tests with `python -m unittest discover -s tests`.

## SwiftUI patterns

The [`swift/`](swift/) folder pairs one deliberately dated screen with six patterns that follow Apple's iPhone Duo guidance: a mail split view, a map with a place card that moves beside it when folded, a chat composer that drops below the fold in laptop pose, a product grid that splits evenly around the fold, and a floating button that follows the toolbar to the side.

Every API name comes from Apple's iOS 27.1 SDK documentation. **This code hasn't been compiled yet**, because it was written on Windows without a Mac. Testing it in Xcode 27.1's iPhone Duo simulator is the next step.

## How it's made

The lab and both videos are drawn by the same file, [`mockup/scene.js`](mockup/scene.js), so the videos always match what the lab shows. The videos are rendered without a browser: each frame is an SVG rasterised with resvg, then encoded with ffmpeg.

```sh
npm install
npm run videos     # writes videos/demo.mp4 and videos/pitch.mp4, with captions
```

Apple publishes the displays' pixel sizes (inner 1878 × 2670 at 430 ppi, outer 1398 × 2034 at 460 ppi) but not their point sizes or the width of the side controls and folding region. The lab assumes 3× scale, a 64‑point side bar and a 44‑point folding band. Where Apple doesn't say how a layout should look, the lab labels it as our proposal.

## What's next

1. Build and run every pattern in Xcode 27.1's iPhone Duo simulator, in every pose, and replace drawn layouts with real recordings.
2. Grow the pattern library with media, documents and settings screens, shaped by feedback from developers.
3. Bring the best of it to an App Playground for the Swift Student Challenge 2027.

Feedback and pull requests are welcome, especially from anyone already shipping an app for iPhone Duo.

## Sources

Read on 15 December 2026.

- Apple: [iPhone Duo technical specifications][apple-specs]
- Apple: [Human Interface Guidelines, Designing for iPhone Duo][apple-hig]
- Apple: [Preparing your app for iPhone Duo][apple-doc]
- Apple: [Three steps to make your app shine on iPhone Duo][apple-prepare]
- Apple: [ArrangementView][apple-arrangement] and [ReservedRegion][apple-region]
- Apple: [Swift Student Challenge][apple-ssc]
- Gizmodo, 4 December 2026: [report on iPhone Duo app optimisation][gizmodo]

## About

Made by Aadit Chandra, a computer science student at BITS Pilani Dubai.

MIT licensed. See [LICENSE](LICENSE). iPhone and iPhone Duo are trademarks of Apple Inc. Creaseless is an independent project and is not affiliated with, sponsored by or endorsed by Apple.

[apple-specs]: https://support.apple.com/en-us/148588
[apple-hig]: https://developer.apple.com/design/human-interface-guidelines/designing-for-iphone-duo
[apple-doc]: https://developer.apple.com/documentation/technologyoverviews/preparing-your-app-for-iphone-duo
[apple-prepare]: https://developer.apple.com/iphone-duo/prepare/
[apple-arrangement]: https://developer.apple.com/documentation/swiftui/arrangementview
[apple-region]: https://developer.apple.com/documentation/swiftui/reservedregion
[apple-ssc]: https://developer.apple.com/swift-student-challenge/
[gizmodo]: https://gizmodo.com/iphone-duo-app-optimization-400k-2000849115
