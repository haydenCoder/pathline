import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

test('height-candidate release exports the matching 0.5 report schemas',()=>{
 const html=readFileSync(new URL('../../index.html',import.meta.url),'utf8');
 assert.ok(html.includes("schema:'pathline.prototype.5'"),'single-frequency schema must match the current release');
 assert.ok(html.includes("schema:'pathline.prototype.5.frequency-comparison'"),'paired-frequency schema must match the current release');
});

test('current What works documentation uses the matching paired-export schema',()=>{
 const readme=readFileSync(new URL('../../README.md',import.meta.url),'utf8');
 const start=readme.indexOf('## What works');
 assert.ok(start>=0,'current behavior must have a documented section');
 const end=readme.indexOf('\n## ',start+1);
 assert.ok(end>start,'current section must have a bounded end');
 const current=readme.slice(start,end);
 assert.ok(current.includes('pathline.prototype.5.frequency-comparison'),'current README must describe the actual 0.5 pair schema');
 assert.ok(!current.includes('pathline.prototype.4.frequency-comparison'),'historical 0.4 pair schema must not be presented in current What works');
});
