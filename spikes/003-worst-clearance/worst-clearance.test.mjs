import test from 'node:test';
import assert from 'node:assert/strict';
import {analyseProfile,analyseFrequencyPair} from '../001-core/path.mjs';
import {worstClearanceCsv,worstClearanceRows} from './summary.mjs';

const FLAT={frequencyHz:145_500_000,antennaLeftM:20,antennaRightM:20};
function near(a,b,e=1e-8){assert.ok(Math.abs(a-b)<e,`${a} != ${b}`);}

test('worst metre clearance can differ from the fractional critical point',()=>{
 const result=analyseProfile([
  {distanceM:0,elevationM:0,label:'A'},
  {distanceM:1000,elevationM:22,label:'quarter hill'},
  {distanceM:2000,elevationM:20,label:'mid hill'},
  {distanceM:3000,elevationM:0,label:'C'},
  {distanceM:4000,elevationM:0,label:'B'}
 ],FLAT);
 assert.equal(result.criticalPoint.distanceM,1000,'fractional critical point picks the larger ray-gap ratio');
 assert.equal(result.worstClearancePoint.distanceM,2000,'metre-based worst sample picks the larger absolute clearance deficit');
 assert.equal(result.worstClearancePoint.label,'mid hill');
 assert.equal(result.worstClearancePoint.source,'supplied');
 near(result.worstClearancePoint.clearanceM,result.samples[2].clearanceM);
 near(result.worstClearancePoint.clearanceM,result.minimumClearanceM);
 near(result.worstClearancePoint.fresnelFraction,result.samples[2].fresnelFraction);
 near(result.worstClearancePoint.radiusM,result.samples[2].radiusM);
 assert.notEqual(result.criticalPoint.distanceM,result.worstClearancePoint.distanceM);
});

test('a two-point profile reports no worst interior sample instead of fabricating one',()=>{
 const result=analyseProfile([{distanceM:0,elevationM:0},{distanceM:1000,elevationM:0}],{frequencyHz:100e6,antennaLeftM:5,antennaRightM:5});
 assert.equal(result.worstClearancePoint,null);
 assert.throws(()=>worstClearanceRows(result),/interior|sample/i);
 assert.throws(()=>worstClearanceCsv(result),/interior|sample/i);
});

test('a clear profile keeps the metre-based worst sample interior while minimum clearance sits at an endpoint',()=>{
 const result=analyseProfile([
  {distanceM:0,elevationM:0,label:'A'},
  {distanceM:2000,elevationM:-100,label:'synthetic valley'},
  {distanceM:4000,elevationM:0,label:'B'}
 ],{frequencyHz:100e6,antennaLeftM:0,antennaRightM:0});
 assert.equal(result.minimumClearanceM,0,'zero-antenna endpoints bound the all-sample minimum');
 assert.equal(result.worstClearancePoint.distanceM,2000);
 near(result.worstClearancePoint.clearanceM,100-result.samples[1].radiusM);
 assert.ok(result.worstClearancePoint.clearanceM>result.minimumClearanceM,'the interior summary is scoped to interior samples, not the endpoint minimum');
});

test('effective-Earth geometry measures the worst interior sample against the computed effective surface',()=>{
 const result=analyseProfile([
  {distanceM:0,elevationM:0,label:'Endpoint A'},
  {distanceM:25000,elevationM:100,label:'Central synthetic ridge'},
  {distanceM:50000,elevationM:0,label:'Endpoint B'}
 ],{frequencyHz:145.5e6,antennaLeftM:20,antennaRightM:20,samplingStepM:5000,effectiveEarthRadiusFactor:4/3});
 assert.equal(result.worstClearancePoint.distanceM,25000);
 assert.equal(result.worstClearancePoint.label,'Central synthetic ridge');
 assert.equal(result.worstClearancePoint,result.samples[5]);
 near(result.worstClearancePoint.clearanceM,-277.27257214219617,1e-6);
 assert.ok(result.worstClearancePoint.effectiveElevationM>result.worstClearancePoint.elevationM,'the summary reflects the selected mathematical model');
});

