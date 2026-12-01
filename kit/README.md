# Drumline build kit

Drumline listens to vibration travelling through a solid: wood under an ant, or the trunk of a date palm.
This kit covers two builds that share the same software and detector.

| Build | Purpose | Status |
| --- | --- | --- |
| Ant bench kit | Record carpenter-ant alarm drumming on a wooden strip, replay it to other ants, run blinded trials | Software lab working; hardware not yet built |
| Palm probe kit | Field study of red palm weevil larval feeding sounds in date palms with a grower partner | Concept; needs 44.1 kHz recording and the palm preset |

Prototypes are research tools. A palm rating means *activity that warrants inspection*, not a diagnosis.

## 1. The $5 check (do this first)

1. Press one piezo disc to a thin wooden strip with your thumb or a clip.
2. Plug it into a laptop microphone or line input (a USB audio interface is better).
3. Open the Drumline Lab (`/products/drumline/lab/`) and press **Real wood (mic)**. Allow the microphone.
4. Raise **Input gain** until a fingertip tap reaches about half the trace height.
5. Pass criteria:
   - single taps and taps more than 150 ms apart never raise the alarm;
   - fast fingernail drumming (about 25 taps per second, 6 or more taps) raises it every time.

If the laptop applies speech processing that cannot be turned off, use the USB audio interface (part A3).

## 2. Ant bench kit assembly

1. **Bridges.** Cut two veneer strips (start from about 61 × 2.5 cm, 0.5 mm thick). Suspend each on two stable supports. The sender and receiver strips must not touch or share supports.
2. **Mark the strips.** Pickup spot, camera field, receiver zone. Give every strip an ID and write it in each session record.
3. **Pickups.** Print `probe-clip.scad` in PETG. Clip the main piezo under the sender strip and the reference piezo on its frame. Use the same clip and screw setting every time.
4. **Buffers.** Each piezo goes through a high-impedance buffer into the interface: bridge → input 1, frame → input 2.
5. **Interface settings.** 48 kHz, 24-bit, fixed gain, instrument/Hi-Z input, no automatic gain, no noise suppression. Check the largest expected tap does not clip.
6. **Exciter.** Fix the exciter to the receiver strip, drive it from the amplifier fed by the interface line output. Record its position.
7. **Camera.** Close-focus webcam above the sender strip with a scale bar and steady light. Tap the strip once at the start and end of each session to check sync.
8. **Empty-bench library.** Before ants: record quiet wood, footsteps, cable movement, fans and the full sender procedure on an empty bridge.

## 3. Detector settings

| Setting | Ant preset | Palm preset |
| --- | --- | --- |
| Sample rate | 8 kHz in the lab (48 kHz on hardware) | 44.1 kHz or more |
| Band-pass | none | about 1–20 kHz |
| Threshold | 0.25 (tune on real data) | tune on real data |
| Pulse spacing | 15–80 ms | less than 25 ms |
| Pulses per burst | 4 or more | 7 to 200 (longer trains are wind) |
| Output | caption per burst | rating per 120 s: low < 0.02, medium 0.02–0.06, high ≥ 0.06 bursts per s |

The ant defaults are placeholders. The palm values come from Mankin et al. 2016, J. Econ. Entomol. 109(2): 622–628.

## 4. Palm probe kit use

1. Work at dawn, before heat and wind rise. Log wind speed with the anemometer for every recording.
2. Insert the waveguide pin near the suspected site on the lower trunk or offshoot, clamp the ferrule, attach the sensor by its magnet.
3. Record 120 s per position while listening on headphones. Note tree ID, position, GPS, time, temperature, wind, nearby machinery and birds.
4. Record several positions per tree, and include trees thought to be healthy.
5. Hand recordings to a scorer who does not know the tree's status. The partner inspects or dissects independently.

## 5. Software

```
cd drumline/lab
python -m http.server 8765     # open http://localhost:8765
node --test tests/             # 7 detector checks, no hardware
```

Exports: recording `.wav`, event log `.csv`, trials `.csv`.

## 6. Licence

Code under the MIT License. Hardware notes and documentation may be reused with attribution to Oasis Agritech.
