"""Build sitemap.xml for adarna.us from the HTML pages in the repo.

Usage (from anywhere):
    python scripts/build-sitemap.py            # dry run: print the sitemap and a summary
    python scripts/build-sitemap.py --write    # write sitemap.xml at the repo root

A page is listed when it is a public, indexable *.html file:
  - not 404.html, not a googlee*.html verification file, not under internal/
  - not inside a folder that .assetsignore keeps off the site (scripts/, memory/, .claude/, ...)
  - no <meta name="robots"> containing noindex
The URL is https://adarna.us/ plus the clean path (index.html -> /, x.html -> /x, dir/x.html -> /dir/x).
Each page's <link rel="canonical"> is compared with that URL and any mismatch is printed.
<lastmod> is the date of the newest commit that touched the page and was not site-wide:
  - a commit is site-wide when it changed SITEWIDE_MIN_PAGES (40) or more public *.html files
    (a theme, nav, footer or stylesheet-version change that says nothing about any one page),
    or, while the site was small, at least half of the public pages that existed then
    (SITEWIDE_MIN_SHARE, and at least SITEWIDE_SHARE_FLOOR = 10 files);
  - [sitewide] in the commit subject (first line) forces site-wide, [content] forces a normal commit
    (CONTENT_COMMITS lists past site-wide commits that count as content for some pages, e.g. articles/)
    ([sitewide] wins if both appear);
  - the commit that created a page always counts for that page, even when it is site-wide;
  - renames are followed (like git log --follow), so the 2026-11-18 move into folders keeps
    each page's older history;
  - if every commit touching a page is still site-wide, its newest commit date is used;
  - a file git has never committed gets today's date. Uncommitted edits are not seen.
All dates come from one `git log --name-status` pass over the current branch.
"""
import argparse
import datetime
import os
import re
import subprocess
import sys
from xml.sax.saxutils import escape

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE = 'https://adarna.us'
# A commit is site-wide when it changed SITEWIDE_MIN_PAGES or more public *.html files, or at least
# SITEWIDE_MIN_SHARE of the public pages that existed then (and SITEWIDE_SHARE_FLOOR or more of them).
SITEWIDE_MIN_PAGES = 40
SITEWIDE_MIN_SHARE = 0.5
SITEWIDE_SHARE_FLOOR = 10
# Past site-wide commits that still changed the visible content of some pages: short hash -> path prefix
# of the pages they count as content for (new commits can use [content] in the message instead).
CONTENT_COMMITS = {
    '94a5a26': 'articles/',  # 2026-11-19: "How Clarus Health can help" section and links on every article
}
SKIP_DIRS = {'.git', '.claude', 'node_modules', 'internal', 'scripts', 'memory'}

ROBOTS_RE = re.compile(r'<meta\s+[^>]*name=["\']robots["\'][^>]*>', re.I)
CANON_RE = re.compile(r'<link\s+[^>]*rel=["\']canonical["\'][^>]*>', re.I)
HREF_RE = re.compile(r'href=["\']([^"\']*)["\']', re.I)
CONTENT_RE = re.compile(r'content=["\']([^"\']*)["\']', re.I)
SITEWIDE_TAG_RE = re.compile(r'\[sitewide\]', re.I)
CONTENT_TAG_RE = re.compile(r'\[content\]', re.I)


def ignored_dirs():
    """Top-level folder names that .assetsignore keeps off the site."""
    names = set(SKIP_DIRS)
    path = os.path.join(ROOT, '.assetsignore')
    if os.path.isfile(path):
        for line in open(path, encoding='utf-8'):
            line = line.strip()
            if line and not line.startswith('#') and line.endswith('/') and '*' not in line:
                names.add(line.strip('/'))
    return names


def clean_url(rel):
    rel = rel.replace(os.sep, '/')
    if rel == 'index.html':
        return BASE + '/'
    if rel.endswith('/index.html'):
        return BASE + '/' + rel[:-len('index.html')]
    return BASE + '/' + rel[:-len('.html')]


