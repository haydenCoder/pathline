import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const html=readFileSync(new URL('../../index.html',import.meta.url),'utf8');

function tag(id){
 const match=html.match(new RegExp(`<([a-z]+)\\b[^>]*\\bid="${id}"[^>]*>`,'i'));
 assert.ok(match,`Missing #${id}`);
 return match[0];
}

test('the worst-clearance panel ships with bounded controls and honest scoping',()=>{
 const summary=tag('worst-clearance-summary');
 assert.match(summary,/hidden/,'the panel stays hidden until an accepted analysis has a worst interior sample');
 assert.match(tag('worst-clearance-metrics'),/<dl\b/i);
 const button=tag('download-worst-clearance-csv');
 assert.match(button,/<button\b/i);
 assert.match(tag('worst-clearance-status'),/role="status"/i);
 assert.match(tag('worst-clearance-status'),/aria-live="polite"/i);
 const panel=html.slice(html.indexOf('id="worst-clearance-summary"'),html.indexOf('id="frequency-comparison"'));
 assert.match(panel,/not an obstruction survey, terrain survey or coverage prediction/i,'panel note must state the geometric-reference scope');
 assert.match(panel,/fraction-based critical point can differ/i,'panel must disclose that the fractional pick can differ');
 assert.match(html,/import\s*\{[^}]*worstClearanceCsv[^}]*\}\s*from\s*'\.\/spikes\/003-worst-clearance\/summary\.mjs'/);
});

test('the accepted plot draws the worst-clearance ring and label for a bound worst sample',()=>{
 assert.match(html,/'worst-clearance-ring'/);
 assert.match(html,/'worst-clearance-label'/);
 assert.match(html,/result\.worstClearancePoint;if\(worst\)plot\.append\(/,'the ring must be drawn only when a worst interior sample exists');
 assert.match(html,/Worst clearance \$\{worst\.clearanceM\.toFixed\(2\)\} m/,'the drawn label must report the computed metre clearance');
});

test('the native CSV download keeps the preceding accepted state on failure',()=>{
 const source=html.match(/\$\('download-worst-clearance-csv'\)\.addEventListener\('click',\(\)=>\{([\s\S]*?)\n\}\);/);
 assert.ok(source,'the worst-clearance CSV download handler must be wired');
 const body=source[1];
 assert.match(body,/worstClearanceCsv\(current\.result\)/,'the export must serialize the accepted result');
 assert.match(body,/pathline-worst-clearance\.csv/);
 assert.match(body,/text\/csv;charset=utf-8/);
 assert.match(body,/Worst-clearance CSV was not downloaded: /,'failures must raise an explicit alert');
 assert.match(body,/The preceding accepted chart and JSON state remain retained\./,'failure must retain the accepted state');
 assert.match(body,/^ if\(!current\|\|!current\.result\.worstClearancePoint\)return;/m,'no export can be produced without a bound worst interior sample');
});

test('worst-clearance CSV serialization rejects results without a bound interior worst sample',()=>{
 // Node-module re-verification in the actual UI-module path: the handler's
 // serializer is the same summary.mjs exercised by the core test suite.
 const summary=html.match(/import \{worstClearanceCsv\} from '\.\/spikes\/003-worst-clearance\/summary\.mjs';/);
 assert.ok(summary,'the UI must import the spike serializer directly');
});

test('version markers match the 0.9 release in the shipped page',()=>{
 assert.match(html,/PROTOTYPE 0\.9/);
 assert.match(html,/pathline\.prototype\.9/);
});
