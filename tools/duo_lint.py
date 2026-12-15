#!/usr/bin/env python3
"""duo-lint: flag Swift code patterns that break on iPhone Duo.

The rules come from Apple's "Three steps to make your app shine on iPhone Duo"
(https://developer.apple.com/iphone-duo/prepare/) and "Preparing your app for
iPhone Duo" (https://developer.apple.com/documentation/technologyoverviews/preparing-your-app-for-iphone-duo).

It's a plain-text scan, not a compiler: it can miss things and it can flag
code that is fine in context. Apple's own App Resizability skill in Xcode 27.1
does a deeper check; this tool exists so the same checks can run anywhere
Python runs (Windows, Linux CI), before a Mac is involved.

Usage:
    python tools/duo_lint.py PATH [PATH ...] [--json] [--fail-on error|warning|never]

Silence one line with a trailing comment:  // duo-lint: ignore
Standard library only. Python 3.8+.
"""
import argparse
import json
import os
import re
import sys

PREPARE = "https://developer.apple.com/iphone-duo/prepare/"
GUIDE = "https://developer.apple.com/documentation/technologyoverviews/preparing-your-app-for-iphone-duo"

IPHONE_WIDTHS = {320, 375, 390, 393, 402, 414, 428, 430, 440}

# (id, severity, regex, message, fix, source)
RULES = [
    ("DUO001", "error", re.compile(r"\bUIScreen\s*\.\s*main\b"),
     "UIScreen.main is ambiguous on a device with two displays.",
     "Use view.bounds, window.bounds, GeometryReader or onGeometryChange; for scale use traitCollection.displayScale or @Environment(\\.displayScale); for the screen use view.window?.windowScene?.screen.",
     PREPARE),
    ("DUO002", "error", re.compile(r"\bUIDevice\s*\.\s*current\s*\.\s*orientation\b|\bstatusBarOrientation\b|\binterfaceOrientation\b"),
     "Layout decided from orientation. On the inner display the system doesn't honour your supported orientations.",
     "Compare the available width and height, or use size classes.",
     PREPARE),
    ("DUO003", "warning", re.compile(r"\buserInterfaceIdiom\b"),
     "Layout chosen by device idiom. An iPhone app can have regular width on iPhone Duo.",
     "Base the layout on size classes or available space, not .phone or .pad.",
     PREPARE),
    ("DUO004", "error", re.compile(r"\b(?:bounds|frame|size|nativeBounds)\s*\.\s*(?:height|width)\s*==\s*\d+"),
     "Check for one exact screen size.",
     "Remove device-size checks; adapt to the space you're given.",
     PREPARE),
    ("DUO005", "error", re.compile(r"\bUIWindow\s*\(\s*frame\s*:"),
     "Window created with a frame.",
     "Use UIWindow(windowScene:).",
     PREPARE),
    ("DUO006", "warning", re.compile(r"\.frame\s*\(\s*width\s*:\s*(\d+(?:\.\d+)?)\b"),
     "Fixed width that matches an iPhone screen width.",
     "Size views relative to their container (maxWidth, layout margins, GeometryReader).",
     GUIDE),
    ("DUO007", "warning", re.compile(r"\b(?:UIToolbar|UITabBar|UINavigationBar)\s*\("),
     "Custom bar view. The system can't present it vertically on the side of the display.",
     "Use toolbar items on a view controller in a navigation controller (UIKit), or .toolbar on a NavigationStack/NavigationSplitView and TabView (SwiftUI).",
     GUIDE),
    ("DUO008", "info", re.compile(r"\.scaleAspectFill\b|contentMode\s*:\s*\.fill\b"),
     "Full-bleed media set to fill can crop important content on wider displays.",
     "Pick fill or fit from size class or aspect ratio, or set a focal point.",
     PREPARE),
    ("DUO009", "warning", re.compile(r"\b(?:let|var)\s+\w+\s*:\s*UIScreen\b"),
     "Stored UIScreen. The app can move between displays.",
     "Read it when needed with view.window?.windowScene?.screen.",
     PREPARE),
    ("DUO010", "info", re.compile(r"\bhorizontalSizeClass\s*==\s*\.regular\b.*\b(?:ipad|pad)\b", re.I),
     "Regular width treated as iPad.",
     "Regular width also happens on iPhone Duo's inner display; don't assume iPad.",
     PREPARE),
]

