import test from 'node:test';
import assert from 'node:assert/strict';
import * as path from './path.mjs';
const points=[{distanceM:0,elevationM:0,label:'A'},{distanceM:2500,elevationM:52,label:'hill'},{distanceM:5000,elevationM:0,label:'B'}];
function near(a,b,e=1e-8){assert.ok(Math.abs(a-b)<e,`${a} != ${b}`);}

test('frequency pair reuses ray geometry and supplied samples with independent Fresnel and loss math',()=>{
 assert.equal(typeof path.analyseFrequencyPair,'function');
 const pair=path.analyseFrequencyPair(points,{frequencyHz:100_000_000,comparisonFrequencyHz:200_000_000,antennaLeftM:20,antennaRightM:20,samplingStepM:250});
 assert.equal(pair.primary.analysedSampleCount,21);
 assert.equal(pair.comparison.analysedSampleCount,21);
 assert.equal(pair.primary.suppliedPointCount,3);
 assert.equal(pair.primary.samples[8].verticalRayGapM,pair.comparison.samples[8].verticalRayGapM);
 near(pair.comparison.samples[8].radiusM**2,pair.primary.samples[8].radiusM**2/2);
 near(pair.comparisonMetrics.freeSpaceLossDeltaDb,20*Math.log10(2));
 assert.equal(pair.primary.samples[10].label,'hill');
 assert.equal(pair.comparison.samples[10].source,'supplied');
});

test('frequency pair preserves selected order and rejects repeated or nonnumeric frequencies',()=>{
 assert.equal(typeof path.analyseFrequencyPair,'function');
 const opts={antennaLeftM:20,antennaRightM:20,samplingStepM:250};
 const ab=path.analyseFrequencyPair(points,{...opts,frequencyHz:100_000_000,comparisonFrequencyHz:145_500_000});
 const ba=path.analyseFrequencyPair(points,{...opts,frequencyHz:145_500_000,comparisonFrequencyHz:100_000_000});
 near(ab.primary.referenceFreeSpaceLossDb,ba.comparison.referenceFreeSpaceLossDb);
 near(ab.comparison.referenceFreeSpaceLossDb,ba.primary.referenceFreeSpaceLossDb);
 assert.throws(()=>path.analyseFrequencyPair(points,{frequencyHz:145_500_000,comparisonFrequencyHz:145_500_000}),/different|distinct/i);
 assert.throws(()=>path.analyseFrequencyPair(points,{frequencyHz:NaN,comparisonFrequencyHz:145_500_000}),/frequency|positive/i);
});
