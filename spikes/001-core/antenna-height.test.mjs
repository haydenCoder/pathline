import test from 'node:test';
import assert from 'node:assert/strict';
import {analyseProfile,solveAntennaHeightForClearance} from './path.mjs';

test('a symmetric obstruction calculates the additional height meeting 60 percent Fresnel clearance without changing elevations',()=>{
 const points=Object.freeze([
  Object.freeze({distanceM:0,elevationM:0}),
  Object.freeze({distanceM:50,elevationM:30}),
  Object.freeze({distanceM:100,elevationM:0})
 ]);
 const expected=30+Math.sqrt(75)*0.6;
 const result=solveAntennaHeightForClearance(points,{frequencyHz:100e6,antennaLeftM:0,antennaRightM:0,mode:'both',targetFresnelFraction:0.6});
 assert.equal(result.status,'solved');
 assert.equal(result.mode,'both');
 assert.ok(Math.abs(result.additionalLeftM-expected)<0.002,`left height: ${result.additionalLeftM}`);
 assert.ok(Math.abs(result.additionalRightM-expected)<0.002,`right height: ${result.additionalRightM}`);
 const checked=analyseProfile(points,{frequencyHz:100e6,antennaLeftM:result.requiredLeftM,antennaRightM:result.requiredRightM});
 assert.ok(checked.samples.slice(1,-1).every(point=>point.fresnelFraction>=0.6),'every interior sample meets the selected Fresnel fraction');
 assert.equal(checked.clearanceMet60Percent,true);
 assert.equal(checked.samples[1].elevationM,30);
 assert.equal(result.searchMethod,'monotonic-bisection');
});

const hill=()=>[
 {distanceM:0,elevationM:0,label:'A'},
 {distanceM:50,elevationM:30,label:'Hill'},
 {distanceM:100,elevationM:0,label:'B'}
];

test('left-only adjustment leaves the supplied right antenna height unchanged',()=>{
 const result=solveAntennaHeightForClearance(hill(),{frequencyHz:100e6,antennaLeftM:7,antennaRightM:11,mode:'left',targetFresnelFraction:.6});
 assert.equal(result.status,'solved');
 assert.ok(result.requiredLeftM>7);
 assert.equal(result.requiredRightM,11);
 assert.equal(result.additionalRightM,0);
 assert.equal(result.additionalHeightM,result.additionalLeftM);
});

test('right-only adjustment leaves the supplied left antenna height unchanged',()=>{
 const result=solveAntennaHeightForClearance(hill(),{frequencyHz:100e6,antennaLeftM:7,antennaRightM:11,mode:'right',targetFresnelFraction:.6});
 assert.equal(result.status,'solved');
 assert.equal(result.requiredLeftM,7);
 assert.equal(result.additionalLeftM,0);
 assert.ok(result.requiredRightM>11);
 assert.equal(result.additionalHeightM,result.additionalRightM);
});

test('an already-clear profile needs zero additional height',()=>{
 const points=[{distanceM:0,elevationM:0},{distanceM:50,elevationM:0},{distanceM:100,elevationM:0}];
 const result=solveAntennaHeightForClearance(points,{frequencyHz:100e6,antennaLeftM:10,antennaRightM:12});
 assert.equal(result.status,'solved');
 assert.equal(result.targetFresnelFraction,.6);
 assert.equal(result.requiredLeftM,10);
 assert.equal(result.requiredRightM,12);
 assert.equal(result.additionalLeftM,0);
 assert.equal(result.additionalRightM,0);
 assert.equal(result.additionalHeightM,0);
 assert.equal(result.baseMinimumClearanceM,result.evaluatedMinimumClearanceM);
});

test('an already-clear profile still rejects original heights above the absolute search ceiling',()=>{
 const points=[{distanceM:0,elevationM:0},{distanceM:50,elevationM:0},{distanceM:100,elevationM:0}];
 const result=solveAntennaHeightForClearance(points,{frequencyHz:100e6,antennaLeftM:10,antennaRightM:12,searchCeilingM:5});
 assert.equal(result.status,'base-height-exceeds-search-ceiling');
 for(const field of ['requiredLeftM','requiredRightM','additionalLeftM','additionalRightM','additionalHeightM'])assert.equal(result[field],null,field);
 assert.equal(result.evaluatedMinimumClearanceM,null);
});

test('one-sided adjustment rejects an unchanged opposite endpoint above the absolute search ceiling',()=>{
 const points=[{distanceM:0,elevationM:0},{distanceM:50,elevationM:5},{distanceM:100,elevationM:0}];
 const result=solveAntennaHeightForClearance(points,{frequencyHz:100e6,antennaLeftM:0,antennaRightM:11,mode:'left',searchCeilingM:10,targetFresnelFraction:.6});
 assert.equal(result.status,'base-height-exceeds-search-ceiling');
 for(const field of ['requiredLeftM','requiredRightM','additionalLeftM','additionalRightM','additionalHeightM'])assert.equal(result[field],null,field);
 assert.equal(result.evaluatedMinimumClearanceM,null);
});

test('a search ceiling below the needed heights is unavailable with no fabricated heights',()=>{
 const result=solveAntennaHeightForClearance(hill(),{frequencyHz:100e6,antennaLeftM:0,antennaRightM:0,searchCeilingM:1});
 assert.equal(result.status,'unachievable-within-search-bound');
 assert.equal(result.requiredLeftM,null);
 assert.equal(result.requiredRightM,null);
 assert.equal(result.additionalLeftM,null);
 assert.equal(result.additionalRightM,null);
 assert.equal(result.additionalHeightM,null);
 assert.equal(result.evaluatedMinimumClearanceM,null);
 assert.equal(result.searchCeilingM,1);
});

test('a profile without interior samples reports insufficient samples instead of clearance',()=>{
 const result=solveAntennaHeightForClearance([{distanceM:0,elevationM:0},{distanceM:100,elevationM:0}],{frequencyHz:100e6,antennaLeftM:0,antennaRightM:0});
 assert.equal(result.status,'insufficient-profile-samples');
 for(const field of ['requiredLeftM','requiredRightM','additionalLeftM','additionalRightM','additionalHeightM'])assert.equal(result[field],null,field);
 assert.equal(result.evaluatedMinimumClearanceM,null);
});

test('invalid adjustment modes and target fractions are rejected',()=>{
 for(const mode of ['BOTH','up','',null])assert.throws(()=>solveAntennaHeightForClearance(hill(),{frequencyHz:100e6,mode}),/both, left or right/i);
 for(const targetFresnelFraction of [-0.01,2.01,NaN,Infinity,'0.6',null])assert.throws(()=>solveAntennaHeightForClearance(hill(),{frequencyHz:100e6,targetFresnelFraction}),/finite number from 0 to 2/i);
});
