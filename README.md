# Pathline

A local geometric profile tool for supplied terrain elevations, endpoint antenna heights, straight-ray obstruction checks, first-Fresnel clearance, and a free-space-attenuation reference.

## Current status

Research prototype 0.3.0. Its mathematical core and browser workflows have been exercised with synthetic profiles and invalid CSV. The bundled hill is not surveyed terrain or a field-tested radio link. This is not a completed ten-hour-claim, map service, propagation forecast, or approved reward claim.

## What works

- Reads bounded metric CSV rows `distance_m,elevation_m` with an optional comma-free label column, plus the required header.
- Requires a zero-distance start, finite elevations, and strictly increasing distances.
- Adds independent user-entered antenna heights to the two endpoint elevations, using a straight line in flat Cartesian geometry.
- Draws supplied terrain, the straight endpoint ray, a computed first-Fresnel envelope, and the most obstructed calculated interior sample.
- Allows a target sampling step of 1–10000 metres along supplied profile segments, while always retaining every original vertex. Reports supplied and interpolated sample counts so derived terrain is not confused with survey data. The bounded analysis covers at most 16,384 samples.
- Optionally compares a second user-entered frequency on the same supplied profile, antenna heights, distance and sampling step. It shows both Fresnel curves and their metrics on one report; the straight-ray geometry and vertical gap are identical because frequency does not alter the entered flat-profile ray.
- For the bundled profile, comparing **145.5 MHz** with **200 MHz** gives the calculated free-space difference **+2.7633 dB** and minimum-clearance difference **+7.4635 m**. Each calculation uses the same 21 samples, including 18 interpolated samples.
- Exports the calculation as local JSON. A pair uses `pathline.prototype.3.frequency-comparison` with separate primary/comparison results and signed comparison metrics; single-frequency exports remain supported. Invalid comparison frequencies and rejected CSV/sampling inputs preserve the last valid view. Original computed supplied vertices are under `points`; denser interpreted calculations are under `samples`.

For the bundled three-vertex hill profile at **145.5 MHz**, with 20 m antennas at both endpoints, the computed reference free-space loss is about **89.6844 dB**. The midpoint first-Fresnel radius is **50.7497 m** and the reported minimum clearance is **−82.7497 m**. These are calculations for those exact supplied values, not actual path measurements.

## Run and verify

```sh
npm ci
npm test
npm run probe
python3 -m http.server 8000
```

Open `http://localhost:8000/`, choose **Use synthetic hill profile**, or enter/import your own metric CSV.

`npm test` currently runs eleven core tests covering free-space loss, Fresnel geometry, obstacle and clear-path examples, interpolation, frequency-pair reuse of path geometry, and CSV/frequency validation. `npm run probe` evaluates and writes the bundled synthetic profile.

Real Chromium checks covered computed plot annotations, actual terrain/ray/Fresnel curve geometry, the sampling-step error path, a JSON download with separate supplied/derived arrays, invalid-profile rejection with last-valid-view preservation, desktop/mobile layout, two-frequency curves with distinct legend styling, comparison-off mode, and active-paired-view recovery after an invalid second frequency. Captures are in `docs/images/`; the actual downloaded pair report is `docs/evidence/frequency-comparison.json`. Those checks are separate from the eleven core unit tests.

## Bounds

The CSV limit is 256 KiB and 4096 rows. Labels are limited to 80 UTF-8 bytes. Distances must be 0–100,000 m, supplied elevations −500–9000 m, and antenna heights 0–1000 m above the supplied endpoints. This parser deliberately rejects quoted CSV, duplicate/reordered distances, and other header layouts instead of guessing their meaning.

Frequency comparison evaluates another independent ideal Fresnel calculation, not a new terrain survey or propagation prediction. Each supplied row contributes one vertex; straight-line interpolation between supplied rows is not a terrain survey. A denser numerical sample cannot add unobserved geographic detail. The model excludes Earth curvature, atmospheric refraction, vegetation/buildings between supplied vertices, antenna patterns, feeder losses, noise, receiver sensitivity, weather, and field verification. Free-space loss is a reference calculation, not a coverage guarantee. Neither a line-of-sight flag nor a Fresnel criterion proves that a link will work or that a frequency may be used. The app does not operate a radio or provide operating authorization.

No account, autosave, external terrain lookup, live propagation feed, or AI service is required by the application. Refresh resets unsaved state.

## Reference and provenance

- [ITU-R P.525-5, Calculation of free-space attenuation](https://www.itu.int/dms_pubrec/itu-r/rec/p/R-REC-P.525-5-202411-I!!PDF-E.pdf) is the explicit notation provenance for the printed free-space reference. Fresnel clearance and the plotted straight-ray geometry are mathematical calculations from the supplied profile. Optional segment interpolation changes sampling density, not terrain accuracy.
- Development and review were tool-assisted. Synthetic inputs, observed browser checks, and the absence of field verification are stated rather than presented as fabricated outdoor testing.
