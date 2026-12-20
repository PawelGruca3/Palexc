# PALECX website

Static site, no build step.

## Preview
Serve it over http (fonts and the 3D title do not load from `file://`):

```bash
cd Palecx-Website && python3 -m http.server 8765
```

Open http://127.0.0.1:8765

## Before launch
- `app.js`: set `CONTACT_EMAIL` (currently a placeholder).
- `assets/hero.png`: cut-out of the supplied figure (BiRefNet matte via rembg; the head contour is smoothed, torso filled). It is opaque and does not move. `assets/waves.jpg` is the head-page background (3840x2160, upscaled from the supplied 2000px image, sharpened lightly and darkened). 
- Roles: the three Finance cards (shown under "Show all roles") reuse the general rates. Confirm or remove.
- Check claims: language status ("Now"/"Soon"), pay lines, ~EUR 100/h auditor rate, CODE University line.

## Notes
- Languages (English, German, Italian, Polish): English text is in `index.html` (elements with `data-i18n`), the other languages in `i18n.js`. Have a native speaker review the German, Italian and Polish before launch.
- 3D title: source in `src/hero3d.js`, bundled to `hero3d.bundle.js` with `tools/build-hero.sh` (classic script, no import map, so it also runs in Safari). If WebGL fails or takes over 5 s, an HTML PALECX title appears instead.
- Title font data: `src/title-font.js` (from `tools/make-title-font.mjs`).
- Five text styles only: `.t-display .t-headline .t-title .t-body .t-label`. Spacing scale `--s1..--s5`, 12-column `.grid`. Dark mode only.
- Fonts (SIL OFL): Plus Jakarta Sans (site), Audiowide (3D PALECX title, built into the bundle; also the no-WebGL fallback), Bricolage Grotesque 800 (footer wordmark). To try another title font: `node tools/make-title-font.mjs <fontsource-package> <file-stem> "<Family>"` then rebuild the bundle.
