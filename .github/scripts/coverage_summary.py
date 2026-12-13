#!/usr/bin/env python3
import os
import re
import sys
import xml.etree.ElementTree as ET
from pathlib import Path
from urllib.parse import quote
from xml.parsers import expat

MAX_BYTES = 1_000_000


class ReportError(Exception):
    pass


def reject_declaration(*_):
    raise ReportError("DTD and entity declarations are not allowed")


def parse_xml(path):
    builder = ET.TreeBuilder()
    parser = expat.ParserCreate()
    parser.StartDoctypeDeclHandler = reject_declaration
    parser.EntityDeclHandler = reject_declaration
    parser.StartElementHandler = builder.start
    parser.EndElementHandler = builder.end
    parser.CharacterDataHandler = builder.data
    try:
        with open(path, "rb") as stream:
            parser.ParseFile(stream)
        root = builder.close()
    except OSError as error:
        raise ReportError(f"cannot read {path}: {error.strerror}") from error
    except ReportError as error:
        raise ReportError(f"rejected {path}: {error}") from error
    except (expat.ExpatError, ValueError, LookupError) as error:
        raise ReportError(f"malformed XML in {path}: {error}") from error
    if root.tag != "coverage" or root.find("packages") is None:
        raise ReportError(f"{path} is not a Cobertura report")
    return root


def resolve(filename, sources, repo):
    inside = []
    for source in [*sources, str(repo)]:
        candidate = Path(os.path.normpath(os.path.join(repo, source, filename)))
        if candidate.is_relative_to(repo):
            inside.append(candidate)
    for candidate in inside:
        if os.path.isfile(candidate):
            return candidate.relative_to(repo).as_posix(), True
    if inside:
        return inside[0].relative_to(repo).as_posix(), True
    return os.path.normpath(filename), False


def collect(paths, repo):
    files = {}
    for path in paths:
        root = parse_xml(path)
        sources = [s.text.strip() for s in root.findall("sources/source") if s.text and s.text.strip()]
        try:
            for element in root.iter("class"):
                key = resolve(element.attrib["filename"], sources, repo)
                lines = files.setdefault(key, {})
                for line in element.iter("line"):
                    number = int(line.attrib["number"])
                    hit = int(line.attrib["hits"]) > 0
                    covered, total = 0, 0
                    if line.get("branch") == "true":
                        match = re.search(r"\((\d+)/(\d+)\)", line.get("condition-coverage", ""))
                        if match:
                            covered, total = int(match[1]), int(match[2])
                    if number < 1 or covered > total:
                        raise ValueError("line data out of range")
                    old = lines.get(number, (False, 0, 0))
                    lines[number] = (old[0] or hit, max(old[1], covered), max(old[2], total))
        except (KeyError, ValueError) as error:
            raise ReportError(f"malformed Cobertura data in {path}: {error}") from error
    return files


def percent(covered, total):
    return f"{covered * 10000 // total / 100:g}" if total else "100"


def to_ranges(numbers):
    ranges = []
    for number in sorted(numbers):
        if ranges and number <= ranges[-1][1] + 1:
            ranges[-1][1] = number
        else:
            ranges.append([number, number])
    return ranges


def escape(text):
    safe = "".join(
        c if c.isalnum() or c in "/ " else f"&#{ord(c) if c.isprintable() else 0xFFFD};"
        for c in text
    )
    return f"<code>{safe}</code>"


def blob_base(env):
    server = env.get("GITHUB_SERVER_URL") or "https://github.com"
    repository = env.get("GITHUB_REPOSITORY", "")
    sha = env.get("COVERAGE_SHA") or env.get("GITHUB_SHA", "")
    if not re.fullmatch(r"[\w.-]+/[\w.-]+", repository) or not re.fullmatch(r"[0-9a-fA-F]{7,64}", sha):
        return None
    return f"{server}/{repository}/blob/{sha}"


def format_range(base, path, linkable, start, end):
    label = str(start) if start == end else f"{start}-{end}"
    if not base or not linkable:
        return label
    anchor = f"L{start}" if start == end else f"L{start}-L{end}"
    return f"[{label}]({base}/{quote(path, errors='replace')}#{anchor})"


def render(files, env):
    lines = [value for data in files.values() for value in data.values()]
    totals = {
        "branches": (sum(v[1] for v in lines), sum(v[2] for v in lines)),
        "lines": (sum(v[0] for v in lines), len(lines)),
    }
    markdown = "## Coverage\n\n| Metric | Covered | Total | % |\n| --- | ---: | ---: | ---: |\n"
    for metric, (covered, total) in totals.items():
        markdown += f"| {metric} | {covered} | {total} | {percent(covered, total)}% |\n"

    rows = []
    for (path, linkable), data in files.items():
        missed = [n for n, (hit, covered, total) in data.items() if not hit or covered < total]
        if missed:
            hits = sum(v[0] for v in data.values())
            rows.append((hits / len(data), path, linkable, percent(hits, len(data)), to_ranges(missed)))
    if not rows:
        return markdown + "\nAll files are fully covered.\n"

    markdown += "\n### Uncovered code\n\n| File | Lines % | Uncovered lines |\n| --- | ---: | --- |\n"
    base = blob_base(env)
    size = len(markdown.encode())
    for index, (_, path, linkable, pct, ranges) in enumerate(sorted(rows)):
        cells = ", ".join(format_range(base, path, linkable, *r) for r in ranges)
        row = f"| {escape(path)} | {pct}% | {cells} |\n"
        size += len(row.encode())
        if size > MAX_BYTES:
            return markdown + f"\n{len(rows) - index} more files omitted to fit the summary size limit.\n"
        markdown += row
    return markdown


def main(argv, env=os.environ):
    if not argv:
        print("usage: coverage_summary.py REPORT.xml [REPORT.xml ...]", file=sys.stderr)
        return 2
    repo = Path(os.path.abspath(env.get("GITHUB_WORKSPACE") or os.getcwd()))
    try:
        markdown = render(collect(argv, repo), env)
    except ReportError as error:
        print(f"coverage_summary: {error}", file=sys.stderr)
        return 1
    if env.get("GITHUB_STEP_SUMMARY"):
        with open(env["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as summary:
            summary.write(markdown)
    else:
        sys.stdout.write(markdown)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
