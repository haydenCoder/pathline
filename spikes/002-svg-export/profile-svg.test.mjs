import test from 'node:test';
import assert from 'node:assert/strict';
import {renderSvg} from './profile-svg.mjs';

function element(name,attrs={},children=[]){
 const entries=Object.entries(attrs).map(([name,value])=>({name,value:String(value)}));
 return {nodeType:1,localName:name,attributes:entries,childNodes:children,getAttribute(key){return entries.find(entry=>entry.name===key)?.value??null;}};
}
function text(value){return {nodeType:3,textContent:String(value)};}
function plot(){
 const children=[
  element('line',{x1:70,y1:52,x2:780,y2:52,class:'grid'}),
  element('path',{d:'M70,320L230,180L450,90L780,220',class:'ray-line'}),
  element('text',{x:70,y:450,class:'axis-label'},[text('A <script>alert(1)</script> & stratigraphy')])
 ];
 return element('svg',{'viewBox':'0 0 850 480'},children);
}
const options={primaryFrequencyHz:145500000,comparisonFrequencyHz:200000000,effectiveEarthRadiusFactor:4/3,source:'synthetic-profile.csv / <fixture> & not surveyed'};

test('portable SVG preserves accepted geometry and escapes user-controlled CSV text',()=>{
 const xml=renderSvg(plot(),options);
 assert.ok(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg"'));
 assert.match(xml,/viewBox="0 0 850 630"/);
 assert.ok(xml.includes('d="M70,320L230,180L450,90L780,220"'));
 assert.ok(xml.includes('A &lt;script&gt;alert(1)&lt;/script&gt; &amp; stratigraphy'));
 assert.ok(xml.includes('145.5 MHz'));
 assert.ok(xml.includes('200 MHz'));
 assert.ok(xml.includes('k=1.333333'));
 assert.ok(xml.includes('synthetic-profile.csv / &lt;fixture&gt; &amp; not surveyed'));
 assert.ok(!/<script\b/i.test(xml));
 assert.ok(!/\b(?:href|src|onload|onclick)=/i.test(xml));
 assert.match(xml,/User-supplied.*not measured|not measured.*User-supplied/);
});

test('portable SVG requires actual accepted geometry and valid selected frequencies',()=>{
 assert.throws(()=>renderSvg(element('svg',{'viewBox':'0 0 850 480'}),options),/accepted.*SVG|non-empty.*plot/i);
 assert.throws(()=>renderSvg(plot(),{...options,primaryFrequencyHz:0}),/positive.*frequency/i);
 assert.throws(()=>renderSvg(plot(),{...options,comparisonFrequencyHz:NaN}),/finite.*frequency/i);
});

test('portable SVG rejects executable or externally referenced content rather than sanitizing silently',()=>{
 const a=plot();a.childNodes.push(element('script',{},[text('alert(1)')]));
 assert.throws(()=>renderSvg(a,options),/Unsupported SVG element/);
 const b=plot();b.childNodes.push(element('path',{d:'M0,0L1,1',href:'https://example.invalid/out'}));
 assert.throws(()=>renderSvg(b,options),/External references|forbidden|href/);
 const c=plot();c.childNodes.push(element('path',{d:'M0,0L1,1',onclick:'alert(1)'}));
 assert.throws(()=>renderSvg(c,options),/Event handlers|forbidden|onclick/);
});

function plotWith(...children){return element('svg',{'viewBox':'0 0 850 480'},children);}
function rejectsGeometry(child,pattern=/geometry|path data|coordinates|drawable|finite|positive/i){
 assert.throws(()=>renderSvg(plotWith(child),options),pattern);
}

test('portable SVG rejects empty paths and paths without an actual drawable segment',()=>{
 for(const d of ['', '   ', 'M10,10', 'M10,10 L10,10', 'M10,10 Z']){
  rejectsGeometry(element('path',{d,class:'ray-line'}),/path data|drawable segment/i);
 }
});

test('portable SVG rejects malformed and nonfinite path coordinates instead of exporting them',()=>{
 for(const d of ['M NaN,0 L nope','M0,0 L Infinity,1','M0,0 L 1e999,1','M0,0 L1','M0,0 L1,1 trailing','M0,,0 L1,1','L0,0 L1,1']){
  rejectsGeometry(element('path',{d,class:'ray-line'}),/path data|coordinates|finite|command/i);
 }
});

test('portable SVG accepts and preserves legitimate SVG path whitespace',()=>{
 for(const d of ['M0,0 L1,1','M0,0\tL1,1','M0,0\rL1,1','M0,0\nL1,1',' \t\r\nM 0 , 0 \t L 1 , 1 \r\n']){
  const xml=renderSvg(plotWith(element('path',{d,class:'ray-line'})),options);
  assert.ok(xml.includes(`d="${d}"`),'accepted path text must be preserved exactly');
 }
});

test('portable SVG rejects Unicode whitespace between path coordinate pairs',()=>{
 for(const separator of ['\u00a0','\u3000']){
  rejectsGeometry(element('path',{d:`M0,0${separator}L1,1`,class:'ray-line'}),/path data|coordinates|finite|command/i);
 }
});

test('portable SVG canonicalizes text coordinates while preserving other SVG whitespace',()=>{
 for(const whitespace of [' ','\t','\r','\n']){
  const line=element('line',{x1:`${whitespace}0`,y1:`0${whitespace}`,x2:'10',y2:'10',class:'grid'});
  const circle=element('circle',{cx:`${whitespace}10`,cy:'10',r:`5${whitespace}`,class:'critical-point'});
  const label=element('text',{x:`${whitespace}3`,y:`4${whitespace}`,class:'axis-label'},[text('label')]);
  const xml=renderSvg(plotWith(line,circle,label),options);
  assert.ok(xml.includes(`x1="${whitespace}0"`),'line prefix whitespace must remain unchanged');
  assert.ok(xml.includes(`y1="0${whitespace}"`),'line suffix whitespace must remain unchanged');
  assert.ok(xml.includes(`cx="${whitespace}10"`),'circle prefix whitespace must remain unchanged');
  assert.ok(xml.includes(`r="5${whitespace}"`),'circle suffix whitespace must remain unchanged');
  assert.ok(xml.includes('<text x="3" y="4" class="axis-label"'),'validated text coordinates must use canonical numeric strings');
 }
});

test('portable SVG rejects Unicode-whitespace prefixes on line/circle/text numeric attributes',()=>{
 for(const prefix of ['\u00a0','\u3000']){
  const baseLine=()=>element('line',{x1:0,y1:0,x2:20,y2:20,class:'grid'});
  const cases=[
   element('line',{x1:`${prefix}0`,y1:0,x2:10,y2:10,class:'grid'}),
   element('circle',{cx:`${prefix}10`,cy:10,r:5,class:'critical-point'}),
   element('text',{x:`${prefix}10`,y:10,class:'axis-label'},[text('label')])
  ];
  for(const child of cases)assert.throws(()=>renderSvg(plotWith(baseLine(),child),options),/line coordinates x1|circle coordinates cx|text coordinates x/);
 }
});

test('portable SVG rejects missing, zero-length and nonfinite line geometry',()=>{
 for(const attrs of [
  {x1:0,y1:0,x2:10},
  {x1:0,y1:0,x2:0,y2:0},
  {x1:0,y1:'NaN',x2:10,y2:10},
  {x1:0,y1:0,x2:'Infinity',y2:10}
 ])rejectsGeometry(element('line',{...attrs,class:'grid'}),/line.*coordinates|finite|drawable segment/i);
});

test('portable SVG rejects missing, zero-radius and nonfinite circle geometry',()=>{
 for(const attrs of [
  {cx:10,cy:10},
  {cx:10,cy:10,r:0},
  {cx:10,cy:10,r:-1},
  {cx:'NaN',cy:10,r:5},
  {cx:10,cy:'Infinity',r:5},
  {cx:10,cy:10,r:'NaN'}
 ])rejectsGeometry(element('circle',{...attrs,class:'critical-point'}),/circle.*coordinates|radius|finite|positive/i);
});

test('portable SVG rejects missing and nonfinite text coordinates',()=>{
 for(const attrs of [{x:10},{y:10},{x:'NaN',y:10},{x:10,y:'Infinity'}]){
  const label=element('text',{...attrs,class:'axis-label'},[text('label')]);
  rejectsGeometry(label,/text.*coordinates|finite/i);
 }
});

test('portable SVG rejects plots with no drawable shape even when text or comments are present',()=>{
 const textOnly=plotWith(element('text',{x:10,y:20,class:'axis-label'},[text('Label only')]));
 assert.throws(()=>renderSvg(textOnly,options),/no drawable|requires.*geometry/i);
 const commentOnly=plotWith({nodeType:8,textContent:'not geometry'});
 assert.throws(()=>renderSvg(commentOnly,options),/no drawable|requires.*geometry/i);
});
