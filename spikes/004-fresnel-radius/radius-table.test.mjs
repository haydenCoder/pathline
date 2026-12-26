import test from 'node:test';
import assert from 'node:assert/strict';
import {analyseProfile,analyseFrequencyPair,fresnelRadiusM} from '../001-core/path.mjs';
import {radiusTableRows,radiusTableCsv,radiusExceedingSamples} from './radius-table.mjs';

const FLAT={frequencyHz:145_500_000,antennaLeftM:20,antennaRightM:20,samplingStepM:250};
function near(a,b,e=1e-8){assert.ok(Math.abs(a-b)<e,`${a} != ${b}`);}
function fixture(){
 return analyseProfile([
  {distanceM:0,elevationM:0,label:'A ridge'},
  {distanceM:2500,elevationM:52,label:'hill'},
  {distanceM:5000,elevationM:0,label:'B endpoint'}
 ],FLAT);
}

test('the radius table covers every interior calculated sample in order',()=>{
 const result=fixture();
 const rows=radiusTableRows(result);
 assert.equal(rows.length,result.analysedSampleCount-2,'endpoints are excluded from the interior-only table');
 assert.equal(rows.length,19);
 for(let i=1;i<rows.length;i++)assert.ok(rows[i].distanceM>rows[i-1].distanceM,'rows stay in path order');
 near(rows[0].distanceM,250);
 near(rows[rows.length-1].distanceM,4750);
 assert.equal(rows.some(r=>r.distanceM===0||r.distanceM===5000),false,'supplied endpoints must not appear as rows');
});

test('radii and margins follow the documented formulas at every row',()=>{
 const result=fixture();
 for(const row of radiusTableRows(result)){
  near(row.fresnelRadiusM,fresnelRadiusM(row.distanceM,result.totalDistanceM-row.distanceM,result.frequencyHz),1e-9);
  // margin60 = ray gap - 0.6 * radius = clearance + 0.4 * radius
  near(row.margin60M,row.clearanceM+0.4*row.fresnelRadiusM,1e-9);
 }
 const hill=radiusTableRows(result).find(r=>r.label==='hill');
 near(hill.fresnelRadiusM,50.74974463734782,1e-9);
 near(hill.margin60M,-82.74974463734782+0.4*50.74974463734782,1e-9);
});

test('a profile without interior samples and malformed analyses are rejected',()=>{
 const twoPoint=analyseProfile([{distanceM:0,elevationM:0},{distanceM:1000,elevationM:0}],{frequencyHz:100e6,antennaLeftM:5,antennaRightM:5});
 assert.throws(()=>radiusTableRows(twoPoint),/interior|sample/i);
 assert.throws(()=>radiusTableCsv(twoPoint),/interior|sample/i);
 assert.throws(()=>radiusTableRows(null),/accepted analysis/i);
 assert.throws(()=>radiusTableRows({samples:'nope'}),/accepted analysis/i);
 const good=fixture();
 const rows=radiusTableRows(good);
 assert.equal(rows.length,19,'the accepted fixture has 19 interior samples');
 const badClearance={...good,samples:good.samples.map(p=>({...p,clearanceM:NaN}))};
 assert.throws(()=>radiusTableRows(badClearance),/finite/i);
 const badRadius={...good,samples:good.samples.map(p=>({...p,radiusM:Infinity}))};
 assert.throws(()=>radiusTableRows(badRadius),/finite/i);
 const badGap={...good,samples:good.samples.map(p=>({...p,verticalRayGapM:NaN}))};
 assert.throws(()=>radiusTableRows(badGap),/finite/i);
});

