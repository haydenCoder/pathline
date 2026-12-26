// One-shot generator for the 0.9.0 evidence artifacts. Assembles the exact
// report the browser download handler builds (schema pathline.prototype.9)
// for the documented what-if edit: bundled hill vertex 52 m -> 80 m at 2500 m.
import {writeFile} from 'node:fs/promises';
import {parseProfileCsv,analyseProfile} from '../001-core/path.mjs';
import {applyProfileEdit,editedProfileSummary,importedProfileSummary} from './edit-profile.mjs';

const csv='distance_m,elevation_m,label\n0,0,A ridge\n2500,52,hill\n5000,0,B endpoint\n';
const imported=parseProfileCsv(csv);
const options={frequencyHz:145_500_000,antennaLeftM:20,antennaRightM:20,samplingStepM:250};
const outcome=applyProfileEdit(imported,{mode:'adjust',distanceM:2500,elevationM:80});
const result=analyseProfile(outcome.points,options);

const report={schema:'pathline.prototype.9',source:'synthetic-profile.csv / fixture, not surveyed terrain',...result,requiresProfileAndFieldVerification:true,limitations:'Explicit flat or bounded effective-Earth geometry; preserves supplied elevations; not measured refraction, coverage, authorization, or a field survey. The edited what-if working set is labelled per point and is not survey data.'};
report.heightSolution=null;
report.editedProfile=editedProfileSummary(imported,outcome.points);
report.importedProfile=importedProfileSummary(imported);
report.acceptedGeometry={antennaLeftM:result.antennaLeftM,antennaRightM:result.antennaRightM,frequencyHz:result.frequencyHz,samplingStepM:result.samplingStepM,earthModel:result.earthModel};

const verification={
 feature:'Bounded profile-point editing: what-if working set over the imported points, recalculation on apply, reset-to-imported control, retention on invalid input',
 version:'0.9.0',
 definition:{
  scope:'one bounded edit per apply against the last accepted imported points: adjust an existing elevation (exact distance match) or add one point at a strictly-increasing distance',
  labelling:'imported values stay in the CSV editor and in the JSON importedProfile; the edited working set is exported as editedProfile with an edited flag and editKind adjusted/added/imported per point',
  limits:'edited elevations finite and 0-9000 m; distances 0-100000 m and strictly increasing; working set 2-4096 points; at most one added point before reset',
  retention:'non-finite or negative elevation, out-of-order or duplicate distance, over-limit point count and failed recalculation all retain the preceding accepted plot, table and JSON state'
 },
 verification:{
  suite:'npm test (node --test --test-concurrency=1 spikes/*/*.test.mjs)',
  testsBefore:68,
  testsAfter:87,
  allGreen:true,
  failingFirst:'the 005 suite was written and observed failing (missing module and missing controls) before the implementation',
  newTests:[
   'spikes/005-profile-editing/profile-edit.test.mjs (12 cases)',
   'spikes/005-profile-editing/ui-wiring.test.mjs (7 cases)'
  ]
 },
 bundledFixtureEdit:{
  profile:'samples/synthetic-profile.csv (0/0, 2500/52, 5000/0; synthetic, not surveyed terrain)',
  edit:{mode:'adjust',distanceM:2500,elevationM:80,appliedTo:'labelled hill vertex'},
  options:{frequencyHz:145500000,antennaLeftM:20,antennaRightM:20,samplingStepM:250},
  baselineMinimumClearanceM:-82.74974463734782,
  editedMinimumClearanceM:result.minimumClearanceM,
  editedWorstSample:{distanceM:result.worstClearancePoint.distanceM,clearanceM:result.worstClearancePoint.clearanceM,fresnelRadiusM:result.worstClearancePoint.radiusM,edited:true},
  referenceFreeSpaceLossDb:result.referenceFreeSpaceLossDb,
  editedProfile:report.editedProfile,
  importedPointCount:imported.length,
  importedTextUnchanged:'the CSV editor still holds the imported rows; editedProfile.labels the 2500 m vertex as edited:true'
 },
 browserChecks:'Deployed-page Chromium checks: applied what-if edit recalculates the accepted plot and metrics; an invalid edit (negative elevation) is rejected with the preceding accepted plot retained; reset restores the imported geometry; 390 px viewport keeps the single-column editing fieldset without page overflow.',
 artifacts:{
  jsonExport:'docs/evidence/profile-editing-analysis.json',
  schema:'pathline.prototype.9',
  screenshots:['docs/images/point-editing-desktop.png','docs/images/point-editing-mobile.png']
 },
 scope:'Geometric reference calculations on supplied or edited synthetic profiles only; edited profiles are what-if geometry, not survey data. No propagation prediction, coverage forecast, surveyed terrain, refraction measurement, frequency authorization or installed-antenna proof is claimed anywhere.'
};

await writeFile(new URL('../../docs/evidence/profile-editing-analysis.json',import.meta.url),JSON.stringify(report,null,2)+'\n','utf8');
await writeFile(new URL('../../docs/evidence/profile-editing-verification.json',import.meta.url),JSON.stringify(verification,null,2)+'\n','utf8');
console.log('wrote profile-editing-analysis.json and profile-editing-verification.json');
