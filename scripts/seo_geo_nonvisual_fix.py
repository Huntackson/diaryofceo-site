#!/usr/bin/env python3
"""Build the public search and sharing metadata from the visible, static pages.

Run from any directory with Python 3.9+, beautifulsoup4 and lxml. Use --check
to detect drift without writing files. The page's own title, description,
canonical and robots tags are editorial inputs. Only the marked block is owned
by this script. A page needs a visible source before it can describe a recording.
"""

import argparse
from datetime import datetime, timezone
from html import escape
import json
from pathlib import Path
import re
from urllib.parse import urljoin, urlsplit
import xml.etree.ElementTree as ET

from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parent.parent
HOST = "https://diaryofceo.online"
NAME = "Diary of a CEO Online"
SUMMARY = ("An independent guide to Steven Bartlett’s podcast The Diary of a CEO, "
           "with episode summaries, links to original interviews and reading guides.")
IMAGE = HOST + "/og-image.jpg"
ALT = "The Diary of a CEO, in minutes. Episode summaries, guests and quotes over a valley at dusk."
APPLE = "https://podcasts.apple.com/us/podcast/the-diary-of-a-ceo-with-steven-bartlett/id1291423644"
GUESTS = "/blog/diary-of-a-ceo-guest-list-a-z-complete-directory"
BOOKS = "/blog/diary-of-a-ceo-book-recommendations-complete-list"
START = "<!-- discovery:start -->"
END = "<!-- discovery:end -->"
BLOCK = re.compile(re.escape(START) + r".*?" + re.escape(END) + r"\n?", re.S)
SITEMAP = "http://www.sitemaps.org/schemas/sitemap/0.9"
ATOM = "http://www.w3.org/2005/Atom"


def route(file):
    relative = file.relative_to(ROOT).as_posix()
    # /blog (blog.html) and /blog/ (blog/index.html) are different documents.
    if file.name == "index.html":
        return "/" + relative[:-len("index.html")]
    return "/" + relative.removesuffix(".html")


def only(document, selector):
    nodes = document.select(selector)
    if len(nodes) != 1:
        raise ValueError(f"Expected one {selector}, found {len(nodes)}")
    return nodes[0]


def text(tag):
    return " ".join(tag.get_text().split())


def entry(doc, path, file):
    title = text(only(doc.head, "title"))
    desc = only(doc.head, 'meta[name="description"]')["content"].strip()
    url = only(doc.head, 'link[rel="canonical"]')["href"]
    if not title or not desc or not url.startswith(HOST + "/"):
        raise ValueError("Missing or invalid search metadata")
    row = {"url": url, "title": title, "description": desc, "path": file.relative_to(ROOT).as_posix()}
    video = doc.body.get("data-recording")
    if video:
        link = only(doc, "aside.recording-reference > a")
        duration = only(doc, "aside.recording-reference time")["datetime"]
        if not re.fullmatch(r"[\w-]{11}", video) or link["href"] != "https://www.youtube.com/watch?v=" + video:
            raise ValueError("Recording and visible citation disagree")
        if not text(link) or not re.fullmatch(r"PT\d+H\d+M\d+S", duration):
            raise ValueError("Recording needs a title and duration")
        row["recording"] = {"url": link["href"], "title": text(link), "duration": duration}
    if doc.body.has_attr("data-guest"):
        row["guest"] = doc.body["data-guest"]
        row["kind"] = "summary" if video else "reading notes"
        if not video and not doc.select_one(".source-note"):
            raise ValueError(f"{path} needs a note about its source")
    return row


def questions(doc, path):
    """Only extract editorial Q&A that readers can open on the page."""
    pairs = []
    if path in ("/", "/blog"):
        pairs = [(only(el, "summary"), only(el, "p")) for el in doc.select(".reader-faq details")]
    if path == "/best-episodes":
        pairs = [(only(el, "h3"), only(el, "p")) for el in doc.select(".faq-item")]
    if path == GUESTS:
        pairs = [(only(el, "h3"), only(el, "p")) for el in doc.select("#faq ~ .faq")]
    return [{"@type": "Question", "name": text(q),
             "acceptedAnswer": {"@type": "Answer", "text": text(a)}} for q, a in pairs]


def breadcrumbs(doc, url, headline):
    nav = doc.select_one('[aria-label="Breadcrumb"], .bc, .breadcrumb')
    if not nav:
        return []
    items = []
    for link in nav.select("a[href]"):
        href = urljoin(url, link["href"]).split("#")[0]
        if href == url or not href.startswith(HOST + "/") or not text(link):
            continue
        items.append({"@type": "ListItem", "position": len(items) + 1,
                      "name": "Home" if href == HOST + "/" else text(link), "item": href})
    if items:
        items.append({"@type": "ListItem", "position": len(items) + 1, "name": headline, "item": url})
    return items


