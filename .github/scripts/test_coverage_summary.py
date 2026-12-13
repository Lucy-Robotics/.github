import contextlib
import io
import tempfile
import unittest
from pathlib import Path

import coverage_summary


def report(classes, source="."):
    return (
        f"<coverage><sources><source>{source}</source></sources>"
        f"<packages><package><classes>{classes}</classes></package></packages></coverage>"
    )


def klass(filename, lines):
    return f'<class filename="{filename}"><lines>{lines}</lines></class>'


def line(number, hits, branch=None):
    extra = f' branch="true" condition-coverage="50% ({branch})"' if branch else ""
    return f'<line number="{number}" hits="{hits}"{extra}/>'


class CoverageSummaryTest(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.repo = Path(directory.name)
        (self.repo / "pkg").mkdir()
        (self.repo / "pkg" / "a.py").touch()
        self.env = {
            "GITHUB_WORKSPACE": str(self.repo),
            "GITHUB_REPOSITORY": "org/repo",
            "COVERAGE_SHA": "abcdef1",
            "GITHUB_SHA": "1234567",
        }

    def run_main(self, *contents):
        paths = []
        for index, content in enumerate(contents):
            path = self.repo / f"{index}.xml"
            path.write_text(content)
            paths.append(str(path))
        out, err = io.StringIO(), io.StringIO()
        with contextlib.redirect_stdout(out), contextlib.redirect_stderr(err):
            code = coverage_summary.main(paths, self.env)
        return code, out.getvalue(), err.getvalue()

    def test_table_and_links(self):
        lines = line(1, 1) + line(2, 0) + line(3, 0) + line(5, 1, "1/2")
        code, out, _ = self.run_main(report(klass("a.py", lines), str(self.repo / "pkg")))
        self.assertEqual(code, 0)
        self.assertIn("| branches | 1 | 2 | 50% |", out)
        self.assertIn("| lines | 2 | 4 | 50% |", out)
        url = "https://github.com/org/repo/blob/abcdef1/pkg/a.py"
        self.assertIn(f"[2-3]({url}#L2-L3), [5]({url}#L5)", out)

    def test_merges_duplicates_across_roots_and_reports(self):
        first = report(klass("a.py", line(1, 1) + line(2, 0)), "pkg")
        second = report(klass("pkg/a.py", line(1, 0) + line(2, 3)))
        _, out, _ = self.run_main(first, second)
        self.assertIn("| lines | 2 | 2 | 100% |", out)
        self.assertIn("All files are fully covered.", out)

    def test_escapes_file_names_and_urls(self):
        _, out, _ = self.run_main(report(klass("x|`](y)&#10;@z.py", line(1, 0))))
        row = out.strip().splitlines()[-1]
        self.assertEqual(row.count("|"), 4)
        for raw in ("`", "](y)", "@z"):
            self.assertNotIn(raw, row)

    def test_path_outside_repository_has_no_link(self):
        _, out, _ = self.run_main(report(klass("../../x.py", line(1, 0)), "."))
        self.assertNotIn("https://", out)

    def test_step_summary_is_appended(self):
        summary = self.repo / "summary.md"
        summary.write_text("before\n")
        self.env["GITHUB_STEP_SUMMARY"] = str(summary)
        _, out, _ = self.run_main(report(klass("pkg/a.py", line(1, 1))))
        self.assertEqual(out, "")
        self.assertTrue(summary.read_text().startswith("before\n## Coverage"))

    def test_bad_reports_fail(self):
        bad = {
            "<coverage>": "malformed XML",
            "<other/>": "not a Cobertura report",
            report(klass("a.py", '<line number="x" hits="1"/>')): "malformed Cobertura data",
            '<!DOCTYPE coverage SYSTEM "x.dtd"><coverage/>': "not allowed",
            '<!DOCTYPE c [<!ENTITY a "b">]><coverage>&a;</coverage>': "not allowed",
        }
        for content, message in bad.items():
            with self.subTest(content=content):
                code, out, err = self.run_main(content)
                self.assertEqual((code, out), (1, ""))
                self.assertIn(message, err)

    def test_missing_report_and_no_arguments(self):
        err = io.StringIO()
        with contextlib.redirect_stderr(err):
            self.assertEqual(coverage_summary.main([str(self.repo / "none.xml")], self.env), 1)
            self.assertEqual(coverage_summary.main([], self.env), 2)
        self.assertIn("cannot read", err.getvalue())


if __name__ == "__main__":
    unittest.main()