PLIST_RULE = ("DUO011", "info", re.compile(r"<key>\s*UIRequiresFullScreen\s*</key>"),
              "UIRequiresFullScreen is still honoured, but the app still resizes when the device opens or closes.",
              "Make sure layouts adapt anyway.",
              "https://developer.apple.com/videos/play/tech-talks/111461/")

SEVERITY_RANK = {"info": 0, "warning": 1, "error": 2}


def strip_comment(line):
    """Drop // comments, ignoring // inside simple string literals."""
    out, in_str, i = [], False, 0
    while i < len(line):
        c = line[i]
        if c == '"' and (i == 0 or line[i - 1] != "\\"):
            in_str = not in_str
        if not in_str and line.startswith("//", i):
            break
        out.append(c)
        i += 1
    return "".join(out)


def lint_text(text, path):
    findings = []
    is_plist = path.endswith(".plist")
    in_block = False
    for n, raw in enumerate(text.splitlines(), 1):
        if "duo-lint: ignore" in raw:
            continue
        if is_plist:
            rid, sev, rx, msg, fix, src = PLIST_RULE
            m = rx.search(raw)
            if m:
                findings.append(dict(path=path, line=n, col=m.start() + 1, rule=rid, severity=sev, message=msg, fix=fix, source=src))
            continue
        line = raw
        if in_block:
            end = line.find("*/")
            if end < 0:
                continue
            line, in_block = line[end + 2:], False
        start = line.find("/*")
        if start >= 0 and "*/" not in line[start:]:
            line, in_block = line[:start], True
        code = strip_comment(line)
        for rid, sev, rx, msg, fix, src in RULES:
            for m in rx.finditer(code):
                if rid == "DUO006":
                    try:
                        if int(float(m.group(1))) not in IPHONE_WIDTHS:
                            continue
                    except ValueError:
                        continue
                findings.append(dict(path=path, line=n, col=m.start() + 1, rule=rid, severity=sev, message=msg, fix=fix, source=src))
    return findings


def iter_files(paths):
    for p in paths:
        if os.path.isdir(p):
            for root, dirs, files in os.walk(p):
                dirs[:] = [d for d in dirs if not d.startswith(".") and d not in ("build", "DerivedData", "Pods", ".build")]
                for f in sorted(files):
                    if f.endswith((".swift", ".plist")):
                        yield os.path.join(root, f)
        elif os.path.isfile(p):
            yield p


def main(argv=None):
    ap = argparse.ArgumentParser(description="Flag Swift patterns that break on iPhone Duo.")
    ap.add_argument("paths", nargs="+")
    ap.add_argument("--json", action="store_true", help="print findings as JSON")
    ap.add_argument("--fail-on", choices=["error", "warning", "never"], default="error",
                    help="exit with 1 when a finding at or above this severity exists (default: error)")
    args = ap.parse_args(argv)

    findings = []
    for f in iter_files(args.paths):
        with open(f, encoding="utf-8", errors="replace") as fh:
            findings.extend(lint_text(fh.read(), f))

    if args.json:
        print(json.dumps(findings, indent=2))
    else:
        for x in findings:
            print(f"{x['path']}:{x['line']}:{x['col']}: {x['severity']} {x['rule']} {x['message']}\n    fix: {x['fix']}")
        counts = {s: sum(1 for x in findings if x["severity"] == s) for s in ("error", "warning", "info")}
        print(f"\n{counts['error']} errors, {counts['warning']} warnings, {counts['info']} notes")

    if args.fail_on == "never":
        return 0
    worst = max((SEVERITY_RANK[x["severity"]] for x in findings), default=-1)
    return 1 if worst >= SEVERITY_RANK[args.fail_on] else 0


if __name__ == "__main__":
    sys.exit(main())