def graph_for(doc, path, row, article):
    url = row["url"]
    headline = text(doc.h1) if doc.h1 else row["title"]
    category = doc.body.get("data-dusk")
    publisher = {"@id": HOST + "/#publisher"}
    website = {"@id": HOST + "/#website"}
    page_type = {"/about": "AboutPage", "/contact": "ContactPage"}.get(path, "WebPage")
    if category in ("archive", "blog", "picks", "topic", "topics", "collection", "quotes", "start"):
        page_type = "CollectionPage"
    page = {"@type": page_type, "@id": url + "#page", "url": url, "name": row["title"],
            "description": row["description"], "isPartOf": website, "inLanguage": "en",
            "publisher": publisher}
    graph = [
        {**publisher, "@type": "Organization", "name": NAME, "url": HOST + "/",
         "description": SUMMARY},
        {**website, "@type": "WebSite", "name": NAME, "url": HOST + "/",
         "inLanguage": "en", "publisher": publisher},
        page,
    ]
    crumbs = breadcrumbs(doc, url, headline)
    if crumbs:
        page["breadcrumb"] = {"@id": url + "#breadcrumbs"}
        graph.append({"@type": "BreadcrumbList", **page["breadcrumb"], "itemListElement": crumbs})
    if article:
        page["mainEntity"] = {"@id": url + "#article"}
        story = {"@type": "BlogPosting" if path.startswith("/blog/") else "Article",
                 **page["mainEntity"], "mainEntityOfPage": {"@id": page["@id"]},
                 "url": url, "headline": headline, "description": row["description"],
                 "publisher": publisher, "inLanguage": "en"}
        if "recording" in row:
            recording = row["recording"]
            story["citation"] = story["about"] = {"@id": recording["url"] + "#episode"}
            graph.append({"@type": "PodcastEpisode", **story["about"],
                          "name": recording["title"], "url": recording["url"],
                          "duration": recording["duration"],
                          "partOfSeries": {"@type": "PodcastSeries", "@id": APPLE + "#series",
                                           "name": "The Diary of a CEO with Steven Bartlett",
                                           "url": APPLE, "creator": {"@type": "Person", "name": "Steven Bartlett"}}})
        graph.append(story)
    faq = questions(doc, path)
    if faq:
        page["hasPart"] = {"@id": url + "#questions"}
        graph.append({"@type": "FAQPage", **page["hasPart"], "mainEntity": faq})
    if path == "/best-episodes":
        picks = [{"@type": "ListItem", "position": number, "name": text(only(card, "h3")),
                  "url": urljoin(url, only(card, 'a[href^="/episodes/"]')["href"])}
                 for number, card in enumerate(doc.select(".episode-card"), 1)]
        if picks:
            story["mainEntity"] = {"@type": "ItemList", "itemListElement": picks}
    if path == "/":
        picks = []
        for link in doc.select("a.guest-row[href]"):
            picks.append({"@type": "ListItem", "position": len(picks) + 1,
                          "url": urljoin(url, link["href"]), "name": text(only(link, ".guest-label"))})
        if picks:
            page["mainEntity"] = {"@type": "ItemList", "itemListElement": picks}
    return {"@context": "https://schema.org", "@graph": graph}


def discovery(doc, path, row, preferred):
    article = doc.body.get("data-dusk") in ("article", "episode") and path not in (
        "/about", "/terms", "/privacy-policy", "/contact", "/about-page", "/blog-index", "/blog/blog-index")
    og = {"title": row["title"], "description": row["description"], "type": "article" if article else "website",
          "site_name": NAME, "url": row["url"], "image": IMAGE, "image:width": "1200", "image:height": "630",
          "image:type": "image/jpeg", "image:alt": ALT}
    twitter = {"card": "summary_large_image", **{k: og[k] for k in ("title", "description", "image", "image:alt")}}
    lines = [START]
    lines += [f'<meta property="og:{key}" content="{escape(value)}">' for key, value in og.items()]
    lines += [f'<meta name="twitter:{key}" content="{escape(value)}">' for key, value in twitter.items()]
    if preferred:
        graph = graph_for(doc, path, row, article)
        data = json.dumps(graph, ensure_ascii=False, separators=(",", ":")).replace("<", r"\u003c")
        lines.append('<script type="application/ld+json">' + data + '</script>')
    return "\n".join(lines + [END, ""])


def xml(root):
    ET.indent(root, space="  ")
    return '<?xml version="1.0" encoding="UTF-8"?>\n' + ET.tostring(root, encoding="unicode") + "\n"


def sitemap(urls):
    document = ET.Element("urlset", xmlns=SITEMAP)
    for url in urls:
        ET.SubElement(ET.SubElement(document, "url"), "loc").text = url
    return xml(document)


