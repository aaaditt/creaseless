import os
import sys
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "tools"))
import duo_lint  # noqa: E402

ROOT = os.path.join(HERE, "..")


def rules(text, path="x.swift"):
    return [f["rule"] for f in duo_lint.lint_text(text, path)]


class RuleTests(unittest.TestCase):
    def test_main_screen(self):
        self.assertIn("DUO001", rules("let w = UIScreen.main.bounds.width"))

    def test_orientation(self):
        self.assertIn("DUO002", rules("if UIDevice.current.orientation.isLandscape {}"))
        self.assertIn("DUO002", rules("let o = windowScene.effectiveGeometry.interfaceOrientation"))

    def test_idiom(self):
        self.assertIn("DUO003", rules("if traitCollection.userInterfaceIdiom == .pad {}"))

    def test_exact_size(self):
        self.assertIn("DUO004", rules("if view.bounds.height == 844 {}"))
        self.assertNotIn("DUO004", rules("if view.bounds.height > minHeight {}"))

    def test_window_frame(self):
        self.assertIn("DUO005", rules("window = UIWindow(frame: rect)"))
        self.assertNotIn("DUO005", rules("window = UIWindow(windowScene: scene)"))

    def test_fixed_phone_width_only(self):
        self.assertIn("DUO006", rules(".frame(width: 390)"))
        self.assertNotIn("DUO006", rules(".frame(width: 56, height: 56)"))

    def test_custom_bars(self):
        self.assertIn("DUO007", rules("let bar = UIToolbar()"))

    def test_comments_and_ignore(self):
        self.assertEqual(rules("// UIScreen.main is bad"), [])
        self.assertEqual(rules("/* UIScreen.main\n still comment */ let a = 1"), [])
        self.assertEqual(rules("let s = UIScreen.main.scale // duo-lint: ignore"), [])
        self.assertEqual(rules('let s = "// not a comment"; let w = UIScreen.main'), ["DUO001"])

    def test_plist(self):
        self.assertEqual(rules("<key>UIRequiresFullScreen</key>", "Info.plist"), ["DUO011"])


class ExampleFiles(unittest.TestCase):
    def test_before_example_is_flagged(self):
        path = os.path.join(ROOT, "swift", "Before", "LegacyInboxView.swift")
        found = set(f["rule"] for f in duo_lint.lint_text(open(path, encoding="utf-8").read(), path))
        for r in ("DUO001", "DUO002", "DUO003", "DUO004", "DUO006"):
            self.assertIn(r, found)

    def test_after_examples_are_clean(self):
        folder = os.path.join(ROOT, "swift", "After")
        for name in os.listdir(folder):
            path = os.path.join(folder, name)
            bad = [f for f in duo_lint.lint_text(open(path, encoding="utf-8").read(), path) if f["severity"] != "info"]
            self.assertEqual(bad, [], name)

    def test_exit_codes(self):
        before = os.path.join(ROOT, "swift", "Before")
        after = os.path.join(ROOT, "swift", "After")
        self.assertEqual(duo_lint.main([before, "--json"]), 1)
        self.assertEqual(duo_lint.main([after, "--json"]), 0)
        self.assertEqual(duo_lint.main([before, "--json", "--fail-on", "never"]), 0)


if __name__ == "__main__":
    unittest.main()
