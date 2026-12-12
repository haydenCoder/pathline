import test from 'node:test';
import assert from 'node:assert/strict';
import * as path from './path.mjs';

function near(a,b,e=1e-8){assert.ok(Math.abs(a-b)<e,`${a} != ${b}`);}

test('free-space reference loss uses distance and wavelength consistently',()=>{
 near(path.freeSpaceLossDb(1000,1_000_000_000),92.44778322188337,1e-8);
 assert.throws(()=>path.freeSpaceLossDb(0,1_000_000_000),/distance|positive/i);
});

test('first Fresnel radius uses true metre distances and frequency in hertz',()=>{
 near(path.fresnelRadiusM(2500,2500,145_500_000),50.74974463734782,1e-8);
 near(path.fresnelRadiusM(0,5000,145_500_000),0);
});

test('profile geometry flags an entered obstruction honestly',()=>{
 const result=path.analyseProfile([
  {distanceM:0,elevationM:0,label:'A'}, {distanceM:2500,elevationM:52,label:'hill'}, {distanceM:5000,elevationM:0,label:'B'}
 ],{antennaLeftM:20,antennaRightM:20,frequencyHz:145_500_000});
 assert.equal(result.criticalPoint.label,'hill');assert.ok(result.minimumClearanceM<0);assert.equal(result.clearanceMet60Percent,false);assert.equal(result.points[1].clearanceM<0,true);
 assert.equal(result.points[0].radiusM,0);assert.equal(result.points[2].radiusM,0);
 assert.equal(result.model,'flat-user-profile');
});

test('provided endpoints can be asymmetric',()=>{
 const result=path.analyseProfile([{distanceM:0,elevationM:10,label:'A'},{distanceM:1000,elevationM:10,label:'B'}],{antennaLeftM:20,antennaRightM:40,frequencyHz:150_000_000});
 near(result.points[0].rayHeightM,30);near(result.points[1].rayHeightM,50);
});

test('CSV accepts bounded labels and metric measurements',()=>{
 const points=path.parseProfileCsv('distance_m,elevation_m,label\n0,5,A ridge\n500,20,Hilltop\n1200,5,Endpoint\n');
 assert.equal(points.length,3);assert.equal(points[1].label,'Hilltop');assert.equal(points[1].elevationM,20);
});

test('invalid or unfinished profile data is rejected',()=>{
 assert.throws(()=>path.parseProfileCsv('distance_m,elevation_m\n500,unknown\n'),/finite|number/i);
 assert.throws(()=>path.parseProfileCsv('distance_m,elevation_m\n0,5\n0,8\n'),/increasing|duplicate|order/i);
 assert.throws(()=>path.parseProfileCsv(''),/empty|row|point/i);
 assert.throws(()=>path.fresnelRadiusM(-1,2,1000000),/distance|nonnegative/i);
 assert.throws(()=>path.analyseProfile([{distanceM:0,elevationM:0},{distanceM:2,elevationM:0}],{frequencyHz:145_500_000,antennaLeftM:-1}),/antenna|height/i);
});

test('a clear profile meets the geometric sixty-percent Fresnel criterion',()=>{
 const result=path.analyseProfile([
  {distanceM:0,elevationM:0,label:'A'}, {distanceM:5000,elevationM:0,label:'level terrain'}, {distanceM:10000,elevationM:0,label:'B'}
 ],{frequencyHz:100_000_000,antennaLeftM:100,antennaRightM:100});
 assert.equal(result.clearanceMet60Percent,true);assert.equal(result.lineOfSightClear,true);assert.ok(result.minimumClearanceM>0);
});

test('a profile with no interior samples reports that sixty-percent clearance cannot be established',()=>{
 const result=path.analyseProfile([{distanceM:0,elevationM:0},{distanceM:1000,elevationM:0}],{frequencyHz:100_000_000,antennaLeftM:5,antennaRightM:5});
 assert.equal(result.clearanceMet60Percent,null);
});

test('bounded segment sampling preserves supplied vertices and labels interpolated points',()=>{
 const raw=[{distanceM:0,elevationM:0,label:'A ridge'},{distanceM:2500,elevationM:52,label:'hill'},{distanceM:5000,elevationM:0,label:'B endpoint'}];
 const result=path.analyseProfile(raw,{frequencyHz:145_500_000,antennaLeftM:20,antennaRightM:20,samplingStepM:250});
 assert.equal(result.points.length,3);assert.equal(result.samples?.length,21);
 assert.equal(result.suppliedPointCount,3);assert.equal(result.interpolatedSampleCount,18);
 assert.equal(result.samples[2].source,'interpolated');near(result.samples[2].elevationM,10.4);
 assert.equal(result.samples[10].label,'hill');near(result.samples[10].clearanceM,result.minimumClearanceM);
 near(result.samples[8].radiusM,path.fresnelRadiusM(2000,3000,145_500_000));
 assert.throws(()=>path.analyseProfile(raw,{frequencyHz:145_500_000,antennaLeftM:20,antennaRightM:20,samplingStepM:0}),/sampling step|positive/i);
 assert.throws(()=>path.analyseProfile([{distanceM:0,elevationM:0},{distanceM:100000,elevationM:0}],{frequencyHz:145_500_000,samplingStepM:1}),/sample|bounded|limit/i);
});
