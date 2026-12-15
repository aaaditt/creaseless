# Creaseless

**How iOS apps could adapt to the iPhone Duo's two displays and its fold.**

An independent concept kit: an interactive layout lab, SwiftUI patterns and a small
linter. Built on Windows, without a Mac. Not affiliated with or endorsed by Apple.

![Mail, folded like a book: not adapted vs adapted](docs/images/mail-book.png)

## Why

Apple has shipped everything developers need. The iOS 27.1 SDK puts apps edge to edge
on iPhone Duo and moves toolbars and tab bars to the side, and SwiftUI and UIKit have new
APIs for the fold: `ArrangementView`, `ReservedRegion`, `toolbarVerticalEdge` and more
([Preparing your app for iPhone Duo][apple-doc]).

Adoption is the gap. Apple's Greg Joswiak said on 4 December 2026 that more than
400,000 apps are optimised for iPhone Duo, which Gizmodo reported as under 20% of the
App Store ([Gizmodo][gizmodo]). The rest open as phone-sized apps centred on the big
screen, and reviewers describe double sidebars and menus that don't move.

Creaseless tries to close that gap from the developer's side: **show what "adapted"
looks like, then make it easy to find what to change.**

## What's in it

| Part | Folder | Status |
|---|---|---|
| **Layout lab**: before/after layouts for mail, chat, maps and shopping in five poses, with Apple's reserved regions drawn on | [`mockup/`](mockup/) | Works in any browser, offline |
| **SwiftUI patterns**: one "before" file and six "after" files built on Apple's iPhone Duo APIs | [`swift/`](swift/) | **Untested**: written without a Mac, never compiled |
| **duo-lint**: flags the code patterns Apple tells developers to fix | [`tools/duo_lint.py`](tools/duo_lint.py) | Works; 12 tests pass |
| **Videos**: a demo and a pitch, rendered from the same layout code | [`videos/`](videos/) | 1080p MP4 with captions (`.srt`) |

The four apps (Postbox, Natter, Wayfind, Stall) and everything in them are made up.

## Layout lab

Open `mockup/index.html` in Chrome or Edge. Double-clicking it works; no server needed.

- **App**: mail, chat, maps, shopping feed
- **Pose**: closed, open, folded like a book, open in portrait, folded like a laptop
- **View**: before, after, or both side by side
- **Show reserved regions**: the outer camera, the inner camera and the folding region, in pink
- **Play the fold**: animates from flat to folded

Keyboard: arrow keys change app and pose, `B` toggles before/after, `R` toggles regions,
`F` plays the fold. Each layout comes with notes that link to the Apple page it follows,
or say plainly when it's our own proposal.

![Shopping grid, folded like a book](docs/images/shop-book.png)

## duo-lint

Needs Python 3.8 or newer and nothing else, so it runs on Windows, Linux or a Mac.

```
python tools/duo_lint.py path/to/YourApp
```

On the included "before" example:

```
python tools/duo_lint.py swift/Before
LegacyInboxView.swift:17:23: error DUO001 UIScreen.main is ambiguous on a device with two displays.
LegacyInboxView.swift:32:33: warning DUO003 Layout chosen by device idiom. An iPhone app can have regular width...
LegacyInboxView.swift:37:21: warning DUO006 Fixed width that matches an iPhone screen width.
LegacyInboxView.swift:50:16: error DUO002 Layout decided from orientation. On the inner display the system does...
LegacyInboxView.swift:54:16: error DUO001 UIScreen.main is ambiguous on a device with two displays.
LegacyInboxView.swift:54:30: error DUO004 Check for one exact screen size.
4 errors, 2 warnings, 0 notes
```

