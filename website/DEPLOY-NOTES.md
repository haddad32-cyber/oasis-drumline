# Adding Drumline to oasisagritech.org

This folder mirrors the live site's layout. Copy it over the site's source folder (the one that holds
`index.html`, `assets/`, `data/` and `products/`), then deploy the site the usual way.

## New files
- `products/drumline/index.html` — product page (same template as the other product pages)
- `products/drumline/hero.js` — animated drumming visual (also used by the homepage card)
- `products/drumline/lab/` — the Drumline Lab app, embedded on the page
- `products/drumline/kit/` — `BOM.csv`, `README.md`, `field-protocol.md`, `probe-clip.scad`, `manifest.json`

## Changed files (replace the site's copies)
- `data/products.json` — the three existing products unchanged, Drumline added as the fourth
- `assets/js/home.js` — the existing visuals unchanged, a `vibration` visual added for the Drumline card

These two files were copied from the live site on 2026-12-01. If the site source has changed since, re-apply
the two small edits instead of overwriting: the Drumline object at the end of `products.json`, and the
`drawDrumline` import plus the `vibration` entry at the top of `visuals` in `home.js`.

## Optional follow-ups
- Add a "Drumline" link to the nav bar on the other product pages.
- The homepage meta description and hero text mention livestock, fish and poultry only; add insects if wanted.
- No `/downloads/drumline-kit.zip` is linked yet; the kit files are listed individually.

## Checked locally
Homepage lists 4 products with an animated Drumline card; product page, parts table (both kit versions),
kit file list and the embedded lab all load with no errors from the new files.
