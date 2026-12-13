import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const html=readFileSync(new URL('../../index.html',import.meta.url),'utf8');

function tag(id){
 const match=html.match(new RegExp(`<([a-z]+)\\b[^>]*\\bid="${id}"[^>]*>`,'i'));
 assert.ok(match,`Missing #${id}`);
 return match[0];
}

test('manual profile edits supersede a pending local file read',()=>{
 const registration=html.split('\n').find(line=>line.includes("$('profile').addEventListener('input'"));
 assert.ok(registration,'Missing manual profile input handler');
 assert.match(registration,/\$\('profile'\)\.addEventListener\('input',\(\)=>\{\+\+version;/,'later manual edits must invalidate the pending file-read version before its continuation can commit');
});

test('antenna-height workflow has bounded controls, safe initial actions and live feedback',()=>{
 assert.match(tag('antenna-height-controls'),/<fieldset\b/i);
 assert.match(html,/<legend>\s*Antenna height search\s*<\/legend>/i);
 const mode=tag('height-mode');
 assert.match(mode,/<select\b/i);
 for(const value of ['both','left','right'])assert.match(html,new RegExp(`<option value="${value}"`));
 const target=tag('height-target');
 assert.match(target,/\btype="number"/i);
 assert.match(target,/\bvalue="0.6"/i);
 assert.match(target,/\bmin="0"/i);
 assert.match(target,/\bmax="2"/i);
 assert.match(tag('height-solve'),/<button\b/i);
 assert.match(tag('height-apply'),/\bdisabled\b/i);
 assert.match(tag('height-status'),/\brole="status"/i);
 assert.match(tag('height-status'),/\baria-live="polite"/i);
 assert.match(html,/import\s*\{[^}]*solveAntennaHeightForClearance[^}]*\}\s*from\s*'\.\/spikes\/001-core\/path\.mjs'/);
});
