# Drumline: working notes for Claude

Vibration listening through wood: carpenter-ant alarm drumming first, then red palm weevil larvae in date palms. Browser lab (`index.html`, `js/`), detector tests (`node --test tests/`), kit (`kit/`).

Live page: https://oasisagritech.org/products/drumline/, served by its own overlay Worker `oasis-drumline` (`website/worker`). It rewrites the main site's `products.json` and `home.js`; keep the string `const visuals = {` intact in the main site's `home.js`.

Read `README.md` first.

## Owner and priorities (all Oasis Agritech projects)

- Owner: Hicham Haddad (GitHub `oasisagritech`). He is not a programmer: explain in plain
  words and lead with what it means on the farm.
- Projects are for Egyptian farms, built cheap and simple first, offline, with no paid cloud services.
  Each product has a live page and build kit on https://oasisagritech.org.
- Ask before anything public or outward: merging or pushing to `main`, deploying the website,
  buying anything.
- Commit email: `227237375+oasisagritech@users.noreply.github.com`. Never commit the personal email.

## Where things live

| What | Where |
|---|---|
| This repo on this PC | `C:\Users\hadda\code\oasis-drumline` |
| Live website source (deployed) | `C:\Users\hadda\code\oasisagritech-site`, Cloudflare Worker `oasis-agritech-project-catalog`, `npm run deploy` |
| Website pull request #2 (older copy of the site) | `oasisagritech/oasisagritech-website`. It predates Drumline and PivotEye: merging and deploying it as-is would remove them from the live site |
| Other products | oasis-chicken-sounds-monitoring, oasis-fish-monitoring, ptadsp-observation-tools, oasis-drumline, oasis-hatch-listener, oasis-pivoteye (local folder `pivoteye`), all under `C:\Users\hadda\code\` |

Cloud "project threads" on claude.ai also work on these repos and open pull requests from
`claude/project-thread-*` branches. Check open PRs before changing the same files.

## Print kits (shared with Codex, see `AGENTS.md`)

- Ask Hicham before starting each Oasis print-kit project, and work on one at a time.
- Keep the editable CAD in this repo: `kit/probe-clip.scad` (OpenSCAD). Never ship an STL without its source.
- Say exactly how far a part has got, on the README and the product page:
  - **CAD available**: STL exported from the `.scad`.
  - **Sliced**: opened in a slicer and the toolpath checked.
  - **Print-tested**: physically printed and fit-checked. Record printer, nozzle and material.
  Never call a part print-tested without a real print.
- Hicham has no 3D printer yet (December 2026). The workflow is set up so it's ready when one arrives.
  Until then, parts can reach **CAD available** or **sliced**, never **print-tested**.
- Releases: one STL per printable part plus a Bambu Studio `.3mf` go on a tagged GitHub release, so
  the downloads match an exact CAD revision. Keep the STLs usable in other slicers.
- Tools on Hicham's PC:
  - OpenSCAD 2021.01: `C:\Program Files\OpenSCAD\openscad.com -o out.stl kit\probe-clip.scad`
  - Bambu Studio 02.09.02.63: `C:\Program Files\Bambu Studio\bambu-studio.exe --export-3mf out.3mf in.stl`
    works. Headless `--slice` needs printer and process presets, which aren't set up yet.
