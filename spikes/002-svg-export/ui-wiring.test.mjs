import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

test('the accepted Pathline plot has a real portable SVG control and serializer wiring',()=>{
 const html=readFileSync(new URL('../../index.html',import.meta.url),'utf8');
 assert.match(html,/id="download-svg"/);
 assert.match(html,/002-svg-export\/profile-svg\.mjs/);
 assert.match(html,/renderSvg\s*\(\s*\$\('profile-plot'\)/);
 assert.match(html,/comparisonFrequencyHz:current\.pair\?\.comparison\.frequencyHz/);
 assert.match(html,/source:current\.source/);
 assert.match(html,/getComputedStyle\.bind\(window\)/);
 assert.match(html,/type:'image\/svg\+xml;charset=utf-8'/);
 assert.match(html,/pathline-profile\.svg/);
 assert.match(html,/PROTOTYPE 0\.6/);
 assert.match(html,/pathline\.prototype\.6/);
});

function svgDownloadHarness(render){
 const html=readFileSync(new URL('../../index.html',import.meta.url),'utf8');
 const source=html.match(/\$\('download-svg'\)\.addEventListener\('click',\(\)=>\{([\s\S]*?)\n\}\);\n\$\('download'\)\.addEventListener/);
 assert.ok(source,'the actual SVG download handler must remain discoverable');
 const elements={
  error:{hidden:true,textContent:''},
  status:{textContent:'',dataset:{}},
  'profile-plot':{}
 };
 const current={result:{frequencyHz:145500000,earthModel:null},pair:null,source:'fixture'};
 const downloads=[];
 const document={createElement(name){assert.equal(name,'a');return {click(){downloads.push({href:this.href,download:this.download});}};}};
 const listener=new Function('$','current','renderSvg','window','URL','document','setTimeout',source[1]);
 const click=()=>listener(
  id=>elements[id],current,render,
  {getComputedStyle(){return {getPropertyValue(){return '';}};}},
  {createObjectURL(){return 'blob:fixture';},revokeObjectURL(){}},
  document,()=>{}
 );
 return {click,elements,downloads};
}

test('a successful SVG export clears only its own preceding failure alert',()=>{
 let injectedFailure=true;
 const harness=svgDownloadHarness(()=>{
  if(injectedFailure)throw new Error('injected failure');
  return '<svg/>';
 });
 harness.click();
 assert.equal(harness.elements.error.hidden,false);
 assert.match(harness.elements.error.textContent,/^Portable SVG was not downloaded: injected failure$/);
 injectedFailure=false;
 harness.click();
 assert.equal(harness.downloads.length,1);
 assert.match(harness.elements.status.textContent,/Downloaded the accepted displayed geometry/);
 assert.equal(harness.elements.error.hidden,true,'the stale SVG failure must be hidden after success');
 assert.equal(harness.elements.error.textContent,'','the stale SVG failure text must be removed after success');
});

test('a successful SVG export never masks an unrelated frequency error',()=>{
 const harness=svgDownloadHarness(()=>'<svg/>');
 harness.elements.error.hidden=false;
 harness.elements.error.textContent='Comparison frequency requires a positive finite frequency.';
 harness.click();
 assert.equal(harness.downloads.length,1);
 assert.equal(harness.elements.error.hidden,false);
 assert.equal(harness.elements.error.textContent,'Comparison frequency requires a positive finite frequency.');
});
