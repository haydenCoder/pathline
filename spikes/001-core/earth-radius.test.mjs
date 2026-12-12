import test from 'node:test';
import assert from 'node:assert/strict';
import {analyseProfile, analyseFrequencyPair} from './path.mjs';

const points = [
 {distanceM: 0, elevationM: 0, label: 'A'},
 {distanceM: 50_000, elevationM: 0, label: 'mid'},
 {distanceM: 100_000, elevationM: 0, label: 'B'}
];
const options = {frequencyHz: 145.5e6, antennaLeftM: 20, antennaRightM: 20, samplingStepM: 50_000};

test('Opt-in effective-Earth geometry adds the documented parabolic bulge without changing supplied elevations', () => {
 const flat = analyseProfile(points, options);
 const curved = analyseProfile(points, {...options, effectiveEarthRadiusFactor: 4/3});
 const expectedBulge = 50_000 * (100_000 - 50_000) / (2 * (4/3) * 6_371_000);
 assert.equal(flat.model, 'flat-user-profile');
 assert.equal(flat.earthModel, null);
 assert.equal(curved.model, 'effective-earth-radius-profile');
 assert.equal(curved.earthModel.kFactor, 4/3);
 assert.equal(curved.earthModel.earthRadiusM, 6_371_000 * 4/3);
 assert.ok(Math.abs(curved.samples[1].earthBulgeM - expectedBulge) < 1e-9);
 assert.equal(curved.samples[1].elevationM, 0);
 assert.ok(Math.abs(curved.samples[1].effectiveElevationM - expectedBulge) < 1e-9);
 assert.equal(curved.samples[0].earthBulgeM, 0);
 assert.equal(curved.samples[2].earthBulgeM, 0);
 assert.equal(curved.samples[1].rayHeightM, flat.samples[1].rayHeightM);
 assert.ok(Math.abs(curved.samples[1].verticalRayGapM - (flat.samples[1].verticalRayGapM - expectedBulge)) < 1e-9);
 assert.deepEqual(curved.points.map(p=>p.elevationM), [0, 0, 0]);
 for (const kFactor of [0, .99, 2.01, -1, NaN, Infinity, '4/3']) {
  assert.throws(()=>analyseProfile(points, {...options, effectiveEarthRadiusFactor: kFactor}), RangeError);
 }
});

test('A paired-frequency analysis uses the same effective-Earth geometry and preserves the flat default', () => {
 const pair = analyseFrequencyPair(points, {...options, comparisonFrequencyHz: 200e6, effectiveEarthRadiusFactor: 4/3});
 assert.equal(pair.primary.model, 'effective-earth-radius-profile');
 assert.equal(pair.comparison.model, 'effective-earth-radius-profile');
 for (let i = 0; i < pair.primary.samples.length; i++) {
  assert.equal(pair.primary.samples[i].earthBulgeM, pair.comparison.samples[i].earthBulgeM);
  assert.equal(pair.primary.samples[i].effectiveElevationM, pair.comparison.samples[i].effectiveElevationM);
 }
 assert.equal(pair.model, 'effective-earth-radius-frequency-comparison');
 const flatPair = analyseFrequencyPair(points, {...options, comparisonFrequencyHz: 200e6});
 assert.equal(flatPair.model, 'flat-user-profile-frequency-comparison');
 assert.equal(flatPair.earthModel, null);
});
