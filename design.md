# Diary of a CEO

Use the Hallmark Dusk theme for the searchable podcast archive and its reading pages.

## System

- The homepage pairs search with featured episodes over the foggy valley. Below it, a topic list filters episode summaries and key quotes. The signup form sits over the estuary.
- Use the modern-minimal Dusk type scale, a capped 1280px container and a narrower reading column for long articles.
- Use the same slate, periwinkle and apricot in the archive, articles, store and newsletter forms. Keep dates, sources, tags and links readable.

## Tokens

The shared values are in `styles/dusk/tokens.css`. The main roles are

```css
:root {
  --color-paper: oklch(17.5% 0.014 268); --color-paper-2: oklch(21% 0.016 268); --color-paper-3: oklch(25% 0.017 268);
  --color-ink: oklch(96% 0.006 75); --color-ink-2: oklch(85% 0.010 262); --color-muted: oklch(70% 0.016 262);
  --color-accent: oklch(77% 0.10 274); --color-accent-ink: oklch(19% 0.035 274); --color-accent-hi: oklch(84% 0.085 274);
  --color-accent-2: oklch(83% 0.095 62); --color-dusk: oklch(70% 0.12 330);
  --font-display: "Wix Madefor Display", ui-sans-serif, system-ui, sans-serif; --font-body: "Wix Madefor Text", ui-sans-serif, system-ui, sans-serif;
  --radius-card: 18px; --radius-inner: 10px; --radius-pill: 999px; --rule-hair: 1px;
}
```

Use Wix Madefor Display at 500 for headings and Wix Madefor Text for the body. The Latin variable fonts and their license are in the theme directory. Keep the original photography credits with the images.

## Controls

Use periwinkle pill buttons with dark text. Secondary actions use a quiet outline or a text link. Put a visible keyboard outline on both and use dark outlines over the bright sky. Keep search and signup controls at least 44px high. Let text wrap inside episode rows.

## Motion

Use the slow drift only on the cover photograph. A short stagger introduces the featured list. Reduced motion turns both off. The header changes from transparent to slate over content.

## Exports

Load `styles/dusk/tokens.css` first, then `base.css` on the homepage and error page only. Load `extras.css` for the reader and newsletter controls. Finish with `home.css` on the homepage and error page or `pages.css` on the reading templates. Use separate stylesheet links so the browser can request all of them together.
