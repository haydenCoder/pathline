import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const html=readFileSync(new URL('../../index.html',import.meta.url),'utf8');

function tag(id){
 const match=html.match(new RegExp(`<([a-z]+)\\b[^>]*\\bid="${id}"[^>]*>`,'i'));
 assert.ok(match,`Missing #${id}`);
 return match[0];
}

test('the radius table ships as an ordinary HTML table in a scrollable container',()=>{
 const panel=tag('radius-table-panel');
 assert.match(panel,/hidden/,'the panel stays hidden until an accepted analysis exists');
 assert.match(tag('radius-table'),/<table\b/i);
 assert.match(tag('radius-table-body'),/<tbody\b/i);
 assert.match(html,/class="radius-table-wrap"/,'the table must sit inside the scrollable wrapper');
 const body=html.slice(html.indexOf('id="radius-table-panel"'),html.indexOf('id="frequency-comparison"'));
 for(const column of ['Distance (m)','Elevation (m)','Source','Label','Ray height (m)','Clearance (m)','Fresnel radius (m)','60% margin (m)'])assert.ok(body.includes(column),`missing column header ${column}`);
 assert.match(body,/scope="col"/,'column headers must be scoped for accessibility');
 assert.match(body,/60% margin is the ray gap minus 0\.6 of the first-Fresnel radius/i,'the margin definition must be stated');
 assert.match(body,/not a terrain survey, propagation prediction, refraction measurement or frequency authorization/i);
 assert.match(html,/import\s*\{[^}]*radiusTableRows[^}]*\}\s*from\s*'\.\/spikes\/004-fresnel-radius\/radius-table\.mjs'/);
});

test('rows are built from the accepted analysis and flagged when radius exceeds clearance',()=>{
 assert.match(html,/const rows=radiusTableRows\(result\);/,'rows must come from the spike serializer, not ad-hoc UI math');
 assert.match(html,/radius-exceed-row/,'negative-clearance rows must be flagged');
 assert.match(html,/radius-exceed-line/,'the plot must carry a marker for exceeding samples');
 assert.match(html,/radiusExceedingSamples\(result\)/);
 assert.match(html,/with Fresnel radius beyond the ray gap/,'the plot annotation must state the exceeding count');
 assert.match(html,/if\(row\.clearanceM<0\)tr\.className='radius-exceed-row';/);
});

test('a failed table recalculation retains the preceding accepted table',()=>{
 const body=html.slice(html.indexOf('$('+"'"+'download-radius-table-csv'+"'"+')'));
 const handler=html.match(/\$\('download-radius-table-csv'\)\.addEventListener\('click',\(\)=>\{([\s\S]*?)\n\}\);/);
 assert.ok(handler,'the radius-table CSV handler must be wired');
 assert.match(handler[1],/radiusTableCsv\(current\.result\)/);
 assert.match(handler[1],/pathline-fresnel-radii\.csv/);
 assert.match(handler[1],/text\/csv;charset=utf-8/);
 assert.match(handler[1],/Radius-table CSV was not downloaded: /);
 assert.match(handler[1],/The preceding accepted table and JSON state remain retained\./);
 assert.match(html,/Radius table not refreshed: \$\{tableError\.message\} The preceding accepted table is retained\./,'a failed recalculation must retain the preceding table');
});

test('the scroll container is styled for narrow widths in the stylesheet',()=>{
 const css=readFileSync(new URL('../../style.css',import.meta.url),'utf8');
 assert.match(css,/\.radius-table-wrap\{[^}]*overflow:auto/,'the container must scroll instead of widening the page');
 assert.match(css,/\.radius-table-wrap\{[^}]*max-height:/,'the container must be height-bounded');
 assert.match(css,/\.radius-exceed-row/);
 assert.match(css,/\.radius-exceed-line/);
 assert.match(css,/\.radius-exceed-label/);
});