def git_log_text():
    """Every commit on the current branch, newest first, with its changed paths (renames detected)."""
    cmd = ['git', '-c', 'core.quotepath=off', 'log', '-M', '--no-color',
           '--format=%x1e%H%x1f%cs%x1f%B%x1f', '--name-status', 'HEAD']
    try:
        r = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True, encoding='utf-8',
                           errors='replace', timeout=120)
        return r.stdout if r.returncode == 0 else ''
    except (OSError, subprocess.SubprocessError):
        return ''


def parse_log(text):
    """Turn git_log_text() output into a list of (sha, date, message, [(status, old, new), ...])."""
    commits = []
    for chunk in text.split('\x1e'):
        parts = chunk.split('\x1f')
        if len(parts) < 4:
            continue
        sha, date, msg, files = parts[0].strip(), parts[1].strip(), parts[2], parts[3]
        changes = []
        for line in files.splitlines():
            f = line.split('\t')
            if len(f) < 2 or not f[0]:
                continue
            status = f[0][0]
            if status in 'RC' and len(f) >= 3:
                changes.append((status, f[1], f[2]))
            else:
                changes.append((status, f[1], f[1]))
        commits.append((sha, date, msg, changes))
    return commits


def is_public_html(path, skip):
    return path.endswith('.html') and path.split('/')[0] not in skip


def sitewide_flags(commits, skip):
    """One bool per commit (same order as commits): True when the commit is site-wide.

    Walks history oldest first to know how many public pages existed after each commit.
    """
    live, flags = 0, []
    for sha, _date, msg, changes in reversed(commits):
        pages = 0
        for status, old, new in changes:
            if status == 'R':
                live += is_public_html(new, skip) - is_public_html(old, skip)
            elif status in 'AC':
                live += is_public_html(new, skip)
            elif status == 'D':
                live -= is_public_html(new, skip)
            if status != 'D':
                pages += is_public_html(new, skip)
        subject = msg.strip().splitlines()[0] if msg.strip() else ''  # tags count only in the first line, not in prose below
        if SITEWIDE_TAG_RE.search(subject):
            wide = True
        elif CONTENT_TAG_RE.search(subject):
            wide = False
        else:
            wide = (pages >= SITEWIDE_MIN_PAGES or
                    (pages >= SITEWIDE_SHARE_FLOOR and pages >= SITEWIDE_MIN_SHARE * max(live, 1)))
        flags.append(wide)
    flags.reverse()
    return flags


def lastmod_dates(rels, commits, skip):
    """Map each page path to its lastmod date (see the module docstring).

    commits is parse_log() output, newest first. A page missing from the result has no commits.
    Returns (dates, stats): stats counts 'sitewide' commits, 'commits', and pages dated by a
    'content' commit or by a site-wide 'fallback'.
    """
    flags = sitewide_flags(commits, skip)
    tracked = {rel: rel for rel in rels}   # name the page had at this point in history -> page path
    newest, content = {}, {}
    for (sha, date, msg, changes), wide in zip(commits, flags):
        content_prefix = next((v for k, v in CONTENT_COMMITS.items() if sha.startswith(k)), None)
        for status, old, new in changes:
            page = tracked.get(new)
            if page is None:
                continue
            if date > newest.get(page, ''):
                newest[page] = date
            # creating a page is content for that page even inside a big commit
            counts = not wide or status in 'AC' or (content_prefix is not None and page.startswith(content_prefix))
            if counts and date > content.get(page, ''):
                content[page] = date
            if status == 'R':
                del tracked[new]
                tracked[old] = page        # older commits know the page by its old name
            elif status == 'A':
                del tracked[new]           # history starts here; an older file of that name is another page
    dates = {page: content.get(page, newest[page]) for page in newest}
    stats = {'commits': len(commits), 'sitewide': sum(flags),
             'content': len(content), 'fallback': len(newest) - len(content)}
    return dates, stats


def is_uncommitted(rel):
    """True when the working copy differs from HEAD (so the last commit date understates the change)."""
    try:
        r = subprocess.run(['git', 'status', '--porcelain', '--', rel], cwd=ROOT,
                           capture_output=True, text=True, timeout=30)
        return bool(r.stdout.strip())
    except (OSError, subprocess.SubprocessError):
        return False


