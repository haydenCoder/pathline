# Pathline

A local geometric profile tool for supplied terrain elevations, endpoint antenna heights, straight-ray obstruction checks, first-Fresnel clearance, and a free-space-attenuation reference.

## Current status

Research prototype 0.9.0. Its mathematical core and browser workflows have been exercised with synthetic profiles and invalid CSV. The bundled hill is not surveyed terrain or a field-tested radio link. This is not a completed ten-hour-claim, map service, propagation forecast, or approved reward claim.

## 0.9.0 bounded profile-point editing

A new fieldset builds a **what-if working set** from the last accepted imported points: it can adjust the elevation of one existing point (matched by its exact distance) or add one point at a new strictly-increasing distance, and applying the edit recalculates the accepted geometry from the edited working set. A **Reset to imported points** control restores the working set to the imported values and recalculates. Editing never silently mutates the imported points: the CSV editor keeps the imported text, the plot marks edited samples, the metrics name the working set against the imported point count, and the JSON export carries `editedProfile` (with an `edited` flag and an `editKind` of `adjusted`, `added` or `imported` per point) next to the verbatim `importedProfile`.

Edited elevations must be finite and zero-or-positive metres, distances must stay within the bounded 0–100,000 m planning range, distances must remain strictly increasing (duplicates and reordering are rejected), the working set keeps the bounded two-to-4096-point limit, and at most one added point can exist before a reset. An invalid edit rejects the values and **retains the preceding accepted plot, table and JSON state**; nothing is recalculated from rejected values. Height-search candidates are invalidated by an applied edit, and applying a height solution on an edited geometry keeps the edited working set.

For the bundled three-vertex hill at 145.5 MHz with 250 m sampling, adjusting the labelled hill vertex at 2500 m from 52 m to 80 m recalculates the minimum clearance from **−82.74974463734782 m** to **−110.74974463734782 m** (ray height 20 m, first-Fresnel radius 50.74974463734782 m) while the reference free-space loss stays **89.68444317504228 dB** because the path distance is unchanged. Adding one point at 1250 m / 30 m keeps the bounded sampling rules with 21 samples (17 interpolated) and the same worst interior sample. Both edits are what-if geometry over the supplied synthetic profile: not survey data, not measured terrain, not a propagation prediction, and not an obstruction or refraction measurement.

Actual artifacts are `docs/evidence/profile-editing-analysis.json` and `docs/evidence/profile-editing-verification.json`, with deployed-page captures in `docs/images/point-editing-desktop.png` and `docs/images/point-editing-mobile.png`. At prototype **0.9.0**, the suite is **87 tests**, including edit validation, non-mutation of the imported values, chained-edit labelling, reset behaviour, invalid-edit retention and UI wiring. JSON exports use schema `pathline.prototype.9` (or `pathline.prototype.9.frequency-comparison` for pairs). This is not a measured terrain survey, propagation prediction, measured refraction, obstruction measurement, tower-structure validation, frequency authorization, or proof that an antenna solution was installed.

## 0.8.0 per-point Fresnel radius table

A new table lists every **interior calculated sample** of the accepted analysis for the selected frequency: distance, elevation, supplied/interpolated source, label, ray height, clearance, first-Fresnel radius, and a 60% margin (the ray gap minus 0.6 of that radius). The table is ordinary HTML inside a scrollable, height-bounded container, rows whose Fresnel radius exceeds their clearance are marked, and the plot connects those sample positions with a dashed marker line plus a count caption. This is a geometric reference table over the accepted samples, not a terrain survey, propagation prediction, refraction measurement or frequency authorization; endpoints have zero radius and are excluded.

For the bundled three-vertex hill at 145.5 MHz with 250 m sampling, the table has **19 rows** and all 19 interior samples have their radius beyond the ray gap (negative clearance), from 22.1213 m of radius at 250 m to the labelled hill vertex at 2500 m with radius **50.74974463734782 m**, clearance **−82.74974463734782 m** and margin **−62.44984678240868 m**. The native CSV download (`pathline-fresnel-radii.csv`) carries a scoped header comment and neutralises formula-like labels; JSON exports add the `fresnelRadiusTable` rows at schema `pathline.prototype.8` (or `pathline.prototype.8.frequency-comparison` for pairs), each frequency of a pair keeping its own radii on the shared geometry. Profiles without interior calculated samples expose no table, and a failed table recalculation or export retains the preceding accepted table and JSON state.

