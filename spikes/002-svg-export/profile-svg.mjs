const ELEMENTS=new Set(['line','path','text','circle']);
const ATTRIBUTES=new Set(['class','d','x','x1','x2','y','y1','y2','cx','cy','r','text-anchor','stroke','fill','stroke-width','stroke-dasharray','opacity','fill-opacity','stroke-opacity','font-family','font-size','font-weight']);
const CSS=['fill','stroke','stroke-width','stroke-dasharray','opacity','fill-opacity','stroke-opacity','font-size','font-family','font-weight','text-anchor'];
const LIMIT=32768;
function frequency(value,name){
 if(!Number.isFinite(value)||value<=0)throw new RangeError(`${name} requires a positive finite frequency.`);
 return (value/1e6).toFixed(6).replace(/\.?0+$/,'');
}
function esc(value,attribute=false){
 const text=String(value);
 if(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(text))throw new TypeError('Portable XML cannot include unsupported control characters.');
 const encoded=text.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
 return attribute?encoded.replace(/"/g,'&quot;').replace(/'/g,'&apos;'):encoded;
}
const NUMBER_SOURCE=String.raw`[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?`;
const SVG_WHITESPACE=/[ \t\r\n]/,SVG_NON_WHITESPACE=/[^ \t\r\n]/;
const NUMBER_ONLY=new RegExp(`^[ \\t\\r\\n]*(?:${NUMBER_SOURCE})[ \\t\\r\\n]*$`);
const NUMBER_AT_START=new RegExp(`^(?:${NUMBER_SOURCE})`);
function invalidPath(message){return new TypeError(`Invalid portable SVG path data: ${message}`);}
function validatePath(value){
 if(value===null||!SVG_NON_WHITESPACE.test(value))throw invalidPath('a nonempty M/L/Z sequence is required.');
 const tokens=[];
 for(let position=0,previous=null;position<value.length;){
  while(position<value.length&&SVG_WHITESPACE.test(value[position]))position+=1;
  if(position===value.length)break;
  let comma=false;
  if(value[position]===','){
   if(previous!=='number')throw invalidPath('commas must separate finite M/L/Z coordinates.');
   comma=true;position+=1;
   while(position<value.length&&SVG_WHITESPACE.test(value[position]))position+=1;
   if(position===value.length)throw invalidPath('a trailing comma has no coordinate.');
  }
  const character=value[position];
  if(/[MLZmlz]/.test(character)){
   if(comma)throw invalidPath('a command cannot follow a comma.');
   tokens.push(character);previous='command';position+=1;continue;
  }
  const match=value.slice(position).match(NUMBER_AT_START);
  if(!match)throw invalidPath('only M/L/Z commands and finite numeric coordinates are supported.');
  const number=Number(match[0]);
  if(!Number.isFinite(number))throw invalidPath('coordinates must be finite numbers.');
  tokens.push(number);previous='number';position+=match[0].length;
 }
 if(tokens[0]!=='M'&&tokens[0]!=='m')throw invalidPath('the sequence must start with M.');
 let index=0,current={x:0,y:0},start=null,hasCurrent=false,drawable=false;
 function pair(relative){
  const x=tokens[index++],y=tokens[index++];
  if(typeof x!=='number'||typeof y!=='number')throw invalidPath('M and L require complete coordinate pairs.');
  const point=relative?{x:current.x+x,y:current.y+y}:{x,y};
  if(!Number.isFinite(point.x)||!Number.isFinite(point.y))throw invalidPath('resolved coordinates must be finite numbers.');
  return point;
 }
 function segment(point){
  if(point.x!==current.x||point.y!==current.y)drawable=true;
  current=point;
 }
 while(index<tokens.length){
  const command=tokens[index++];
  if(typeof command!=='string')throw invalidPath('coordinates must follow an M or L command.');
  const upper=command.toUpperCase(),relative=command===command.toLowerCase();
  if(upper==='Z'){
   if(!hasCurrent)throw invalidPath('Z requires a preceding M.');
   segment(start);continue;
  }
  if(upper==='M'){
   current=pair(relative);start={...current};hasCurrent=true;
   while(typeof tokens[index]==='number')segment(pair(relative));
   continue;
  }
  if(upper==='L'){
   if(!hasCurrent)throw invalidPath('L requires a preceding M.');
   segment(pair(relative));
   while(typeof tokens[index]==='number')segment(pair(relative));
   continue;
  }
  throw invalidPath('only M/L/Z commands are supported.');
 }
 if(!drawable)throw invalidPath('at least one actual drawable segment is required.');
}
function numericAttribute(node,key,label){
 const value=node.getAttribute(key);
 if(value===null||!NUMBER_ONLY.test(value))throw new TypeError(`Portable SVG ${label} ${key} must be a finite number.`);
 const number=Number(value);
 if(!Number.isFinite(number))throw new TypeError(`Portable SVG ${label} ${key} must be finite.`);
 return number;
}
function validateGeometry(node,name,attributes){
 if(name==='path'){validatePath(node.getAttribute('d'));return true;}
 if(name==='line'){
  const x1=numericAttribute(node,'x1','line coordinates'),y1=numericAttribute(node,'y1','line coordinates');
  const x2=numericAttribute(node,'x2','line coordinates'),y2=numericAttribute(node,'y2','line coordinates');
  if(x1===x2&&y1===y2)throw new RangeError('Portable SVG line coordinates contain no actual drawable segment.');
  return true;
 }
 if(name==='circle'){
  numericAttribute(node,'cx','circle coordinates');numericAttribute(node,'cy','circle coordinates');
  const radius=numericAttribute(node,'r','circle radius');
  if(radius<=0)throw new RangeError('Portable SVG circle radius must be positive.');
  return true;
 }
 if(name==='text'){
  const x=numericAttribute(node,'x','text coordinates'),y=numericAttribute(node,'y','text coordinates');
  if(!attributes.has('x')||!attributes.has('y'))throw new TypeError('Portable SVG text coordinate attributes are not present in the portable attribute map.');
  // Canonical portable SVG coordinate-list values avoid treating leading SVG whitespace as native list separators.
  attributes.set('x',String(x));attributes.set('y',String(y));
  return false;
 }
 return false;
}
function styleFor(name){
 switch(name){
  case 'grid':return {'stroke':'#b7bcae','stroke-width':'1'};
  case 'terrain-fill':return {'fill':'#dce4d4','stroke':'none'};
  case 'effective-terrain-fill':return {'fill':'#eaded0','stroke':'none'};
  case 'terrain-line':return {'stroke':'#96794a','stroke-width':'2','fill':'none'};
  case 'effective-terrain-line':return {'stroke':'#ad763b','stroke-width':'2','fill':'none'};
  case 'ray-line':return {'stroke':'#af6835','stroke-width':'2.5','fill':'none'};
  case 'fresnel-line':return {'stroke':'#6c6075','stroke-width':'1.5','stroke-dasharray':'3 5','fill':'none'};
  case 'comparison-line':return {'stroke':'#236a74','stroke-width':'2.5','fill':'none'};
  case 'envelope':return {'fill':'#ded5dc','fill-opacity':'0.55','stroke':'none'};
  case 'critical-point':return {'fill':'#bb5d3f','stroke':'#ffffff','stroke-width':'1.5'};
  case 'axis-label':return {'fill':'#49574a','font-size':'14px','font-family':'ui-monospace, monospace'};
  case 'critical-label':return {'fill':'#743f2f','font-size':'14px','font-family':'ui-monospace, monospace'};
  case 'ray-label':return {'fill':'#925127','font-size':'14px','font-family':'ui-monospace, monospace'};
  default:return {};
 }
}
function caption(x,y,value,size=13){
 return `<text x="${x}" y="${y}" fill="#21352a" font-family="system-ui, sans-serif" font-size="${size}">${esc(value)}</text>`;
}
export function renderSvg(plot,settings,styleGetter=null){
 if(!plot||plot.nodeType!==1||plot.localName!=='svg'||!plot.childNodes||plot.childNodes.length===0)throw new TypeError('Portable SVG requires an accepted, non-empty SVG plot.');
 if(plot.getAttribute('viewBox')!=='0 0 850 480')throw new RangeError('This export requires the accepted 850 by 480 Pathline plot.');
 const options=settings||{},primary=frequency(options.primaryFrequencyHz,'Primary export');
 const comparison=options.comparisonFrequencyHz===undefined||options.comparisonFrequencyHz===null?null:frequency(options.comparisonFrequencyHz,'Comparison export');
 if(options.effectiveEarthRadiusFactor!==undefined&&options.effectiveEarthRadiusFactor!==null&&(!Number.isFinite(options.effectiveEarthRadiusFactor)||options.effectiveEarthRadiusFactor<=0))throw new RangeError('The Earth-radius factor must be finite and positive when present.');
 const rawSource=String(options.source||'Supplied metric profile');
 const sourcePoints=Array.from(rawSource),source=sourcePoints.length>80?sourcePoints.slice(0,80).join('')+'...':rawSource;
 let visited=0,drawable=0;
 function serialize(node,depth){
  if(node.nodeType===3)return esc(node.textContent);
  if(node.nodeType===8)return '';
  if(node.nodeType!==1)throw new TypeError('Portable SVG accepts only visible SVG elements and text.');
  if(depth>16)throw new RangeError('Portable SVG nesting limit exceeded.');
  const name=String(node.localName||'').toLowerCase();
  if(!ELEMENTS.has(name))throw new TypeError(`Unsupported SVG element: ${name}.`);
  visited+=1;if(visited>LIMIT)throw new RangeError('Portable SVG element limit exceeded.');
  const attributes=new Map(),className=node.getAttribute('class')||'';
  const validateAfterStyling=name==='text';
  for(const attr of Array.from(node.attributes||[])){
   const key=attr.name,value=String(attr.value);
   if(/^on/i.test(key))throw new TypeError(`Event handlers are forbidden in portable SVG: ${key}.`);
   if(/href$|^src$/i.test(key))throw new TypeError(`External references are forbidden in portable SVG: ${key}.`);
   if(key==='style'||/url\s*\(|javascript:|expression\s*\(/i.test(value))throw new TypeError('Portable SVG rejects inline CSS or external references.');
   if(ATTRIBUTES.has(key))attributes.set(key,value);
  }
  const styling={};for(const cls of className.split(/\s+/))Object.assign(styling,styleFor(cls));
  const computed=typeof styleGetter==='function'?styleGetter(node):null;
  for(const key of CSS){
   let value=computed?.getPropertyValue?.(key);
   if(!value)value=styling[key];
   if(!value)continue;
   if(/url\s*\(|javascript:|expression\s*\(/i.test(value))throw new TypeError('Portable SVG refuses referenced or executable CSS values.');
   attributes.set(key,String(value));
  }
  if(!validateAfterStyling&&validateGeometry(node,name,attributes))drawable+=1;
  if(validateAfterStyling&&validateGeometry(node,name,attributes))drawable+=1;
  const rendered=Array.from(attributes,([key,value])=>`${key}="${esc(value,true)}"`).join(' ');
  const children=Array.from(node.childNodes||[],child=>serialize(child,depth+1)).join('');
  return `<${name}${rendered?' '+rendered:''}>${children}</${name}>`;
 }
 const shapes=Array.from(plot.childNodes,child=>serialize(child,1)).join('');
 if(drawable===0)throw new TypeError('Portable SVG requires accepted geometry with at least one drawable shape; this plot has no drawable shape.');
 const model=options.effectiveEarthRadiusFactor===undefined||options.effectiveEarthRadiusFactor===null?'flat':`effective Earth k=${options.effectiveEarthRadiusFactor.toFixed(6)}`;
 const frequencies=`${primary} MHz${comparison===null?'':' / comparison '+comparison+' MHz'}; ${model}`;
 const output='<?xml version="1.0" encoding="UTF-8"?>\n'
  +'<svg xmlns="http://www.w3.org/2000/svg" width="850" height="630" viewBox="0 0 850 630" role="img" aria-label="Calculated Pathline geometry, not a measured field survey">\n'
  +'<title>Pathline: calculated supplied-profile geometry</title>\n'
  +'<desc>This file copies the accepted displayed SVG geometry. It does not measure terrain, refraction, coverage, RF conditions, tower safety or operating authorization.</desc>\n'
  +'<rect width="850" height="630" fill="#f4f3ec"/>\n'
  +shapes+'\n'
  +caption(24,511,'Pathline: calculated accepted geometry',16)
  +caption(24,535,frequencies)
  +caption(24,559,'Source: '+source)
  +caption(24,585,'User-supplied elevations and calculated geometry, not measured terrain or coverage.')
  +caption(24,607,'No terrain survey, measured refraction, structural validation or frequency authorization.')
  +'</svg>\n';
 if(output.length>8*1024*1024)throw new RangeError('Portable SVG exceeds the 8 MiB export limit.');
 return output;
}
