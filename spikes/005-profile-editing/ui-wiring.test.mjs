import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const html=readFileSync(new URL('../../index.html',import.meta.url),'utf8');
const css=readFileSync(new URL('../../style.css',import.meta.url),'utf8');

function tag(id){
 const match=html.match(new RegExp(`<([a-z]+)\\b[^>]*\\bid="${id}"[^>]*>`,'i'));
 assert.ok(match,`Missing #${id}`);
 return match[0];
}

test('profile editing ships as an ordinary bounded fieldset with honest scoping',()=>{
 const controls=tag('profile-edit-controls');
 assert.match(controls,/<fieldset\b/i);
 assert.match(html,/<legend>\s*Profile point editing \(what-if\)\s*<\/legend>/i);
 const mode=tag('edit-mode');
 assert.match(mode,/<select\b/i);
 for(const value of ['adjust','add'])assert.match(html,new RegExp(`<option value="${value}"`));
 const distance=tag('edit-distance');
 assert.match(distance,/\btype="number"/i);
 assert.match(distance,/\bmin="0"/i);
 assert.match(distance,/\bmax="100000"/i);
 const elevation=tag('edit-elevation');
 assert.match(elevation,/\btype="number"/i);
 assert.match(elevation,/\bmin="0"/i);
 assert.match(elevation,/\bmax="9000"/i);
 assert.match(tag('edit-apply'),/<button\b/i);
 assert.match(tag('edit-apply'),/\bdisabled\b/i,'apply must start disabled before an accepted analysis exists');
 assert.match(tag('edit-reset'),/<button\b/i);
 assert.match(tag('edit-reset'),/\bdisabled\b/i,'reset must start disabled before an accepted analysis exists');
 assert.match(tag('edit-status'),/\brole="status"/i);
 assert.match(tag('edit-status'),/\baria-live="polite"/i);
 const panel=html.slice(html.indexOf('id="profile-edit-controls"'),html.indexOf('<section id="results"'));
 assert.match(panel,/what-if geometry, not survey data/i,'the panel must scope edits as what-if geometry');
 assert.match(panel,/retains the preceding accepted plot/i,'the panel must state invalid-edit retention');
 assert.match(panel,/never rewrite|never silently mutate/i,'the panel must state that imported values are preserved');
 assert.match(html,/import\s*\{[^}]*applyProfileEdit[^}]*\}\s*from\s*'\.\/spikes\/005-profile-editing\/edit-profile\.mjs'/);
 assert.match(html,/import\s*\{[^}]*editedProfileSummary[^}]*\}\s*from\s*'\.\/spikes\/005-profile-editing\/edit-profile\.mjs'/);
});

test('the apply handler edits a separate working set and recalculates without touching the CSV editor',()=>{
 const handler=html.match(/\$\('edit-apply'\)\.addEventListener\('click',\(\)=>\{([\s\S]*?)\n\}\);/);
 assert.ok(handler,'the edit-apply handler must be wired');
 const body=handler[1];
 assert.match(body,/const geometry=current;/,'edits operate only from the last accepted analysis');
 assert.match(body,/geometry\.editedWorkingSet\?\?geometry\.points/,'chained edits build on the working set; the first edit builds on the imported points');
 assert.match(body,/applyProfileEdit\(base,edit\)/,'the spike serializer must perform the bounded edit');
 assert.match(body,/calculate\(\{profileEdit:\{/,'apply must recalculate through the standard accepted-geometry path');
 assert.match(body,/Profile edit rejected: /,'invalid edits must raise an explicit rejection');
 assert.match(body,/The preceding accepted plot and the imported points are retained unchanged\./);
 assert.ok(!/profile'\)\.value\s*=/.test(body),'the edit handler must never rewrite the imported CSV text');
 assert.match(body,/imported points are retained unchanged/,'success text must label the retained imported points');
 assert.match(body,/what-if geometry, not survey data/);
});

test('the reset handler restores the accepted imported points and recalculates',()=>{
 const reset=html.match(/\$\('edit-reset'\)\.addEventListener\('click',\(\)=>\{([\s\S]*?)\n\}\);/);
 assert.ok(reset,'the edit-reset handler must be wired');
 const body=reset[1];
 assert.match(body,/current\.editedWorkingSet/,'reset must refuse when the working set already equals the imported points');
 assert.match(body,/importedCsv\(current\.points\)/,'reset reconstructs the imported CSV from the accepted imported points');
 assert.match(body,/calculate\(\)/,'reset recalculates through the standard accepted-geometry path');
 assert.match(html,/function importedCsv\(points\)/,'the CSV reconstruction helper must exist');
 assert.match(html,/retained unchanged by bounded profile editing|were never changed by editing/);
});

test('the accepted analysis keeps imported and edited values separately labelled in state and JSON',()=>{
 assert.match(html,/editedWorkingSet:profileEdit\?workingSet:null/,'the working set is stored separately from the imported points');
 assert.match(html,/editedProfileSummary\(points,profileEdit\?workingSet:null\)/);
 assert.match(html,/metric\('Profile working set'/,'the metrics must label the working set against the imported points');
 assert.match(html,/report\.editedProfile=current\.editedProfile\?\?editedProfileSummary\(current\.points,null\)/,'every JSON export carries the editedProfile section');
 assert.match(html,/report\.importedProfile=importedProfileSummary\(current\.points\)/,'every JSON export carries the imported values');
 assert.match(html,/calculate\(\{heightSolution:snapshot,profileEdit:current&&current\.editedWorkingSet\?\{workingSet:current\.editedWorkingSet\}:null\}\)/,'a height apply must not silently drop an edited working set');
});

test('the plot marks edited points only when an edited working set is applied',()=>{
 assert.match(html,/editedSamples=primarySamples\.filter\(p=>p\.edited===true\)/);
 assert.match(html,/'edited-point-marker'/);
 assert.match(html,/'edited-point-label'/);
 assert.match(html,/Edited point \(what-if geometry\)/);
 assert.match(tag('edited-point-legend'),/hidden/,'the legend entry stays hidden until an edit is applied');
 assert.match(html,/\$\('edited-point-legend'\)\.hidden=!editedSamples\.length/);
});

test('the edit controls are styled readable at narrow widths in the stylesheet',()=>{
 assert.match(css,/\.edit-settings\{display:grid;grid-template-columns:1fr/,'single-column controls must not overflow at 390px');
 assert.match(css,/\.edit-settings input,\.edit-settings select\{[^}]*min-width:0/);
 assert.match(css,/\.edit-settings input,\.edit-settings select\{[^}]*min-height:44px/,'touch targets stay at least 44px');
 assert.match(css,/#edit-status\{[^}]*overflow-wrap:anywhere/);
 assert.match(css,/\.edited-point-marker/);
 assert.match(css,/\.edited-point-label/);
 assert.match(css,/#edited-point-legend\[hidden\]\{display:none!important\}/);
 assert.match(css,/@media\(max-width:420px\)\{#profile-edit-controls/,'the fieldset must tighten at narrow widths like the height controls');
});

test('version markers match the 0.9 release in the shipped page',()=>{
 assert.match(html,/PROTOTYPE 0\.9/);
 assert.match(html,/pathline\.prototype\.9/);
});