| Rule | Flags |
|---|---|
| DUO001 | `UIScreen.main` |
| DUO002 | Layout decided from device or interface orientation |
| DUO003 | Layout chosen by `userInterfaceIdiom` |
| DUO004 | Comparing bounds to one exact screen size |
| DUO005 | Windows created with `UIWindow(frame:)` |
| DUO006 | Fixed frame widths that match an iPhone screen |
| DUO007 | Hand-made `UIToolbar`, `UITabBar` or `UINavigationBar` |
| DUO008 | Media set to fill, which can crop on the wider display |
| DUO009 | A stored `UIScreen` (the app can move between displays) |
| DUO010 | Treating regular width as "this is an iPad" |
| DUO011 | `UIRequiresFullScreen` in Info.plist (the app still resizes) |

Options: `--json` for machine output, `--fail-on error|warning|never` for CI, and
`// duo-lint: ignore` at the end of a line to silence it. The rules are text patterns,
not a Swift parser, so treat a finding as "look here", not as proof.

Run the tests with `python -m unittest discover -s tests`.

## SwiftUI patterns

See [`swift/README.md`](swift/README.md). Every API name comes from Apple's iOS 27.1 SDK
documentation, but none of this code has been compiled. Expect small fixes once it's
opened in Xcode 27.1 and run in the iPhone Duo simulator.

## Videos

- `videos/demo.mp4` (65 s): the layout lab walking through all four apps, then duo-lint on the example.
- `videos/pitch.mp4` (71 s): the problem, the numbers with sources, and what Creaseless does.

Both have burned-in captions and a matching `.srt`. To render them again you need
Node 18+, ffmpeg on your PATH, and `npm install`:

```
npm install
npm run preview   # stills only, in videos/preview
npm run videos    # both MP4s
```

The renderer draws every frame with the same `mockup/scene.js` the browser uses, so
the videos never drift from the lab.

## What's approximate

- **Point sizes.** Apple publishes the pixel resolutions (inner 1878×2670 at 430 ppi,
  outer 1398×2034 at 460 ppi) but not the point sizes or the width of the side bar or
  folding region. The lab assumes 3× scale, a 64 pt side bar and a 44 pt folding band.
- **The fold.** The 3D effect is a drawing, not a simulation of the hinge.
- **Our proposals.** Where Apple doesn't say how a layout should look (for example the
  chat composer below the fold in laptop pose), the lab labels it as our proposal.

## Roadmap

1. Build and run every SwiftUI pattern in Xcode 27.1's iPhone Duo simulator, every pose.
2. Replace drawn layouts with real simulator recordings.
3. Grow the pattern library (media players, documents, settings) with feedback from developers.
4. Turn the best of it into an App Playground for Apple's Swift Student Challenge 2027
   (submissions open 8 to 28 February 2027).

## Sources

All read on 15 December 2026.

- Apple: [iPhone Duo technical specifications][apple-specs]
- Apple: [Human Interface Guidelines: Designing for iPhone Duo][apple-hig]
- Apple: [Preparing your app for iPhone Duo][apple-doc]
- Apple: [Three steps to make your app shine on iPhone Duo][apple-prepare]
- Apple: [ArrangementView][apple-arrangement] and [ReservedRegion][apple-region] (SwiftUI)
- Apple: [Swift Student Challenge][apple-ssc]
- Gizmodo, 4 December 2026: [report on iPhone Duo app optimisation][gizmodo]

## Licence

MIT. See [LICENSE](LICENSE). iPhone and iPhone Duo are trademarks of Apple Inc. This is
an independent project, not affiliated with or endorsed by Apple.

[apple-specs]: https://support.apple.com/en-us/148588
[apple-hig]: https://developer.apple.com/design/human-interface-guidelines/designing-for-iphone-duo
[apple-doc]: https://developer.apple.com/documentation/technologyoverviews/preparing-your-app-for-iphone-duo
[apple-prepare]: https://developer.apple.com/iphone-duo/prepare/
[apple-arrangement]: https://developer.apple.com/documentation/swiftui/arrangementview
[apple-region]: https://developer.apple.com/documentation/swiftui/reservedregion
[apple-ssc]: https://developer.apple.com/swift-student-challenge/
[gizmodo]: https://gizmodo.com/iphone-duo-app-optimization-400k-2000849115
