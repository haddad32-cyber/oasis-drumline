# Drumline — ants are talking

**First question** Can a contact pickup on a wooden strip detect video-confirmed carpenter-ant alarm drumming, and does replaying it change what other ants do, compared with matched artificial taps and silence?

Drumline listens to vibration travelling through a solid. Its first job is ant communication: carpenter ants drum on wood when disturbed, and nestmates that only hear a recording freeze or run ([Renyard and Gries](https://pmc.ncbi.nlm.nih.gov/articles/PMC11824887/)). The same pulse-train detector is the base for finding insect pests hidden inside plants and timber. The first pest target is red palm weevil larvae in date palms, where field work rated trees by their rate of larval sound bursts ([Mankin et al. 2016](https://www.ars.usda.gov/ARSUserFiles/3559/publications/redpalmweevil16jee.pdf)).

Live page: https://oasisagritech.org/products/drumline/

## What is here

| Path | Contents |
| --- | --- |
| `index.html`, `css/`, `js/` | Drumline Lab: simulated sender and receiver bridges, live trace, alarm-drumming detector, recorder, replay, blinded trials, microphone / piezo input, WAV and CSV export |
| `tests/` | 7 detector tests (`node --test tests/`), no hardware needed |
| `kit/` | Parts list (`BOM.csv`), build manual, field protocols, printable probe clip (`probe-clip.scad`) |
| `docs/` | Design and implementation plan |
| `website/` | Product page for oasisagritech.org and the `oasis-drumline` Cloudflare Worker that serves it |

## Run the lab

Open `index.html` in Chrome or Edge, or serve the folder with `python -m http.server 8765` and open http://localhost:8765. Press **Real wood (mic)** to listen through a piezo pressed to a thin strip of wood.

## Status and limits

Concept. The lab works with simulated ants; their behaviour is a toy model for testing the instrument, not data about real ants. Detector settings are placeholders until tuned on video-confirmed recordings and tested on held-out sessions. Microphone mode has not been tested on hardware. A palm rating will mean activity that warrants inspection, not a diagnosis.

## Website deployment

`website/worker/` is a small Cloudflare Worker on routes in front of the main site. It serves `/products/drumline/*` and adds Drumline to `/data/products.json` and `/assets/js/home.js` on the fly. To deploy, copy `website/products/drumline` into `website/worker/public/products/`, then run `npx wrangler deploy` in `website/worker`. Roll back by deleting the Worker's routes; the main site Worker is not modified.

## License

MIT, see [LICENSE](LICENSE).