Actual artifacts are `docs/evidence/fresnel-radius-analysis.json`, `docs/evidence/fresnel-radius-table.csv`, `docs/evidence/fresnel-radius-verification.json`, and deployed-page captures in `docs/images/fresnel-radius-desktop.png` and `docs/images/fresnel-radius-mobile.png`. At prototype **0.8.0**, the suite is **68 tests**, including row coverage, formula checks, malformed-input rejection, CSV neutralisation, effective-Earth values, pair behaviour and UI wiring. This is not a measured terrain survey, propagation prediction, measured refraction, obstruction measurement, tower-structure validation, frequency authorization, or proof that an antenna solution was installed.

## 0.7.0 worst-clearance summary

A new panel names the interior calculated sample with the **least first-Fresnel clearance in metres** on the accepted analysis: its distance along the profile, whether it is a supplied point or an interpolated sample, its label when present, its computed clearance, and its Fresnel radius. The plot marks that sample with a dashed ring and a "Worst clearance" caption. The summary is a geometric reference over the accepted samples only; it is not an obstruction survey, terrain survey or coverage prediction, and it is separate from the existing fraction-based critical point, which picks the lowest clearance-to-radius ratio instead and can select a different sample.

For the bundled three-vertex hill at 145.5 MHz with 250 m sampling, both summaries agree on the labelled hill vertex at 2500 m with **−82.74974463734782 m** of clearance, so the CSV lists one `worst-clearance` row. A separate synthetic four-vertex case where the metre-based pick (2000 m, "mid hill") differs from the ratio-based pick (1000 m, "quarter hill") is covered by tests, and the export then adds a `fraction-critical` row for the differing sample. The native CSV download (`pathline-worst-clearance.csv`) carries a scoped header comment and neutralises label rows that a spreadsheet could otherwise read as formulas. JSON exports record `worstClearancePoint` on every analysis at schema `pathline.prototype.7` (or `pathline.prototype.7.frequency-comparison` for pairs), each frequency of a pair carrying its own worst interior sample on the shared geometry. Analyses without interior calculated samples expose no worst-clearance summary, panel or CSV row rather than fabricating one, and failed exports retain the preceding accepted chart and JSON state.

Actual artifacts are `docs/evidence/worst-clearance-analysis.json`, `docs/evidence/worst-clearance-summary.csv`, `docs/evidence/worst-clearance-verification.json`, and deployed-page captures in `docs/images/worst-clearance-desktop.png` and `docs/images/worst-clearance-mobile.png`. At prototype **0.7.0**, the suite is **55 tests**, including worst-sample selection, export rejection, spreadsheet-prefix neutralisation, pair behaviour and UI wiring. This is not a measured terrain survey, propagation prediction, measured refraction, obstruction measurement, tower-structure validation, frequency authorization, or proof that an antenna solution was installed.

## 0.6.0 standalone SVG geometry report

The new **Download portable SVG** button copies the accepted displayed terrain, direct-ray and Fresnel SVG geometry into a separate UTF-8 XML file. Its two-dimensional paths, circles, coordinates and profile labels are read from the accepted browser chart rather than recalculated independently. Optional second-frequency curves and the selected geometric model are preserved; computed style values are copied into a standalone report with model/source captions and an expanded footer. An unapplied height-search candidate is not presented as the accepted geometry.

`pathline-profile.svg` uses `image/svg+xml` and contains no account, backend, external asset, script, link or event-handler dependency. Every label and source string is XML-escaped. The serializer accepts only the drawn SVG element/attribute subset, rejects scripts, references, executable CSS and unsupported controls, and limits output to 32,768 elements, 16 nesting levels and 8 MiB. Empty/unaccepted plots, missing/zero/nonfinite shape geometry, malformed or non-drawing paths, and plots with no drawable shape cannot produce a purported valid report. Export errors retain the preceding accepted geometry and JSON state. Text `x`/`y` values are first validated with the explicit SVG space/tab/carriage-return/line-feed numeric grammar; only the portable copy's text coordinates then use canonical finite numeric strings so native SVG coordinate lists retain the validated positions. This numeric canonicalization is limited to the serializer's text-coordinate map entries: source DOM attributes, path data and other shape attributes do not pass through it.

This is a portable way to share a calculated profile figure. It is not a measured terrain survey, coverage or propagation prediction, measured refraction, tower-structure validation, frequency authorization, or proof that an antenna solution was installed. Current JSON uses `pathline.prototype.6` or `pathline.prototype.6.frequency-comparison` for the corresponding accepted model. The complete current suite is **42 tests**, including XML escaping, disallowed-content rejection and application wiring. Actual native artifacts are `docs/evidence/pathline-profile.svg`, `docs/evidence/portable-svg-analysis.json`, and `docs/evidence/portable-svg-verification.json`, with standalone rendering in `docs/images/pathline-portable-svg.png`. These were generated from the accepted browser model, not manually authored measurement diagrams.

## 0.4.0 optional effective-Earth geometry