def collect():
    skip = ignored_dirs()
    pages, excluded, mismatches = [], [], []
    for dirpath, dirnames, filenames in os.walk(ROOT):
        rel_dir = os.path.relpath(dirpath, ROOT)
        top = '' if rel_dir == '.' else rel_dir.replace(os.sep, '/').split('/')[0]
        if top in skip:
            dirnames[:] = []
            continue
        if rel_dir == '.':
            dirnames[:] = [d for d in dirnames if d not in skip and not d.startswith('.')]
        for name in filenames:
            if not name.endswith('.html'):
                continue
            rel = os.path.relpath(os.path.join(dirpath, name), ROOT).replace(os.sep, '/')
            if rel == '404.html' or re.match(r'googlee.*\.html$', name):
                excluded.append((rel, 'special file'))
                continue
            html = open(os.path.join(ROOT, rel), encoding='utf-8', errors='replace').read()
            head = html[:html.lower().find('</head>')] if '</head>' in html.lower() else html
            robots = ' '.join(CONTENT_RE.findall(' '.join(ROBOTS_RE.findall(head)))).lower()
            if 'noindex' in robots:
                excluded.append((rel, 'noindex'))
                continue
            url = clean_url(rel)
            canon = CANON_RE.findall(head)
            canon_href = HREF_RE.findall(canon[0])[0] if canon and HREF_RE.findall(canon[0]) else None
            if canon_href != url:
                mismatches.append((rel, url, canon_href))
            pages.append((url, rel))
    pages.sort(key=lambda p: (p[0] != BASE + '/', p[0]))
    return pages, excluded, mismatches


def build_xml(pages, dates):
    today = datetime.date.today().isoformat()
    lines = ['<?xml version="1.0" encoding="UTF-8"?>',
             '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    for url, rel in pages:
        lines += ['  <url>',
                  '    <loc>%s</loc>' % escape(url),
                  '    <lastmod>%s</lastmod>' % dates.get(rel, today),
                  '  </url>']
    lines.append('</urlset>')
    return '\n'.join(lines) + '\n'


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument('--write', action='store_true', help='write sitemap.xml (default: dry run, print only)')
    ap.add_argument('--quiet', action='store_true', help='in a dry run, print the summary without the XML')
    args = ap.parse_args()

    pages, excluded, mismatches = collect()
    commits = parse_log(git_log_text())
    dates, stats = lastmod_dates([rel for _, rel in pages], commits, ignored_dirs())
    xml = build_xml(pages, dates)
    uncommitted = [rel for _, rel in pages if is_uncommitted(rel)]

    if args.write:
        with open(os.path.join(ROOT, 'sitemap.xml'), 'w', encoding='utf-8', newline='\n') as f:
            f.write(xml)
        print('wrote sitemap.xml with %d URLs' % len(pages))
    else:
        if not args.quiet:
            print(xml)
        print('DRY RUN: sitemap.xml not written (pass --write). %d URLs.' % len(pages))

    print('lastmod: %d of %d commits treated as site-wide (%d+ public .html files, half the site, '
          'or [sitewide]); '
          'pages dated by a content commit %d, by a site-wide commit (no other history) %d, '
          'new/uncommitted (today) %d'
          % (stats['sitewide'], stats['commits'], SITEWIDE_MIN_PAGES, stats['content'],
             stats['fallback'], len(pages) - len(dates)))
    print('excluded %d:' % len(excluded))
    for rel, why in sorted(excluded):
        print('   %-45s %s' % (rel, why))
    if uncommitted:
        print('note: %d listed files have uncommitted changes; their lastmod is the last commit date '
              '(re-run after committing for fresh dates)' % len(uncommitted))
    if mismatches:
        print('CANONICAL MISMATCHES %d:' % len(mismatches))
        for rel, url, canon in mismatches:
            print('   %s: expected %s, canonical %s' % (rel, url, canon))
    else:
        print('canonical tags: all match')
    return 1 if mismatches else 0


if __name__ == '__main__':
    sys.exit(main())
