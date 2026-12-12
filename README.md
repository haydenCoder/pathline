# Pathline

A local geometric profile tool for supplied terrain elevations, endpoint antenna heights, straight-ray obstruction checks, first-Fresnel clearance, and a free-space-attenuation reference.

## Current status

Research prototype 0.1.0. Its mathematical core and browser workflows have been exercised with synthetic profiles and invalid CSV. The bundled hill is not surveyed terrain or a field-tested radio link. This is not a completed ten-hour-claim, map service, propagation forecast, or approved reward claim.

## What works

- Reads bounded metric CSV rows `distance_m,elevation_m` with an optional comma-free label column, plus the required header.
- Requires a zero-distance start, finite elevations, and strictly increasing distances.
- Adds independent user-entered antenna heights to the two endpoint elevations and polarizes no data: it uses geometry only.
- Draws supplied terrain, the straight endpoint ray, a computed first-Fresnel envelope, and the most obstructed supplied interior sample.
- Reports total distance, minimum clearance, line-of-sight at supplied vertices, the 60%-Fresnel sample criterion from the minimum ground-to-ray gap relative to radius, and reference free-space loss.
- Exports the calculation as local JSON and retains the last valid analysis after rejected CSV.

For the bundled three-vertex hill profile at **145.5 MHz**, with 20 m antennas at both endpoints, the computed reference free-space loss is about **89.6844 dB**. The midpoint first-Fresnel radius is **50.7497 m** and the reported minimum clearance is **−82.7497 m**. These are calculations for those exact supplied values, not actual path measurements.

## Run and verify

```sh
npm ci
npm test
npm run probe
python3 -m http.server 8000
```

Open `http://localhost:8000/`, choose **Open synthetic profile**, or enter/import your own metric CSV.

`npm test` currently runs eight core tests covering free-space loss, Fresnel geometry, obstacle and clear-path examples, interpolation, and CSV validation. `npm run probe` evaluates and writes the bundled synthetic profile.

Real Chromium checks covered computed plot annotations, a JSON download, invalid-profile rejection with last-valid-view preservation, and desktop/mobile layout. Captures are in `docs/images/`. Those checks are separate from the eight core unit tests.

## Bounds

The CSV limit is 256 KiB and 4096 rows. Labels are limited to 80 UTF-8 bytes. Distances must be 0–100,000 m, supplied elevations −500–9000 m, and antenna heights 0–1000 m above the supplied endpoints. This parser deliberately rejects quoted CSV, duplicate/reordered distances, and other header layouts instead of guessing their meaning.

Each row contributes one vertex; straight-line interpolation is not a terrain survey. The model excludes Earth curvature, atmospheric refraction, vegetation/buildings between supplied vertices, antenna patterns, feeder losses, noise, receiver sensitivity, weather, and field verification. Free-space loss is a reference calculation, not a coverage guarantee. Neither a line-of-sight flag nor a Fresnel criterion proves that a link will work or that a frequency may be used. The app does not operate a radio or provide operating authorization.

No account, autosave, external terrain lookup, live propagation feed, or AI service is required by the application. Refresh resets unsaved state.

## Reference and provenance

- [ITU-R P.525-5, Calculation of free-space attenuation](https://www.itu.int/dms_pubrec/itu-r/rec/p/R-REC-P.525-5-202411-I!!PDF-E.pdf) is the explicit notation provenance for the printed free-space reference. Fresnel clearance and the plotted straight-ray geometry are mathematical calculations from the supplied profile.
- Development and review were tool-assisted. Synthetic inputs, observed browser checks, and the absence of field verification are stated rather than presented as fabricated outdoor testing.