def rss(rows):
    # Keep the existing feed GUIDs and publication dates stable for subscribers.
    ET.register_namespace("atom", ATOM)
    channel = ET.Element("channel")
    ET.SubElement(channel, "title").text = NAME + " — Episode summaries"
    ET.SubElement(channel, "link").text = HOST + "/"
    ET.SubElement(channel, "description").text = SUMMARY
    ET.SubElement(channel, "language").text = "en"
    ET.SubElement(channel, f"{{{ATOM}}}link", href=HOST + "/feed.xml", rel="self", type="application/rss+xml")
    seen = set()
    for item in ET.parse(ROOT / "feed.xml").findall("channel/item"):
        url = item.findtext("link")
        if url not in rows or url in seen:
            raise ValueError(f"Review missing or duplicate feed entry {url}")
        seen.add(url)
        item.find("title").text = rows[url]["title"]
        item.find("description").text = rows[url]["description"]
        item.find("guid").set("isPermaLink", "false")
        channel.append(item)
    document = ET.Element("rss", version="2.0")
    document.append(channel)
    return xml(document)


def reading_list(rows):
    lines = ["# " + NAME, "", "> " + SUMMARY, "",
             "The site is independent of the podcast. For direct quotes and guest attributions, "
             "check the original recording. Entries marked as reading notes have no confirmed match.",
             "", "## Explore the archive", ""]
    for path in ["/", "/blog", "/episodes/", "/topics/", "/best-episodes", GUESTS,
                 BOOKS, "/quotes", "/blog/", "/guides/", "/about", "/contact"]:
        row = rows[HOST + path]
        lines.append(f"- [{row['title']}]({row['url']}) — {row['description']}")
    lines += ["", "## Source material", "",
              f"- [The podcast on Apple Podcasts]({APPLE})",
              "- [The podcast on YouTube](https://www.youtube.com/@TheDiaryOfACEO)", "",
              "## Indexes", "", f"- [Page index with source links]({HOST}/ai-index.json)",
              f"- [Sitemap]({HOST}/sitemap.xml)", f"- [RSS feed]({HOST}/feed.xml)", ""]
    return "\n".join(lines)


def build():
    changes, rows, canonical = {}, {}, {}

    def update(file, value):
        if not file.exists() or file.read_text(encoding="utf-8") != value:
            changes[file] = value

    for file in sorted(ROOT.rglob("*.html")):
        if any(part.startswith(".") or part == "node_modules" for part in file.relative_to(ROOT).parts):
            continue
        path = route(file)
        if re.fullmatch(r"/google[0-9a-f]+", path) or path in ("/404", "/episodes/tony-robbins-next-decade"):
            continue
        try:
            source = BLOCK.sub("", file.read_text(encoding="utf-8"))
            doc = BeautifulSoup(source, "lxml")
            if "noindex" in only(doc.head, 'meta[name="robots"]')["content"].lower():
                update(file, source)
                continue
            row = entry(doc, path, file)
            url = HOST + path
            preferred = url == row["url"]
            canonical[url] = row["url"]
            if preferred:
                rows[url] = row
            if path == "/fx-leads":  # Its own product metadata belongs to the store.
                continue
            extra = discovery(doc, path, row, preferred)
            head, rest = source.split("</head>", 1)
            update(file, head.rstrip() + "\n" + extra + "</head>" + rest)
        except (ValueError, TypeError, AttributeError, KeyError) as error:
            raise ValueError(f"{path}: {error}") from error

    for url, preferred in canonical.items():
        if preferred not in rows:
            raise ValueError(f"Canonical target for {url} is missing, redirected or noindexed")
    for field in ("title", "description"):
        values = {}
        for url, row in rows.items():
            value = row[field].casefold()
            if value in values:
                raise ValueError(f"Repeated {field} at {url} and {values[value]}")
            values[value] = url
    urls = sorted(rows)
    update(ROOT / "sitemap.xml", sitemap(urls))
    update(ROOT / "urls.txt", "\n".join(urls) + "\n")
    update(ROOT / "llms.txt", reading_list(rows))
    update(ROOT / "feed.xml", rss(rows))
    index = ROOT / "ai-index.json"
    previous = json.loads(index.read_text(encoding="utf-8")) if index.exists() else {}
    catalog = {"site": HOST, "name": NAME, "description": SUMMARY,
               "updated": previous.get("updated"), "pages": [rows[url] for url in urls]}
    if previous != catalog or not catalog["updated"]:
        catalog["updated"] = datetime.now(timezone.utc).date().isoformat()
    update(index, json.dumps(catalog, indent=2, ensure_ascii=False) + "\n")
    print(f"{len(rows)} preferred pages, {len(canonical) - len(rows)} alternate URLs, "
          f"{sum('recording' in row for row in rows.values())} recording references.")
    return changes


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Fail if generated metadata is stale")
    options = parser.parse_args()
    pending = build()
    if options.check and pending:
        raise SystemExit(f"{len(pending)} files need an update, including {next(iter(pending)).name}")
    for file, content in pending.items():
        file.write_text(content, encoding="utf-8")
    print(f"Updated {len(pending)} files.")