An explicit mathematical mode accepts an effective-Earth radius factor `k` from 1 to 2, while flat geometry remains the default. It computes the positive effective-height bulge `x(D-x)/(2*k*6371000 m)` at every calculated surface point. Raw supplied elevations remain intact and are exported separately from derived effective heights. This is an approximation relative to the endpoint chord, not a measured refraction index or a terrain forecast.

The `curvature-profile.csv` fixture represents a synthetic 50 km profile with 5 km target spacing, not a survey. At its midpoint with `k=4/3`, the actual computed bulge is **36.7878 m**. A native export produced 11 sampled points, eight interpolated points. Raw and effective curves are separately labelled. Both selected frequencies share the same selected geometric model and bulge values.

Pair exports use `pathline.prototype.4.frequency-comparison`. Invalid factors and over-limit elevations retain the previously accepted plot. The new native JSON download and desktop/mobile captures are included as 0.4.0 evidence. The tool continues to distinguish mathematical reference loss and Fresnel geometry from propagation predictions or operating authorization.

## 0.5.0 bounded antenna-height search

The height-search control operates only from the last accepted calculated geometry: raw supplied points, primary frequency, endpoint antenna heights, sampling step and selected flat/effective-Earth model. It never treats computed effective elevations as new raw elevations. Both endpoints or one selected endpoint can be raised; one-sided calculations preserve the opposite supplied antenna height.

The solver targets the chosen Fresnel fraction at every **interior** calculated sample, with 0.6 as its default. The target accepts 0–2 and is not the same as full lower-Fresnel clearance. In particular, meeting 60% does not require `minimumClearanceM >= 0`. Unachievable solutions and profiles without interior samples return explicit statuses and null height fields rather than fabricated heights. An absolute search ceiling up to 1000 m above each supplied endpoint bounds the search; it is not a tower-height recommendation.

A candidate is separate from accepted geometry. Apply is disabled until a valid candidate exists, and changing mode or target clears only that candidate. Applying copies the required values to the existing inputs and recalculates the geometry, including an enabled comparison curve. On calculation failure, the previous input heights and accepted view are restored. JSON records `heightSolution.applied`, `candidateOnly`, `acceptedGeometry`, and an earlier applied snapshot separately when a later candidate replaces the candidate shown in the UI.

For the synthetic 100 m profile with a 30 m midpoint hill, 100 MHz, 25 m target sampling and zero original antenna heights, the computed additional height is **35.19439697265625 m at both ends**. The analytical midpoint result is approximately **35.194354745298014 m**. At 60%, every interior sampling point meets the target while the full lower-Fresnel minimum remains **−3.462860936173774 m**. The raw elevations remain `[0, 30, 0]`; candidate-only downloads retain accepted antenna heights of 0/0 m before Apply.

The actual regenerated candidate and applied JSON downloads are `docs/evidence/antenna-height-candidate.json` and `antenna-height-applied.json`, both at schema `pathline.prototype.5`. Real browser checks also verify comparison redraw, invalid-target preservation, mode clearing and a 390 px page with a 332 px control fieldset. At prototype **0.5.0**, the suite was **26 tests**. This geometry is above the supplied endpoints only—not terrain surveying, structural/zoning/foundation/safety evaluation, a physical tower recommendation, or frequency authorization.

## What works

- Reads bounded metric CSV rows `distance_m,elevation_m` with an optional comma-free label column, plus the required header.
- Requires a zero-distance start, finite elevations, and strictly increasing distances.
- A later manual profile CSV edit invalidates a pending bundled-example fetch or local file read; stale results cannot overwrite that newer text. Verified through actual DOM/fetch/File.arrayBuffer ordering tests with the preceding accepted view retained.
- Adds independent user-entered antenna heights to the two endpoint elevations, using a straight line in flat Cartesian geometry.
- Draws supplied terrain, the straight endpoint ray, a computed first-Fresnel envelope, and the most obstructed calculated interior sample.
- Allows a target sampling step of 1–10000 metres along supplied profile segments, while always retaining every original vertex. Reports supplied and interpolated sample counts so derived terrain is not confused with survey data. The bounded analysis covers at most 16,384 samples.
- Optionally compares a second user-entered frequency on the same supplied profile, antenna heights, distance and sampling step. It shows both Fresnel curves and their metrics on one report; the straight-ray geometry and vertical gap are identical because frequency does not alter the entered flat-profile ray.
- For the bundled profile, comparing **145.5 MHz** with **200 MHz** gives the calculated free-space difference **+2.7633 dB** and minimum-clearance difference **+7.4635 m**. Each calculation uses the same 21 samples, including 18 interpolated samples.
- Builds a bounded what-if editing working set over the last accepted imported points: adjust one existing elevation or add one point, recalculate on apply, and reset to the imported values at any time. Imported values and the edited working set are labelled separately on the page and in the JSON export (`editedProfile` with an `edited` flag per point); invalid edits retain the preceding accepted view.
- Exports the calculation as local JSON. A pair uses `pathline.prototype.9.frequency-comparison` with separate primary/comparison results and signed comparison metrics; single-frequency exports remain supported. Invalid comparison frequencies and rejected CSV/sampling inputs preserve the last valid view. Original computed supplied vertices are under `points`; denser interpreted calculations are under `samples`.