test('the CSV export carries the scoped header and one row per interior sample',()=>{
 const result=fixture();
 const csv=radiusTableCsv(result);
 assert.match(csv,/^# Pathline per-point first-Fresnel radius table/);
 assert.match(csv,/geometric reference/);
 assert.match(csv,/not a terrain survey, propagation prediction, refraction measurement or frequency authorization/);
 assert.ok(csv.includes('distance_m,elevation_m,source,label,ray_height_m,clearance_m,fresnel_radius_m,margin60_m'));
 const dataLines=csv.trim().split('\n').slice(2);
 assert.equal(dataLines.length,19);
 assert.equal(dataLines[0].split(',')[0],'250');
 assert.equal(dataLines[0].split(',')[2],'interpolated');
 assert.equal(dataLines[dataLines.length-1].split(',')[0],'4750');
 assert.ok(csv.endsWith('\n'));
});

test('CSV labels that could be read as spreadsheet formulas are neutralised',()=>{
 const result=analyseProfile([
  {distanceM:0,elevationM:0,label:'A'},
  {distanceM:500,elevationM:10,label:'=cmd'},
  {distanceM:2000,elevationM:30,label:'+sum ridge'},
  {distanceM:4000,elevationM:0,label:'B'}
 ],FLAT);
 const csv=radiusTableCsv(result);
 assert.ok(csv.includes("'=cmd"));
 assert.ok(csv.includes("'+sum ridge"));
 assert.ok(!csv.includes(',=cmd,'));
 assert.ok(!csv.includes(',+sum'));
});

test('the JSON-shaped analysis already carries a finite radius for every interior sample',()=>{
 const result=fixture();
 assert.ok(result.samples.slice(1,-1).every(p=>Number.isFinite(p.radiusM)&&p.radiusM>0),'the existing samples JSON export must include the radius column');
 assert.equal(result.samples[0].radiusM,0);
 assert.equal(result.samples[result.samples.length-1].radiusM,0);
});

test('the exceeding set is exactly the interior samples where radius exceeds clearance',()=>{
 const result=fixture();
 const exceeding=radiusExceedingSamples(result);
 assert.ok(exceeding.length>=1);
 for(const p of exceeding){
  assert.ok(p.clearanceM<0,'exceeding samples must have radius beyond the ray gap');
  assert.ok(p.radiusM>0,'endpoints have zero radius and cannot exceed');
 }
 const interior=result.samples.slice(1,-1);
 for(const p of interior)assert.equal(exceeding.includes(p),p.clearanceM<0,'the set must match the negative-clearance interior samples exactly');
 const clear=analyseProfile([
  {distanceM:0,elevationM:0,label:'A'},
  {distanceM:2000,elevationM:-100,label:'synthetic valley'},
  {distanceM:4000,elevationM:0,label:'B'}
 ],{frequencyHz:100e6,antennaLeftM:0,antennaRightM:0});
 assert.equal(radiusExceedingSamples(clear).length,0);
});

test('effective-Earth rows keep raw elevation and measure against the selected surface',()=>{
 const result=analyseProfile([
  {distanceM:0,elevationM:0,label:'Endpoint A'},
  {distanceM:25000,elevationM:100,label:'Central synthetic ridge'},
  {distanceM:50000,elevationM:0,label:'Endpoint B'}
 ],{frequencyHz:145.5e6,antennaLeftM:20,antennaRightM:20,samplingStepM:5000,effectiveEarthRadiusFactor:4/3});
 const rows=radiusTableRows(result);
 assert.equal(rows.length,9);
 const mid=rows[4];
 assert.equal(mid.elevationM,100,'supplied elevations stay raw in the table');
 near(mid.clearanceM,-277.27257214219617,1e-6);
 near(mid.fresnelRadiusM,160.48478372593502,1e-6);
 const csv=radiusTableCsv(result);
 assert.match(csv,/flat or mathematical effective-Earth surface/);
});

test('each frequency of a pair keeps the row structure with its own radii',()=>{
 const pair=analyseFrequencyPair([
  {distanceM:0,elevationM:0,label:'A'},
  {distanceM:2500,elevationM:52,label:'hill'},
  {distanceM:5000,elevationM:0,label:'B'}
 ],{frequencyHz:100e6,comparisonFrequencyHz:200e6,antennaLeftM:20,antennaRightM:20,samplingStepM:250});
 const a=radiusTableRows(pair.primary),b=radiusTableRows(pair.comparison);
 assert.equal(a.length,b.length);
 assert.deepEqual(a.map(r=>r.distanceM),b.map(r=>r.distanceM));
 for(let i=0;i<a.length;i++)near(b[i].fresnelRadiusM,a[i].fresnelRadiusM/Math.SQRT2,1e-9);
});