test('the CSV summary names the worst sample and adds the fractional critical row only when it differs',()=>{
 const result=analyseProfile([
  {distanceM:0,elevationM:0,label:'A'},
  {distanceM:1000,elevationM:22,label:'quarter hill'},
  {distanceM:2000,elevationM:20,label:'mid hill'},
  {distanceM:3000,elevationM:0,label:'C'},
  {distanceM:4000,elevationM:0,label:'B'}
 ],FLAT);
 const rows=worstClearanceRows(result);
 assert.deepEqual(rows.map(r=>r.role),['worst-clearance','fraction-critical']);
 assert.equal(rows[0].distanceM,2000);
 assert.equal(rows[1].distanceM,1000);
 const csv=worstClearanceCsv(result);
 assert.match(csv,/^# Pathline worst-clearance summary/);
 assert.match(csv,/geometric reference/);
 assert.match(csv,/not a terrain survey|not an obstruction survey/);
 assert.ok(csv.includes('role,distance_m,elevation_m,source,label,ray_height_m,fresnel_radius_m,vertical_ray_gap_m,clearance_m,fresnel_fraction'));
 assert.ok(csv.includes('worst-clearance,2000,'));
 assert.ok(csv.includes('fraction-critical,1000,'));
 const same=analyseProfile([
  {distanceM:0,elevationM:0,label:'A ridge'},
  {distanceM:2500,elevationM:52,label:'hill'},
  {distanceM:5000,elevationM:0,label:'B endpoint'}
 ],FLAT);
 assert.deepEqual(worstClearanceRows(same).map(r=>r.role),['worst-clearance']);
 assert.ok(worstClearanceCsv(same).includes('worst-clearance,2500,52,supplied,hill,'));
});

test('CSV labels that could be read as spreadsheet formulas are neutralised with a leading apostrophe',()=>{
 const result=analyseProfile([
  {distanceM:0,elevationM:0,label:'A'},
  {distanceM:500,elevationM:40,label:'=cmd'},
  {distanceM:2000,elevationM:30,label:'-42 ridge'},
  {distanceM:4000,elevationM:0,label:'B'}
 ],FLAT);
 assert.equal(result.worstClearancePoint.distanceM,2000);
 assert.equal(result.criticalPoint.distanceM,500);
 const csv=worstClearanceCsv(result);
 assert.ok(csv.includes("'-=cmd".replace("'-","'"))||csv.includes("'=cmd"));
 assert.ok(csv.includes("'-42 ridge"));
 assert.ok(!csv.includes(',=cmd'));
 assert.ok(!csv.includes(',-42'));
});

test('the CSV serializer refuses results without a bound worst sample or with nonfinite values',()=>{
 const good=analyseProfile([
  {distanceM:0,elevationM:0},
  {distanceM:2500,elevationM:52},
  {distanceM:5000,elevationM:0}
 ],FLAT);
 assert.throws(()=>worstClearanceCsv({...good,worstClearancePoint:null}),/worst/i);
 assert.throws(()=>worstClearanceCsv({...good,worstClearancePoint:{...good.worstClearancePoint,clearanceM:NaN}}),/finite/i);
 assert.throws(()=>worstClearanceCsv({...good,samples:good.samples.slice(0,2)}),/accepted|interior/i);
 assert.throws(()=>worstClearanceCsv({...good,samples:'nope'}),/accepted analysis/i);
});

test('each frequency of a pair carries its own worst interior sample on the shared geometry',()=>{
 const pair=analyseFrequencyPair([
  {distanceM:0,elevationM:0,label:'A'},
  {distanceM:2500,elevationM:52,label:'hill'},
  {distanceM:5000,elevationM:0,label:'B'}
 ],{frequencyHz:100e6,comparisonFrequencyHz:200e6,antennaLeftM:20,antennaRightM:20,samplingStepM:250});
 assert.equal(pair.primary.worstClearancePoint.distanceM,2500);
 assert.equal(pair.comparison.worstClearancePoint.distanceM,2500);
 near(pair.comparison.worstClearancePoint.radiusM,pair.primary.worstClearancePoint.radiusM/Math.SQRT2,1e-9);
 assert.ok(pair.primary.worstClearancePoint.clearanceM<pair.comparison.worstClearancePoint.clearanceM);
});
