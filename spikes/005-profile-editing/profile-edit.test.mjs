import test from 'node:test';
import assert from 'node:assert/strict';
import {analyseProfile} from '../001-core/path.mjs';
import {applyProfileEdit,resetToImportedPoints,editedProfileSummary,importedProfileSummary} from './edit-profile.mjs';

const FLAT={frequencyHz:145_500_000,antennaLeftM:20,antennaRightM:20,samplingStepM:250};
function near(a,b,e=1e-9){assert.ok(Math.abs(a-b)<e,`${a} != ${b}`);}
function imported(){
 return [
  {distanceM:0,elevationM:0,label:'A ridge'},
  {distanceM:2500,elevationM:52,label:'hill'},
  {distanceM:5000,elevationM:0,label:'B endpoint'}
 ];
}

test('adjusting an existing elevation flags only that point and never mutates the imported array',()=>{
 const base=imported();
 const snapshot=JSON.stringify(base);
 const outcome=applyProfileEdit(base,{mode:'adjust',distanceM:2500,elevationM:80});
 assert.equal(JSON.stringify(base),snapshot,'imported points must not be mutated by an edit');
 assert.equal(outcome.points.length,3);
 assert.equal(outcome.modifiedCount,1);
 assert.equal(outcome.addedCount,0);
 assert.equal(outcome.points[1].distanceM,2500);
 assert.equal(outcome.points[1].elevationM,80);
 assert.equal(outcome.points[1].edited,true);
 assert.equal(outcome.points[1].editKind,'adjusted');
 assert.equal(outcome.points[0].edited,false);
 assert.equal(outcome.points[2].edited,false);
 assert.equal(outcome.points[0].elevationM,0,'untouched points keep their imported elevation');
 assert.equal(outcome.points[2].label,'B endpoint');
});

test('adding one point inserts it in path order with an added flag; a second added point is rejected',()=>{
 const base=imported();
 const outcome=applyProfileEdit(base,{mode:'add',distanceM:1250,elevationM:30});
 assert.equal(outcome.points.length,4);
 assert.equal(outcome.addedCount,1);
 assert.equal(outcome.modifiedCount,0);
 assert.deepEqual(outcome.points.map(p=>p.distanceM),[0,1250,2500,5000],'the added point must land in strictly increasing order');
 assert.equal(outcome.points[1].edited,true);
 assert.equal(outcome.points[1].editKind,'added');
 assert.equal(outcome.points[1].label,'');
 assert.equal(outcome.points[3].edited,false);
 assert.throws(()=>applyProfileEdit(outcome.points,{mode:'add',distanceM:3750,elevationM:10}),/one added point/i);
});

test('adjust matches an existing point distance exactly and rejects unknown distances',()=>{
 assert.throws(()=>applyProfileEdit(imported(),{mode:'adjust',distanceM:2600,elevationM:80}),/matches an existing point distance exactly/i);
 const outcome=applyProfileEdit(imported(),{mode:'adjust',distanceM:0,elevationM:5});
 assert.equal(outcome.points[0].elevationM,5,'the zero-distance endpoint can be adjusted');
 assert.equal(outcome.modifiedCount,1);
});

test('invalid edit values are rejected with bounded-limit messages',()=>{
 for(const bad of [Number.NaN,Infinity,-Infinity]){
  assert.throws(()=>applyProfileEdit(imported(),{mode:'add',distanceM:bad,elevationM:10}),/distance must be a finite/i);
  assert.throws(()=>applyProfileEdit(imported(),{mode:'add',distanceM:1250,elevationM:bad}),/elevation must be a finite/i);
 }
 assert.throws(()=>applyProfileEdit(imported(),{mode:'add',distanceM:-1,elevationM:10}),/0 to 100000/i);
 assert.throws(()=>applyProfileEdit(imported(),{mode:'add',distanceM:100001,elevationM:10}),/0 to 100000/i);
 assert.throws(()=>applyProfileEdit(imported(),{mode:'add',distanceM:1250,elevationM:-0.5}),/zero or positive/i);
 assert.throws(()=>applyProfileEdit(imported(),{mode:'adjust',distanceM:2500,elevationM:9000.5}),/0 to 9000/i);
 assert.throws(()=>applyProfileEdit(imported(),{mode:'replace',distanceM:1250,elevationM:10}),/adjust.*add|"add"/i);
});

test('duplicate, out-of-order or nonfinite working sets are rejected before recalculation',()=>{
 assert.throws(()=>applyProfileEdit(imported(),{mode:'add',distanceM:2500,elevationM:10}),/strictly increasing/i);
 assert.throws(()=>applyProfileEdit([
  {distanceM:0,elevationM:0},{distanceM:1000,elevationM:10},{distanceM:1000,elevationM:20}
 ],{mode:'adjust',distanceM:1000,elevationM:5}),/strictly increasing|duplicate/i);
 assert.throws(()=>applyProfileEdit([
  {distanceM:0,elevationM:0},{distanceM:2000,elevationM:10},{distanceM:1000,elevationM:20}
 ],{mode:'adjust',distanceM:2000,elevationM:5}),/strictly increasing/i);
 assert.throws(()=>applyProfileEdit('nope',{mode:'add',distanceM:1250,elevationM:10}),/array/i);
 assert.throws(()=>applyProfileEdit([{distanceM:0,elevationM:0}],{mode:'add',distanceM:500,elevationM:10}),/two and 4096/i);
});