For the bundled three-vertex hill profile at **145.5 MHz**, with 20 m antennas at both endpoints, the computed reference free-space loss is about **89.6844 dB**. The midpoint first-Fresnel radius is **50.7497 m** and the reported minimum clearance is **−82.7497 m**. These are calculations for those exact supplied values, not actual path measurements.

## Run and verify

```sh
npm ci
npm test
npm run probe
python3 -m http.server 8000
```

Open `http://localhost:8000/`, choose **Use synthetic hill profile**, or enter/import your own metric CSV.

`npm test` currently runs 87 tests covering free-space loss, Fresnel geometry, obstacle and clear-path examples, interpolation, frequency-pair reuse of path geometry, CSV/frequency validation, the optional effective-Earth calculation and its validation, the worst-clearance summary with its exports, the per-point Fresnel radius table with its exports, and the bounded profile-point editing working set with its reset and retention behaviour. `npm run probe` evaluates and writes the bundled synthetic profile.

Real Chromium checks covered computed plot annotations, actual terrain/ray/Fresnel curve geometry, the sampling-step error path, a JSON download with separate supplied/derived arrays, invalid-profile rejection with last-valid-view preservation, desktop/mobile layout, two-frequency curves with distinct legend styling, comparison-off mode, active-paired-view recovery after an invalid second frequency, the 0.7.0 worst-clearance panel and ring, and the 0.8.0 radius table, exceeding-marker and CSV on the deployed page. The deployed 0.9.0 page was checked for the editing fieldset: an applied what-if edit that recalculates, an invalid edit that retains the preceding accepted plot, the reset control, and a 390 px layout with a single-column editing fieldset. Captures are in `docs/images/`; the actual downloaded pair report is `docs/evidence/frequency-comparison.json`. Those checks are separate from the 87-test suite, which additionally covers the optional effective-Earth calculation, its validation, and the profile-editing module.

New captures: `docs/images/fresnel-radius-desktop.png` and `docs/images/fresnel-radius-mobile.png`, with corresponding real export evidence in `docs/evidence/fresnel-radius-verification.json`.

New captures: `docs/images/antenna-height-candidate.png` and `antenna-height-applied-mobile.png`, with corresponding real browser/download evidence in `docs/evidence/antenna-height-verification.json`.

## Bounds

The CSV limit is 256 KiB and 4096 rows. Labels are limited to 80 UTF-8 bytes. Distances must be 0–100,000 m, supplied elevations −500–9000 m, and antenna heights 0–1000 m above the supplied endpoints. This parser deliberately rejects quoted CSV, duplicate/reordered distances, and other header layouts instead of guessing their meaning.

Frequency comparison evaluates another independent ideal Fresnel calculation, not a new terrain survey or propagation prediction. Each supplied row contributes one vertex; straight-line interpolation between supplied rows is not a terrain survey. A denser numerical sample cannot add unobserved geographic detail. The default flat model excludes Earth curvature. The optional model is only the stated mathematical bulge, not a refraction forecast. Atmospheric refraction, vegetation/buildings between supplied vertices, antenna patterns, feeder losses, noise, receiver sensitivity, and weather are not modeled. Actual field verification is outside these mathematical calculations and is required before treating them as a deployed-link result. Free-space loss is a reference calculation, not a coverage guarantee. Neither a line-of-sight flag nor a Fresnel criterion proves that a link will work or that a frequency may be used. The app does not operate a radio or provide operating authorization.

No account, autosave, external terrain lookup, live propagation feed, or AI service is required by the application. Refresh resets unsaved state.

## Reference and provenance

- [ITU-R P.525-5, Calculation of free-space attenuation](https://www.itu.int/dms_pubrec/itu-r/rec/p/R-REC-P.525-5-202411-I!!PDF-E.pdf) is the explicit notation provenance for the printed free-space reference. Fresnel clearance and the plotted straight-ray geometry are mathematical calculations from the supplied profile. Optional segment interpolation changes sampling density, not terrain accuracy.
- Development and review were tool-assisted. Synthetic inputs, observed browser checks, and the absence of field verification are stated rather than presented as fabricated outdoor testing.
