# Drumline: instructions for Codex and other agents

Read `CLAUDE.md` first. It is the shared instruction file for this repo (owner, priorities,
where things live), and its rules apply to every assistant, not only Claude. Then read `README.md`.

The print-kit rules from `CLAUDE.md` are repeated here so they are not missed:

## Print kits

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
- Ask before anything public: pushing or merging to `main`, deploying the website, publishing a release.

If you change these rules, change them in both `CLAUDE.md` and this file.