test('adding beyond the bounded 4096-point profile limit is rejected',()=>{
 const big=Array.from({length:4096},(_,i)=>({distanceM:i*24,elevationM:i%7,label:''}));
 assert.equal(big.length,4096);
 assert.throws(()=>applyProfileEdit(big,{mode:'add',distanceM:12,elevationM:3}),/4096/);
 const outcome=applyProfileEdit(big,{mode:'adjust',distanceM:0,elevationM:4});
 assert.equal(outcome.points.length,4096,'adjusting never changes the point count');
});

test('chained edits accumulate flags and counts on the working set',()=>{
 let working=applyProfileEdit(imported(),{mode:'adjust',distanceM:2500,elevationM:80});
 working=applyProfileEdit(working.points,{mode:'adjust',distanceM:0,elevationM:5});
 working=applyProfileEdit(working.points,{mode:'add',distanceM:1250,elevationM:30});
 assert.equal(working.modifiedCount,2);
 assert.equal(working.addedCount,1);
 assert.deepEqual(working.points.filter(p=>p.edited).map(p=>p.distanceM),[0,1250,2500]);
 working=applyProfileEdit(working.points,{mode:'adjust',distanceM:1250,elevationM:44});
 assert.equal(working.addedCount,1,'adjusting an added point keeps its added kind');
 assert.equal(working.points[1].elevationM,44);
});

test('resetToImportedPoints returns unflagged copies and leaves the imported values untouched',()=>{
 const base=imported();
 const edited=applyProfileEdit(base,{mode:'adjust',distanceM:2500,elevationM:99}).points;
 const reset=resetToImportedPoints(base);
 assert.deepEqual(reset,base,'the reset set must equal the imported values');
 assert.ok(reset.every(p=>p.edited===undefined&&p.editKind===undefined),'reset points carry no edit flags');
 reset[1].elevationM=1234;
 assert.equal(base[1].elevationM,52,'the returned copies must be independent of the imported array');
 assert.equal(edited[1].elevationM,99);
});

test('editedProfileSummary separates the imported values from the labelled working set',()=>{
 const base=imported();
 const idle=editedProfileSummary(base,null);
 assert.equal(idle.applied,false);
 assert.equal(idle.importedPointCount,3);
 assert.equal(idle.workingSetPointCount,3);
 assert.equal(idle.modifiedCount,0);
 assert.equal(idle.addedCount,0);
 assert.ok(idle.points.every(p=>p.edited===false&&p.editKind==='imported'));
 assert.match(idle.scope,/what-if geometry, not survey data/i);
 const working=applyProfileEdit(base,{mode:'add',distanceM:1250,elevationM:30}).points;
 const applied=editedProfileSummary(base,working);
 assert.equal(applied.applied,true);
 assert.equal(applied.importedPointCount,3);
 assert.equal(applied.workingSetPointCount,4);
 assert.equal(applied.addedCount,1);
 assert.equal(applied.points.find(p=>p.distanceM===1250).edited,true);
 assert.equal(applied.points.find(p=>p.distanceM===2500).edited,false,'imported values stay labelled as imported');
 assert.deepEqual(applied.points.find(p=>p.distanceM===2500),{distanceM:2500,elevationM:52,label:'hill',edited:false,editKind:'imported'});
});

test('importedProfileSummary retains the imported values verbatim for the JSON export',()=>{
 const base=imported();
 const summary=importedProfileSummary(base);
 assert.equal(summary.pointCount,3);
 assert.match(summary.source,/retained unchanged/i);
 assert.deepEqual(summary.points,base.map(p=>({distanceM:p.distanceM,elevationM:p.elevationM,label:p.label})));
});

test('an edited working set recalculates with the edited flag carried through the analysis',()=>{
 const base=imported();
 const working=applyProfileEdit(base,{mode:'adjust',distanceM:2500,elevationM:80}).points;
 const result=analyseProfile(working,FLAT);
 const hill=result.samples.find(p=>p.distanceM===2500);
 near(hill.rayHeightM,20);
 near(hill.clearanceM,20-80-50.74974463734782,1e-6);
 near(result.minimumClearanceM,20-80-50.74974463734782,1e-6);
 assert.equal(hill.edited,true,'the edited flag must survive into the calculated samples');
 assert.equal(hill.editKind,'adjusted');
 assert.equal(result.worstClearancePoint.distanceM,2500);
 assert.equal(result.samples[0].edited,false,'imported endpoints stay unflagged');
 assert.equal(result.suppliedPointCount,3);
 const original=analyseProfile(base,FLAT);
 assert.ok(result.minimumClearanceM<original.minimumClearanceM,'raising the hill must worsen the computed clearance');
});

test('the bundled fixture edited summary carries the exact documented numbers',()=>{
 const base=imported();
 const working=applyProfileEdit(base,{mode:'add',distanceM:1250,elevationM:30}).points;
 const summary=editedProfileSummary(base,working);
 assert.deepEqual(summary.points.map(p=>[p.distanceM,p.elevationM,p.edited,p.editKind]),[
  [0,0,false,'imported'],[1250,30,true,'added'],[2500,52,false,'imported'],[5000,0,false,'imported']
 ]);
 const result=analyseProfile(working,FLAT);
 assert.equal(result.analysedSampleCount,21,'a four-vertex profile at 250 m sampling keeps the bounded sample count');
 assert.equal(result.interpolatedSampleCount,17);
});
