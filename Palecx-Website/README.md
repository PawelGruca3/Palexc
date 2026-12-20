# PALECX website

Static site, no build step.

## Preview
ES modules and fonts do not load from `file://`, so serve it:

```bash
cd Palecx-Website && python3 -m http.server 8765
```

Open http://127.0.0.1:8765

## Before launch
- `app.js`: set `CONTACT_EMAIL` (currently a placeholder).
- `assets/hero.png`: placeholder silhouette. Replace with a real transparent PNG cutout (about 1000x1400, subject cropped at the bottom).
- Reviews section: sample quotes, replace with real ones.
- Check claims: language status ("Now"/"Soon"), pay lines, ~EUR 100/h auditor rate, CODE University line.

## Notes
- 3D title: `hero3d.js` (three.js, vendored in `vendor/`), font data in `title-font.js`. Regenerate with `node tools/make-title-font.mjs`.
- Hero figure placeholder: `python3 tools/make-hero-figure.py`.
- Five text styles only: `.t-display .t-headline .t-title .t-body .t-label`. Spacing scale `--s1..--s5`, 12-column `.grid`.
- Fonts are SIL OFL (Bricolage Grotesque, Instrument Sans, Geist Mono).
