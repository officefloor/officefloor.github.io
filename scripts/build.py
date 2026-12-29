#!/usr/bin/env python3
"""Builds the site into a checkout of gh-pages, over what is there.

    scripts/build.py <checkout of gh-pages> [--unreleased | --without-mac]

--unreleased says the download is coming soon, in place of offering it.
--without-mac says so of the Mac alone, when the newest release has none.

Every old page in redirects.tsv becomes a small page sending people to where it
is now. The Javadoc's pages go, as 404.html sends each to the same address on the
framework's site. Every file that is not a page, such as Eclipse's update sites
and pictures other sites show, is left as it is.
"""
import html
import pathlib
import re
import shutil
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
PAGE = """<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>Page moved</title>
<link rel="canonical" href="{to}">
<script>location.replace({script} + location.hash)</script>
<meta http-equiv="refresh" content="0; url={to}">
</head>
<body><p>This page is now at <a href="{to}">{to}</a>.</p></body>
</html>
"""


def main():
	docs = pathlib.Path(sys.argv[1]).resolve() / "docs"
	if not docs.is_dir():
		sys.exit(f"Not a checkout of gh-pages, as it has no {docs}")
	for page in (docs / "apidocs").rglob("*.html"):
		page.unlink()
	count = 0
	for line in (ROOT / "redirects.tsv").read_text().splitlines():
		old, to = line.split("\t")
		target = (docs / old).resolve()
		if docs not in target.parents or not to.startswith("https://"):
			sys.exit(f"Not a redirect: {line}")
		target.parent.mkdir(parents=True, exist_ok=True)
		target.write_text(PAGE.format(to=html.escape(to, quote=True), script=repr(to)))
		count += 1
	shutil.copytree(ROOT / "site", docs, dirs_exist_ok=True)
	drop = "released" if "--unreleased" in sys.argv[2:] else "unreleased"
	first = docs / "index.html"
	page = re.sub(rf"\s*<!-- {drop} -->.*?<!-- /{drop} -->", "", first.read_text(), flags=re.S)
	if "--without-mac" in sys.argv[2:]:
		page, changed = re.subn(r'<a data-system="Mac"[^>]*>Mac</a> or\s*(<a data-system="Linux"[^>]*>Linux</a>)\.', r"or \1. Mac is coming soon.", page)
		page = page.replace("Windows</a>,", "Windows</a>")
		if changed != 1:
			sys.exit("The Mac download was not found to take out")
	first.write_text(page)
	print(f"{count} old pages now send people on")


main()
