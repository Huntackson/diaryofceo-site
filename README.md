# Diary of a CEO Online

[Diary of a CEO Online](https://diaryofceo.online/) is an independent guide to Steven Bartlett’s podcast. The site is static HTML, CSS and JavaScript on Cloudflare Pages. The checked-in pages and indexes are the files served to readers.

## Updating the archive

- Use the clean published URL for internal links. `/blog` is the listening guide in `blog.html`. `/blog/` is the blog in `blog/index.html`.
- Follow [the Dusk design notes](design.md) for shared styles and [the credits](styles/dusk/licenses.txt) for images and fonts.
- Episode pages define their guest, topic keys and optional YouTube video ID on the body. Use a short, specific heading and summary. Link the actual recording with its original title and runtime in the recording reference. Otherwise use a source note and omit the recording ID.
- Add a reviewed article to the episode archive with `node build-episodes.js guest-slug`. To remove a listing from the archive, remove its link inside the archive markers in `episodes/index.html`. Running the generator without arguments only refreshes listed articles.
- `scripts/archive-index.js` is generated. `scripts/library-data.js` holds the original extra notes, quotes and a mapping to reviewed article slugs. The legacy IDs are internal and must never supply recording links.
- Add new guides to the appropriate subject in `guides/index.html`. All archive links are present in the initial HTML. The search and filter scripts enhance these lists.

## Rebuilding and checking

Use Node.js and Python 3.9 or later with `beautifulsoup4` and `lxml` installed.

```sh
node build-episodes.js
python3 scripts/seo_geo_nonvisual_fix.py
python3 scripts/seo_geo_nonvisual_fix.py --check
git diff --check
```

Edit the page’s title, description, robots and canonical tags directly. The Python script maintains the marked discovery block, sitemap, feed metadata, URL list, reading list and JSON index. A duplicate points to its preferred page in the canonical link. The sitemap excludes alternate URLs and noindexed pages. The script checks titles, descriptions and source references before writing. New RSS items need a stable GUID and a real publication date.

Preview on a branch with Cloudflare Pages before merging to production. Test both blog routes, a phone-width menu, search and filters, the episode dialog, the error page, and the sitemap. Use simulated newsletter responses when testing forms.
